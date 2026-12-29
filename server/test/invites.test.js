const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Invite = require('../src/models/Invite');

let api;
let alpha;
let beta;

async function createCompany(id) {
  await Tenant.create({ _id: id, companyName: `${id} Ltd` });
  const company = { id };
  for (const role of ['owner', 'admin', 'member']) company[role] = await addUser(id, role);
  return company;
}

// Sends a request to a company as one of its own users, unless told otherwise.
const as = (company, who, method, path, body, target = company) =>
  api.call(method, path, { tenant: target.id, token: company[who].token, body });

// Invites someone through the API, and returns the invite's id and token.
async function invite(company, email, role = 'member') {
  const res = await as(company, 'owner', 'POST', '/invites', { email, role });
  assert.equal(res.status, 201);
  const saved = await Invite.findOne({ tenantId: company.id, email });
  return { id: saved.id, token: res.body.token, hash: saved.token };
}

const expire = (id) => Invite.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) });
const markAccepted = (id) => Invite.updateOne({ _id: id }, { acceptedAt: new Date() });

const accept = (company, token) =>
  api.call('POST', '/invites/accept', {
    tenant: company.id,
    body: { token, fullName: 'New Person', password: 'long-enough-password' },
  });

const snapshot = async () => JSON.stringify(await Invite.find({}).lean());

before(async () => {
  api = await startApi();
});

// Every test starts with two fresh companies and no invites.
beforeEach(async () => {
  await Invite.deleteMany({});
  await User.deleteMany({});
  await Tenant.deleteMany({});
  alpha = await createCompany('alpha');
  beta = await createCompany('beta');
});

after(() => api.close());

test('the owner and admins list pending invites of their own tenant only', async () => {
  const first = await invite(alpha, 'first@alpha.example');
  const second = await invite(alpha, 'second@alpha.example', 'admin');
  const expired = await invite(alpha, 'expired@alpha.example');
  const accepted = await invite(alpha, 'accepted@alpha.example');
  await invite(beta, 'other@beta.example');
  await expire(expired.id);
  await markAccepted(accepted.id);

  for (const who of ['owner', 'admin']) {
    const res = await as(alpha, who, 'GET', '/invites');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.invites.map(({ id, email, role }) => ({ id, email, role })).sort((a, b) =>
        a.email.localeCompare(b.email),
      ),
      [
        { id: first.id, email: 'first@alpha.example', role: 'member' },
        { id: second.id, email: 'second@alpha.example', role: 'admin' },
      ],
    );
    for (const item of res.body.invites) {
      assert.deepEqual(Object.keys(item), ['id', 'email', 'role', 'expiresAt']);
      assert.ok(Date.parse(item.expiresAt) > Date.now());
    }
    const sent = JSON.stringify(res.body);
    for (const secret of [first.token, first.hash, second.token, second.hash]) {
      assert.ok(!sent.includes(secret));
    }
  }
});

test('a cancelled invite is gone and its token no longer works', async () => {
  for (const who of ['owner', 'admin']) {
    const pending = await invite(alpha, `${who}-invitee@alpha.example`);

    const res = await as(alpha, who, 'DELETE', `/invites/${pending.id}`);
    assert.equal(res.status, 200);
    assert.equal(await Invite.findById(pending.id), null);
    assert.equal((await accept(alpha, pending.token)).status, 400);
    assert.equal((await as(alpha, who, 'DELETE', `/invites/${pending.id}`)).status, 404);
  }
});

test('members and visitors cannot list or cancel invites', async () => {
  const pending = await invite(alpha, 'new@alpha.example');
  const original = await snapshot();

  for (const [method, path] of [['GET', '/invites'], ['DELETE', `/invites/${pending.id}`]]) {
    assert.equal((await as(alpha, 'member', method, path)).status, 403);
    assert.equal((await api.call(method, path, { tenant: alpha.id })).status, 401);
  }
  assert.equal(await snapshot(), original);
});

test('a user from another tenant gets 403', async () => {
  const pending = await invite(alpha, 'new@alpha.example');
  const original = await snapshot();

  for (const who of ['owner', 'admin']) {
    for (const [method, path] of [['GET', '/invites'], ['DELETE', `/invites/${pending.id}`]]) {
      const res = await as(beta, who, method, path, undefined, alpha);
      assert.equal(res.status, 403);
      assert.equal(res.body.invites, undefined);
    }
  }
  assert.equal(await snapshot(), original);
});

test('another tenant\'s invite cannot be cancelled by its id', async () => {
  const pending = await invite(alpha, 'new@alpha.example');
  const original = await snapshot();

  const res = await as(beta, 'owner', 'DELETE', `/invites/${pending.id}`);
  assert.equal(res.status, 404);
  assert.equal(await snapshot(), original);
});

test('accepted, expired and unknown invites are not found, and bad ids are refused', async () => {
  const expired = await invite(alpha, 'expired@alpha.example');
  const accepted = await invite(alpha, 'accepted@alpha.example');
  await expire(expired.id);
  await markAccepted(accepted.id);
  const original = await snapshot();

  for (const id of [expired.id, accepted.id, String(new mongoose.Types.ObjectId())]) {
    assert.equal((await as(alpha, 'owner', 'DELETE', `/invites/${id}`)).status, 404);
  }
  assert.equal((await as(alpha, 'owner', 'DELETE', '/invites/not-an-id')).status, 400);
  assert.equal(await snapshot(), original);
});
