const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/auth');

// Sets req.user from the Bearer token. Runs after tenantResolver, and rejects a
// token that belongs to a different tenant from the one requested.
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return sendError(res, 401, 'Authentication required.');
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return sendError(res, 401, 'Invalid or expired token.');
  }

  const tenantId = req.tenantId?.toLowerCase();
  if (!tenantId || payload.tenantId !== tenantId) {
    return sendError(res, 403, 'You do not have access to this tenant.');
  }

  // Read the user on each request so removals and role changes apply at once.
  const user = await User.findOne({ _id: payload.sub, tenantId });
  if (!user) return sendError(res, 401, 'Account no longer exists.');

  req.tenantId = tenantId;
  req.user = user;
  return next();
}

// Use after requireAuth: requireRole('owner', 'admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendError(res, 403, 'You do not have permission to do this.');
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
