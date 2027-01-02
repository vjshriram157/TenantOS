const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Task = require('../src/modules/tasks/task.model');

let api;
let alpha;
let beta;

async function createCompany(id) {
  await Tenant.create({ _id: id, companyName: `${id} Ltd` });
  const company = { id };
  // Added lowest role first, so the list order cannot come from creation order.
  company.member = await addUser(id, 'member');
  company.admin = await addUser(id, 'admin');
  company.otherAdmin = await addUser(id, 'admin', 'other-admin');
  company.owner = await addUser(id, 'owner');
  return company;
}

// Sends a request to a company as one of its own users, unless told otherwise.
const as = (company, who, method, path, body, target = company) =>
  api.call(method, path, { tenant: target.id, token: company[who].token, body });

const rolePath = (user) => `/users/${user.id}/role`;

const snapshot = async (tenantId) => JSON.stringify(await User.find({ tenantId }).lean());

before(async () => {
  api = await startApi();
});

// Every test starts with two fresh companies.
beforeEach(async () => {
  await User.deleteMany({});
  await Tenant.deleteMany({});
  alpha = await createCompany('alpha');
  beta = await createCompany('beta');
});

after(() => api.close());

test('everyone can list their own team, owner first, without password hashes', async () => {
  await User.updateOne({ _id: alpha.member.id }, { passwordHash: 'secret-hash' });

  for (const who of ['owner', 'admin', 'member']) {
    const res = await as(alpha, who, 'GET', '/users');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.users.map((u) => u.role), ['owner', 'admin', 'admin', 'member']);
    assert.deepEqual(
      res.body.users.map((u) => u.id).sort(),
      [alpha.owner, alpha.admin, alpha.otherAdmin, alpha.member].map((u) => u.id).sort(),
    );
    for (const user of res.body.users) {
      assert.deepEqual(Object.keys(user), ['id', 'fullName', 'email', 'role', 'createdAt']);
    }
    assert.ok(!JSON.stringify(res.body).includes('secret-hash'));
  }
});

test('the owner can make a member an admin, and back again', async () => {
  for (const role of ['admin', 'member']) {
    const res = await as(alpha, 'owner', 'PATCH', rolePath(alpha.member), { role });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, role);
    assert.equal((await User.findById(alpha.member.id)).role, role);
  }
});

test('admins and members cannot change roles', async () => {
  const original = await snapshot('alpha');
  for (const who of ['admin', 'member']) {
    for (const target of [alpha.member, alpha.otherAdmin, alpha[who]]) {
      const res = await as(alpha, who, 'PATCH', rolePath(target), { role: 'admin' });
      assert.equal(res.status, 403);
    }
  }
  assert.equal(await snapshot('alpha'), original);
});

test('the owner cannot change their own role', async () => {
  const original = await snapshot('alpha');
  // An upper case id is the same user.
  for (const id of [alpha.owner.id, alpha.owner.id.toUpperCase()]) {
    const res = await as(alpha, 'owner', 'PATCH', `/users/${id}/role`, { role: 'member' });
    assert.equal(res.status, 403);
  }
  assert.equal(await snapshot('alpha'), original);
});

test('nobody can be made an owner, and other bad roles are refused', async () => {
  const original = await snapshot('alpha');
  for (const body of [{ role: 'owner' }, { role: 'boss' }, { role: ['admin'] }, {}, undefined]) {
    const res = await as(alpha, 'owner', 'PATCH', rolePath(alpha.member), body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal(await snapshot('alpha'), original);
});

test('the owner cannot be removed, and nobody can remove themselves', async () => {
  const original = await snapshot('alpha');
  const attempts = [
    ['owner', alpha.owner],
    ['admin', alpha.owner],
    ['admin', alpha.admin],
    ['member', alpha.owner],
    ['member', alpha.member],
  ];
  for (const [who, target] of attempts) {
    const res = await as(alpha, who, 'DELETE', `/users/${target.id}`);
    assert.equal(res.status, 403);
  }
  assert.equal(await snapshot('alpha'), original);
});

test('an admin cannot remove another admin, and a member cannot remove anyone', async () => {
  const original = await snapshot('alpha');
  assert.equal((await as(alpha, 'admin', 'DELETE', `/users/${alpha.otherAdmin.id}`)).status, 403);
  assert.equal((await as(alpha, 'member', 'DELETE', `/users/${alpha.admin.id}`)).status, 403);
  assert.equal(await snapshot('alpha'), original);
});

test('an admin can remove a member, whose token then stops working', async () => {
  const res = await as(alpha, 'admin', 'DELETE', `/users/${alpha.member.id}`);
  assert.equal(res.status, 200);
  assert.equal(await User.findById(alpha.member.id), null);
  assert.equal((await as(alpha, 'member', 'GET', '/users')).status, 401);
});

test("removing a member unassigns their tasks, but not another company's", async () => {
  await Task.deleteMany({});
  const createTask = (tenantId, assignee) =>
    Task.create({
      tenantId,
      projectId: new mongoose.Types.ObjectId(),
      title: 'A task',
      assignedTo: assignee.id,
      createdBy: assignee.id,
    });
  const assigneeOf = async (task) => String((await Task.findById(task._id)).assignedTo);

  const theirs = [
    await createTask('alpha', alpha.member),
    await createTask('alpha', alpha.member),
  ];
  const colleagues = await createTask('alpha', alpha.admin);
  const betas = await createTask('beta', beta.member);
  // The API would never assign this, but it shows the update stays in one company.
  const betasWithSameId = await createTask('beta', alpha.member);

  const res = await as(alpha, 'admin', 'DELETE', `/users/${alpha.member.id}`);
  assert.equal(res.status, 200);

  for (const task of theirs) assert.equal(await assigneeOf(task), 'null');
  assert.equal(await assigneeOf(colleagues), alpha.admin.id);
  assert.equal(await assigneeOf(betas), beta.member.id);
  assert.equal(await assigneeOf(betasWithSameId), alpha.member.id);
});

test('the owner can remove an admin', async () => {
  const res = await as(alpha, 'owner', 'DELETE', `/users/${alpha.admin.id}`);
  assert.equal(res.status, 200);
  assert.equal(await User.findById(alpha.admin.id), null);
});

test('a user from another company gets 403 and nothing changes', async () => {
  const original = await snapshot('beta');
  for (const who of ['owner', 'admin', 'member']) {
    for (const [method, path, body] of [
      ['GET', '/users'],
      ['PATCH', rolePath(beta.member), { role: 'admin' }],
      ['DELETE', `/users/${beta.member.id}`],
    ]) {
      const res = await as(alpha, who, method, path, body, beta);
      assert.equal(res.status, 403, `${who} ${method} ${path}`);
    }
  }
  assert.equal(await snapshot('beta'), original);
});

test("another company's user ids are not found", async () => {
  const original = await snapshot('beta');
  const patch = await as(alpha, 'owner', 'PATCH', rolePath(beta.member), { role: 'admin' });
  assert.equal(patch.status, 404);
  assert.equal((await as(alpha, 'owner', 'DELETE', `/users/${beta.member.id}`)).status, 404);
  assert.equal(await snapshot('beta'), original);
});

test('an invalid id is refused', async () => {
  const patch = await as(alpha, 'owner', 'PATCH', '/users/nope/role', { role: 'admin' });
  assert.equal(patch.status, 400);
  assert.equal((await as(alpha, 'owner', 'DELETE', '/users/nope')).status, 400);
});
