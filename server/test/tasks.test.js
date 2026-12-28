const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const Project = require('../src/modules/projects/project.model');
const Task = require('../src/modules/tasks/task.model');

let api;
let owner;
let project;

const tenantId = 'task-filter-test';

async function createTask(title, status, priority, createdAt) {
  return Task.create({
    tenantId,
    projectId: project._id,
    title,
    status,
    priority,
    createdBy: owner.id,
    createdAt,
  });
}

before(async () => {
  api = await startApi();

  await Tenant.create({
    _id: tenantId,
    companyName: 'Task Filter Test Ltd',
  });

  owner = await addUser(tenantId, 'owner');

  project = await Project.create({
    tenantId,
    name: 'Task Filter Test Project',
    createdBy: owner.id,
  });

  await createTask(
    'Todo Low Task',
    'todo',
    'low',
    new Date('2026-01-01T10:00:00Z')
  );

  await createTask(
    'Progress High Task',
    'in-progress',
    'high',
    new Date('2026-01-02T10:00:00Z')
  );

  await createTask(
    'Completed Medium Task',
    'completed',
    'medium',
    new Date('2026-01-03T10:00:00Z')
  );

  await createTask(
    'Todo High Task',
    'todo',
    'high',
    new Date('2026-01-04T10:00:00Z')
  );
});

after(async () => {
  await api.close();
});

describe('Task query filters and sorting', () => {
  test('should filter tasks by status', async () => {
    const response = await api.call(
      'GET',
      '/tasks?status=todo',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 2);

    assert.ok(
      response.body.tasks.every((task) => task.status === 'todo')
    );
  });

  test('should filter tasks by priority', async () => {
    const response = await api.call(
      'GET',
      '/tasks?priority=high',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 2);

    assert.ok(
      response.body.tasks.every((task) => task.priority === 'high')
    );
  });

  test('should support combined status and priority filters', async () => {
    const response = await api.call(
      'GET',
      '/tasks?status=todo&priority=high',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.tasks[0].title, 'Todo High Task');
  });

  test('should support projectId filter', async () => {
    const response = await api.call(
      'GET',
      `/tasks?projectId=${project._id}`,
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 4);
  });

  test('should sort tasks newest first by default', async () => {
    const response = await api.call(
      'GET',
      '/tasks',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.sort, 'newest');

    assert.equal(response.body.tasks[0].title, 'Todo High Task');
  });

  test('should sort tasks oldest first', async () => {
    const response = await api.call(
      'GET',
      '/tasks?sort=oldest',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.sort, 'oldest');

    assert.equal(response.body.tasks[0].title, 'Todo Low Task');
  });

  test('should reject invalid status', async () => {
    const response = await api.call(
      'GET',
      '/tasks?status=invalid',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });

  test('should reject invalid priority', async () => {
    const response = await api.call(
      'GET',
      '/tasks?priority=urgent',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });

  test('should reject invalid sort option', async () => {
    const response = await api.call(
      'GET',
      '/tasks?sort=random',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });

  test('should reject unsupported query parameters', async () => {
    const response = await api.call(
      'GET',
      '/tasks?unknown=value',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });
});