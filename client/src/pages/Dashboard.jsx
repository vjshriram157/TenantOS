import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useTenant } from '../context/TenantContext';
import { useAuth } from '../context/AuthContext';
import { ErrorNote, StatusLabel } from '../components/ui';
import { PRIORITIES, STATUS_LABELS, idOf, priorityOf, projectIdOf, statusOf } from '../lib/tasks';

const PANES = {
  completed: 'pane pane-full',
  'in-progress': 'pane pane-half',
  todo: 'pane',
};
// Lit windows first, so the row fills up from the left as work gets done.
const PANE_ORDER = ['completed', 'in-progress', 'todo'];
// Beyond this many tasks the titles no longer fit inside the windows.
const MAX_TITLED_PANES = 8;

function headline(done, total) {
  if (total === 0) return 'No tasks yet';
  if (done === total) return total === 1 ? 'Your task is done' : `All ${total} tasks are done`;
  return `${done} of ${total} tasks done`;
}

export default function Dashboard() {
  const { companyName } = useTenant();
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

  const tasksWith = (status) => tasks.filter((task) => statusOf(task) === status);
  const panes = PANE_ORDER.flatMap(tasksWith);
  const doneCount = tasksWith('completed').length;
  const projectNames = Object.fromEntries(projects.map((project) => [idOf(project), project.name]));
  const upNext = tasks
    .filter((task) => statusOf(task) !== 'completed')
    .sort((a, b) => PRIORITIES.indexOf(priorityOf(b)) - PRIORITIES.indexOf(priorityOf(a)))
    .slice(0, 5);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">
          {loading || error ? 'Overview' : headline(doneCount, tasks.length)}
        </h1>
        <div className="flex gap-3">
          <button type="button" onClick={loadDashboard} disabled={loading} className="btn btn-plain">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link to="/tasks" className="btn btn-main">
            Open tasks
          </Link>
        </div>
      </div>

      {error && (
        <div className="mt-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && <p className="mt-8 text-muted">Loading your projects and tasks...</p>}

      {!loading && !error && tasks.length === 0 && (
        <section className="mt-8 rounded-2xl bg-brand px-6 py-14 text-on-brand sm:px-10">
          <p className="heading max-w-lg text-2xl">
            {projects.length === 0
              ? `Create a project for ${companyName}, then add its first task.`
              : 'Add a task and its window will appear here.'}
          </p>
          <Link
            to={projects.length === 0 ? '/projects' : '/tasks'}
            className="btn mt-6 bg-page text-ink"
          >
            {projects.length === 0 ? 'Go to projects' : 'Go to tasks'}
          </Link>
        </section>
      )}

      {!loading && tasks.length > 0 && (
        <>
          <section aria-label="Tasks by status" className="mt-8 rounded-2xl bg-brand px-5 pt-6 text-on-brand sm:px-8 sm:pt-8">
            {panes.length <= MAX_TITLED_PANES ? (
              <ul className="flex flex-wrap gap-3 sm:gap-4">
                {panes.map((task) => {
                  const status = statusOf(task);
                  return (
                    <li key={idOf(task)} className="min-w-28 max-w-72 flex-1">
                      <Link
                        to="/tasks"
                        className={`flex h-52 flex-col justify-end p-4 sm:h-60 ${PANES[status]}`}
                      >
                        <span className="line-clamp-3 font-semibold leading-snug [overflow-wrap:anywhere]">{task.title}</span>
                        <span className="mt-1 text-sm">{STATUS_LABELS[status]}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {panes.map((task) => (
                  <li key={idOf(task)}>
                    <span
                      role="img"
                      title={task.title}
                      aria-label={`${task.title}, ${STATUS_LABELS[statusOf(task)]}`}
                      className={`block h-16 w-10 ${PANES[statusOf(task)]}`}
                    />
                  </li>
                ))}
              </ul>
            )}
            <dl className="flex flex-wrap gap-x-8 gap-y-1 py-5 text-base font-semibold">
              {PANE_ORDER.map((status) => (
                <div key={status} className="flex gap-2">
                  <dd className="tabular-nums">{tasksWith(status).length}</dd>
                  <dt>{STATUS_LABELS[status].toLowerCase()}</dt>
                </div>
              ))}
            </dl>
          </section>

          <div className="mt-12 grid gap-12 lg:grid-cols-2">
            <section>
              <h2 className="heading text-2xl">Up next</h2>
              {upNext.length === 0 ? (
                <p className="mt-4 text-muted">Nothing left to do.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {upNext.map((task) => (
                    <li key={idOf(task)} className="flex items-center justify-between gap-4 py-3.5">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{task.title}</span>
                        <span className="block truncate text-sm text-muted">{projectNames[projectIdOf(task)]}</span>
                      </span>
                      <span className="text-sm">
                        <StatusLabel status={statusOf(task)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="heading text-2xl">Projects</h2>
              <ul className="mt-3 divide-y divide-line">
                {projects.map((project) => {
                  const own = tasks.filter((task) => projectIdOf(task) === idOf(project));
                  const done = own.filter((task) => statusOf(task) === 'completed').length;
                  return (
                    <li key={idOf(project)} className="py-3.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="truncate font-semibold">{project.name}</span>
                        <span className="shrink-0 text-sm text-muted">
                          {own.length === 0 ? 'No tasks' : `${done} of ${own.length} done`}
                        </span>
                      </div>
                      <div aria-hidden="true" className="mt-2.5 h-1.5 bg-line">
                        <div
                          className="h-full bg-brand-text"
                          style={{ width: `${own.length ? (done / own.length) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
