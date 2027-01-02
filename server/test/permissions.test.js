const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Project = require('../src/modules/projects/project.model');
const Task = require('../src/modules/tasks/task.model');

let api;
const alpha = {};
const beta = {};

async function createCompany(company, tenantId) {
  await Tenant.create({ _id: tenantId, companyName: `${tenantId} Ltd` });
  company.id = tenantId;
  for (const role of ['owner', 'admin', 'member']) company[role] = await addUser(tenantId, role);
  company.otherMember = await addUser(tenantId, 'member', 'other');
  company.project = await addProject(company);
  company.task = await addTask(company);
}

const addProject = (company) =>
  Project.create({ tenantId: company.id, name: `${company.id} plan`, createdBy: company.owner.id });

const addTask = (company, fields) =>
  Task.create({
    tenantId: company.id,
    projectId: company.project._id,
    title: `${company.id} task`,
    createdBy: company.owner.id,
    ...fields,
  });

// Sends a request to a company as one of its own users, unless told otherwise.
const as = (company, role, method, path, body, target = company) =>
  api.call(method, path, { tenant: target.id, token: company[role].token, body });

before(async () => {
  api = await startApi();
  await createCompany(alpha, 'alpha');
  await createCompany(beta, 'beta');
});

after(() => api.close());

// Mid Review: a token from Tenant A can never read or change Tenant B's data.
describe("one company cannot reach another's data", () => {
  // Everything that belongs to Beta, to prove that nothing changed.
  const snapshot = async () =>
    JSON.stringify(
      await Promise.all([
        Tenant.find({ _id: 'beta' }).lean(),
        ...[User, Project, Task].map((model) => model.find({ tenantId: 'beta' }).lean()),
      ]),
    );

  const requests = () => [
    ['GET', '/auth/me'],
    ['PATCH', '/tenants/me', { companyName: 'Hacked' }],
    ['POST', '/invites', { email: 'spy@alpha.example' }],
    ['GET', '/projects'],
    ['POST', '/projects', { name: 'Hacked' }],
    ['GET', `/projects/${beta.project.id}`],
    ['PUT', `/projects/${beta.project.id}`, { name: 'Hacked' }],
    ['DELETE', `/projects/${beta.project.id}`],
    ['GET', '/tasks'],
    ['POST', '/tasks', { projectId: beta.project.id, title: 'Hacked' }],
    ['GET', `/tasks/${beta.task.id}`],
    ['PUT', `/tasks/${beta.task.id}`, { title: 'Hacked' }],
    ['DELETE', `/tasks/${beta.task.id}`],
  ];

  for (const role of ['owner', 'admin', 'member']) {
    test(`an Alpha ${role}'s token is refused everywhere in Beta`, async () => {
      const original = await snapshot();
      for (const [method, path, body] of requests()) {
        const res = await as(alpha, role, method, path, body, beta);
        assert.equal(res.status, 403, `${method} ${path}`);
        assert.equal(res.body.message, 'You do not have access to this tenant.');
      }
      assert.equal(await snapshot(), original);
    });
  }

  test("Beta's ids do not work inside Alpha", async () => {
    const original = await snapshot();
    const attempts = requests().filter(
      ([, path, body]) => path.includes(beta.project.id) || path.includes(beta.task.id) || body?.projectId,
    );
    assert.equal(attempts.length, 7);
    for (const [method, path, body] of attempts) {
      const res = await as(alpha, 'owner', method, path, body);
      assert.equal(res.status, 404, `${method} ${path}`);
      assert.ok(!JSON.stringify(res.body).includes('beta'));
    }
    assert.equal(await snapshot(), original);
  });

  test("lists hold only the company's own records", async () => {
    const projects = await as(alpha, 'owner', 'GET', '/projects');
    assert.deepEqual(projects.body.projects.map((p) => p.name), ['alpha plan']);

    const tasks = await as(alpha, 'owner', 'GET', '/tasks');
    assert.deepEqual(tasks.body.tasks.map((t) => t.title), ['alpha task']);

    const filtered = await as(alpha, 'owner', 'GET', `/tasks?projectId=${beta.project.id}`);
    assert.equal(filtered.body.count, 0);
  });

  test("a task cannot be linked to Beta's project or people", async () => {
    const own = { projectId: alpha.project.id, title: 'Mixed' };
    const assigned = { ...own, assignedTo: beta.member.id };
    assert.equal((await as(alpha, 'owner', 'POST', '/tasks', assigned)).status, 404);

    const path = `/tasks/${alpha.task.id}`;
    for (const body of [{ projectId: beta.project.id }, { assignedTo: beta.member.id }]) {
      assert.equal((await as(alpha, 'owner', 'PUT', path, body)).status, 404);
    }
  });

  test('a tenantId in the body is ignored', async () => {
    const original = await snapshot();
    const body = { name: 'Stays in Alpha', tenantId: 'beta' };
    const res = await as(alpha, 'owner', 'POST', '/projects', body);
    assert.equal(res.body.project.tenantId, 'alpha');
    await as(alpha, 'owner', 'PUT', `/projects/${res.body.project._id}`, body);
    assert.equal((await Project.findById(res.body.project._id)).tenantId, 'alpha');
    assert.equal(await snapshot(), original);
    await Project.deleteOne({ _id: res.body.project._id });
  });

  test('nothing private is served without a token', async () => {
    for (const [method, path, body] of requests()) {
      const res = await api.call(method, path, { tenant: 'beta', body });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
  });
});

describe('roles', () => {
  // What each role gets back: [owner, admin, member].
  const rules = [
    ['view projects', 'GET', () => '/projects', undefined, [200, 200, 200]],
    ['view one project', 'GET', () => `/projects/${alpha.project.id}`, undefined, [200, 200, 200]],
    ['create a project', 'POST', () => '/projects', { name: 'New' }, [201, 201, 403]],
    ['edit a project', 'PUT', async () => `/projects/${(await addProject(alpha)).id}`, { name: 'Edited' }, [200, 200, 403]],
    ['delete a project', 'DELETE', async () => `/projects/${(await addProject(alpha)).id}`, undefined, [200, 200, 403]],
    ['delete a task', 'DELETE', async () => `/tasks/${(await addTask(alpha)).id}`, undefined, [200, 200, 403]],
    ['change the branding', 'PATCH', () => '/tenants/me', { branding: { primaryColor: '#10B981' } }, [200, 200, 403]],
    ['invite a member', 'POST', () => '/invites', { email: 'new@alpha.example', role: 'member' }, [201, 201, 403]],
    ['invite an admin', 'POST', () => '/invites', { email: 'new@alpha.example', role: 'admin' }, [201, 403, 403]],
    ['invite an owner', 'POST', () => '/invites', { email: 'new@alpha.example', role: 'owner' }, [400, 400, 403]],
  ];
  for (const [name, method, getPath, body, expected] of rules) {
    test(`${name}: owner ${expected[0]}, admin ${expected[1]}, member ${expected[2]}`, async () => {
      const actual = [];
      for (const role of ['owner', 'admin', 'member']) {
        actual.push((await as(alpha, role, method, await getPath(), body)).status);
      }
      assert.deepEqual(actual, expected);
    });
  }

  test('a role change applies at once, whatever the token says', async () => {
    const admin = await addUser('alpha', 'admin', 'demoted');
    const create = () =>
      api.call('POST', '/projects', { tenant: 'alpha', token: admin.token, body: { name: 'New' } });
    assert.equal((await create()).status, 201);
    await User.updateOne({ _id: admin.id }, { role: 'member' });
    assert.equal((await create()).status, 403);
  });
});

describe('members and tasks', () => {
  test('a member sees only tasks they created or were given', async () => {
    const given = await addTask(alpha, { title: 'Given', assignedTo: alpha.member.id });
    const created = await addTask(alpha, { title: 'Created', createdBy: alpha.member.id });
    const hidden = await addTask(alpha, { title: 'Hidden', assignedTo: alpha.otherMember.id });

    const list = await as(alpha, 'member', 'GET', '/tasks');
    assert.deepEqual(list.body.tasks.map((t) => t.title).sort(), ['Created', 'Given']);

    for (const [task, status] of [[given, 200], [created, 200], [hidden, 404]]) {
      assert.equal((await as(alpha, 'member', 'GET', `/tasks/${task.id}`)).status, status);
    }
    const update = await as(alpha, 'member', 'PUT', `/tasks/${hidden.id}`, { status: 'completed' });
    assert.equal(update.status, 404);
    assert.equal((await Task.findById(hidden.id)).status, 'todo');
  });

  test('a member can change the status of their task and nothing else', async () => {
    const task = await addTask(alpha, { assignedTo: alpha.member.id });
    const path = `/tasks/${task.id}`;

    const done = await as(alpha, 'member', 'PUT', path, { status: 'completed' });
    assert.equal(done.status, 200);
    assert.equal(done.body.task.status, 'completed');

    const mixed = await as(alpha, 'member', 'PUT', path, { status: 'todo', title: 'Renamed' });
    assert.equal(mixed.status, 403);
    const saved = await Task.findById(task.id);
    assert.equal(saved.status, 'completed');
    assert.equal(saved.title, 'alpha task');
  });
});

describe('invites', () => {
  const invite = async (email, role = 'member') =>
    (await as(alpha, 'owner', 'POST', '/invites', { email, role })).body.token;
  const accept = (tenant, token) =>
    api.call('POST', '/invites/accept', {
      tenant,
      body: { token, fullName: 'New Person', password: 'long enough', role: 'owner' },
    });

  test('give the role that was invited, and work only once', async () => {
    const token = await invite('joiner@alpha.example', 'admin');
    const res = await accept('alpha', token);
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'admin');
    assert.equal(res.body.user.tenantId, 'alpha');
    assert.equal((await accept('alpha', token)).status, 400);
  });

  test('do not work in another company', async () => {
    const token = await invite('wanderer@alpha.example');
    assert.equal((await accept('beta', token)).status, 400);
    assert.equal(await User.findOne({ tenantId: 'beta', email: 'wanderer@alpha.example' }), null);
    // The failed attempt must not use the invite up.
    assert.equal((await accept('alpha', token)).status, 201);
  });

  test('stop working after they expire', async (t) => {
    const token = await invite('late@alpha.example');
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 8 * 24 * 60 * 60 * 1000 });
    assert.equal((await accept('alpha', token)).status, 400);
  });
});
