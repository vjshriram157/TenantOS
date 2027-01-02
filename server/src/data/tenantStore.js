// Tenant storage backed by MongoDB. A tenant's id is its subdomain, so the
// X-Tenant-ID header and the Host subdomain both resolve to the same record.
const { getFeatures } = require('../config/features');
const Tenant = require('../models/Tenant');
const User = require('../models/User');

// Builds the shape callers expect. The owner is the tenant's "owner" user.
async function toStoreShape(tenant) {
  const owner = await User.findOne({ tenantId: tenant._id, role: 'owner' }).lean();
  return {
    id: tenant._id,
    companyName: tenant.companyName,
    subdomain: tenant._id,
    // Tenants saved before branding was added have no branding field.
    branding: { primaryColor: tenant.branding?.primaryColor ?? null },
    features: getFeatures(tenant),
    owner: owner ? { fullName: owner.fullName, email: owner.email } : null,
    createdAt: tenant.createdAt.toISOString(),
  };
}

async function listTenants() {
  const tenants = await Tenant.find().sort({ createdAt: 1 }).lean();
  return Promise.all(tenants.map(toStoreShape));
}

async function findTenantById(id) {
  const tenant = await Tenant.findById(String(id).toLowerCase()).lean();
  return tenant ? toStoreShape(tenant) : null;
}

// Returns null if the subdomain is already taken. passwordHash is optional;
// without it the owner cannot log in.
async function createTenant({ companyName, subdomain, fullName, email, passwordHash }) {
  let tenant;
  try {
    tenant = await Tenant.create({ _id: subdomain, companyName });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }

  try {
    await User.create({ tenantId: tenant._id, fullName, email, passwordHash, role: 'owner' });
  } catch (error) {
    // Do not leave a tenant behind that has no owner.
    await Tenant.deleteOne({ _id: tenant._id });
    throw error;
  }
  return toStoreShape(tenant);
}

// Changes only the fields given. Returns null if the tenant does not exist.
async function updateTenant(id, { companyName, branding, features = {} }) {
  const changes = {};
  if (companyName !== undefined) changes.companyName = companyName;
  if (branding?.primaryColor !== undefined) {
    changes['branding.primaryColor'] = branding.primaryColor;
  }
  for (const [name, enabled] of Object.entries(features)) changes[`features.${name}`] = enabled;

  const tenant = await Tenant.findByIdAndUpdate(
    String(id).toLowerCase(),
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  return tenant ? toStoreShape(tenant) : null;
}

// Demo tenants for local development. Does nothing if they already exist.
async function seedTenants() {
  await createTenant({
    companyName: 'ABC Corp',
    subdomain: 'abc',
    fullName: 'ABC Admin',
    email: 'admin@abc.example',
  });
  await createTenant({
    companyName: 'Acme Labs',
    subdomain: 'acme',
    fullName: 'Acme Admin',
    email: 'admin@acme.example',
  });
}

module.exports = { listTenants, findTenantById, createTenant, updateTenant, seedTenants };
