const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mongoose = require('mongoose');
const app = require('../src/index');
const { notFound, errorHandler } = require('../src/middleware/errorHandler');

const SECRET = 'mongodb://admin:hunter2@db.internal';

const Sample = mongoose.model(
  'ErrorHandlerSample',
  new mongoose.Schema({ name: { type: String, required: [true, 'Name is required.'] } }),
);

// A small app whose routes fail in ways the real ones only do by accident.
function createFailingApp() {
  const failing = express();
  failing.get('/throws', () => {
    throw new Error(SECRET);
  });
  failing.get('/rejects', async () => {
    throw new Error(SECRET);
  });
  failing.get('/server-status', () => {
    throw Object.assign(new Error(SECRET), { status: 503, expose: true });
  });
  failing.get('/hidden-client-error', () => {
    throw Object.assign(new Error(SECRET), { status: 400 });
  });
  failing.get('/validation', () => new Sample({}).validate());
  failing.get('/cast', () => {
    throw new mongoose.Error.CastError('string', { $ne: null }, 'name');
  });
  failing.get('/half-sent', (req, res) => {
    res.write('partial');
    throw new Error(SECRET);
  });
  failing.get('/items/:id', (req, res) => res.json({ id: req.params.id }));
  failing.use(notFound);
  failing.use(errorHandler);
  return failing;
}

const servers = [];
let realUrl;
let failingUrl;

async function listen(target) {
  const server = await new Promise((resolve) => {
    const started = target.listen(0, '127.0.0.1', () => resolve(started));
  });
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  realUrl = await listen(app);
  failingUrl = await listen(createFailingApp());
});

after(() => servers.forEach((server) => server.close()));

// Every error has the same shape: JSON with the text in both error and message.
async function assertError(res, status, message) {
  assert.equal(res.status, status);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.equal(body.error, body.message);
  if (message instanceof RegExp) assert.match(body.message, message);
  else assert.equal(body.message, message);
}

const post = (body) =>
  fetch(`${realUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': 'acme' },
    body,
  });

describe('the real app', () => {
  test('answers an unknown API route with 404', async () => {
    const res = await fetch(`${realUrl}/api/nope`, { headers: { 'X-Tenant-ID': 'acme' } });
    await assertError(res, 404, 'Cannot GET /api/nope');
  });

  test('answers an unknown path outside the API with 404', async () => {
    await assertError(await fetch(`${realUrl}/nope`), 404, 'Cannot GET /nope');
  });

  test('leaves the query string out of a 404, as it may hold a token', async () => {
    await assertError(await fetch(`${realUrl}/nope?token=abc123`), 404, 'Cannot GET /nope');
  });

  test('answers the wrong method with 404', async () => {
    const res = await fetch(`${realUrl}/api/health`, { method: 'DELETE' });
    // The resolver lets the public path through, so this reaches notFound.
    await assertError(res, 404, 'Cannot DELETE /api/health');
  });

  test('answers broken JSON with 400', async () => {
    await assertError(await post('{"email": '), 400, 'Request body is not valid JSON.');
  });

  test('answers an oversized body with 413', async () => {
    const res = await post(JSON.stringify({ email: 'a'.repeat(200 * 1024) }));
    await assertError(res, 413, /too large/);
  });
});

describe('client errors', () => {
  test('a failed Mongoose validation is a 400 that names the problem', async () => {
    await assertError(await fetch(`${failingUrl}/validation`), 400, /Name is required\./);
  });

  test('a value of the wrong type is a 400 that names the field', async () => {
    await assertError(await fetch(`${failingUrl}/cast`), 400, 'Invalid value for "name".');
  });

  test('a badly encoded URL is a 400', async () => {
    await assertError(await fetch(`${failingUrl}/items/%zz`), 400, 'The URL is not valid.');
  });
});

describe('server errors', () => {
  // These are logged on purpose, so capture the log instead of printing it.
  for (const path of ['/throws', '/rejects', '/server-status', '/hidden-client-error']) {
    test(`${path} hides the details but logs them`, async (t) => {
      const log = t.mock.method(console, 'error', () => {});
      const res = await fetch(`${failingUrl}${path}`);
      const text = await res.clone().text();
      assert.ok(!text.includes('hunter2'), 'the response leaks internal details');
      await assertError(res, 500, 'Something went wrong. Please try again.');
      assert.equal(log.mock.callCount(), 1);
      assert.equal(log.mock.calls[0].arguments[0].message, SECRET);
    });
  }

  test('a response that has already started is cut off, not completed', async (t) => {
    t.mock.method(console, 'error', () => {});
    await assert.rejects(async () => {
      const res = await fetch(`${failingUrl}/half-sent`);
      await res.text();
    });
  });

  test('the server keeps working after an error', async () => {
    const res = await fetch(`${failingUrl}/items/7`);
    assert.deepEqual(await res.json(), { id: '7' });
  });
});
