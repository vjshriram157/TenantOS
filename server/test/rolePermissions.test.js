const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApi, addUser } = require('../test-support/api');
const { ROLE_PERMISSIONS, getPermissions } = require('../src/config/permissions');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Project = require('../src/modules/projects/project.model');
const Task = require('../src/modules/tasks/task.model');
const { hashPassword } = require('../src/utils/auth');

const TENANT = 'permco';
const PASSWORD = 'long enough';
const ROLES = ['owner', 'admin', 'member'];

// Written out in full, so that a change to the config has to be made here too.
const MEMBER = [
  'projects:view',
  'tasks:create',
  'tasks:update-status',
  'tasks:view',
  'users:view',
];
const ADMIN = [
  ...MEMBER,
  'branding:update',
  'invites:cancel',
  'invites:create',
  'invites:view',
  'projects:create',
  'projects:delete',
  'projects:update',
  'tasks:delete',
  'tasks:update',
  'tasks:view-all',
  'users:remove',
];
const EXPECTED = {
  owner: [
    ...ADMIN,
    'features:update',
    'invites:create-admin',
    'usage:view',
    'users:change-role',
    'users:remove-admin',
  ],
  admin: ADMIN,
  member: MEMBER,
};

let api;
let project;
const users = {};
let count = 0;

const call = (role, method, path, body) =>
  api.call(method, path, { tenant: TENANT, token: users[role].token, body });
const newEmail = () => `person${++count}@permco.example`;
const newUser = async (role) => (await addUser(TENANT, role, `extra${++count}`)).id;
const newProject = async () =>
  (await Project.create({ tenantId: TENANT, name: 'Plan', createdBy: users.owner.id })).id;
const newTask = async (fields) =>
  (
    await Task.create({
      tenantId: TENANT,
      projectId: project,
      title: 'Work',
      createdBy: users.owner.id,
      ...fields,
    })
  ).id;

function assertPermissions(res, role) {
  assert.equal(res.body.user.role, role);
  assert.ok(Array.isArray(res.body.permissions));
  assert.deepEqual([...res.body.permissions].sort(), [...EXPECTED[role]].sort());
}

before(async () => {
  api = await startApi();
  await Tenant.create({ _id: TENANT, companyName: 'Perm Co' });
  for (const role of ROLES) users[role] = await addUser(TENANT, role);
  project = await newProject();
});

after(() => api.close());

describe('auth responses hold the permissions of the role', () => {
  for (const role of ROLES) {
    test(`GET /auth/me as ${role}`, async () => {
      const res = await call(role, 'GET', '/auth/me');
      assert.equal(res.status, 200);
      assertPermissions(res, role);
    });

    test(`POST /auth/login as ${role}`, async () => {
      const email = newEmail();
      const passwordHash = await hashPassword(PASSWORD);
      await User.create({ tenantId: TENANT, fullName: 'Login', email, passwordHash, role });
      const body = { email, password: PASSWORD };
      const res = await api.call('POST', '/auth/login', { tenant: TENANT, body });
      assert.equal(res.status, 200);
      assertPermissions(res, role);
    });
  }

  test('POST /auth/register makes an owner', async () => {
    const res = await api.call('POST', '/auth/register', {
      body: {
        companyName: 'New Co',
        subdomain: 'newpermco',
        fullName: 'New Owner',
        email: 'owner@newpermco.example',
        password: PASSWORD,
      },
    });
    assert.equal(res.status, 201);
    assertPermissions(res, 'owner');
  });

  for (const role of ['admin', 'member']) {
    test(`POST /invites/accept as ${role}`, async () => {
      const invite = await call('owner', 'POST', '/invites', { email: newEmail(), role });
      const body = { token: invite.body.token, fullName: 'Joiner', password: PASSWORD };
      const res = await api.call('POST', '/invites/accept', { tenant: TENANT, body });
      assert.equal(res.status, 201);
      assertPermissions(res, role);
    });
  }

  test('a role change shows up at once in GET /auth/me', async () => {
    const { id, token } = await addUser(TENANT, 'admin', 'demoted');
    await User.updateOne({ _id: id }, { role: 'member' });
    assertPermissions(await api.call('GET', '/auth/me', { tenant: TENANT, token }), 'member');
  });
});

