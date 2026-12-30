const express = require('express');
const bcrypt = require('bcryptjs');
const { getPermissions } = require('../config/permissions');
const { RESERVED_SUBDOMAINS } = require('../config/subdomains');
const { createTenant } = require('../data/tenantStore');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter, signupLimiter } = require('../middleware/rateLimit');
const {
  EMAIL_PATTERN,
  sendError,
  readStrings,
  checkPassword,
  hashPassword,
  signToken,
  toPublicUser,
} = require('../utils/auth');

const router = express.Router();

// Same rule as routes/tenants.js.
const SUBDOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

// Compared against when there is no account, so that a wrong email takes as
// long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 12);

// Creates the tenant and its owner. The tenant comes from the body, not the
// X-Tenant-ID header, because it does not exist yet.
router.post('/register', signupLimiter, async (req, res) => {
  const details = readStrings(req.body, ['companyName', 'subdomain', 'fullName', 'email']);
  details.subdomain = details.subdomain.toLowerCase();
  details.email = details.email.toLowerCase();

  const missing = Object.keys(details).filter((field) => !details[field]);
  if (missing.length > 0) {
    return sendError(res, 400, `Missing required fields: ${missing.join(', ')}`);
  }
  if (!SUBDOMAIN_PATTERN.test(details.subdomain)) {
    return sendError(
      res,
      400,
      'Subdomain may only use letters, numbers and hyphens, and cannot start or end with a hyphen.',
    );
  }
  if (!EMAIL_PATTERN.test(details.email)) return sendError(res, 400, 'Email is not valid.');

  const passwordProblem = checkPassword(req.body?.password);
  if (passwordProblem) return sendError(res, 400, passwordProblem);

  const passwordHash = await hashPassword(req.body.password);
  const tenant = RESERVED_SUBDOMAINS.has(details.subdomain)
    ? null
    : await createTenant({ ...details, passwordHash });
  if (!tenant) {
    return sendError(res, 409, `Subdomain "${details.subdomain}" is not available.`);
  }

  const user = await User.findOne({ tenantId: tenant.id, email: details.email });
  return res.status(201).json({
    token: signToken(user),
    user: toPublicUser(user),
    permissions: getPermissions(user.role),
    tenant,
  });
});

router.post('/login', loginLimiter, async (req, res) => {
  const tenantId = req.tenantId?.toLowerCase();
  if (!tenantId) return sendError(res, 400, 'Tenant not specified. Send an X-Tenant-ID header.');

  const email = readStrings(req.body, ['email']).email.toLowerCase();
  const password = req.body?.password;
  if (!email || typeof password !== 'string' || !password) {
    return sendError(res, 400, 'Email and password are required.');
  }

  const user = await User.findOne({ tenantId, email });
  const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user?.passwordHash || !matches) {
    return sendError(res, 401, 'Incorrect email or password.');
  }

  return res.json({
    token: signToken(user),
    user: toPublicUser(user),
    permissions: getPermissions(user.role),
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.user), permissions: getPermissions(req.user.role) });
});

module.exports = router;
