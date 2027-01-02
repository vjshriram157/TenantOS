
const mongoose = require('mongoose');
const Task = require('./task.model');
const Project = require('../projects/project.model');
const User = require('../../models/User');
const { sendError } = require('../../utils/auth');

// CREATE TASK
exports.createTask = async (req, res) => {
  const body = req.body ?? {};

  const {
    projectId,
    title,
    description,
    status,
    priority,
    assignedTo,
  } = body;

  if (!projectId || !mongoose.isValidObjectId(projectId)) {
    return sendError(res, 400, 'Valid projectId is required');
  }

  if (typeof title !== 'string' || title.trim().length < 2) {
    return sendError(res, 400, 'Task title must contain at least 2 characters');
  }

  const project = await Project.findOne({
    _id: projectId,
    tenantId: req.tenantId,
  });

  if (!project) {
    return sendError(res, 404, 'Project not found in this workspace');
  }

  if (assignedTo) {
    if (!mongoose.isValidObjectId(assignedTo)) {
      return sendError(res, 400, 'Invalid assignedTo user ID');
    }

    const user = await User.findOne({
      _id: assignedTo,
      tenantId: req.tenantId,
    });

    if (!user) {
      return sendError(res, 404, 'Assigned user not found in this workspace');
    }
  }

  try {
    const task = await Task.create({
      tenantId: req.tenantId,
      projectId,
      title: title.trim(),
      description,
      status,
      priority,
      assignedTo: assignedTo || null,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return sendError(res, 400, error.message);
    }
    throw error;
  }
};

// GET ALL TASKS WITH FILTERS AND SORTING
exports.getTasks = async (req, res) => {
  const allowedQueryParams = [
    'projectId',
    'status',
    'priority',
    'sort',
  ];

  const queryKeys = Object.keys(req.query);

  const hasInvalidQuery = queryKeys.some(
    (key) => !allowedQueryParams.includes(key)
  );

  if (hasInvalidQuery) {
    return sendError(
      res,
      400,
      'Invalid query parameters. Only projectId, status, priority and sort are allowed.'
    );
  }

  const filter = {
    tenantId: req.tenantId,
  };

  // Filter by project ID
  if (req.query.projectId !== undefined) {
    const projectId = req.query.projectId;

    if (
      typeof projectId !== 'string' ||
      !mongoose.isValidObjectId(projectId)
    ) {
      return sendError(res, 400, 'Invalid projectId');
    }

    filter.projectId = projectId;
  }

  // Filter by task status
  if (req.query.status !== undefined) {
    const allowedStatuses = ['todo', 'in-progress', 'completed'];
    const status = req.query.status;

    if (
      typeof status !== 'string' ||
      !allowedStatuses.includes(status)
    ) {
      return sendError(
        res,
        400,
        'Invalid status. Allowed values: todo, in-progress, completed.'
      );
    }

    filter.status = status;
  }

  // Filter by task priority
  if (req.query.priority !== undefined) {
    const allowedPriorities = ['low', 'medium', 'high'];
    const priority = req.query.priority;

    if (
      typeof priority !== 'string' ||
      !allowedPriorities.includes(priority)
    ) {
      return sendError(
        res,
        400,
        'Invalid priority. Allowed values: low, medium, high.'
      );
    }

    filter.priority = priority;
  }

  // Sort tasks by creation date
  const allowedSortOptions = ['newest', 'oldest'];
  const sort = req.query.sort ?? 'newest';

  if (
    typeof sort !== 'string' ||
    !allowedSortOptions.includes(sort)
  ) {
    return sendError(
      res,
      400,
      'Invalid sort option. Allowed values: newest, oldest.'
    );
  }

  // Members can see tasks assigned to them or created by them.
  if (req.user.role === 'member') {
    filter.$or = [
      { assignedTo: req.user._id },
      { createdBy: req.user._id },
    ];
  }

  const sortOrder = sort === 'oldest' ? 1 : -1;

  const tasks = await Task.find(filter).sort({
    createdAt: sortOrder,
  });

  return res.status(200).json({
    count: tasks.length,
    sort,
    tasks,
  });
};

// GET TASK BY ID
exports.getTaskById = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid task ID');
  }

  const filter = {
    _id: id,
    tenantId: req.tenantId,
  };

  if (req.user.role === 'member') {
    filter.$or = [
      { assignedTo: req.user._id },
      { createdBy: req.user._id },
    ];
  }

  const task = await Task.findOne(filter);

  if (!task) {
    return sendError(res, 404, 'Task not found');
  }

  return res.status(200).json({ task });
};

// UPDATE TASK
exports.updateTask = async (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};

  const {
    title,
    description,
    status,
    priority,
    assignedTo,
    projectId,
  } = body;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid task ID');
  }

  const filter = {
    _id: id,
    tenantId: req.tenantId,
  };

  // Members can update tasks assigned to them or created by them.
  if (req.user.role === 'member') {
    filter.$or = [
      { assignedTo: req.user._id },
      { createdBy: req.user._id },
    ];
  }

  const task = await Task.findOne(filter);

  if (!task) {
    return sendError(res, 404, 'Task not found');
  }

  const updates = {};

  // Members can update only task status.
  if (req.user.role === 'member') {
    if (Object.keys(body).some((key) => key !== 'status')) {
      return sendError(res, 403, 'Members can only update task status');
    }

    if (status !== undefined) {
      updates.status = status;
    }
  } else {
    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2) {
        return sendError(res, 400, 'Task title must contain at least 2 characters');
      }

      updates.title = title.trim();
    }

    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;
    if (priority !== undefined) updates.priority = priority;

    if (projectId !== undefined) {
      if (!mongoose.isValidObjectId(projectId)) {
        return sendError(res, 400, 'Invalid projectId');
      }

      const project = await Project.findOne({
        _id: projectId,
        tenantId: req.tenantId,
      });

      if (!project) {
        return sendError(res, 404, 'Project not found in this workspace');
      }

      updates.projectId = projectId;
    }

    if (assignedTo !== undefined) {
      if (assignedTo === null || assignedTo === '') {
        updates.assignedTo = null;
      } else {
        if (!mongoose.isValidObjectId(assignedTo)) {
          return sendError(res, 400, 'Invalid assignedTo user ID');
        }

        const user = await User.findOne({
          _id: assignedTo,
          tenantId: req.tenantId,
        });

        if (!user) {
          return sendError(res, 404, 'Assigned user not found in this workspace');
        }

        updates.assignedTo = assignedTo;
      }
    }
  }

  if (Object.keys(updates).length === 0) {
    return sendError(res, 400, 'Provide valid fields to update');
  }

  try {
    const updatedTask = await Task.findOneAndUpdate(
      filter,
      { $set: updates },
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    return res.status(200).json({
      message: 'Task updated successfully',
      task: updatedTask,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return sendError(res, 400, error.message);
    }
    throw error;
  }
};

// DELETE TASK
exports.deleteTask = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return sendError(res, 400, 'Invalid task ID');
  }

  const filter = {
    _id: id,
    tenantId: req.tenantId,
  };

  if (req.user.role === 'member') {
    return sendError(res, 403, 'Members cannot delete tasks');
  }

  const task = await Task.findOneAndDelete(filter);

  if (!task) {
    return sendError(res, 404, 'Task not found');
  }

  return res.status(200).json({
    message: 'Task deleted successfully',
  });
};
