const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

// Set before the app loads, so a developer's own .env cannot change the result.
process.env.CLIENT_URL = 'http://localhost:5173, https://tenantos.com/';
const app = require('../src/index');
const { getAllowedOrigins } = require('../src/config/cors');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const getHealth = (origin) =>
  fetch(`${baseUrl}/api/health`, { headers: origin ? { Origin: origin } : {} });

describe('allowed origins', () => {
  const origins = [
    'http://localhost:5173',
    'http://freshmart.localhost:5173',
    'http://my-shop-2.localhost:5173',
    'https://tenantos.com',
    'https://acme.tenantos.com',
  ];
  for (const origin of origins) {
    test(`${origin} is allowed`, async () => {
      const res = await getHealth(origin);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), origin);
      // Without this, a shared cache could serve one tenant's answer to another.
      assert.match(res.headers.get('vary') ?? '', /Origin/i);
    });
  }
});

describe('blocked origins', () => {
  const origins = {
    'another site': 'https://evil.com',
    'wrong port': 'http://freshmart.localhost:3000',
    'wrong scheme': 'http://acme.tenantos.com',
    'our domain as a prefix': 'https://tenantos.com.evil.com',
    'a tenant address as a prefix': 'https://acme.tenantos.com.evil.com',
    'our domain as a suffix': 'https://eviltenantos.com',
    'a dot matched as any character': 'https://acme.tenantosxcom',
    'more than one subdomain': 'https://a.b.tenantos.com',
    'an empty subdomain': 'https://.tenantos.com',
    'a null origin': 'null',
  };
  for (const [name, origin] of Object.entries(origins)) {
    test(`${name} (${origin})`, async () => {
      const res = await getHealth(origin);
      assert.equal(res.headers.get('access-control-allow-origin'), null);
    });
  }
});

test('a request without an Origin still works', async () => {
  const res = await getHealth();
  assert.equal(res.status, 200);
});

describe('preflight', () => {
  const preflight = (origin, method) =>
    fetch(`${baseUrl}/api/tenants/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': 'authorization,content-type,x-tenant-id',
      },
    });

  for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']) {
    test(`allows ${method} with the headers the client sends`, async () => {
      // No tenant is given: browsers never send X-Tenant-ID on a preflight.
      const origin = 'http://freshmart.localhost:5173';
      const res = await preflight(origin, method);
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('access-control-allow-origin'), origin);
      assert.ok(res.headers.get('access-control-allow-methods').split(',').includes(method));
      const headers = res.headers.get('access-control-allow-headers').toLowerCase().split(',');
      for (const name of ['authorization', 'content-type', 'x-tenant-id']) {
        assert.ok(headers.includes(name), `${name} is missing`);
      }
    });
  }

  test('does not allow another site', async () => {
    const res = await preflight('https://evil.com', 'PATCH');
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });
});

test('error responses can be read by the client too', async () => {
  const origin = 'http://freshmart.localhost:5173';
  const res = await fetch(`${baseUrl}/api/projects`, {
    headers: { Origin: origin, 'X-Tenant-ID': 'freshmart' },
  });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
});

describe('getAllowedOrigins', () => {
  const isAllowed = (clientUrl, origin) =>
    getAllowedOrigins(clientUrl).some((rule) =>
      rule instanceof RegExp ? rule.test(origin) : rule === origin,
    );

  test('ignores spaces, capitals and a trailing slash in CLIENT_URL', () => {
    assert.ok(isAllowed('  HTTPS://TenantOS.com/ ', 'https://tenantos.com'));
    assert.ok(isAllowed('  HTTPS://TenantOS.com/ ', 'https://acme.tenantos.com'));
  });

  test('allows nothing for an entry without a scheme', () => {
    assert.deepEqual(getAllowedOrigins('tenantos.com'), []);
    assert.deepEqual(getAllowedOrigins(''), []);
  });
});
