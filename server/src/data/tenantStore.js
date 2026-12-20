// Temporary in-memory store until the database schema is merged.
// Data resets on every restart. A tenant's id is its subdomain, so the
// X-Tenant-ID header and the Host subdomain both resolve to the same record.
// Functions are async so a database version can replace them without changing callers.
const tenants = new Map();

function insert({ companyName, subdomain, fullName, email }) {
  const tenant = {
    id: subdomain,
    companyName,
    subdomain,
    branding: { primaryColor: null },
    owner: { fullName, email },
    createdAt: new Date().toISOString(),
  };
  tenants.set(tenant.id, tenant);
  return tenant;
}

insert({
  companyName: 'ABC Corp',
  subdomain: 'abc',
  fullName: 'ABC Admin',
  email: 'admin@abc.example',
});
insert({
  companyName: 'Acme Labs',
  subdomain: 'acme',
  fullName: 'Acme Admin',
  email: 'admin@acme.example',
});

async function listTenants() {
  return [...tenants.values()];
}

async function findTenantById(id) {
  return tenants.get(id.toLowerCase()) || null;
}

// Returns null if the subdomain is already taken.
async function createTenant(details) {
  if (tenants.has(details.subdomain)) return null;
  return insert(details);
}

// Changes only the fields given. Returns null if the tenant does not exist.
async function updateTenant(id, { companyName, branding }) {
  const tenant = await findTenantById(id);
  if (!tenant) return null;

  const updated = {
    ...tenant,
    companyName: companyName ?? tenant.companyName,
    branding: { ...tenant.branding, ...branding },
  };
  tenants.set(updated.id, updated);
  return updated;
}

module.exports = { listTenants, findTenantById, createTenant, updateTenant };
