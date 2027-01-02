const mongoose = require('mongoose');
const Invite = require('../models/Invite');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const { seedTenants } = require('../data/tenantStore');

async function connectDatabase() {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }

  await mongoose.connect(process.env.MONGO_URI);
  // Unique indexes must exist before the first write.
  await Promise.all([Tenant.init(), User.init(), Invite.init()]);
  await seedTenants();
}

module.exports = connectDatabase;
