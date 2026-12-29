import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import Facade from '../components/Facade';
import ThemeToggle from '../components/ThemeToggle';
import { ErrorNote, Field, PasswordInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { textColorOn } from '../lib/theme';
import api from '../utils/api';

const SWATCHES = [
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Cyan', hex: '#06B6D4' },
];

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

function getPasswordStrength(password) {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.max(1, score);
}

function getSubdomainLoginUrl(subdomain) {
  const clean = (subdomain || '').trim().toLowerCase();
  const { protocol, hostname, port } = window.location;
  const portPart = port ? `:${port}` : '';

  if (!clean) return '/login';
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    return `${protocol}//${clean}.localhost${portPart}/login`;
  }
  return '/login';
}

export default function Register() {
  const navigate = useNavigate();
  const { registerTenant, login, loading, error } = useAuth();
  const { slug, setTenant } = useTenant();

  const [form, setForm] = useState({
    companyName: '',
    subdomain: '',
    fullName: '',
    email: '',
    password: '',
  });
  const [swatch, setSwatch] = useState(SWATCHES[0]);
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
        .patch(
          '/tenants/me',
          { branding: { primaryColor: swatch.hex } },
          // Signup does not store the token, so send it here.
          { tenantId: subdomain, headers: { Authorization: `Bearer ${res.token}` } }
        )
        .then((saved) => subdomain === slug && setTenant(saved.tenant))
        .catch(() => {});

      // A session belongs to one address, so only sign in when already on the new one.
      if (subdomain === slug) {
        await login({ email: form.email.trim(), password: form.password });
        navigate('/dashboard');
      } else {
        window.location.replace(getSubdomainLoginUrl(subdomain));
      }
    } catch (err) {
      setLocalError(err.message || 'Workspace registration failed.');
    }
  }

  const previewSlug = form.subdomain.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'your-company';
  const strength = getPasswordStrength(form.password);

  return (
    <div
      className="brand-scope flex min-h-screen flex-col bg-page text-ink md:flex-row"
      style={{ '--tenant-primary': swatch.hex, '--tenant-on-primary': textColorOn(swatch.hex) }}
    >
      <Facade
        name={form.companyName.trim() || 'Your company'}
        address={`${previewSlug}.tenantos.io`}
        seed={previewSlug}
        className="h-64 md:sticky md:top-0 md:h-screen md:w-1/2"
      />

      <main className="relative flex flex-1 items-center px-6 py-10 sm:px-10 md:py-16 lg:px-16">
        <ThemeToggle className="absolute right-3 top-3 text-muted hover:text-ink" />

        <div className="w-full max-w-md">
          <h1 className="heading text-3xl">Create your workspace</h1>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            <Field label="Company name">
              <input
                type="text"
                name="companyName"
                autoComplete="organization"
                value={form.companyName}
                onChange={update}
                required
                className="field"
              />
            </Field>

            <Field label="Workspace address">
              <span className="relative block">
                <input
                  type="text"
                  name="subdomain"
                  placeholder="your-company"
                  value={form.subdomain}
                  onChange={update}
                  required
                  className="field pr-28"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-muted">
                  .tenantos.io
                </span>
              </span>
            </Field>

            <fieldset>
              <legend className="mb-1.5 font-semibold">Company colour</legend>
              <div className="flex gap-3">
                {SWATCHES.map((item) => (
                  <label
                    key={item.name}
                    className="relative flex h-14 flex-1 cursor-pointer items-end justify-between rounded-lg px-3 py-2 text-sm font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
                    style={{ backgroundColor: item.hex, color: textColorOn(item.hex) }}
                  >
                    <input
                      type="radio"
                      name="colour"
                      checked={item.hex === swatch.hex}
                      onChange={() => setSwatch(item)}
                      className="sr-only"
                    />
                    {item.name}
                    {item.hex === swatch.hex && <Check aria-hidden="true" className="h-5 w-5" strokeWidth={3} />}
                  </label>
                ))}
              </div>
            </fieldset>

            <Field label="Your full name">
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                value={form.fullName}
                onChange={update}
                required
                className="field"
              />
            </Field>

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

            <Field label="Password" hint={STRENGTH_LABELS[strength] || 'At least 8 characters'}>
              <PasswordInput
                name="password"
                autoComplete="new-password"
                value={form.password}
                onChange={update}
                required
                minLength={8}
              />
            </Field>

            <ErrorNote>{localError || error}</ErrorNote>

            <button type="submit" disabled={loading} className="btn btn-main">
              {loading ? 'Creating workspace...' : 'Create workspace'}
            </button>
          </form>

          <p className="mt-8 text-muted">
            Already have a workspace?{' '}
            <Link to="/login" className="font-semibold text-brand-text underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
