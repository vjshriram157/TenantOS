const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const Project = require('../src/modules/projects/project.model');
const Task = require('../src/modules/tasks/task.model');

let api;
let owner;
let member;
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

async function createApiTask(body = {}) {
  return api.call('POST', '/tasks', {
    tenant: tenantId,
    token: owner.token,
    body: {
      projectId: String(project._id),
      title: 'API Created Task',
      ...body,
    },
  });
}

before(async () => {
  api = await startApi();

  await Tenant.create({
    _id: tenantId,
    companyName: 'Task Filter Test Ltd',
  });

  owner = await addUser(tenantId, 'owner');
  member = await addUser(tenantId, 'member');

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
    assert.ok(response.body.tasks.every((task) => task.status === 'todo'));
  });

  test('should filter tasks by priority', async () => {
    const response = await api.call(
      'GET',
      '/tasks?priority=high',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 2);
    assert.ok(response.body.tasks.every((task) => task.priority === 'high'));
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

describe('Task creation', () => {
  test('should create a task successfully', async () => {
    const response = await createApiTask({
      title: 'New API Task',
      description: 'Testing task creation',
      priority: 'high',
      assignedTo: member.id,
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.task.title, 'New API Task');
    assert.equal(response.body.task.priority, 'high');
    assert.equal(String(response.body.task.assignedTo), member.id);
  });

  test('should reject missing projectId', async () => {
    const response = await api.call('POST', '/tasks', {
      tenant: tenantId,
      token: owner.token,
      body: { title: 'Valid Task' },
    });

    assert.equal(response.status, 400);
  });

  test('should reject invalid projectId', async () => {
    const response = await createApiTask({ projectId: 'invalid-id' });

    assert.equal(response.status, 400);
  });

  test('should reject a short task title', async () => {
    const response = await createApiTask({ title: 'A' });

    assert.equal(response.status, 400);
  });

  test('should reject a project outside the workspace', async () => {
    const response = await createApiTask({
      projectId: new mongoose.Types.ObjectId().toString(),
    });

    assert.equal(response.status, 404);
  });

  test('should reject an invalid assignedTo ID', async () => {
    const response = await createApiTask({ assignedTo: 'invalid-id' });

    assert.equal(response.status, 400);
  });

  test('should reject an unknown assigned user', async () => {
    const response = await createApiTask({
      assignedTo: new mongoose.Types.ObjectId().toString(),
    });

    assert.equal(response.status, 404);
  });

  test('should reject invalid task status', async () => {
    const response = await createApiTask({ status: 'invalid' });

    assert.equal(response.status, 400);
  });
});

describe('Member task access', () => {
  test('should allow a member to view a task assigned to them', async () => {
    const task = await createTask(
      'Assigned Member Task',
      'todo',
      'medium',
      new Date()
    );

    await Task.findByIdAndUpdate(task._id, { assignedTo: member.id });

    const response = await api.call(
      'GET',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: member.token }
    );

    assert.equal(response.status, 200);
    assert.equal(String(response.body.task._id), String(task._id));
  });

  test('should allow a member to view a task created by them', async () => {
    const task = await Task.create({
      tenantId,
      projectId: project._id,
      title: 'Created By Member Task',
      status: 'todo',
      priority: 'medium',
      createdBy: member.id,
    });

    const response = await api.call(
      'GET',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: member.token }
    );

    assert.equal(response.status, 200);
    assert.equal(String(response.body.task._id), String(task._id));
  });

  test('should not allow a member to view another member task', async () => {
    const otherMember = await addUser(tenantId, 'member', 'other-member');

    const task = await Task.create({
      tenantId,
      projectId: project._id,
      title: 'Other Member Task',
      status: 'todo',
      priority: 'medium',
      assignedTo: otherMember.id,
      createdBy: owner.id,
    });

    const response = await api.call(
      'GET',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: member.token }
    );

    assert.equal(response.status, 404);
  });

  test('should allow a member to update the status of their assigned task', async () => {
    const task = await createTask(
      'Member Status Update Task',
      'todo',
      'medium',
      new Date()
    );

    await Task.findByIdAndUpdate(task._id, { assignedTo: member.id });

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: member.token,
        body: { status: 'in-progress' },
      }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.task.status, 'in-progress');
  });
});

