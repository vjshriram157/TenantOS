import { useEffect, useState } from 'react';
import { FolderKanban, Plus, Trash2, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGES = {
  active: 'bg-[#84CC16] text-[#09090B]',
  completed: 'bg-[#8B5CF6] text-white',
  archived: 'bg-[#27272A] text-[#A1A1AA]',
};

const STATUS_OPTIONS = ['active', 'completed', 'archived'];

export default function Projects() {
  const { user, tenantId } = useAuth();
  const canModify = user?.role === 'owner' || user?.role === 'admin';

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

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
    setError('');
    try {
      const created = await api.post('/projects', {
        name: form.name.trim(),
        description: form.description.trim(),
        status: form.status,
      });
      const item = created?.project || created?.data || created;
      setProjects((prev) => [item, ...prev]);
      setForm({ name: '', description: '', status: 'active' });
    } catch (err) {
      setError(err.message || 'Failed to create project.');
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
    <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Projects</h1>
          <p className="text-xs text-[#A1A1AA]">
            Manage tenant-scoped workspaces for {(tenantId || 'abc').toLowerCase()}.tenantos.io
          </p>
        </div>
        <button
          type="button"
          onClick={fetchProjects}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#111114] px-4 py-2 text-xs font-medium text-white hover:bg-[#18181B] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-[#EA580C]/40 bg-[#EA580C]/15 px-4 py-2.5 text-xs text-[#FDBA74]">
          {error}
        </p>
      )}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <article className="flex flex-col gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white">
              <Plus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">New Project</h2>
              <p className="text-xs text-[#A1A1AA]">
                {canModify ? 'Owner/Admin access · X-Tenant-ID scoped' : 'Read-only for member role'}
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Project Name</span>
              <input
                type="text"
                minLength={2}
                maxLength={100}
                value={form.name}
                disabled={!canModify || creating}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Q1 Billing Migration"
                required
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none disabled:opacity-50"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Description</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                disabled={!canModify || creating}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Brief goal or scope..."
                className="w-full resize-none rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none disabled:opacity-50"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-white">
              <span>Initial Status</span>
              <select
                value={form.status}
                disabled={!canModify || creating}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none disabled:opacity-50"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={!canModify || creating}
              className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] px-4 py-2 text-xs font-medium text-white shadow-[0_0_24px_rgba(139,92,246,0.35)] hover:opacity-95 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Project'}
            </button>
          </form>
        </article>

        <article className="flex flex-col gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#1F1F23] pb-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[#A78BFA]" />
              <h2 className="text-sm font-semibold text-white">Workspace Projects</h2>
            </div>
            <span className="font-mono text-xs text-[#A1A1AA]">
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[#A1A1AA]">
              <Clock className="h-4 w-4 animate-pulse" />
              <span>Loading projects...</span>
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#27272A] bg-[#09090B] p-8 text-center">
              <p className="text-sm font-medium text-white">No projects yet</p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                {canModify
                  ? 'Create your first project on the left to start tracking tasks.'
                  : 'No projects have been shared with your workspace yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.map((project) => {
                const id = project._id || project.id;
                const status = (project.status || 'active').toLowerCase();
                const badgeClass = STATUS_BADGES[status] || STATUS_BADGES.active;

                return (
                  <div
                    key={id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#27272A] bg-[#09090B] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-white">{project.name}</h3>
                        <p className="mt-1 text-xs text-[#A1A1AA]">
                          {project.description || 'No description provided.'}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${badgeClass}`}>
                        {status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#1F1F23] pt-3 text-xs text-[#A1A1AA]">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#84CC16]" />
                        <span>{project.createdAt ? new Date(project.createdAt).toLocaleDateString() : 'Active workspace'}</span>
                      </span>

                      {canModify && (
                        <div className="flex items-center gap-2">
                          <select
                            value={status}
                            aria-label={`Change status for ${project.name}`}
                            onChange={(e) => handleStatusChange(id, e.target.value)}
                            className="rounded border border-[#27272A] bg-[#111114] px-2 py-1 text-[11px] text-white focus:border-[#8B5CF6] focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDelete(id)}
                            aria-label={`Delete ${project.name}`}
                            className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-[#FDBA74]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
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