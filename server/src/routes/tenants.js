const express = require('express');
const { RESERVED_SUBDOMAINS } = require('../config/subdomains');
const {
  listTenants,
  findTenantById,
  createTenant,
  updateTenant,
} = require('../data/tenantStore');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const REQUIRED_FIELDS = ['companyName', 'subdomain', 'fullName', 'email'];
const SUBDOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

// Leaves out owner contact details, since the GET routes do not require login.
function toPublicTenant({ id, companyName, subdomain, branding, createdAt }) {
  return { id, companyName, subdomain, branding, createdAt };
}

router.post('/register', async (req, res) => {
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

router.patch('/me', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  const { companyName, branding } = req.body ?? {};
  const changes = {};

  if (companyName !== undefined) {
    if (typeof companyName !== 'string' || !companyName.trim()) {
      return res.status(400).json({ error: 'companyName must be a non-empty string.' });
    }
    changes.companyName = companyName.trim();
  }
  if (branding !== undefined) {
    const primaryColor = branding?.primaryColor;
    if (typeof primaryColor !== 'string' || !HEX_COLOR_PATTERN.test(primaryColor)) {
      return res.status(400).json({
        error: 'branding.primaryColor must be a hex color such as #1a2b3c.',
      });
    }
    changes.branding = { primaryColor };
  }
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ error: 'Provide companyName or branding to update.' });
  }

  const tenant = await updateTenant(req.tenantId, changes);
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
