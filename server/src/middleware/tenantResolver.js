const { isIP } = require('node:net');

// Subdomains that belong to the platform itself, never to a tenant.
const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'app']);

// Paths (relative to the /api mount point) that work without a tenant.
const PUBLIC_PATHS = new Set(['/health']);

// acme.tenantos.com -> "acme", acme.localhost -> "acme", localhost -> null
function getTenantFromHost(hostname) {
  if (!hostname || isIP(hostname)) return null;

  const labels = hostname.toLowerCase().split('.');
  const baseLabels = labels[labels.length - 1] === 'localhost' ? 1 : 2;
  if (labels.length <= baseLabels) return null;

  const subdomain = labels[0];
  return subdomain && !RESERVED_SUBDOMAINS.has(subdomain) ? subdomain : null;
}

// Sets req.tenantId from the X-Tenant-ID header, else the Host subdomain.
// This only identifies the requested tenant. The header is client-supplied, so
// auth must still verify that the user belongs to req.tenantId.
function tenantResolver(req, res, next) {
  const headerTenant = req.get('X-Tenant-ID')?.trim();
  // TODO: map the subdomain to a tenant record once the tenants table exists.
  const tenantId = headerTenant || getTenantFromHost(req.hostname);

  if (tenantId) {
    req.tenantId = tenantId;
    return next();
  }

  if (PUBLIC_PATHS.has(req.path)) return next();

  return res.status(400).json({
    error: 'Tenant not specified. Send an X-Tenant-ID header or use a tenant subdomain.',
  });
}

module.exports = tenantResolver;
