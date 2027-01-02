// Shared helpers for the auth and invite routes.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The client reads "message"; the rest of the server uses "error". Send both.
function sendError(res, status, message) {
  return res.status(status).json({ error: message, message });
}

// Returns the trimmed string fields. Anything that is not a string becomes ''.
function readStrings(body, fields) {
  const values = {};
  for (const field of fields) {
    const value = body?.[field];
    values[field] = typeof value === 'string' ? value.trim() : '';
  }
  return values;
}

// Returns an error message, or null if the password is acceptable.
function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  // bcrypt ignores everything after 72 bytes.
  if (bcrypt.truncates(password)) return 'Password is too long.';
  return null;
}

function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

function signToken(user) {
  return jwt.sign({ tenantId: user.tenantId, role: user.role }, process.env.JWT_SECRET, {
    subject: String(user._id),
    expiresIn: '1d',
  });
}

// The user fields that are safe to send to the client.
function toPublicUser(user) {
  return {
    id: String(user._id),
    tenantId: user.tenantId,
    fullName: user.fullName,
    name: user.fullName,
    email: user.email,
    role: user.role,
  };
}

module.exports = {
  EMAIL_PATTERN,
  sendError,
  readStrings,
  checkPassword,
  hashPassword,
  signToken,
  toPublicUser,
};
