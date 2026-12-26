const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');

const EMERALD = '#10B981';
const CYAN = '#06B6D4';

let api;
const owners = {};

const getTenant = (tenant) => api.call('GET', '/tenants/me', { tenant });
const update = (tenant, body, token = owners[tenant].token) =>
  api.call('PATCH', '/tenants/me', { tenant, token, body });

async function createCompany(id, companyName) {
  await Tenant.create({ _id: id, companyName });
  owners[id] = await addUser(id, 'owner');
}

before(async () => {
  api = await startApi();
  await createCompany('freshmart', 'FreshMart');
  await createCompany('speedauto', 'SpeedAuto');
});

after(() => api.close());

// Mid Review: two subdomains show different branding from one codebase.
describe('each company has its own branding', () => {
  test('a new company has no colour yet', async () => {
    const res = await getTenant('freshmart');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.tenant.branding, { primaryColor: null });
  });

  test('two companies keep different names and colours', async () => {
    assert.equal((await update('freshmart', { branding: { primaryColor: EMERALD } })).status, 200);
    assert.equal((await update('speedauto', { branding: { primaryColor: CYAN } })).status, 200);

    const fresh = (await getTenant('freshmart')).body.tenant;
    const speed = (await getTenant('speedauto')).body.tenant;
    assert.deepEqual([fresh.companyName, fresh.branding.primaryColor], ['FreshMart', EMERALD]);
    assert.deepEqual([speed.companyName, speed.branding.primaryColor], ['SpeedAuto', CYAN]);
  });

  test('changing one company leaves the other alone', async () => {
    const original = await getTenant('freshmart');
    await update('speedauto', { companyName: 'Speed Motors', branding: { primaryColor: '#E11D48' } });
    assert.deepEqual(await getTenant('freshmart'), original);
  });

  test('the subdomain is not case-sensitive', async () => {
    assert.deepEqual(await getTenant('FreshMart'), await getTenant('freshmart'));
  });

  test('an unknown company is a 404', async () => {
    assert.equal((await getTenant('nobody')).status, 404);
  });

  test('a company saved before branding existed still loads', async () => {
    await Tenant.collection.insertOne({ _id: 'old', companyName: 'Old Co', createdAt: new Date() });
    const res = await getTenant('old');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.tenant.branding, { primaryColor: null });
  });
});

