const express = require('express');
const mongoose = require('mongoose');
const { createHash, randomBytes } = require('node:crypto');
const { getPermissions } = require('../config/permissions');
const Invite = require('../models/Invite');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requireFeature } = require('../middleware/feature');
const { acceptInviteLimiter } = require('../middleware/rateLimit');
const {
  EMAIL_PATTERN,
  sendError,
  readStrings,
  checkPassword,
  hashPassword,
  signToken,
  toPublicUser,
} = require('../utils/auth');

const router = express.Router();

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

// Which roles each role may hand out. Nobody can invite an owner.
const CAN_INVITE = { owner: ['admin', 'member'], admin: ['member'] };

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Pending means not yet accepted and not expired, in this tenant only.
const pendingIn = (tenantId) => ({ tenantId, acceptedAt: null, expiresAt: { $gt: new Date() } });

// Create an invite. There is no email service yet, so the token is returned to
// the inviter to pass on. It cannot be read back later.
const canInvite = [requireAuth, requireRole('owner', 'admin'), requireFeature('teamInvites')];
router.post('/', canInvite, async (req, res) => {
  const { tenantId } = req;
  const fields = readStrings(req.body, ['email', 'role']);
  const email = fields.email.toLowerCase();
  const role = fields.role || 'member';

  if (!EMAIL_PATTERN.test(email)) return sendError(res, 400, 'Email is not valid.');
  if (!['admin', 'member'].includes(role)) {
    return sendError(res, 400, 'Role must be "admin" or "member".');
  }
  if (!CAN_INVITE[req.user.role].includes(role)) {
    return sendError(res, 403, 'Only the owner can invite admins.');
  }
  if (await User.exists({ tenantId, email })) {
    return sendError(res, 409, 'That email already has an account in this workspace.');
  }

  // A new invite replaces any earlier unused one for the same person.
  await Invite.deleteMany({ tenantId, email, acceptedAt: null });

  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + INVITE_LIFETIME_MS);
  await Invite.create({ tenantId, email, role, token: hashToken(token), expiresAt });

  return res.status(201).json({ invite: { email, role, expiresAt }, token });
});

router.get('/', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  const invites = await Invite.find(pendingIn(req.tenantId)).sort({ createdAt: 1 });
  // Fields are picked one by one so that the token hash is never sent.
  return res.json({
    invites: invites.map(({ id, email, role, expiresAt }) => ({ id, email, role, expiresAt })),
  });
});

// Cancel a pending invite, so that its token stops working.
router.delete('/:id', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) return sendError(res, 400, 'Invalid invite ID.');

  // One step, so an invite accepted in the meantime is not reported as cancelled.
  const { deletedCount } = await Invite.deleteOne({ _id: id, ...pendingIn(req.tenantId) });
  if (!deletedCount) return sendError(res, 404, 'Invite not found.');

  return res.json({ message: 'Invite cancelled successfully.' });
});

// Accept an invite. No login yet, but X-Tenant-ID must match the invite.
// Refusing it while invites are off does not use it up, so it works once they are back on.
router.post('/accept', acceptInviteLimiter, requireFeature('teamInvites'), async (req, res) => {
  const tenantId = req.tenantId?.toLowerCase();
  if (!tenantId) return sendError(res, 400, 'Tenant not specified. Send an X-Tenant-ID header.');

  const { token, fullName } = readStrings(req.body, ['token', 'fullName']);
  if (!token || !fullName) return sendError(res, 400, 'Token and full name are required.');

  const passwordProblem = checkPassword(req.body?.password);
  if (passwordProblem) return sendError(res, 400, passwordProblem);
  const passwordHash = await hashPassword(req.body.password);

  // Claim the invite in one step so that it can only be used once.
  const invite = await Invite.findOneAndUpdate(
    { tenantId, token: hashToken(token), acceptedAt: null, expiresAt: { $gt: new Date() } },
    { acceptedAt: new Date() },
  );
  if (!invite) return sendError(res, 400, 'Invite is invalid, expired or already used.');

  let user;
  try {
    user = await User.create({
      tenantId,
      fullName,
      email: invite.email,
      role: invite.role,
      passwordHash,
    });
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 409, 'That email already has an account in this workspace.');
    }
    // Give the invite back so the person can try again.
    await Invite.updateOne({ _id: invite._id, tenantId }, { acceptedAt: null });
    throw error;
  }

  return res.status(201).json({
    token: signToken(user),
    user: toPublicUser(user),
    permissions: getPermissions(user.role),
  });
});

module.exports = router;
