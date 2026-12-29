const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../modules/tasks/task.model');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendError, toPublicUser } = require('../utils/auth');

// Team management. Every query filters by req.tenantId, so one company can
// never see or change another's users.
const router = express.Router();

router.use(requireAuth);

const ROLE_ORDER = { owner: 0, admin: 1, member: 2 };

function toMember(user) {
  const { id, fullName, email, role } = toPublicUser(user);
  return { id, fullName, email, role, createdAt: user.createdAt };
}

router.get('/', async (req, res) => {
  const users = await User.find({ tenantId: req.tenantId }).sort({ createdAt: 1 });
  // The sort is stable, so each role stays oldest first.
  users.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  return res.json({ users: users.map(toMember) });
});

router.patch('/:id/role', requireRole('owner'), async (req, res) => {
  const { id } = req.params;
  const role = req.body?.role;

  if (!mongoose.isValidObjectId(id)) return sendError(res, 400, 'Invalid user ID.');
  if (!['admin', 'member'].includes(role)) {
    return sendError(res, 400, 'Role must be "admin" or "member".');
  }

  const user = await User.findOne({ _id: id, tenantId: req.tenantId });
  if (!user) return sendError(res, 404, 'User not found.');
  if (user.id === req.user.id) return sendError(res, 403, 'You cannot change your own role.');
  if (user.role === 'owner') return sendError(res, 403, "The owner's role cannot be changed.");

  user.role = role;
  await User.updateOne({ _id: user._id, tenantId: req.tenantId }, { role });

  return res.json({ user: toMember(user) });
});

router.delete('/:id', requireRole('owner', 'admin'), async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) return sendError(res, 400, 'Invalid user ID.');

  const user = await User.findOne({ _id: id, tenantId: req.tenantId });
  if (!user) return sendError(res, 404, 'User not found.');
  if (user.id === req.user.id) return sendError(res, 403, 'You cannot remove yourself.');
  if (user.role === 'owner') return sendError(res, 403, 'The owner cannot be removed.');
  if (req.user.role === 'admin' && user.role !== 'member') {
    return sendError(res, 403, 'Only the owner can remove admins.');
  }

  // Unassign first: if the delete then fails, the request can simply be retried.
  await Task.updateMany({ tenantId: req.tenantId, assignedTo: user._id }, { assignedTo: null });
  await User.deleteOne({ _id: user._id, tenantId: req.tenantId });

  return res.json({ message: 'User removed successfully.' });
});

module.exports = router;
