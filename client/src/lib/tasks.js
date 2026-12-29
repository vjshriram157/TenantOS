export const TASK_STATUSES = ['todo', 'in-progress', 'completed'];
export const PRIORITIES = ['low', 'medium', 'high'];

export const STATUS_LABELS = {
  todo: 'To do',
  'in-progress': 'In progress',
  completed: 'Done',
};

export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' };

export const idOf = (item) => item._id || item.id;

export const statusOf = (task) => {
  const status = (task.status || '').toLowerCase();
  return TASK_STATUSES.includes(status) ? status : 'todo';
};

export const priorityOf = (task) => {
  const priority = (task.priority || '').toLowerCase();
  return PRIORITIES.includes(priority) ? priority : 'medium';
};

// The API may send a project id or the project itself.
export const projectIdOf = (task) =>
  task.projectId && typeof task.projectId === 'object' ? idOf(task.projectId) : task.projectId;
