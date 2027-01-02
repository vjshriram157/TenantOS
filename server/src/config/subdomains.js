// Subdomains that belong to the platform itself, never to a tenant.
const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'app']);

// Suffixes under which anyone can register a name, so the label directly before
// them is our own site (tenantos.onrender.com), not a tenant.
const SHARED_SUFFIXES = new Set([
  // Hosting platforms
  'onrender.com',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'railway.app',
  'fly.dev',
  'github.io',
  // Two-part country domains
  'co.in',
  'co.uk',
  'com.au',
]);

module.exports = { RESERVED_SUBDOMAINS, SHARED_SUFFIXES };
