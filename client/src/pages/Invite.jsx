import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';

function getHashToken() {
  const raw = window.location.hash || '';
  const cleaned = raw.replace(/^#/, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('token=')) {
    return decodeURIComponent(cleaned.slice('token='.length)).trim();
  }
  const params = new URLSearchParams(cleaned);
  return (params.get('token') || cleaned).trim();
}

export default function Invite() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const { companyName, slug } = useTenant();

  const token = useMemo(() => getHashToken(), []);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Missing invite code in the link. Open the full invite URL.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/invites/accept', {
        token,
        fullName: fullName.trim(),
        password,
      });

      const nextToken = res?.token || res?.accessToken;
      const nextUser = res?.user;

      if (nextToken) {
        localStorage.setItem('tenantos_token', nextToken);
      }
      if (nextUser) {
        localStorage.setItem('tenantos_user', JSON.stringify(nextUser));
      }

      await refreshSession();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not accept invite.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050507] px-4 text-white">
      <main className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#111114] p-6">
        <p className="font-mono text-xs text-[#A1A1AA]">{slug}.tenantos.io</p>
        <h1 className="mt-1 text-2xl font-semibold">Join Workspace</h1>
        <p className="mt-1 text-xs text-[#A1A1AA]">
          Enter your name and password to join {companyName}.
        </p>

        {!token && (
          <p role="alert" className="mt-4 rounded-lg bg-[#EA580C]/15 px-3 py-2 text-xs text-[#FDBA74]">
            No invite code found after # in the URL.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>Full Name</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              required
              className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2 text-sm text-white focus:border-brand focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>Password (at least 8 characters)</span>
            <input
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              required
              className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2 text-sm text-white focus:border-brand focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-[#EA580C]/15 px-3 py-2 text-xs text-[#FDBA74]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !token}
            className="mt-1 rounded-full bg-brand px-5 py-2 text-sm font-medium text-on-brand hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? 'Joining...' : 'Join Workspace'}
          </button>
        </form>

        <p className="mt-5 text-xs text-[#A1A1AA]">
          Already have an account?{' '}
          <Link to="/login" className="text-brand-soft hover:text-brand-pale">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}