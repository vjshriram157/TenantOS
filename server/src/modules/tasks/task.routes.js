const express = require('express');

const { requireAuth, requireRole } = require('../../middleware/auth');

const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
} = require('./task.controller');

const router = express.Router();

// All task routes require authentication
router.use(requireAuth);

// Owner, Admin and Member can view permitted tasks
router.get('/', getTasks);
router.get('/:id', getTaskById);

// All workspace roles can create tasks
router.post('/', createTask);

// All roles can update, but controller restricts member updates
router.put('/:id', updateTask);

// Only Owner and Admin can delete tasks
router.delete('/:id', requireRole('owner', 'admin'), deleteTask);

module.exports = router;