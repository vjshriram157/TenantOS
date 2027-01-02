const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { startApi, addUser } = require('../test-support/api');
const User = require('../src/models/User');

const PASSWORD = 'correct horse battery';

let api;
let signup;

const register = (changes) =>
  api.call('POST', '/auth/register', {
    body: {
      companyName: 'Alpha Ltd',
      subdomain: 'alpha',
      fullName: 'Alpha Owner',
      email: 'owner@shared.example',
      password: PASSWORD,
      ...changes,
    },
  });

const login = (tenant, email, password) =>
  api.call('POST', '/auth/login', { tenant, body: { email, password } });

const me = (tenant, token) => api.call('GET', '/auth/me', { tenant, token });

before(async () => {
  api = await startApi();
  signup = await register();
});

after(() => api.close());

describe('signup', () => {
  test('creates the company and signs its owner in', async () => {
    assert.equal(signup.status, 201);
    assert.equal(signup.body.tenant.subdomain, 'alpha');
    assert.equal(signup.body.user.role, 'owner');

    const res = await me('alpha', signup.body.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'owner@shared.example');
  });

  test('stores a hash, never the password', async () => {
    const user = await User.findOne({ tenantId: 'alpha', email: 'owner@shared.example' });
    assert.match(user.passwordHash, /^\$2[aby]\$12\$/);
    assert.ok(!JSON.stringify(user).includes(PASSWORD));
  });

  test('never sends the password or its hash back', () => {
    const text = JSON.stringify(signup.body);
    assert.ok(!text.includes(PASSWORD));
    assert.ok(!text.includes('passwordHash'));
  });

  test('ignores a role sent by the client', async () => {
    const res = await register({ subdomain: 'rolecheck', role: 'admin', tenantId: 'alpha' });
    assert.equal(res.body.user.role, 'owner');
    assert.equal(res.body.user.tenantId, 'rolecheck');
  });

  const refused = {
    'a subdomain that is taken': [{ subdomain: 'ALPHA' }, 409],
    'a subdomain reserved for the platform': [{ subdomain: 'www' }, 409],
    'a subdomain with invalid characters': [{ subdomain: 'al.pha' }, 400],
    'an invalid email': [{ subdomain: 'new', email: 'owner' }, 400],
    'a missing company name': [{ subdomain: 'new', companyName: ' ' }, 400],
    'a short password': [{ subdomain: 'new', password: '1234567' }, 400],
    'a password longer than bcrypt reads': [{ subdomain: 'new', password: 'a'.repeat(73) }, 400],
    'a password that is not text': [{ subdomain: 'new', password: { $ne: null } }, 400],
  };
  for (const [name, [changes, status]] of Object.entries(refused)) {
    test(`refuses ${name}`, async () => {
      const res = await register(changes);
      assert.equal(res.status, status);
      assert.equal(res.body.token, undefined);
    });
  }
});

describe('login', () => {
  before(() => register({ subdomain: 'beta', password: 'a different password' }));

  test('works with the right password, whatever the case of the email', async () => {
    const res = await login('alpha', ' Owner@Shared.example ', PASSWORD);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.tenantId, 'alpha');
    assert.ok(!JSON.stringify(res.body).includes('passwordHash'));
    assert.equal((await me('alpha', res.body.token)).status, 200);
  });

  test('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await login('alpha', 'owner@shared.example', 'wrong password');
    const unknown = await login('alpha', 'nobody@shared.example', PASSWORD);
    assert.equal(wrong.status, 401);
    assert.deepEqual(unknown, wrong);
  });

  test("one company's password does not open another with the same email", async () => {
    assert.equal((await login('beta', 'owner@shared.example', PASSWORD)).status, 401);
  });

  test('refuses an account that has no password', async () => {
    await addUser('alpha', 'member', 'nopassword');
    // The value behind DUMMY_HASH, which must never let anyone in.
    const res = await login('alpha', 'nopassword@alpha.example', 'no-such-account');
    assert.equal(res.status, 401);
  });

  test('refuses database operators in place of text', async () => {
    assert.equal((await login('alpha', { $gt: '' }, PASSWORD)).status, 400);
    assert.equal((await login('alpha', 'owner@shared.example', { $gt: '' })).status, 400);
  });

  test('needs a company', async () => {
    assert.equal((await login(undefined, 'owner@shared.example', PASSWORD)).status, 400);
  });
});

describe('tokens', () => {
  const claims = () => ({ tenantId: 'alpha', role: 'owner', sub: signup.body.user.id });

  test('last one day', () => {
    const { iat, exp } = jwt.decode(signup.body.token);
    assert.equal(exp - iat, 24 * 60 * 60);
  });

  test('a token with these claims works when it is signed correctly', async () => {
    // Shows that the refusals below are caused by the change made to each token.
    assert.equal((await me('alpha', jwt.sign(claims(), process.env.JWT_SECRET))).status, 200);
  });

  const badTokens = {
    'no token': () => undefined,
    'a token that is not a JWT': () => 'abc',
    'a token signed with another secret': () => jwt.sign(claims(), 'another-secret'),
    'an unsigned token': () => jwt.sign(claims(), null, { algorithm: 'none' }),
    'an expired token': () => jwt.sign(claims(), process.env.JWT_SECRET, { expiresIn: -1 }),
    'a token with edited contents': () => {
      const [header, , signature] = signup.body.token.split('.');
      const edited = Buffer.from(JSON.stringify({ ...claims(), tenantId: 'beta' }));
      return [header, edited.toString('base64url'), signature].join('.');
    },
  };
  for (const [name, makeToken] of Object.entries(badTokens)) {
    test(`${name} is refused`, async () => {
      // "beta" for the edited token, so only the signature can stop it.
      const tenant = name.includes('edited') ? 'beta' : 'alpha';
      assert.equal((await me(tenant, makeToken())).status, 401);
    });
  }

  test('stop working as soon as the user is removed', async () => {
    const { id, token } = await addUser('alpha', 'member', 'leaver');
    assert.equal((await me('alpha', token)).status, 200);
    await User.deleteOne({ _id: id });
    assert.equal((await me('alpha', token)).status, 401);
  });
});
