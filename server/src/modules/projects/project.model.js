const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    tenantId: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Supports tenant-specific project listing.
projectSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('Project', projectSchema);