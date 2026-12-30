import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Facade from '../components/Facade';
import ThemeToggle from '../components/ThemeToggle';
import { ErrorNote, Field, PasswordInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import api from '../utils/api';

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
  const auth = useAuth();
  const { slug, companyName } = useTenant();

  const token = useMemo(() => getHashToken(), []);
  const [form, setForm] = useState({ fullName: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const update = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');

    if (!token) {
      setLocalError('Missing invite code in the link. Open the full invite URL.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(
        '/invites/accept',
        {
          token,
          fullName: form.fullName.trim(),
          password: form.password,
        },
        slug ? { tenantId: slug } : undefined
      );

      const nextToken = res?.token || res?.accessToken || res?.data?.token;
      const nextUser = res?.user || res?.data?.user;

      if (nextToken) {
        localStorage.setItem('tenantos_token', nextToken);
      }
      if (nextUser) {
        localStorage.setItem('tenantos_user', JSON.stringify(nextUser));
      }

      if (typeof auth?.refreshSession === 'function') {
        await auth.refreshSession();
      }

      navigate('/dashboard', { replace: true });
    } catch (err) {
      setLocalError(
        err?.response?.data?.message || err?.message || 'Could not accept invite.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Facade
        name={companyName}
        address={`${slug}.tenantos.io`}
        seed={slug}
        intro
        className="h-64 md:sticky md:top-0 md:h-screen md:w-[56%]"
      />

      <main className="relative flex flex-1 items-center px-6 py-10 sm:px-10 md:py-20 lg:px-16">
        <ThemeToggle className="absolute right-3 top-3 text-muted hover:text-ink" />

        <div className="w-full max-w-sm">
          <h1 className="heading text-3xl">Join {companyName}</h1>

          {!token && (
            <div className="mt-4">
              <ErrorNote>No invite code found after # in the URL.</ErrorNote>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            <Field label="Your full name">
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                placeholder="Your full name"
                value={form.fullName}
                onChange={update}
                required
                className="field"
              />
            </Field>

            <Field label="Password" hint="At least 8 characters">
              <PasswordInput
                name="password"
                autoComplete="new-password"
                minLength={8}
                value={form.password}
                onChange={update}
                required
              />
            </Field>

            <ErrorNote>{localError}</ErrorNote>

            <button
              type="submit"
              disabled={submitting || !token}
              className="btn btn-main"
            >
              {submitting ? 'Joining workspace...' : 'Join workspace'}
            </button>
          </form>

          <p className="mt-8 text-muted">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-brand-text underline underline-offset-4"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}