import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, FolderKanban, Plus, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useTenant } from '../context/TenantContext';
import { useAuth } from '../context/AuthContext';

const STATUS_STYLES = {
  todo: 'bg-[#27272A] text-[#E4E4E7]',
  'in-progress': 'bg-brand text-on-brand',
  completed: 'bg-[#84CC16] text-[#09090B]',
};

export default function Dashboard() {
  const { companyName, slug } = useTenant();
  const { tenantId } = useAuth();

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get('/projects'),
        api.get('/tasks'),
      ]);
      setProjects(Array.isArray(projRes) ? projRes : projRes?.projects || projRes?.data || []);
      setTasks(Array.isArray(taskRes) ? taskRes : taskRes?.tasks || taskRes?.data || []);
    } catch (err) {
      setError(err.message || 'Could not load workspace overview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [tenantId]);

  const statusCounts = tasks.reduce(
    (acc, task) => {
      const status = (task.status || 'todo').toLowerCase();
      if (status === 'completed') acc.completed += 1;
      else if (status === 'in-progress') acc.inProgress += 1;
      else acc.todo += 1;
      return acc;
    },
    { todo: 0, inProgress: 0, completed: 0 }
  );

  const totalTasks = tasks.length;
  const recentTasks = tasks.slice(0, 5);
  const projectNameById = Object.fromEntries(
    projects.map((p) => [p._id || p.id, p.name])
  );

  const todoPct = totalTasks ? Math.round((statusCounts.todo / totalTasks) * 100) : 0;
  const inProgressPct = totalTasks ? Math.round((statusCounts.inProgress / totalTasks) * 100) : 0;
  const completedPct = totalTasks ? Math.round((statusCounts.completed / totalTasks) * 100) : 0;

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F1F23] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">{companyName}</h1>
          <p className="text-xs text-[#A1A1AA]">{slug}.tenantos.io</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#18181B] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-medium text-on-brand hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Project</span>
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-[#EA580C]/40 bg-[#EA580C]/15 px-4 py-2.5 text-xs text-[#FDBA74]">
          {error}
        </p>
      )}

      {!loading && projects.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#27272A] bg-[#111114] px-6 py-16 text-center">
          <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <FolderKanban className="h-5 w-5" />
          </span>
          <h2 className="text-lg font-semibold text-white">Create your first project</h2>
          <p className="mt-1 max-w-sm text-xs text-[#A1A1AA]">
            Set up a project for {companyName} to start adding and tracking tasks with your team.
          </p>
          <Link
            to="/projects"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-brand px-5 py-2 text-xs font-medium text-on-brand hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create your first project</span>
          </Link>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <p className="text-xs text-[#A1A1AA]">Projects</p>
              <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
                {loading ? '—' : projects.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <p className="text-xs text-[#A1A1AA]">To Do</p>
              <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
                {loading ? '—' : statusCounts.todo}
              </p>
            </div>
            <div className="rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <p className="text-xs text-[#A1A1AA]">In Progress</p>
              <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
                {loading ? '—' : statusCounts.inProgress}
              </p>
            </div>
            <div className="rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <p className="text-xs text-[#A1A1AA]">Completed</p>
              <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
                {loading ? '—' : statusCounts.completed}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <h2 className="text-sm font-semibold text-white">Tasks by Status</h2>
              <div className="flex flex-col gap-4 rounded-xl border border-[#27272A] bg-[#111114] p-5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#27272A]">
                  {todoPct > 0 && <span style={{ width: `${todoPct}%` }} className="bg-[#52525B]" />}
                  {inProgressPct > 0 && <span style={{ width: `${inProgressPct}%` }} className="bg-brand" />}
                  {completedPct > 0 && <span style={{ width: `${completedPct}%` }} className="bg-[#84CC16]" />}
                </div>

                <ul className="flex flex-col gap-2.5 text-xs">
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#A1A1AA]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#52525B]" />
                      To Do
                    </span>
                    <span className="font-medium text-white tabular-nums">
                      {statusCounts.todo} ({todoPct}%)
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#A1A1AA]">
                      <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                      In Progress
                    </span>
                    <span className="font-medium text-white tabular-nums">
                      {statusCounts.inProgress} ({inProgressPct}%)
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#A1A1AA]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#84CC16]" />
                      Completed
                    </span>
                    <span className="font-medium text-white tabular-nums">
                      {statusCounts.completed} ({completedPct}%)
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex flex-col gap-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Recent Tasks</h2>
                <Link to="/tasks" className="text-xs text-[#A1A1AA] hover:text-white">
                  View all tasks
                </Link>
              </div>

              {loading ? (
                <p className="text-xs text-[#A1A1AA]">Loading tasks...</p>
              ) : recentTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#27272A] bg-[#111114] p-6 text-center">
                  <CheckSquare className="mx-auto mb-2 h-5 w-5 text-[#71717A]" />
                  <p className="text-xs text-[#A1A1AA]">No tasks yet. Add one from the Tasks page.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#1F1F23] rounded-xl border border-[#27272A] bg-[#111114]">
                  {recentTasks.map((task) => {
                    const id = task._id || task.id;
                    const status = (task.status || 'todo').toLowerCase();
                    const projectLabel =
                      (typeof task.projectId === 'object'
                        ? task.projectId?.name
                        : projectNameById[task.projectId]) || 'Workspace';

                    return (
                      <div key={id} className="flex items-center justify-between gap-4 px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{task.title}</p>
                          <p className="text-xs text-[#A1A1AA]">{projectLabel}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                            STATUS_STYLES[status] || STATUS_STYLES.todo
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}