const express = require('express');
const { FEATURES } = require('../config/features');
const {
  listTenants,
  findTenantById,
  updateTenant,
} = require('../data/tenantStore');
const { getUsage } = require('../data/usage');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requireFeature } = require('../middleware/feature');
const { sendError } = require('../utils/auth');

const router = express.Router();

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

// Leaves out owner contact details, since the GET routes do not require login.
function toPublicTenant({ id, companyName, subdomain, branding, features, createdAt }) {
  return { id, companyName, subdomain, branding, features, createdAt };
}

// The company name can still be changed while custom branding is off.
const requireBranding = requireFeature('customBranding');
const checkBranding = (req, res, next) =>
  req.body?.branding === undefined ? next() : requireBranding(req, res, next);

router.get('/me', async (req, res) => {
  const tenant = await findTenantById(req.tenantId);

  if (!tenant) return sendError(res, 404, 'Tenant not found.');

  return res.json({ tenant: toPublicTenant(tenant) });
});

router.patch('/me', requireAuth, requireRole('owner', 'admin'), checkBranding, async (req, res) => {
  const body = req.body ?? {};
  const { companyName, branding } = body;
  const changes = {};

  if (companyName !== undefined) {
    if (typeof companyName !== 'string' || !companyName.trim()) {
      return sendError(res, 400, 'companyName must be a non-empty string.');
    }

    changes.companyName = companyName.trim();
  }

  if (branding !== undefined) {
    const primaryColor = branding?.primaryColor;

    if (typeof primaryColor !== 'string' || !HEX_COLOR_PATTERN.test(primaryColor)) {
      return sendError(
        res,
        400,
        'branding.primaryColor must be a hex color such as #1a2b3c.'
      );
    }

    changes.branding = { primaryColor };
  }

  if (Object.keys(changes).length === 0) {
    return sendError(res, 400, 'Provide companyName or branding to update.');
  }

  const tenant = await updateTenant(req.tenantId, changes);

  if (!tenant) return sendError(res, 404, 'Tenant not found.');

  return res.json({ tenant: toPublicTenant(tenant) });
});

// Body: { teamInvites: false }. Features left out stay as they are.
router.patch('/me/features', requireAuth, requireRole('owner'), async (req, res) => {
  const changes = Object.entries(req.body ?? {});

  if (changes.length === 0) return sendError(res, 400, 'Provide a feature to turn on or off.');

  for (const [name, enabled] of changes) {
    if (!Object.hasOwn(FEATURES, name)) return sendError(res, 400, 'Unknown feature.');
    if (typeof enabled !== 'boolean') return sendError(res, 400, `${name} must be true or false.`);
  }

  const tenant = await updateTenant(req.tenantId, { features: Object.fromEntries(changes) });

  if (!tenant) return sendError(res, 404, 'Tenant not found.');

  return res.json({ tenant: toPublicTenant(tenant) });
});

router.get('/me/usage', requireAuth, requireRole('owner'), async (req, res) => {
  res.json({ usage: await getUsage(req.tenantId) });
});

// Local development only: production must not reveal the customer list.
router.get('/', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return sendError(res, 404, 'Not found.');
  }

  const tenants = await listTenants();
  return res.json({ tenants: tenants.map(toPublicTenant) });
});

module.exports = router;