const { FEATURES, getFeatures } = require('../config/features');
const { findTenantById } = require('../data/tenantStore');
const { sendError } = require('../utils/auth');

// Refuses the request if this workspace has turned the feature off. Read on
// each request, so that a switch applies at once: requireFeature('teamInvites')
function requireFeature(name) {
  return async (req, res, next) => {
    const tenant = req.tenantId ? await findTenantById(req.tenantId) : null;
    if (!getFeatures(tenant)[name]) {
      return sendError(res, 403, `${FEATURES[name]}: turned off for this workspace.`);
    }
    return next();
  };
}

module.exports = { requireFeature };
