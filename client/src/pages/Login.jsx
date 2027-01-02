import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Facade from '../components/Facade';
import ThemeToggle from '../components/ThemeToggle';
import { ErrorNote, Field, PasswordInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';

export default function Login() {
  const navigate = useNavigate();
  const { login, loading, error } = useAuth();
  const { slug, companyName } = useTenant();

  const [form, setForm] = useState({ email: '', password: '' });
  const [localError, setLocalError] = useState('');

  const update = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    try {
      await login({ email: form.email, password: form.password });
      navigate('/dashboard');
    } catch (err) {
      setLocalError(err.message || 'Sign in failed.');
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
          <h1 className="heading text-3xl">Sign in to {companyName}</h1>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            <Field label="Work email">
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={form.email}
                onChange={update}
                required
                className="field"
              />
            </Field>

            <Field label="Password">
              <PasswordInput
                name="password"
                autoComplete="current-password"
                value={form.password}
                onChange={update}
                required
              />
            </Field>

            <ErrorNote>{localError || error}</ErrorNote>

            <button type="submit" disabled={loading} className="btn btn-main">
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-8 text-muted">
            New to TenantOS?{' '}
            <Link to="/register" className="font-semibold text-brand-text underline underline-offset-4">
              Create a workspace
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
