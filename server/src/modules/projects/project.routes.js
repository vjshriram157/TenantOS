const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');

const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} = require('./project.controller');

const router = express.Router();

router.use(requireAuth);

// Owner, Admin and Member can view projects
router.get('/', getProjects);
router.get('/:id', getProjectById);

// Only Owner and Admin can modify projects
router.post('/', requireRole('owner', 'admin'), createProject);
router.put('/:id', requireRole('owner', 'admin'), updateProject);
router.delete('/:id', requireRole('owner', 'admin'), deleteProject);

module.exports = router;