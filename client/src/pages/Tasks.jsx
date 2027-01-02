import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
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

const assignedUserId = (task) => {
  const assigned = task?.assignedTo;
  if (!assigned) return '';
  return typeof assigned === 'object' ? idOf(assigned) : String(assigned);
};

export default function Tasks() {
  const { user, tenantId } = useAuth();
  const role = (user?.role || '').toLowerCase();
  const canDelete = role === 'owner' || role === 'admin';

  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);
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
    assignedTo: '',
  });

  async function fetchProjects() {
    try {
      const data = await api.get('/projects');
      const list = Array.isArray(data) ? data : data?.projects || data?.data || [];
      setProjects(list);

      if (list.length > 0) {
        setForm((prev) => ({
          ...prev,
          projectId: prev.projectId || idOf(list[0]),
        }));
      }
    } catch {
      // Non-blocking: task list can still load or display its own error.
    }
  }

  async function fetchMembers() {
    try {
      const data = await api.get('/users');
      setMembers(Array.isArray(data?.users) ? data.users : []);
    } catch {
      setMembers([]);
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

      const filtered = list.filter((task) => {
        const matchesStatus =
          !statusFilter || (task.status || '').toLowerCase() === statusFilter;
        const matchesPriority =
          !priorityFilter || (task.priority || '').toLowerCase() === priorityFilter;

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
    fetchMembers();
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
        ...(form.assignedTo ? { assignedTo: form.assignedTo } : {}),
      };

      const created = await api.post('/tasks', payload);
      const item = created?.task || created?.data || created;

      const matchesProject =
        !selectedProjectId || selectedProjectId === form.projectId;
      const matchesStatus =
        !selectedStatus ||
        (item?.status || form.status).toLowerCase() === selectedStatus;
      const matchesPriority =
        !selectedPriority ||
        (item?.priority || form.priority).toLowerCase() === selectedPriority;

      if (matchesProject && matchesStatus && matchesPriority) {
        setTasks((prev) => [item, ...prev]);
      }

      setForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        assignedTo: '',
      }));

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
      const updated = await api.put(`/tasks/${taskId}`, {
        status: nextStatus,
      });

      const item = updated?.task || updated?.data || updated;

      setTasks((prev) => {
        const mapped = prev.map((task) =>
          idOf(task) === taskId
            ? { ...task, ...item, status: nextStatus }
            : task
        );

        if (!selectedStatus) return mapped;

        return mapped.filter(
          (task) => (task.status || '').toLowerCase() === selectedStatus
        );
      });
    } catch (err) {
      setError(err.message || 'Failed to update task status.');
    }
  }

  async function handleAssigneeChange(taskId, nextAssignee) {
    setError('');

    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        assignedTo: nextAssignee || null,
      });

      const item = updated?.task || updated?.data || updated;

      setTasks((prev) =>
        prev.map((task) =>
          idOf(task) === taskId
            ? { ...task, ...item, assignedTo: nextAssignee || null }
            : task
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to update task assignment.');
    }
  }

  async function handleDelete(taskId) {
    setError('');

    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => prev.filter((task) => idOf(task) !== taskId));
    } catch (err) {
      setError(err.message || 'Failed to delete task.');
    }
  }

  const projectNames = Object.fromEntries(
    projects.map((project) => [idOf(project), project.name])
  );

  const memberNames = Object.fromEntries(
    members.map((member) => [String(member.id), member.fullName])
  );

  const projectOptions = options(Object.keys(projectNames), projectNames);

  // Search and assignment filters are applied together with existing filters.
  const visibleTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch =
        !query ||
        (task.title || '').toLowerCase().includes(query) ||
        (task.description || '').toLowerCase().includes(query);

      const matchesAssignee =
        !assignedToMe ||
        Boolean(user?.id) && assignedUserId(task) === String(user.id);

      return matchesSearch && matchesAssignee;
    });
  }, [tasks, searchQuery, assignedToMe, user?.id]);

  const columns = selectedStatus ? [selectedStatus] : TASK_STATUSES;

  const hasActiveFilters =
    selectedProjectId ||
    selectedStatus ||
    selectedPriority ||
    searchQuery.trim() ||
    assignedToMe;

  function clearFilters() {
    setSearchQuery('');
    setAssignedToMe(false);
    setSelectedProjectId('');
    setSelectedStatus('');
    setSelectedPriority('');
    fetchTasks('', '', '');
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">Tasks</h1>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() =>
              fetchTasks(selectedProjectId, selectedStatus, selectedPriority)
            }
            disabled={loading}
            className="btn btn-plain"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setFormOpen(true);
            }}
            className="btn btn-main"
          >
            <Plus className="h-4 w-4" />
            New task
          </button>
        </div>
      </div>

      {/* Search and quick assignment filter */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks by title or description..."
            aria-label="Search tasks"
            className="field w-full pl-10 pr-10"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear task search"
              className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setAssignedToMe((prev) => !prev)}
          aria-pressed={assignedToMe}
          className={`btn ${
            assignedToMe ? 'btn-main' : 'btn-plain'
          }`}
        >
          Assigned to me
        </button>
      </div>

      {/* Existing filters */}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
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

      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted" role="status" aria-live="polite">
            {visibleTasks.length} matching {visibleTasks.length === 1 ? 'task' : 'tasks'}
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="btn btn-plain text-sm"
          >
            <X className="h-4 w-4" />
            Clear filters
          </button>
        </div>
      )}

      {error && (
        <div className="mt-6">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <p className="mt-8 text-muted">Loading tasks...</p>
      ) : visibleTasks.length === 0 ? (
        !error && (
          <p className="mt-8 text-lg" role="status" aria-live="polite">
            {hasActiveFilters
              ? 'No tasks match your search or selected filters.'
              : 'No tasks yet. Add the first one with New task.'}
          </p>
        )
      ) : (
        <div
          className={`mt-8 grid items-start gap-x-6 gap-y-10 ${
            selectedStatus ? '' : 'md:grid-cols-3'
          }`}
        >
          {columns.map((column) => {
            const inColumn = visibleTasks.filter(
              (task) => statusOf(task) === column
            );

            return (
              <section
                key={column}
                aria-label={STATUS_LABELS[column]}
                className="min-w-0"
              >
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
                      const assigneeId = assignedUserId(task);
                      const assigneeName = memberNames[assigneeId];

                      return (
                        <li key={id} className="py-4">
                          <h3 className="text-base font-semibold leading-snug [overflow-wrap:anywhere]">
                            {task.title}
                          </h3>

                          {task.description && (
                            <p className="mt-1 [overflow-wrap:anywhere]">
                              {task.description}
                            </p>
                          )}

                          <p className="mt-1 text-sm text-muted">
                            {projectNames[projectIdOf(task)] || 'Project'},{' '}
                            <span
                              className={
                                priority === 'high'
                                  ? 'font-bold text-ink'
                                  : ''
                              }
                            >
                              {PRIORITY_LABELS[priority].toLowerCase()} priority
                            </span>
                          </p>

                          {canDelete ? (
                            <div className="mt-3">
                              <label
                                htmlFor={`assignee-${id}`}
                                className="mb-1 block text-sm font-medium"
                              >
                                Assigned to
                              </label>

                              <select
                                id={`assignee-${id}`}
                                value={assigneeId}
                                onChange={(e) =>
                                  handleAssigneeChange(id, e.target.value)
                                }
                                aria-label={`Change assignee for ${task.title}`}
                                className="field w-full py-1.5 text-sm"
                              >
                                <option value="">Unassigned</option>
                                {members.map((member) => (
                                  <option key={member.id} value={member.id}>
                                    {member.fullName}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-muted">
                              Assigned to: {assigneeName || 'Unassigned'}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
                            <select
                              value={column}
                              aria-label={`Change status for ${task.title}`}
                              onChange={(e) =>
                                handleStatusChange(id, e.target.value)
                              }
                              className="field w-36 py-1.5 text-sm"
                            >
                              {options(TASK_STATUSES, STATUS_LABELS)}
                            </select>

                            {canDelete && (
                              <DeleteButton
                                name={task.title}
                                onDelete={() => handleDelete(id)}
                              />
                            )}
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

      <Dialog
        open={formOpen}
        title="New task"
        onClose={() => setFormOpen(false)}
      >
        {projects.length === 0 ? (
          <>
            <p>
              Every task belongs to a project, so create a project first.
            </p>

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
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                required
                className="field"
              />
            </Field>

            <Field label="Project">
              <select
                value={form.projectId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    projectId: e.target.value,
                  }))
                }
                className="field"
              >
                {projectOptions}
              </select>
            </Field>

            <Field label="Assign to" hint="Optional">
              <select
                value={form.assignedTo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    assignedTo: e.target.value,
                  }))
                }
                className="field"
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} ({member.role})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Description" hint="Optional">
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="field resize-none"
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      status: e.target.value,
                    }))
                  }
                  className="field"
                >
                  {options(TASK_STATUSES, STATUS_LABELS)}
                </select>
              </Field>

              <Field label="Priority">
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: e.target.value,
                    }))
                  }
                  className="field"
                >
                  {options(PRIORITIES, PRIORITY_LABELS)}
                </select>
              </Field>
            </div>

            <ErrorNote>{formError}</ErrorNote>

            <button
              type="submit"
              disabled={creating}
              className="btn btn-main"
            >
              {creating ? 'Creating...' : 'Create task'}
            </button>
          </form>
        )}
      </Dialog>
    </>
  );
}