test('an unknown role gets no permissions', () => {
  for (const role of [undefined, 'guest', 'constructor']) {
    assert.deepEqual(getPermissions(role), []);
  }
});

test('changing a returned list does not change the config', () => {
  getPermissions('member').push('projects:delete');
  assert.ok(!getPermissions('member').includes('projects:delete'));
});

// Every permission, with a real request that needs it. Each request must work
// for the roles that have the permission and be refused for the others.
describe('permissions match what the routes allow', () => {
  const requests = {
    'projects:view': () => ['GET', `/projects/${project}`],
    'projects:create': () => ['POST', '/projects', { name: 'New' }],
    'projects:update': () => ['PUT', `/projects/${project}`, { name: 'Edited' }],
    'projects:delete': async () => ['DELETE', `/projects/${await newProject()}`],
    'tasks:view': async (role) => [
      'GET',
      `/tasks/${await newTask({ assignedTo: users[role].id })}`,
    ],
    'tasks:view-all': async () => ['GET', `/tasks/${await newTask()}`],
    'tasks:create': () => ['POST', '/tasks', { projectId: project, title: 'New' }],
    'tasks:update-status': async (role) => [
      'PUT',
      `/tasks/${await newTask({ assignedTo: users[role].id })}`,
      { status: 'completed' },
    ],
    'tasks:update': async (role) => [
      'PUT',
      `/tasks/${await newTask({ assignedTo: users[role].id })}`,
      { title: 'Renamed' },
    ],
    'tasks:delete': async (role) => [
      'DELETE',
      `/tasks/${await newTask({ createdBy: users[role].id })}`,
    ],
    'branding:update': () => ['PATCH', '/tenants/me', { branding: { primaryColor: '#10B981' } }],
    'features:update': () => ['PATCH', '/tenants/me/features', { teamInvites: true }],
    'invites:view': () => ['GET', '/invites'],
    'invites:create': () => ['POST', '/invites', { email: newEmail(), role: 'member' }],
    'invites:create-admin': () => ['POST', '/invites', { email: newEmail(), role: 'admin' }],
    'invites:cancel': async () => {
      const email = newEmail();
      await call('owner', 'POST', '/invites', { email });
      const { body } = await call('owner', 'GET', '/invites');
      return ['DELETE', `/invites/${body.invites.find((invite) => invite.email === email).id}`];
    },
    'usage:view': () => ['GET', '/tenants/me/usage'],
    'users:view': () => ['GET', '/users'],
    'users:change-role': async () => [
      'PATCH',
      `/users/${await newUser('member')}/role`,
      { role: 'admin' },
    ],
    'users:remove': async () => ['DELETE', `/users/${await newUser('member')}`],
    'users:remove-admin': async () => ['DELETE', `/users/${await newUser('admin')}`],
  };

  // A member is told that someone else's task does not exist.
  const REFUSED = { 'tasks:view-all': 404 };

  test('every permission has a request below', () => {
    const all = new Set(Object.values(ROLE_PERMISSIONS).flat());
    assert.deepEqual(Object.keys(requests).sort(), [...all].sort());
  });

  for (const [permission, getRequest] of Object.entries(requests)) {
    test(permission, async () => {
      for (const role of ROLES) {
        const { permissions } = (await call(role, 'GET', '/auth/me')).body;
        const { status } = await call(role, ...(await getRequest(role)));
        if (permissions.includes(permission)) {
          assert.ok(status === 200 || status === 201, `${role} should be allowed, got ${status}`);
        } else {
          assert.equal(status, REFUSED[permission] ?? 403, `${role} should be refused`);
        }
      }
    });
  }
});
