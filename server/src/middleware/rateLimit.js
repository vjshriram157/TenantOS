// Rate limits for the routes that accept credentials or create accounts.
// Counts are kept in memory, so they reset on restart and are per process.
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { sendError, readStrings } = require('../utils/auth');

const MINUTE_MS = 60 * 1000;

// Unset, empty or anything but a positive whole number keeps the default.
function readLimit(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function createLimiter(message, options) {
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => sendError(res, 429, message),
    ...options,
  });
}

// Counts failed attempts only. The tenant and email are normalised the same way
// as in the login route, so changing case or spacing does not reset the count.
const loginLimiter = createLimiter('Too many login attempts. Try again in 15 minutes.', {
  windowMs: 15 * MINUTE_MS,
  limit: readLimit('LOGIN_RATE_LIMIT', 5),
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const tenantId = req.tenantId?.toLowerCase() || '';
    const email = readStrings(req.body, ['email']).email.toLowerCase();
    return JSON.stringify([ipKeyGenerator(req.ip), tenantId, email]);
  },
});

const signupLimiter = createLimiter('Too many signup attempts. Try again in an hour.', {
  windowMs: 60 * MINUTE_MS,
  limit: readLimit('SIGNUP_RATE_LIMIT', 10),
});

const acceptInviteLimiter = createLimiter(
  'Too many invite attempts. Try again in 15 minutes.',
  { windowMs: 15 * MINUTE_MS, limit: readLimit('INVITE_ACCEPT_RATE_LIMIT', 10) },
);

module.exports = { loginLimiter, signupLimiter, acceptInviteLimiter };
