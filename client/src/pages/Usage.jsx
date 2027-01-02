import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { ErrorNote } from '../components/ui';

const ROWS = [
  { name: 'users', label: 'People', text: 'Everyone who can sign in. Invites count once they are accepted.' },
  { name: 'projects', label: 'Projects', text: 'Active, completed and archived projects.' },
  { name: 'tasks', label: 'Tasks', text: 'Tasks in every project, including finished ones.' },
];

export default function Usage() {
  const { user } = useAuth();
  const { companyName } = useTenant();
  const isOwner = user?.role === 'owner';

  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(isOwner);
  const [error, setError] = useState('');

  async function loadUsage() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/tenants/me/usage');
      setUsage(res.usage);
    } catch (err) {
      setError(err.message || 'Could not load usage. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isOwner) loadUsage();
  }, [isOwner]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">Usage</h1>
        {isOwner && (
          <button type="button" onClick={loadUsage} disabled={loading} className="btn btn-plain">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>
      <p className="mt-4 max-w-prose">
        {isOwner ? `What ${companyName} is using right now.` : 'Only the owner can see usage.'}
      </p>

      {error && (
        <div className="mt-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && !usage && <p className="mt-8 text-muted">Counting...</p>}

      {isOwner && usage && (
        <dl className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
          {ROWS.map(({ name, label, text }) => (
            <div key={name} className="flex items-center justify-between gap-6 py-5">
              <dt className="min-w-0">
                <span className="block text-lg font-semibold">{label}</span>
                <span className="block max-w-prose text-muted">{text}</span>
              </dt>
              <dd className="heading shrink-0 text-4xl">{usage[name].toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
