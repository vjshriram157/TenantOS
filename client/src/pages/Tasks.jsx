import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { DeleteButton, Dialog, ErrorNote, Field, StatusLabel } from '../components/ui';
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUSES,
  idOf,
  priorityOf,
  projectIdOf,
  statusOf,
} from '../lib/tasks';

const options = (values, labels) =>
  values.map((value) => (
    <option key={value} value={value}>
      {labels[value]}
    </option>
  ));

export default function Tasks() {
  const { user, tenantId } = useAuth();
  const role = (user?.role || '').toLowerCase();
  const canDelete = role === 'owner' || role === 'admin';

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    projectId: '',
    status: 'todo',
    priority: 'medium',
  });

  async function fetchProjects() {
    try {
      const data = await api.get('/projects');
      const list = Array.isArray(data) ? data : data?.projects || data?.data || [];
      setProjects(list);
      if (list.length > 0 && !form.projectId) {
        setForm((prev) => ({ ...prev, projectId: list[0]._id || list[0].id }));
      }
    } catch {
      // Non-blocking: task list can still load or display its own error
    }
  }

  async function fetchTasks(
    projectIdFilter = selectedProjectId,
    statusFilter = selectedStatus,
    priorityFilter = selectedPriority
  ) {
    setLoading(true);
    setError('');
    try {
      const params = {
        ...(projectIdFilter ? { projectId: projectIdFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
      };
      const data = await api.get('/tasks', { params });
      const list = Array.isArray(data) ? data : data?.tasks || data?.data || [];

      const filtered = list.filter((t) => {
        const matchesStatus = !statusFilter || (t.status || '').toLowerCase() === statusFilter;
        const matchesPriority = !priorityFilter || (t.priority || '').toLowerCase() === priorityFilter;
        return matchesStatus && matchesPriority;
      });

      setTasks(filtered);
    } catch (err) {
      setError(err.message || 'Could not load tasks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProjects();
    fetchTasks('', '', '');
  }, [tenantId]);

  function handleProjectChange(e) {
    const nextProjectId = e.target.value;
    setSelectedProjectId(nextProjectId);
    fetchTasks(nextProjectId, selectedStatus, selectedPriority);
  }

  function handleStatusFilterChange(e) {
    const nextStatus = e.target.value;
    setSelectedStatus(nextStatus);
    fetchTasks(selectedProjectId, nextStatus, selectedPriority);
  }

  function handlePriorityFilterChange(e) {
    const nextPriority = e.target.value;
    setSelectedPriority(nextPriority);
    fetchTasks(selectedProjectId, selectedStatus, nextPriority);
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.title.trim()) return;

    setCreating(true);
    setFormError('');
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        ...(form.projectId ? { projectId: form.projectId } : {}),
      };
      const created = await api.post('/tasks', payload);
      const item = created?.task || created?.data || created;
      const matchesProject = !selectedProjectId || selectedProjectId === form.projectId;
      const matchesStatus = !selectedStatus || (item?.status || form.status).toLowerCase() === selectedStatus;
      const matchesPriority =
        !selectedPriority || (item?.priority || form.priority).toLowerCase() === selectedPriority;
      if (matchesProject && matchesStatus && matchesPriority) {
        setTasks((prev) => [item, ...prev]);
      }
      setForm((prev) => ({ ...prev, title: '', description: '' }));
      setFormOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to create task.');
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(taskId, nextStatus) {
    setError('');
    try {
      const updated = await api.put(`/tasks/${taskId}`, { status: nextStatus });
      const item = updated?.task || updated?.data || updated;
      setTasks((prev) => {
        const mapped = prev.map((t) =>
          (t._id || t.id) === taskId ? { ...t, ...item, status: nextStatus } : t
        );
        if (!selectedStatus) return mapped;
        return mapped.filter((t) => (t.status || '').toLowerCase() === selectedStatus);
      });
    } catch (err) {
      setError(err.message || 'Failed to update task status.');
    }
  }

  async function handleDelete(taskId) {
    setError('');
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => prev.filter((t) => (t._id || t.id) !== taskId));
    } catch (err) {
      setError(err.message || 'Failed to delete task.');
    }
  }

  const projectNames = Object.fromEntries(projects.map((project) => [idOf(project), project.name]));
  const projectOptions = options(Object.keys(projectNames), projectNames);
  const columns = selectedStatus ? [selectedStatus] : TASK_STATUSES;
  const filtered = selectedProjectId || selectedStatus || selectedPriority;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">Tasks</h1>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => fetchTasks(selectedProjectId, selectedStatus, selectedPriority)}
            disabled={loading}
            className="btn btn-plain"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button type="button" onClick={() => setFormOpen(true)} className="btn btn-main">
            <Plus className="h-4 w-4" />
            New task
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <select
          value={selectedProjectId}
          onChange={handleProjectChange}
          aria-label="Filter tasks by project"
          className="field"
        >
          <option value="">All projects</option>
          {projectOptions}
        </select>
        <select
          value={selectedStatus}
          onChange={handleStatusFilterChange}
          aria-label="Filter tasks by status"
          className="field"
        >
          <option value="">All statuses</option>
          {options(TASK_STATUSES, STATUS_LABELS)}
        </select>
        <select
          value={selectedPriority}
          onChange={handlePriorityFilterChange}
          aria-label="Filter tasks by priority"
          className="field"
        >
          <option value="">All priorities</option>
          {options(PRIORITIES, PRIORITY_LABELS)}
        </select>
      </div>

      {error && (
        <div className="mt-6">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <p className="mt-8 text-muted">Loading tasks...</p>
      ) : tasks.length === 0 ? (
        !error && (
          <p className="mt-8 text-lg">
            {filtered ? 'No tasks match these filters.' : 'No tasks yet. Add the first one with New task.'}
          </p>
        )
      ) : (
        <div className={`mt-8 grid items-start gap-x-6 gap-y-10 ${selectedStatus ? '' : 'md:grid-cols-3'}`}>
          {columns.map((column) => {
            const inColumn = tasks.filter((task) => statusOf(task) === column);
            return (
              <section key={column} aria-label={STATUS_LABELS[column]} className="min-w-0">
                <h2 className="flex items-center justify-between border-b-[3px] border-brand pb-2.5 text-lg font-bold">
                  <StatusLabel status={column} />
                  <span className="tabular-nums">{inColumn.length}</span>
                </h2>

                {inColumn.length === 0 ? (
                  <p className="py-4 text-muted">Nothing here.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {inColumn.map((task) => {
                      const id = idOf(task);
                      const priority = priorityOf(task);
                      return (
                        <li key={id} className="py-4">
                          <h3 className="text-base font-semibold leading-snug [overflow-wrap:anywhere]">{task.title}</h3>
                          {task.description && <p className="mt-1 [overflow-wrap:anywhere]">{task.description}</p>}
                          <p className="mt-1 text-sm text-muted">
                            {projectNames[projectIdOf(task)] || 'Project'},{' '}
                            <span className={priority === 'high' ? 'font-bold text-ink' : ''}>
                              {PRIORITY_LABELS[priority].toLowerCase()} priority
                            </span>
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
                            <select
                              value={column}
                              aria-label={`Change status for ${task.title}`}
                              onChange={(e) => handleStatusChange(id, e.target.value)}
                              className="field w-36 py-1.5 text-sm"
                            >
                              {options(TASK_STATUSES, STATUS_LABELS)}
                            </select>
                            {canDelete && <DeleteButton name={task.title} onDelete={() => handleDelete(id)} />}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={formOpen} title="New task" onClose={() => setFormOpen(false)}>
        {projects.length === 0 ? (
          <>
            <p>Every task belongs to a project, so create a project first.</p>
            <Link to="/projects" className="btn btn-main mt-6">
              Go to projects
            </Link>
          </>
        ) : (
          <form onSubmit={handleCreate} className="flex flex-col gap-5">
            <Field label="Title">
              <input
                type="text"
                minLength={2}
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                required
                className="field"
              />
            </Field>
            <Field label="Project">
              <select
                value={form.projectId}
                onChange={(e) => setForm((prev) => ({ ...prev, projectId: e.target.value }))}
                className="field"
              >
                {projectOptions}
              </select>
            </Field>
            <Field label="Description" hint="Optional">
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="field resize-none"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="field"
                >
                  {options(TASK_STATUSES, STATUS_LABELS)}
                </select>
              </Field>
              <Field label="Priority">
                <select
                  value={form.priority}
                  onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
                  className="field"
                >
                  {options(PRIORITIES, PRIORITY_LABELS)}
                </select>
              </Field>
            </div>
            <ErrorNote>{formError}</ErrorNote>
            <button type="submit" disabled={creating} className="btn btn-main">
              {creating ? 'Creating...' : 'Create task'}
            </button>
          </form>
        )}
      </Dialog>
    </>
  );
}
