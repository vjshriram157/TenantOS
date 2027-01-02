
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { startApi, addUser } = require('../test-support/api');
const Tenant = require('../src/models/Tenant');
const Project = require('../src/modules/projects/project.model');
const Task = require('../src/modules/tasks/task.model');
const User = require('../src/models/User');

let api;
let owner;
const tenantId = 'project-controller-tests';

const request = (method, path, body) =>
  api.call(method, path, {
    tenant: tenantId,
    token: owner.token,
    body,
  });

before(async () => {
  api = await startApi();

  await Tenant.create({
    _id: tenantId,
    companyName: 'Project Controller Tests Ltd',
  });

  owner = await addUser(tenantId, 'owner');
});

after(async () => {
  await Task.deleteMany({ tenantId });
  await Project.deleteMany({ tenantId });
  await User.deleteMany({ tenantId });
  await Tenant.deleteOne({ _id: tenantId });

  if (api) await api.close();
});

describe('Project controller', () => {
  test('creates a project successfully', async () => {
    const res = await request('POST', '/projects', {
      name: 'Website Development',
      description: 'Company website project',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.project.name, 'Website Development');
    assert.equal(res.body.project.description, 'Company website project');
    assert.equal(res.body.project.tenantId, tenantId);
    assert.equal(res.body.project.status, 'active');
  });

  test('trims project name and description', async () => {
    const res = await request('POST', '/projects', {
      name: '  Trimmed Project  ',
      description: '  Project description  ',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.project.name, 'Trimmed Project');
    assert.equal(res.body.project.description, 'Project description');
  });

  test('rejects a project name shorter than two characters', async () => {
    const res = await request('POST', '/projects', { name: 'A' });
    assert.equal(res.status, 400);
  });

  test('rejects a missing project name', async () => {
    const res = await request('POST', '/projects', {
      description: 'No project name',
    });
    assert.equal(res.status, 400);
  });

  test('rejects a project name exceeding 100 characters', async () => {
    const res = await request('POST', '/projects', {
      name: 'A'.repeat(101),
    });
    assert.equal(res.status, 400);
  });

  test('rejects a project description exceeding 1000 characters', async () => {
    const res = await request('POST', '/projects', {
      name: 'Long Description Project',
      description: 'A'.repeat(1001),
    });
    assert.equal(res.status, 400);
  });

  test('rejects an invalid project status', async () => {
    const res = await request('POST', '/projects', {
      name: 'Invalid Status Project',
      status: 'pending',
    });
    assert.equal(res.status, 400);
  });

  test('rejects null project status', async () => {
    const res = await request('POST', '/projects', {
      name: 'Null Status Project',
      status: null,
    });
    assert.equal(res.status, 400);
  });

  test('gets a project by valid ID', async () => {
    const created = await request('POST', '/projects', {
      name: 'Get Project Test',
    });

    const id = created.body.project._id;
    const res = await request('GET', `/projects/${id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.project._id, id);
  });

  test('rejects an invalid project ID', async () => {
    const res = await request('GET', '/projects/invalid-id');
    assert.equal(res.status, 400);
  });

  test('returns 404 when project does not exist', async () => {
    const missingId = '507f1f77bcf86cd799439011';
    const res = await request('GET', `/projects/${missingId}`);
    assert.equal(res.status, 404);
  });

  test('updates project name, description and status', async () => {
    const created = await request('POST', '/projects', {
      name: 'Original Project',
    });

    const id = created.body.project._id;

    const res = await request('PUT', `/projects/${id}`, {
      name: 'Updated Project',
      description: 'Updated description',
      status: 'completed',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.project.name, 'Updated Project');
    assert.equal(res.body.project.description, 'Updated description');
    assert.equal(res.body.project.status, 'completed');
  });

  test('rejects an invalid project ID during update', async () => {
    const res = await request('PUT', '/projects/invalid-id', {
      name: 'Updated Project',
    });
    assert.equal(res.status, 400);
  });

  test('rejects an invalid project name during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Validation Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { name: 'A' }
    );

    assert.equal(res.status, 400);
  });

  test('rejects a non-string project name during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Name Type Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { name: 123 }
    );

    assert.equal(res.status, 400);
  });

  test('rejects a project name exceeding 100 characters during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Long Name Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { name: 'A'.repeat(101) }
    );

    assert.equal(res.status, 400);
  });

  test('rejects a description exceeding 1000 characters during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Long Description Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { description: 'A'.repeat(1001) }
    );

    assert.equal(res.status, 400);
  });

  test('rejects an invalid status during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Status Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { status: 'pending' }
    );

    assert.equal(res.status, 400);
  });

  test('rejects null status during update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Update Null Status Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      { status: null }
    );

    assert.equal(res.status, 400);
  });

  test('rejects an empty project update', async () => {
    const created = await request('POST', '/projects', {
      name: 'Empty Update Project',
    });

    const res = await request(
      'PUT',
      `/projects/${created.body.project._id}`,
      {}
    );

    assert.equal(res.status, 400);
  });

  test('returns 404 when updating a missing project', async () => {
    const missingId = '507f1f77bcf86cd799439011';

    const res = await request('PUT', `/projects/${missingId}`, {
      name: 'Missing Project',
    });

    assert.equal(res.status, 404);
  });

  test('lists projects belonging to the tenant', async () => {
    const res = await request('GET', '/projects');

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.projects));
    assert.equal(res.body.count, res.body.projects.length);
  });

  test('deletes a project successfully', async () => {
    const created = await request('POST', '/projects', {
      name: 'Delete Project Test',
    });

    const id = created.body.project._id;
    const res = await request('DELETE', `/projects/${id}`);

    assert.equal(res.status, 200);
    assert.match(res.body.message, /deleted successfully/i);

    const saved = await Project.findById(id);
    assert.equal(saved, null);
  });

  test('deleting a project also deletes its tasks', async () => {
    const created = await request('POST', '/projects', {
      name: 'Project With Tasks',
    });

    const projectId = created.body.project._id;

    await Task.create({
      tenantId,
      projectId,
      title: 'Task to be deleted',
      createdBy: owner.id,
    });

    const res = await request('DELETE', `/projects/${projectId}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.deletedTasks, 1);

    const remainingTasks = await Task.find({
      tenantId,
      projectId,
    });

    assert.equal(remainingTasks.length, 0);
  });

  test('rejects an invalid project ID during deletion', async () => {
    const res = await request('DELETE', '/projects/invalid-id');
    assert.equal(res.status, 400);
  });

  test('returns 404 when deleting a missing project', async () => {
    const missingId = '507f1f77bcf86cd799439011';
    const res = await request('DELETE', `/projects/${missingId}`);
    assert.equal(res.status, 404);
  });
});
