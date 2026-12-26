const mongoose = require('mongoose');

const ROLES = ['owner', 'admin', 'member'];

const userSchema = new mongoose.Schema(
  {
    tenantId: { type: String, ref: 'Tenant', lowercase: true, required: true, index: true },
    fullName: { type: String, trim: true, required: true },
    email: { type: String, lowercase: true, trim: true, required: true },
    // Absent for owners created without a password (seed data and
    // /api/tenants/register). Those accounts cannot log in.
    passwordHash: { type: String },
    role: { type: String, enum: ROLES, default: 'member' },
  },
  { timestamps: true },
);

// The same email may exist in different tenants, but only once in each.
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });

const User = mongoose.model('User', userSchema);
User.ROLES = ROLES;

module.exports = User;
