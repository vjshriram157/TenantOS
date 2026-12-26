// Starts the real app on a free port with an in-memory database.
const { randomBytes } = require('node:crypto');

// Set before the app loads, so tests never use the secret in a developer's .env.
process.env.JWT_SECRET = randomBytes(32).toString('hex');
// The tests sign up and log in far more often than a real visitor would.
// test/rateLimit.test.js covers the limits themselves.
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.SIGNUP_RATE_LIMIT = '1000';
process.env.INVITE_ACCEPT_RATE_LIMIT = '1000';

const app = require('../src/index');
const User = require('../src/models/User');
const { signToken } = require('../src/utils/auth');
const { useMemoryDb } = require('./memoryDb');

async function startApi() {
  useMemoryDb();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, '127.0.0.1', () => resolve(started));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  // Sends a request as a tenant and returns the status and JSON body.
  async function call(method, path, { tenant, token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (tenant) headers['X-Tenant-ID'] = tenant;
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  }

  return { call, close: () => server.close() };
}

// Adds a user directly, which is much faster than hashing a password each time.
async function addUser(tenantId, role, name = role) {
  const user = await User.create({
    tenantId,
    role,
    fullName: `${tenantId} ${name}`,
    email: `${name}@${tenantId}.example`,
  });
  return { id: String(user._id), token: signToken(user), user };
}

module.exports = { startApi, addUser };
