const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

// Set before the app loads. test-support/api.js is not used here because it
// raises the limits; "node --test" gives each file its own process.
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.LOGIN_RATE_LIMIT = '5';
process.env.SIGNUP_RATE_LIMIT = '3';

const app = require('../src/index');
const User = require('../src/models/User');
const { hashPassword } = require('../src/utils/auth');
const { useMemoryDb } = require('../test-support/memoryDb');

const PASSWORD = 'correct horse battery';

let server;
let baseUrl;

async function post(path, body, tenant) {
  const headers = { 'Content-Type': 'application/json' };
  if (tenant) headers['X-Tenant-ID'] = tenant;
  const res = await fetch(baseUrl + path, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: res.status, retryAfter: res.headers.get('retry-after'), body: await res.json() };
}

const login = (email, password) => post('/api/auth/login', { email, password }, 'alpha');

function assertLimited(res, message) {
  assert.equal(res.status, 429);
  assert.ok(Number(res.retryAfter) > 0, 'Retry-After is missing');
  assert.deepEqual(res.body, { error: message, message });
}

before(async () => {
  useMemoryDb();
  const passwordHash = await hashPassword(PASSWORD);
  for (const name of ['locked', 'other']) {
    await User.create({ tenantId: 'alpha', fullName: name, email: `${name}@alpha.example`, passwordHash });
  }
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

describe('login limit', () => {
  const message = 'Too many login attempts. Try again in 15 minutes.';

  test('the 6th wrong login is refused with Retry-After', async () => {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      assert.equal((await login('locked@alpha.example', 'wrong password')).status, 401);
    }
    assertLimited(await login('locked@alpha.example', 'wrong password'), message);
  });

  test("one email's lockout does not block another email", async () => {
    assertLimited(await login('locked@alpha.example', PASSWORD), message);
    assert.equal((await login('other@alpha.example', PASSWORD)).status, 200);
  });
});

describe('signup limit', () => {
  const signup = (path, subdomain) =>
    post(path, {
      companyName: 'Company',
      subdomain,
      fullName: 'Owner',
      email: 'owner@signup.example',
      password: PASSWORD,
    });

  test('is shared by both register routes', async () => {
    assert.equal((await signup('/api/auth/register', 'one')).status, 201);
    assert.equal((await signup('/api/tenants/register', 'two')).status, 201);
    assert.equal((await signup('/api/auth/register', 'three')).status, 201);

    const message = 'Too many signup attempts. Try again in an hour.';
    assertLimited(await signup('/api/tenants/register', 'four'), message);
    assertLimited(await signup('/api/auth/register', 'five'), message);
  });
});