describe('updating a company', () => {
  before(() => createCompany('editme', 'Edit Me'));

  test('returns the saved values', async () => {
    const res = await update('editme', { companyName: '  Edited  ', branding: { primaryColor: '#aAbB01' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.tenant.companyName, 'Edited');
    assert.equal(res.body.tenant.branding.primaryColor, '#aAbB01');
    assert.deepEqual((await getTenant('editme')).body, res.body);
  });

  test('changes only the fields that were sent', async () => {
    await update('editme', { companyName: 'Before', branding: { primaryColor: EMERALD } });

    const named = await update('editme', { companyName: 'After' });
    assert.equal(named.body.tenant.branding.primaryColor, EMERALD);

    const coloured = await update('editme', { branding: { primaryColor: CYAN } });
    assert.equal(coloured.body.tenant.companyName, 'After');
  });

  test('cannot change the subdomain, plan or anything else', async () => {
    const res = await update('editme', {
      companyName: 'Still Me',
      id: 'freshmart',
      _id: 'freshmart',
      subdomain: 'freshmart',
      plan: 'pro',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.tenant.subdomain, 'editme');
    const saved = await Tenant.findById('editme');
    assert.equal(saved.companyName, 'Still Me');
    assert.equal(saved.plan, 'free');
  });

  const badBodies = {
    'a colour name': { branding: { primaryColor: 'red' } },
    'a short colour': { branding: { primaryColor: '#abc' } },
    'a colour with transparency': { branding: { primaryColor: '#10B98180' } },
    'a colour without #': { branding: { primaryColor: '10B981' } },
    'letters that are not hex': { branding: { primaryColor: '#GGGGGG' } },
    // The colour goes into the page's CSS, so nothing may follow it.
    'CSS after the colour': { branding: { primaryColor: '#10B981;}body{display:none' } },
    'a line break after the colour': { branding: { primaryColor: '#10B981\n' } },
    'a colour that is not text': { branding: { primaryColor: { $ne: null } } },
    'branding without a colour': { branding: {} },
    'empty branding': { branding: null },
    'a blank name': { companyName: '   ' },
    'a name that is not text': { companyName: 42 },
    'a good name with a bad colour': { companyName: 'Half', branding: { primaryColor: 'red' } },
    'nothing to change': {},
    'no body': undefined,
  };
  for (const [name, body] of Object.entries(badBodies)) {
    test(`refuses ${name} and saves nothing`, async () => {
      const original = await getTenant('editme');
      const res = await update('editme', body);
      assert.equal(res.status, 400);
      assert.equal(res.body.error, res.body.message);
      assert.deepEqual(await getTenant('editme'), original);
    });
  }
});

describe('public company details', () => {
  // The login page loads these before anyone signs in.
  const PUBLIC_FIELDS = ['branding', 'companyName', 'createdAt', 'id', 'subdomain'];
  const assertPublic = (body, tenant) => {
    assert.deepEqual(Object.keys(tenant).sort(), PUBLIC_FIELDS);
    assert.ok(!JSON.stringify(body).includes('@'), 'an email address is exposed');
  };

  test('leave out the owner when read or updated', async () => {
    const read = await getTenant('freshmart');
    assertPublic(read.body, read.body.tenant);
    const updated = await update('freshmart', { companyName: 'FreshMart' });
    assertPublic(updated.body, updated.body.tenant);
  });

  test('leave out the owner in the development list', async () => {
    const res = await api.call('GET', '/tenants', { tenant: 'freshmart' });
    assert.equal(res.status, 200);
    assert.ok(res.body.tenants.length >= 2);
    for (const tenant of res.body.tenants) assertPublic(res.body, tenant);
  });

  test('the customer list is hidden in production', async (t) => {
    const original = process.env.NODE_ENV;
    t.after(() => {
      if (original === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = original;
    });
    process.env.NODE_ENV = 'production';
    const res = await api.call('GET', '/tenants', { tenant: 'freshmart' });
    assert.equal(res.status, 404);
    assert.equal(res.body.tenants, undefined);
  });
});

describe('registering a company without a password', () => {
  const register = (changes) =>
    api.call('POST', '/tenants/register', {
      body: {
        companyName: 'Corner Shop',
        subdomain: 'corner',
        fullName: 'Corner Owner',
        email: 'owner@corner.example',
        ...changes,
      },
    });

  test('creates the company and its owner', async () => {
    const res = await register({ subdomain: ' Corner ' });
    assert.equal(res.status, 201);
    assert.equal(res.body.tenant.subdomain, 'corner');
    assert.equal((await getTenant('corner')).body.tenant.companyName, 'Corner Shop');
    assert.equal((await User.findOne({ tenantId: 'corner' })).role, 'owner');
  });

  test('cannot take over a company that exists', async () => {
    const original = await getTenant('freshmart');
    const res = await register({ subdomain: 'freshmart', companyName: 'Fake' });
    assert.equal(res.status, 409);
    assert.deepEqual(await getTenant('freshmart'), original);
    assert.equal((await User.find({ tenantId: 'freshmart' })).length, 1);
  });

  const refused = {
    'a reserved subdomain': [{ subdomain: 'api' }, 409],
    'an invalid subdomain': [{ subdomain: '-corner' }, 400],
    'an invalid email': [{ subdomain: 'new', email: 'owner' }, 400],
    'a missing name': [{ subdomain: 'new', fullName: '' }, 400],
  };
  for (const [name, [changes, status]] of Object.entries(refused)) {
    test(`refuses ${name}`, async () => {
      assert.equal((await register(changes)).status, status);
    });
  }
});
