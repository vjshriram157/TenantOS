const { isIP } = require('node:net');
const { RESERVED_SUBDOMAINS, SHARED_SUFFIXES } = require('../config/subdomains');
const { sendError } = require('../utils/auth');

// Paths (relative to the /api mount point) that work without a tenant.
const PUBLIC_PATHS = new Set([
  '/health',
  '/tenants/register',
  '/auth/register',
  '/auth/login',
]);

// Express ignores case and a trailing slash when matching routes, so do the same.
function isPublicPath(path) {
  return PUBLIC_PATHS.has(path.toLowerCase().replace(/\/$/, ''));
}

// How many trailing labels make up our own domain rather than a tenant.
function countBaseLabels(labels) {
  if (labels[labels.length - 1] === 'localhost') return 1; // localhost
  if (SHARED_SUFFIXES.has(labels.slice(-2).join('.'))) return 3; // tenantos.co.in
  return 2; // tenantos.com
}

// acme.tenantos.com -> "acme", acme.tenantos.co.in -> "acme",
// tenantos.onrender.com -> null, localhost -> null
function getTenantFromHost(hostname) {
  if (!hostname || isIP(hostname)) return null;

  const labels = hostname.toLowerCase().split('.');
  if (labels.length <= countBaseLabels(labels)) return null;

  const subdomain = labels[0];
  return subdomain && !RESERVED_SUBDOMAINS.has(subdomain) ? subdomain : null;
}

// Sets req.tenantId from the X-Tenant-ID header, else the Host subdomain.
// This only identifies the requested tenant. The header is client-supplied, so
// auth must still verify that the user belongs to req.tenantId.
function tenantResolver(req, res, next) {
  const headerTenant = req.get('X-Tenant-ID')?.trim();
  // TODO: map the subdomain to a tenant ID if the database uses separate IDs.
  const tenantId = headerTenant || getTenantFromHost(req.hostname);

  if (tenantId) {
    req.tenantId = tenantId;
    return next();
  }

  if (isPublicPath(req.path)) return next();

  return sendError(
    res,
    400,
    'Tenant not specified. Send an X-Tenant-ID header or use a tenant subdomain.'
  );
}

module.exports = tenantResolver;