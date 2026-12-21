const mongoose = require('mongoose');

const inviteSchema = new mongoose.Schema(
  {
    tenantId: { type: String, ref: 'Tenant', lowercase: true, required: true, index: true },
    email: { type: String, lowercase: true, trim: true, required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    // SHA-256 of the invite token. The token itself is never stored.
    token: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Invite', inviteSchema);
