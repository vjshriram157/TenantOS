const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const tenantResolver = require('../src/middleware/tenantResolver');

let server;

before(async () => {
  const app = express();
  app.use('/api', tenantResolver);
  // Reports what the resolver decided, for any path it lets through.
  app.use('/api', (req, res) => res.json({ tenantId: req.tenantId ?? null }));
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
});

after(() => server.close());

// Uses node:http because fetch does not allow a custom Host header.
function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    http
      .get({ host: '127.0.0.1', port, path, headers, agent: false }, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
      })
      .on('error', reject);
  });
}

async function assertTenant(headers, tenantId) {
  const res = await get('/api/projects', headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.tenantId, tenantId);
}

async function assertNoTenant(path, headers) {
  const res = await get(path, headers);
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Tenant not specified/);
  assert.equal(res.body.error, res.body.message);
}

describe('X-Tenant-ID header', () => {
  test('sets the tenant', () => assertTenant({ 'X-Tenant-ID': 'acme' }, 'acme'));

  test('is trimmed', () => assertTenant({ 'X-Tenant-ID': '  acme  ' }, 'acme'));

  test('wins over the subdomain', () =>
    assertTenant({ 'X-Tenant-ID': 'abc', Host: 'acme.tenantos.com' }, 'abc'));

  test('falls back to the subdomain when blank', () =>
    assertTenant({ 'X-Tenant-ID': '   ', Host: 'acme.tenantos.com' }, 'acme'));
});

describe('Host subdomain', () => {
  const tenantHosts = {
    'acme.tenantos.com': 'acme',
    'ACME.TenantOS.com': 'acme',
    'acme.localhost:5000': 'acme',
    'acme.tenantos.co.in': 'acme',
    'acme.tenantos.onrender.com': 'acme',
  };
  for (const [host, tenantId] of Object.entries(tenantHosts)) {
    test(`${host} is tenant ${tenantId}`, () => assertTenant({ Host: host }, tenantId));
  }

  const otherHosts = [
    'localhost:5000',
    '127.0.0.1:5000',
    'tenantos.com',
    // Our own site on a shared domain, not a tenant.
    'tenantos.onrender.com',
    'tenantos.vercel.app',
    'tenantos.co.in',
    // Reserved for the platform.
    'www.tenantos.com',
    'api.tenantos.com',
    'app.tenantos.com',
  ];
  for (const host of otherHosts) {
    test(`${host} is not a tenant`, () => assertNoTenant('/api/projects', { Host: host }));
  }
});

describe('requests without a tenant', () => {
  const publicPaths = [
    '/api/health',
    '/api/tenants/register',
    '/api/auth/register',
    '/api/auth/login',
    // Express treats these as the same route, so the resolver must too.
    '/api/auth/login/',
    '/api/AUTH/Login',
  ];
  for (const path of publicPaths) {
    test(`${path} is allowed`, async () => {
      const res = await get(path);
      assert.equal(res.status, 200);
      assert.equal(res.body.tenantId, null);
    });
  }

  const protectedPaths = [
    '/api/tenants',
    '/api/tenants/me',
    '/api/auth/me',
    '/api/projects',
    '/api/tasks',
    '/api/auth/login/extra',
  ];
  for (const path of protectedPaths) {
    test(`${path} is rejected`, () => assertNoTenant(path));
  }
});

test('a public path still picks up the tenant when one is given', async () => {
  const res = await get('/api/auth/login', { 'X-Tenant-ID': 'acme' });
  assert.equal(res.body.tenantId, 'acme');
});
