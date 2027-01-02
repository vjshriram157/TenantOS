const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');

let api;
const users = {};

const call = (tenant, role, method, path, body) =>
  api.call(method, path, { tenant, token: users[tenant]?.[role]?.token, body });
const usage = (tenant, role = 'owner') => call(tenant, role, 'GET', '/tenants/me/usage');

async function expectUsage(tenant, expected) {
  const res = await usage(tenant);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { usage: expected });
}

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

after(() => api.close());

describe('who can see usage', () => {
  for (const role of ['admin', 'member']) {
    test(`${role} is refused`, async () => {
      const res = await usage('freshmart', role);
      assert.equal(res.status, 403);
      assert.equal(res.body.usage, undefined);
    });
  }

  test('a visitor is refused', async () => {
    assert.equal((await usage('freshmart', 'nobody')).status, 401);
  });

  test('the owner of another company is refused', async () => {
    const token = users.speedauto.owner.token;
    const res = await api.call('GET', '/tenants/me/usage', { tenant: 'freshmart', token });
    assert.equal(res.status, 403);
  });
});

describe('the counts', () => {
  test('a new company has its people and no work yet', async () => {
    await expectUsage('freshmart', { users: 3, projects: 0, tasks: 0 });
  });

  test('follow what the company adds and removes, and never another company', async () => {
    const { project } = (await call('freshmart', 'owner', 'POST', '/projects', { name: 'Stock' })).body;
    for (const title of ['Order', 'Deliver']) {
      const res = await call('freshmart', 'member', 'POST', '/tasks', {
        projectId: project._id,
        title,
      });
      assert.equal(res.status, 201);
    }
    const extra = await addUser('freshmart', 'member', 'extra');
    await expectUsage('freshmart', { users: 4, projects: 1, tasks: 2 });
    await expectUsage('speedauto', { users: 3, projects: 0, tasks: 0 });

    assert.equal((await call('freshmart', 'owner', 'DELETE', `/users/${extra.id}`)).status, 200);
    // Deleting a project deletes its tasks too.
    assert.equal(
      (await call('freshmart', 'owner', 'DELETE', `/projects/${project._id}`)).status,
      200
    );
    await expectUsage('freshmart', { users: 3, projects: 0, tasks: 0 });
  });

  test('an invite counts only once it is accepted', async () => {
    const { token } = (
      await call('speedauto', 'owner', 'POST', '/invites', { email: 'new@speedauto.example' })
    ).body;
    await expectUsage('speedauto', { users: 3, projects: 0, tasks: 0 });

    const body = { token, fullName: 'Joiner', password: 'long enough' };
    assert.equal((await call('speedauto', null, 'POST', '/invites/accept', body)).status, 201);
    await expectUsage('speedauto', { users: 4, projects: 0, tasks: 0 });
  });
});
