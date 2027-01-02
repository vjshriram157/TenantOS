
const mongoose = require('mongoose');
const Project = require('./project.model');
const Task = require('../tasks/task.model');
const { sendError } = require('../../utils/auth');

const VALID_PROJECT_STATUSES = [
  'active',
  'completed',
  'archived',
];

// CREATE PROJECT
exports.createProject = async (req, res) => {
  const body = req.body ?? {};
  const { name, description, status } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return sendError(
      res,
      400,
      'Project name must contain at least 2 characters'
    );
  }

  // Reject null or invalid status.
  if (
    status === null ||
    (status !== undefined &&
      !VALID_PROJECT_STATUSES.includes(status))
  ) {
    return sendError(
      res,
      400,
      'Invalid project status. Allowed values: active, completed, archived'
    );
  }

  try {
    const project = await Project.create({
      tenantId: req.tenantId,
      name: name.trim(),
      description,
      status,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: 'Project created successfully',
      project,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return sendError(res, 400, error.message);
    }

    throw error;
  }
};

// GET ALL PROJECTS
exports.getProjects = async (req, res) => {
  const projects = await Project.find({
    tenantId: req.tenantId,
  }).sort({
    createdAt: -1,
  });

  return res.status(200).json({
    count: projects.length,
    projects,
  });
};

// GET PROJECT BY ID
exports.getProjectById = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid project ID');
  }

  const project = await Project.findOne({
    _id: id,
    tenantId: req.tenantId,
  });

  if (!project) {
    return sendError(res, 404, 'Project not found');
  }

  return res.status(200).json({
    project,
  });
};

// UPDATE PROJECT
exports.updateProject = async (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  const { name, description, status } = body;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid project ID');
  }

  if (
    name !== undefined &&
    (typeof name !== 'string' || name.trim().length < 2)
  ) {
    return sendError(
      res,
      400,
      'Project name must contain at least 2 characters'
    );
  }

  // Reject null or invalid status.
  if (
    status === null ||
    (status !== undefined &&
      !VALID_PROJECT_STATUSES.includes(status))
  ) {
    return sendError(
      res,
      400,
      'Invalid project status. Allowed values: active, completed, archived'
    );
  }

  const updates = {};

  if (name !== undefined) {
    updates.name = name.trim();
  }

  if (description !== undefined) {
    updates.description = description;
  }

  if (status !== undefined) {
    updates.status = status;
  }

  if (Object.keys(updates).length === 0) {
    return sendError(res, 400, 'Provide at least one field to update');
  }

  try {
    const project = await Project.findOneAndUpdate(
      {
        _id: id,
        tenantId: req.tenantId,
      },
      {
        $set: updates,
      },
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    if (!project) {
      return sendError(res, 404, 'Project not found');
    }

    return res.status(200).json({
      message: 'Project updated successfully',
      project,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return sendError(res, 400, error.message);
    }

    throw error;
  }
};

// DELETE PROJECT AND ITS TASKS
exports.deleteProject = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid project ID');
  }

  const project = await Project.findOneAndDelete({
    _id: id,
    tenantId: req.tenantId,
  });

  if (!project) {
    return sendError(res, 404, 'Project not found');
  }

  // Delete only tasks belonging to this project and tenant.
  const result = await Task.deleteMany({
    projectId: project._id,
    tenantId: req.tenantId,
  });

  return res.status(200).json({
    message: 'Project and its tasks deleted successfully',
    deletedTasks: result.deletedCount,
  });
};
