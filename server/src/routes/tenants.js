const express = require('express');
const { RESERVED_SUBDOMAINS } = require('../config/subdomains');
const { listTenants, findTenantById, createTenant } = require('../data/tenantStore');
const { signupLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const REQUIRED_FIELDS = ['companyName', 'subdomain', 'fullName', 'email'];
const SUBDOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Leaves out owner contact details, since these routes have no auth yet.
function toPublicTenant({ id, companyName, subdomain, createdAt }) {
  return { id, companyName, subdomain, createdAt };
}

router.post('/register', signupLimiter, async (req, res) => {
  const details = {};
  for (const field of REQUIRED_FIELDS) {
    const value = req.body?.[field];
    details[field] = typeof value === 'string' ? value.trim() : '';
  }
  details.subdomain = details.subdomain.toLowerCase();

  const missing = REQUIRED_FIELDS.filter((field) => !details[field]);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!SUBDOMAIN_PATTERN.test(details.subdomain)) {
    return res.status(400).json({
      error: 'Subdomain may only use letters, numbers and hyphens, and cannot start or end with a hyphen.',
    });
  }
  if (!EMAIL_PATTERN.test(details.email)) {
    return res.status(400).json({ error: 'Email is not valid.' });
  }

  const tenant = RESERVED_SUBDOMAINS.has(details.subdomain) ? null : await createTenant(details);
  if (!tenant) {
    return res.status(409).json({ error: `Subdomain "${details.subdomain}" is not available.` });
  }
  return res.status(201).json({ tenant });
});

router.get('/me', async (req, res) => {
  const tenant = await findTenantById(req.tenantId);
  if (!tenant) return res.status(404).json({ error: 'Tenant not found.' });
  return res.json({ tenant: toPublicTenant(tenant) });
});

// Local development only: production must not reveal the customer list.
router.get('/', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found.' });
  }
  const tenants = await listTenants();
  return res.json({ tenants: tenants.map(toPublicTenant) });
});

module.exports = router;
