import { useEffect, useState } from 'react';
import { CheckSquare, Plus, Trash2, Clock, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = ['todo', 'in-progress', 'completed'];
const PRIORITY_OPTIONS = ['low', 'medium', 'high'];

const STATUS_BADGES = {
  todo: 'bg-[#27272A] text-[#E4E4E7]',
  'in-progress': 'bg-brand text-on-brand',
  completed: 'bg-[#84CC16] text-[#09090B]',
};

const PRIORITY_BADGES = {
  low: 'border-[#27272A] text-[#A1A1AA]',
  medium: 'border-brand/40 text-brand-pale',
  high: 'border-[#EA580C]/40 text-[#FDBA74]',
};

export default function Tasks() {
  const { user, tenantId } = useAuth();
  const role = (user?.role || '').toLowerCase();
  const isAdminOrOwner = role === 'owner' || role === 'admin';

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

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
    setError('');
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
    } catch (err) {
      setError(err.message || 'Failed to create task.');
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

  const projectNameById = Object.fromEntries(
    projects.map((p) => [p._id || p.id, p.name])
  );

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Tasks</h1>
          <p className="text-xs text-[#A1A1AA]">
            Track tenant-scoped tasks for {(tenantId || 'abc').toLowerCase()}.tenantos.io
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={handleProjectChange}
            aria-label="Filter tasks by project"
            className="rounded-full border border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs text-white focus:border-brand focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => {
              const id = p._id || p.id;
              return (
                <option key={id} value={id}>
                  {p.name}
                </option>
              );
            })}
          </select>
          <select
            value={selectedStatus}
            onChange={handleStatusFilterChange}
            aria-label="Filter tasks by status"
            className="rounded-full border border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs text-white focus:border-brand focus:outline-none"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <select
            value={selectedPriority}
            onChange={handlePriorityFilterChange}
            aria-label="Filter tasks by priority"
            className="rounded-full border border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs text-white focus:border-brand focus:outline-none"
          >
            <option value="">All Priorities</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => fetchTasks(selectedProjectId, selectedStatus, selectedPriority)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#111114] px-4 py-2 text-xs font-medium text-white hover:bg-[#18181B] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-[#EA580C]/40 bg-[#EA580C]/15 px-4 py-2.5 text-xs text-[#FDBA74]">
          {error}
        </p>
      )}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <article className="flex flex-col gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-deep text-on-brand">
              <Plus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">New Task</h2>
              <p className="text-xs text-[#A1A1AA]">Scoped automatically via X-Tenant-ID</p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Task Title</span>
              <input
                type="text"
                minLength={2}
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Set up Mongo indexes"
                required
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Project</span>
              <select
                value={form.projectId}
                onChange={(e) => setForm((prev) => ({ ...prev, projectId: e.target.value }))}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
              >
                {projects.length === 0 ? (
                  <option value="">No projects available</option>
                ) : (
                  projects.map((p) => {
                    const id = p._id || p.id;
                    return (
                      <option key={id} value={id}>
                        {p.name}
                      </option>
                    );
                  })
                )}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Description</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Details or acceptance criteria..."
                className="w-full resize-none rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-white">
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-white">
                <span>Priority</span>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
                  className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-brand to-brand-deep px-4 py-2 text-xs font-medium text-on-brand shadow-[0_0_24px_var(--tenant-primary-glow)] hover:opacity-95 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Task'}
            </button>
          </form>
        </article>

        <article className="flex flex-col gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#1F1F23] pb-3">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-brand-soft" />
              <h2 className="text-sm font-semibold text-white">Workspace Tasks</h2>
            </div>
            <span className="font-mono text-xs text-[#A1A1AA]">
              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[#A1A1AA]">
              <Clock className="h-4 w-4 animate-pulse" />
              <span>Loading tasks...</span>
            </div>
          ) : tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#27272A] bg-[#09090B] p-8 text-center">
              <p className="text-sm font-medium text-white">No tasks yet</p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Create your first task on the left or adjust the filters.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {tasks.map((task) => {
                const id = task._id || task.id;
                const status = (task.status || 'todo').toLowerCase();
                const priority = (task.priority || 'medium').toLowerCase();
                const badgeClass = STATUS_BADGES[status] || STATUS_BADGES.todo;
                const priorityClass = PRIORITY_BADGES[priority] || PRIORITY_BADGES.medium;
                const projectLabel =
                  (typeof task.projectId === 'object' ? task.projectId?.name : projectNameById[task.projectId]) ||
                  'Workspace';
                const canDelete = isAdminOrOwner;

                return (
                  <div
                    key={id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#27272A] bg-[#09090B] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{task.title}</h3>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${badgeClass}`}>
                          {status}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${priorityClass}`}>
                          {priority}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#A1A1AA]">
                        {task.description || 'No description provided.'}
                      </p>
                      <p className="mt-1.5 text-[11px] text-[#71717A]">{projectLabel}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        value={status}
                        aria-label={`Change status for ${task.title}`}
                        onChange={(e) => handleStatusChange(id, e.target.value)}
                        className="rounded border border-[#27272A] bg-[#111114] px-2 py-1 text-[11px] text-white focus:border-brand focus:outline-none"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(id)}
                          aria-label={`Delete ${task.title}`}
                          className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-[#FDBA74]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </main>
  );
}