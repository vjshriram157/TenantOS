import { useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { DeleteButton, Dialog, ErrorNote, Field } from '../components/ui';

const STATUS_LABELS = { active: 'Active', completed: 'Completed', archived: 'Archived' };
const STATUS_OPTIONS = Object.keys(STATUS_LABELS);

const statusOptions = STATUS_OPTIONS.map((status) => (
  <option key={status} value={status}>
    {STATUS_LABELS[status]}
  </option>
));

export default function Projects() {
  const { user, tenantId } = useAuth();
  const { companyName } = useTenant();
  const canModify = user?.role === 'owner' || user?.role === 'admin';

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({ name: '', description: '', status: 'active' });

  async function fetchProjects() {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/projects');
      const list = Array.isArray(data) ? data : data?.projects || data?.data || [];
      setProjects(list);
    } catch (err) {
      setError(err.message || 'Could not load projects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProjects();
  }, [tenantId]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!canModify || !form.name.trim()) return;

    setCreating(true);
    setFormError('');
    try {
      const created = await api.post('/projects', {
        name: form.name.trim(),
        description: form.description.trim(),
        status: form.status,
      });
      const item = created?.project || created?.data || created;
      setProjects((prev) => [item, ...prev]);
      setForm({ name: '', description: '', status: 'active' });
      setFormOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(projectId, nextStatus) {
    if (!canModify) return;
    setError('');
    try {
      const updated = await api.put(`/projects/${projectId}`, { status: nextStatus });
      const item = updated?.project || updated?.data || updated;
      setProjects((prev) =>
        prev.map((p) => ((p._id || p.id) === projectId ? { ...p, ...item, status: nextStatus } : p))
      );
    } catch (err) {
      setError(err.message || 'Failed to update project status.');
    }
  }

  async function handleDelete(projectId) {
    if (!canModify) return;
    setError('');
    try {
      await api.delete(`/projects/${projectId}`);
      setProjects((prev) => prev.filter((p) => (p._id || p.id) !== projectId));
    } catch (err) {
      setError(err.message || 'Failed to delete project.');
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">Projects</h1>
        <div className="flex gap-3">
          <button type="button" onClick={fetchProjects} disabled={loading} className="btn btn-plain">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canModify && (
            <button type="button" onClick={() => setFormOpen(true)} className="btn btn-main">
              <Plus className="h-4 w-4" />
              New project
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-muted">Loading projects...</p>
      ) : projects.length === 0 ? (
        !error && (
          <p className="mt-8 max-w-md text-lg">
            {canModify
              ? `Create the first project for ${companyName} to start adding tasks.`
              : 'There are no projects yet. An owner or admin can create one.'}
          </p>
        )
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {projects.map((project) => {
            const id = project._id || project.id;
            const status = (project.status || 'active').toLowerCase();

            return (
              <li key={id} className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div className={`min-w-0 ${status === 'archived' ? 'text-muted' : ''}`}>
                  <h2 className="heading text-2xl [overflow-wrap:anywhere]">{project.name}</h2>
                  {project.description && <p className="mt-1.5 max-w-prose">{project.description}</p>}
                  {project.createdAt && (
                    <p className="mt-1.5 text-sm text-muted">
                      Created{' '}
                      {new Date(project.createdAt).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>

                {canModify ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={status}
                      aria-label={`Change status for ${project.name}`}
                      onChange={(e) => handleStatusChange(id, e.target.value)}
                      className="field w-40"
                    >
                      {statusOptions}
                    </select>
                    <DeleteButton name={project.name} onDelete={() => handleDelete(id)} />
                  </div>
                ) : (
                  <p className="shrink-0 font-semibold">{STATUS_LABELS[status]}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={formOpen} title="New project" onClose={() => setFormOpen(false)}>
        <form onSubmit={handleCreate} className="flex flex-col gap-5">
          <Field label="Name">
            <input
              type="text"
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
              className="field"
            />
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
          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              className="field"
            >
              {statusOptions}
            </select>
          </Field>
          <ErrorNote>{formError}</ErrorNote>
          <button type="submit" disabled={creating} className="btn btn-main">
            {creating ? 'Creating...' : 'Create project'}
          </button>
        </form>
      </Dialog>
    </>
  );
}
