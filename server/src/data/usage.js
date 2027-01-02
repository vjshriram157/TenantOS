const User = require('../models/User');
const Project = require('../modules/projects/project.model');
const Task = require('../modules/tasks/task.model');

// What one company uses right now. Billing will charge from these numbers.
async function getUsage(tenantId) {
  const [users, projects, tasks] = await Promise.all(
    [User, Project, Task].map((model) => model.countDocuments({ tenantId }))
  );
  return { users, projects, tasks };
}

module.exports = { getUsage };
