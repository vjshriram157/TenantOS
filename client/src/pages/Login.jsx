import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Palette } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';

export default function Login() {
  const navigate = useNavigate();
  const { login, loading, error } = useAuth();
  const { slug, companyName } = useTenant();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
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

  const displayError = localError || error;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#050507] p-4 text-white lg:p-6">
      <ThemeToggle className="fixed right-6 top-6 z-20" />

      <main className="grid w-full max-w-[960px] grid-cols-1 overflow-hidden rounded-3xl border border-[#27272A] bg-[#09090B] lg:grid-cols-12">
        <section aria-label="Tenant sign in form" className="flex flex-col justify-between gap-6 p-6 lg:col-span-6 lg:p-8">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <a href="#login" className="flex items-center gap-2 text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-on-brand">
                <span className="text-sm font-semibold uppercase">{companyName.charAt(0)}</span>
              </span>
              <span className="text-base font-semibold tracking-tight">{companyName}</span>
            </a>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#111114] px-4 py-1 font-mono text-xs text-[#A1A1AA]">
              <span className="h-2 w-2 rounded-full bg-[#84CC16]" />
              {slug}.tenantos.io
            </span>
          </header>

          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">Sign in to {companyName}</h1>
              <p className="text-[13px] text-[#A1A1AA]">Access your workspace projects and tasks</p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-white">
                <span>Work Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={form.email}
                  onChange={update}
                  required
                  className="w-full rounded-lg border border-[#27272A] bg-[#111114] px-4 py-2 text-[13px] text-white placeholder:text-[#A1A1AA]/60 focus:border-brand focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-white">
                <span>Password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={form.password}
                    onChange={update}
                    required
                    className="w-full rounded-lg border border-[#27272A] bg-[#111114] py-2 pl-4 pr-10 text-[13px] text-white placeholder:text-[#A1A1AA]/60 focus:border-brand focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 text-[#A1A1AA] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {displayError && (
                <p role="alert" className="rounded-lg bg-[#EA580C]/15 px-3 py-2 text-xs text-[#FDBA74]">
                  {displayError}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-brand px-5 py-2 text-[13px] font-medium text-on-brand hover:opacity-95 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>

          <footer className="text-xs text-[#A1A1AA]">
            New organization?{' '}
            <Link to="/register" className="font-medium text-brand-soft hover:text-brand-pale">
              Create a workspace
            </Link>
          </footer>
        </section>

        <aside className="flex flex-col justify-between gap-4 border-t border-[#27272A] bg-[#111114] p-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:p-8">
          <article className="flex flex-1 flex-col justify-between gap-5 rounded-2xl bg-brand p-6 text-on-brand">
            <header className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3.5 py-1 text-xs font-medium">
                <Palette className="h-3.5 w-3.5" />
                <span>{companyName}</span>
              </span>
            </header>

            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">Manage projects and tasks in one place</h2>
              <p className="text-[13px] opacity-90">
                Sign in to view your team&apos;s projects, track task progress, and customize your workspace theme.
              </p>
            </div>

            <footer className="font-mono text-xs opacity-80">
              {slug}.tenantos.io
            </footer>
          </article>
        </aside>
      </main>
    </div>
  );
}