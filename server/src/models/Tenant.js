const mongoose = require('mongoose');

// A tenant's _id is its subdomain, so the X-Tenant-ID header and the Host
// subdomain both resolve to the same record, and MongoDB keeps it unique.
const tenantSchema = new mongoose.Schema({
  _id: { type: String, lowercase: true, trim: true, required: true },
  companyName: { type: String, trim: true, required: true },
  plan: { type: String, enum: ['free', 'pro'], default: 'free' },
  branding: {
    primaryColor: { type: String, default: null },
  },
  // Holds only what the owner has switched. See config/features.js.
  features: {
    teamInvites: Boolean,
    customBranding: Boolean,
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Tenant', tenantSchema);