describe('Get task by ID', () => {
  test('should get an existing task', async () => {
    const task = await Task.findOne({ tenantId });

    const response = await api.call(
      'GET',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);
    assert.equal(String(response.body.task._id), String(task._id));
  });

  test('should reject an invalid task ID', async () => {
    const response = await api.call(
      'GET',
      '/tasks/invalid-id',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });

  test('should return 404 for a missing task', async () => {
    const missingId = new mongoose.Types.ObjectId();

    const response = await api.call(
      'GET',
      `/tasks/${missingId}`,
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 404);
  });
});

describe('Task updates', () => {
  test('should update a task successfully', async () => {
    const task = await createTask(
      'Task To Update',
      'todo',
      'low',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: {
          title: 'Updated Task',
          priority: 'high',
        },
      }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.task.title, 'Updated Task');
    assert.equal(response.body.task.priority, 'high');
  });

  test('should reject an invalid task ID', async () => {
    const response = await api.call(
      'PUT',
      '/tasks/invalid-id',
      {
        tenant: tenantId,
        token: owner.token,
        body: { title: 'Updated Task' },
      }
    );

    assert.equal(response.status, 400);
  });

  test('should return 404 when updating a missing task', async () => {
    const missingId = new mongoose.Types.ObjectId();

    const response = await api.call(
      'PUT',
      `/tasks/${missingId}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { title: 'Updated Task' },
      }
    );

    assert.equal(response.status, 404);
  });

  test('should reject a short updated title', async () => {
    const task = await createTask(
      'Task Title Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { title: 'A' },
      }
    );

    assert.equal(response.status, 400);
  });

  test('should reject an invalid project ID during update', async () => {
    const task = await createTask(
      'Project Update Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { projectId: 'invalid-id' },
      }
    );

    assert.equal(response.status, 400);
  });

  test('should reject a project outside the workspace during update', async () => {
    const task = await createTask(
      'Project Workspace Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: {
          projectId: new mongoose.Types.ObjectId().toString(),
        },
      }
    );

    assert.equal(response.status, 404);
  });

  test('should reject an invalid assignedTo ID during update', async () => {
    const task = await createTask(
      'Assignment Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { assignedTo: 'invalid-id' },
      }
    );

    assert.equal(response.status, 400);
  });

  test('should allow clearing task assignment', async () => {
    const task = await createTask(
      'Clear Assignment Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { assignedTo: null },
      }
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.task.assignedTo, null);
  });

  test('should reject an empty update', async () => {
    const task = await createTask(
      'Empty Update Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: {},
      }
    );

    assert.equal(response.status, 400);
  });

  test('should reject invalid status during update', async () => {
    const task = await createTask(
      'Invalid Status Update Test',
      'todo',
      'medium',
      new Date()
    );

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: owner.token,
        body: { status: 'invalid' },
      }
    );

    assert.equal(response.status, 400);
  });

  test('should prevent members from updating task title', async () => {
    const task = await createTask(
      'Member Update Restriction',
      'todo',
      'medium',
      new Date()
    );

    await Task.findByIdAndUpdate(task._id, {
      assignedTo: member.id,
    });

    const response = await api.call(
      'PUT',
      `/tasks/${task._id}`,
      {
        tenant: tenantId,
        token: member.token,
        body: { title: 'Member Changed Title' },
      }
    );

    assert.equal(response.status, 403);
  });
});

describe('Task deletion', () => {
  test('should delete a task successfully', async () => {
    const task = await createTask(
      'Task To Delete',
      'todo',
      'low',
      new Date()
    );

    const response = await api.call(
      'DELETE',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 200);

    const deletedTask = await Task.findById(task._id);
    assert.equal(deletedTask, null);
  });

  test('should reject an invalid task ID', async () => {
    const response = await api.call(
      'DELETE',
      '/tasks/invalid-id',
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 400);
  });

  test('should return 404 when deleting a missing task', async () => {
    const missingId = new mongoose.Types.ObjectId();

    const response = await api.call(
      'DELETE',
      `/tasks/${missingId}`,
      { tenant: tenantId, token: owner.token }
    );

    assert.equal(response.status, 404);
  });

  test('should prevent members from deleting tasks', async () => {
    const task = await createTask(
      'Member Delete Restriction',
      'todo',
      'low',
      new Date()
    );

    const response = await api.call(
      'DELETE',
      `/tasks/${task._id}`,
      { tenant: tenantId, token: member.token }
    );

    assert.equal(response.status, 403);
  });
});