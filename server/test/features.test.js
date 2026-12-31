const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');

const ALL_ON = { teamInvites: true, customBranding: true };
const GREEN = { branding: { primaryColor: '#10B981' } };

let api;
let count = 0;
const users = {};

const call = (tenant, role, method, path, body) =>
  api.call(method, path, { tenant, token: users[tenant]?.[role]?.token, body });
const setFeatures = (tenant, body, role = 'owner') =>
  call(tenant, role, 'PATCH', '/tenants/me/features', body);
const readFeatures = async (tenant) =>
  (await call(tenant, null, 'GET', '/tenants/me')).body.tenant.features;
const invite = (tenant, role = 'owner') =>
  call(tenant, role, 'POST', '/invites', { email: `person${++count}@${tenant}.example` });
const accept = (tenant, token) =>
  call(tenant, null, 'POST', '/invites/accept', { token, fullName: 'Joiner', password: 'long enough' });

before(async () => {
  api = await startApi();
  for (const tenant of ['freshmart', 'speedauto']) {
    await Tenant.create({ _id: tenant, companyName: tenant });
    users[tenant] = {};
    for (const role of ['owner', 'admin', 'member']) {
      users[tenant][role] = await addUser(tenant, role);
    }
  }
});

beforeEach(async () => {
  for (const tenant of ['freshmart', 'speedauto']) {
    assert.equal((await setFeatures(tenant, ALL_ON)).status, 200);
  }
});

after(() => api.close());

describe('switching features', () => {
  test('a new company has every feature on', async () => {
    await Tenant.create({ _id: 'newco', companyName: 'New Co' });
    assert.deepEqual(await readFeatures('newco'), ALL_ON);
  });

  test('a company saved before features existed has every feature on', async () => {
    await Tenant.collection.insertOne({ _id: 'old', companyName: 'Old Co', createdAt: new Date() });
    assert.deepEqual(await readFeatures('old'), ALL_ON);
  });

  test('changes only the feature that was sent, and saves it', async () => {
    const res = await setFeatures('freshmart', { teamInvites: false });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.tenant.features, { teamInvites: false, customBranding: true });
    await setFeatures('freshmart', { customBranding: false });
    assert.deepEqual(await readFeatures('freshmart'), { teamInvites: false, customBranding: false });
  });

  for (const role of ['admin', 'member']) {
    test(`${role} cannot switch features`, async () => {
      assert.equal((await setFeatures('freshmart', { teamInvites: false }, role)).status, 403);
      assert.deepEqual(await readFeatures('freshmart'), ALL_ON);
    });
  }

  test('a visitor cannot switch features', async () => {
    assert.equal((await setFeatures('freshmart', { teamInvites: false }, 'nobody')).status, 401);
    assert.deepEqual(await readFeatures('freshmart'), ALL_ON);
  });

  const badBodies = {
    'an unknown feature': { payments: true },
    'a name every object has': { constructor: true },
    'a path into the record': { 'teamInvites.x': true },
    'text instead of true or false': { teamInvites: 'false' },
    'an empty value': { teamInvites: null },
    'one good and one bad value': { teamInvites: false, customBranding: 0 },
    'nothing to change': {},
    'a list': [false],
    'no body': undefined,
  };
  for (const [name, body] of Object.entries(badBodies)) {
    test(`refuses ${name} and saves nothing`, async () => {
      assert.equal((await setFeatures('freshmart', body)).status, 400);
      assert.deepEqual(await readFeatures('freshmart'), ALL_ON);
    });
  }
});

describe('one company never affects another', () => {
  test("an owner cannot switch another company's features", async () => {
    const res = await api.call('PATCH', '/tenants/me/features', {
      tenant: 'speedauto',
      token: users.freshmart.owner.token,
      body: { teamInvites: false },
    });
    assert.equal(res.status, 403);
    assert.deepEqual(await readFeatures('speedauto'), ALL_ON);
  });

  test('turning everything off in one leaves the other working', async () => {
    await setFeatures('freshmart', { teamInvites: false, customBranding: false });
    assert.deepEqual(await readFeatures('speedauto'), ALL_ON);

    const { status, body } = await invite('speedauto');
    assert.equal(status, 201);
    assert.equal((await accept('speedauto', body.token)).status, 201);
    assert.equal((await call('speedauto', 'owner', 'PATCH', '/tenants/me', GREEN)).status, 200);
  });
});

describe('team invites off', () => {
  test('nobody can invite, and they are told why', async () => {
    await setFeatures('freshmart', { teamInvites: false });
    for (const role of ['owner', 'admin']) {
      const res = await invite('freshmart', role);
      assert.equal(res.status, 403);
      assert.equal(res.body.message, 'Team invites: turned off for this workspace.');
    }
  });

  test('a link already sent stops working, then works once invites are back on', async () => {
    const { token } = (await invite('freshmart')).body;
    await setFeatures('freshmart', { teamInvites: false });
    assert.equal((await accept('freshmart', token)).status, 403);
    await setFeatures('freshmart', { teamInvites: true });
    assert.equal((await accept('freshmart', token)).status, 201);
  });

  test('waiting invites can still be seen and cancelled', async () => {
    await invite('freshmart');
    await setFeatures('freshmart', { teamInvites: false });
    const list = await call('freshmart', 'admin', 'GET', '/invites');
    assert.equal(list.status, 200);
    const { id } = list.body.invites.at(-1);
    assert.equal((await call('freshmart', 'admin', 'DELETE', `/invites/${id}`)).status, 200);
  });
});

describe('custom branding off', () => {
  test('the colour is kept and cannot be changed', async () => {
    await call('freshmart', 'owner', 'PATCH', '/tenants/me', GREEN);
    await setFeatures('freshmart', { customBranding: false });

    const body = { companyName: 'Renamed', branding: { primaryColor: '#E11D48' } };
    for (const role of ['owner', 'admin']) {
      assert.equal((await call('freshmart', role, 'PATCH', '/tenants/me', body)).status, 403);
    }
    const { tenant } = (await call('freshmart', null, 'GET', '/tenants/me')).body;
    assert.deepEqual([tenant.companyName, tenant.branding], ['freshmart', GREEN.branding]);
  });

  test('the company name can still be changed', async () => {
    await setFeatures('freshmart', { customBranding: false });
    const res = await call('freshmart', 'owner', 'PATCH', '/tenants/me', { companyName: 'FreshMart' });
    assert.equal(res.status, 200);
    assert.equal(res.body.tenant.companyName, 'FreshMart');
  });
});
