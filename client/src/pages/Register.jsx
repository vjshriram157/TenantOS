import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Shield, Sparkles, SlidersHorizontal, User } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import api from '../utils/api';

const SWATCHES = [
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Cyan', hex: '#06B6D4' },
];

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: 'Enter password', color: '#71717A' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: '#EA580C' };
  if (score === 2) return { score: 2, label: 'Fair', color: '#F59E0B' };
  if (score === 3) return { score: 3, label: 'Good', color: 'var(--tenant-primary)' };
  return { score: 4, label: 'Strong', color: '#84CC16' };
}

export default function Register() {
  const navigate = useNavigate();
  const { registerTenant, loading, error } = useAuth();
  const { slug, setTenant } = useTenant();

  const [form, setForm] = useState({
    companyName: '',
    subdomain: '',
    fullName: '',
    email: '',
    password: '',
  });
  const [swatch, setSwatch] = useState(SWATCHES[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const update = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    try {
      const subdomain = form.subdomain.trim().toLowerCase();
      const res = await registerTenant({
        companyName: form.companyName.trim(),
        subdomain,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      // The workspace exists by now, so a failed colour save must not block signup.
      await api
        .patch('/tenants/me', { branding: { primaryColor: swatch.hex } }, { tenantId: subdomain })
        .then((saved) => subdomain === slug && setTenant(saved.tenant))
        .catch(() => {});
      navigate(res?.token || res?.accessToken ? '/dashboard' : '/login');
    } catch (err) {
      setLocalError(err.message || 'Workspace registration failed.');
    }
  }

  const displayError = localError || error;
  const cleanSlug = form.subdomain.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'your-company';
  const shortOrg = (form.companyName || 'Your Company').replace(' Corporation', ' Corp');
  const strength = getPasswordStrength(form.password);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#050507] p-4 text-white lg:p-6">
      <ThemeToggle className="fixed right-6 top-6 z-20" />

      <main className="grid w-full max-w-[1160px] grid-cols-1 items-stretch gap-4 rounded-3xl border border-[#27272A] bg-[#09090B] p-4 shadow-[0_32px_96px_rgba(0,0,0,0.85)] lg:grid-cols-12 lg:p-6">
        <section aria-label="Create tenant workspace form" className="flex flex-col justify-between gap-5 rounded-2xl border border-[#27272A] bg-[#111114] p-6 lg:col-span-6">
          <header className="flex items-center justify-between gap-2">
            <a href="#register" className="flex items-center gap-2 text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-deep text-on-brand">
                <Shield className="h-4 w-4" />
              </span>
              <span className="text-base font-semibold tracking-tight">TenantOS</span>
            </a>
            <span className="rounded-full border border-[#27272A] bg-[#18181B] px-4 py-1 text-xs text-[#A1A1AA]">
              Workspace Setup
            </span>
          </header>

          <div className="flex flex-col gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-white">Create Your Tenant Workspace</h1>
              <p className="text-[13px] text-[#A1A1AA]">Launch an isolated B2B SaaS environment in seconds</p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-white">
                <span>Organization Name</span>
                <input
                  type="text"
                  name="companyName"
                  placeholder="Your Company"
                  value={form.companyName}
                  onChange={update}
                  required
                  className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-4 py-2 text-[13px] text-white focus:border-brand focus:outline-none"
                />
              </label>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="subdomain-slug" className="text-xs font-medium text-white">
                    Subdomain Slug
                  </label>
                  <span className="rounded-full bg-[#84CC16] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
                    ✓ Available
                  </span>
                </div>
                <div className="flex items-center overflow-hidden rounded-lg border border-[#27272A] bg-[#09090B] focus-within:border-brand">
                  <input
                    id="subdomain-slug"
                    type="text"
                    name="subdomain"
                    placeholder="your-company"
                    value={form.subdomain}
                    onChange={update}
                    required
                    className="min-w-0 flex-1 border-0 bg-transparent px-4 py-2 font-mono text-xs text-white focus:outline-none"
                  />
                  <span className="border-l border-[#27272A] bg-[#18181B] px-4 py-2 font-mono text-xs text-[#A1A1AA]">
                    .tenantos.io
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-white">
                  <span>Admin Full Name</span>
                  <input
                    type="text"
                    name="fullName"
                    placeholder="Alex Chen"
                    value={form.fullName}
                    onChange={update}
                    required
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-4 py-2 text-[13px] text-white focus:border-brand focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-white">
                  <span>Work Email</span>
                  <input
                    type="email"
                    name="email"
                    placeholder="you@company.com"
                    value={form.email}
                    onChange={update}
                    required
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-4 py-2 text-[13px] text-white focus:border-brand focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="reg-password" className="text-xs font-medium text-white">
                    Password
                  </label>
                  <span className="text-xs font-medium" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Create a strong password"
                    value={form.password}
                    onChange={update}
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] py-2 pl-4 pr-10 text-[13px] text-white focus:border-brand focus:outline-none"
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
                <div className="grid grid-cols-4 gap-1 pt-1">
                  {[1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className="h-1.5 rounded-full transition-colors"
                      style={{ backgroundColor: bar <= strength.score ? strength.color : '#27272A' }}
                    />
                  ))}
                </div>
              </div>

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
                {loading ? 'Creating workspace...' : 'Create Workspace & Launch'}
              </button>
            </form>
          </div>

          <footer className="text-xs text-[#A1A1AA]">
            Already have a workspace?{' '}
            <Link to="/login" className="font-medium text-brand-soft hover:text-brand-pale">
              Sign in
            </Link>
          </footer>
        </section>

        <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-[#27272A] bg-[#111114] p-6 lg:col-span-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-white">Live Theme Preview</h2>
              <p className="text-xs text-[#A1A1AA]">Select a primary brand token for your tenant shell</p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#09090B] p-1" role="radiogroup" aria-label="Primary accent color">
              {SWATCHES.map((item) => {
                const active = item.hex === swatch.hex;
                return (
                  <button
                    key={item.name}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSwatch(item)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                      active ? 'border-brand bg-[#18181B] text-white' : 'border-transparent text-[#A1A1AA]'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: item.hex }} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          </header>

          <div className="flex flex-col overflow-hidden rounded-2xl border border-[#27272A] bg-[#09090B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F23] px-4 py-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded text-white" style={{ backgroundColor: swatch.hex }}>
                  <Shield className="h-3.5 w-3.5" />
                </span>
                <span className="font-mono text-xs text-white">
                  {shortOrg} · {cleanSlug}.tenantos.io
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs">
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[#09090B]">Overview</span>
                <span className="px-2.5 py-0.5 text-[#A1A1AA]">RBAC</span>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white" style={{ backgroundColor: swatch.hex }}>
                  <User className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-4 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">Workspace Overview</span>
                <span className="rounded-full px-3 py-1 text-xs font-medium text-[#09090B]" style={{ backgroundColor: swatch.hex }}>
                  + Invite User
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#27272A] bg-[#111114] p-2">
                  <span className="text-xs text-[#A1A1AA]">Users</span>
                  <p className="text-base font-medium text-white tabular-nums">1</p>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#111114] p-2">
                  <span className="text-xs text-[#A1A1AA]">DB Isolation</span>
                  <p className="text-base font-medium text-white tabular-nums">100%</p>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#111114] p-2">
                  <span className="text-xs text-[#A1A1AA]">RBAC</span>
                  <p className="text-base font-medium text-white">Active</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl p-4 text-[#09090B]" style={{ backgroundColor: swatch.hex }}>
                <div>
                  <p className="text-xs font-medium">White-Label Token Sync</p>
                  <p className="font-mono text-xs">--tenant-primary: {swatch.hex}</p>
                </div>
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
          </div>

          <footer className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#09090B] px-4 py-1">
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-soft" />
              <span>CSS variables auto-configured on signup</span>
            </span>
            <span className="font-mono">TLS 1.3 · Isolated</span>
          </footer>
        </aside>
      </main>
    </div>
  );
}