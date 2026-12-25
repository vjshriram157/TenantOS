import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Palette, Shield, ShieldCheck } from 'lucide-react';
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

      <main className="grid w-full max-w-[1040px] grid-cols-1 overflow-hidden rounded-3xl border border-[#27272A] bg-[#09090B] shadow-[0_32px_96px_rgba(0,0,0,0.85)] lg:grid-cols-12">
        <section aria-label="Tenant sign in form" className="flex flex-col justify-between gap-6 p-6 lg:col-span-6 lg:p-8">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <a href="#login" className="flex items-center gap-2 text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-deep text-on-brand">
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
              <p className="text-[13px] text-[#A1A1AA]">Isolated multi-tenant workspace</p>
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
                <span className="flex items-center justify-between">
                  <span>Password</span>
                  <a href="#reset" className="text-brand-soft hover:text-brand-pale">
                    Forgot password?
                  </a>
                </span>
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
                className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-brand to-brand-deep px-5 py-2 text-[13px] font-medium text-on-brand shadow-[0_0_24px_var(--tenant-primary-glow)] hover:opacity-95 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="flex items-center gap-4">
              <span className="h-px flex-1 bg-[#27272A]" />
              <span className="text-xs text-[#A1A1AA]">or</span>
              <span className="h-px flex-1 bg-[#27272A]" />
            </div>

            <button
              type="button"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#27272A] bg-[#111114] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#18181B]"
            >
              <ShieldCheck className="h-4 w-4 text-[#A1A1AA]" />
              <span>Continue with SSO / SAML</span>
            </button>
          </div>

          <footer className="text-xs text-[#A1A1AA]">
            New organization?{' '}
            <Link to="/register" className="font-medium text-brand-soft hover:text-brand-pale">
              Create a workspace
            </Link>
          </footer>
        </section>

        <aside className="flex flex-col justify-between gap-4 border-t border-[#27272A] bg-[#111114] p-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:p-8">
          <article className="relative flex min-h-[240px] flex-1 flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-deep p-6 text-on-brand shadow-[0_0_36px_var(--tenant-primary-glow)]">
            <header className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-brand-ink px-4 py-1 text-xs text-brand-pale">
                <Palette className="h-3.5 w-3.5" />
                <span>Dynamic Theme</span>
              </span>
              <span className="rounded-full bg-brand-ink/90 px-2.5 py-1 font-mono text-xs text-brand-pale">
                --tenant-primary
              </span>
            </header>

            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">{companyName} · White-Label Theme Active</h2>
              <p className="text-[13px] opacity-90">
                Scoped CSS variables, custom domain routing, and tenant-level SAML enforcement are synced for this workspace.
              </p>
            </div>

            <footer className="flex items-center gap-1 pt-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className={`h-2.5 flex-1 rounded ${i < 6 ? 'bg-on-brand' : 'bg-on-brand/30'}`} />
              ))}
            </footer>
          </article>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-2xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#84CC16] text-[#09090B]">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-white">Isolated DB Node</p>
                <p className="font-mono text-xs text-[#A1A1AA]">us-east-1a · mongo</p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#84CC16] text-[#09090B]">
                <Check className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-white">RBAC Enforced</p>
                <p className="font-mono text-xs text-[#A1A1AA]">88 active policies</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#09090B] p-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-brand/40 bg-brand-ink text-brand-pale">
                <Shield className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">98% Isolation Score</p>
                <p className="text-xs text-[#A1A1AA]">Zero cross-tenant leakage detected</p>
              </div>
            </div>
            <span className="rounded-full bg-[#84CC16] px-4 py-1 text-xs font-medium text-[#09090B] tabular-nums">
              Verified
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
}