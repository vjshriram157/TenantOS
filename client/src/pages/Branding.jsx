import { useLayoutEffect, useState } from 'react';
import { Palette, Upload, Code, ShieldCheck } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { applyBrandColor, isHexColor } from '../lib/theme';

const ACCENTS = [
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Cyan', hex: '#06B6D4' },
];

const RADII = ['8px', '12px', '16px'];

export default function Branding() {
  const { user } = useAuth();
  const { slug, companyName, primaryColor: savedColor, setTenant } = useTenant();
  const canEdit = user?.role === 'owner' || user?.role === 'admin';

  const [primaryColor, setPrimaryColor] = useState(savedColor);
  const [cardRadius, setCardRadius] = useState('16px');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  // Start from the saved colour, and drop an unsaved preview when leaving the page.
  // A layout effect, so that this clean-up runs before TenantContext applies a new colour.
  useLayoutEffect(() => {
    setPrimaryColor(savedColor);
    return () => applyBrandColor(savedColor);
  }, [savedColor]);

  function applyColor(value) {
    setPrimaryColor(value);
    if (isHexColor(value)) applyBrandColor(value);
  }

  function applyRadius(radius) {
    setCardRadius(radius);
    document.documentElement.style.setProperty('--preview-radius', radius);
  }

  async function handleSave() {
    if (!canEdit) {
      setStatus('Only workspace owners or admins can update branding.');
      return;
    }
    setSaving(true);
    setStatus('');
    try {
      const res = await api.patch('/tenants/me', {
        branding: { primaryColor },
      });
      setTenant(res.tenant);
      setStatus('Theme saved to workspace.');
    } catch (err) {
      setStatus(err.message || 'Could not save theme (check backend connection).');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-4 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Tenant Branding &amp; Settings
        </h1>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !canEdit}
          className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-brand to-brand-deep px-5 py-2 text-xs font-medium text-on-brand shadow-[0_0_24px_var(--tenant-primary-glow)] hover:opacity-95 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Theme'}
        </button>
      </div>

      {status && (
        <p role="status" className="rounded-lg border border-[#27272A] bg-[#111114] px-4 py-2 text-xs text-[#A1A1AA]">
          {status}
        </p>
      )}

      <section className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <article className="flex flex-col justify-between gap-5 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#1F1F23] pb-4">
            <div>
              <p className="text-xs font-medium text-white">Tenant Namespace</p>
              <p className="text-xs text-[#A1A1AA]">Active white-label domain</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#09090B] px-3 py-1 font-mono text-xs text-white">
              <span className="h-2 w-2 rounded-full bg-[#84CC16]" />
              {slug}.tenantos.io
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-white">Workspace Logo</label>
            <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#27272A] bg-[#09090B] p-5 text-center">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#27272A] bg-[#111114] text-brand-soft">
                <Upload className="h-4 w-4" />
              </span>
              <p className="text-xs font-medium text-white">Drop SVG or PNG logo here</p>
              <p className="text-xs text-[#A1A1AA]">Recommended 256×256px · Max 2MB</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white">Primary Accent Color</span>
              <span className="font-mono text-xs text-[#A1A1AA]">--tenant-primary</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((item) => {
                const active = item.hex.toLowerCase() === primaryColor.toLowerCase();
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => applyColor(item.hex)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                      active ? 'border-brand bg-[#18181B] text-white' : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: item.hex }} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="h-9 w-9 shrink-0 rounded-lg border border-[#27272A]" style={{ backgroundColor: primaryColor }} />
              <input
                type="text"
                value={primaryColor}
                onChange={(e) => applyColor(e.target.value.trim())}
                aria-label="Primary accent hex color"
                className="flex-1 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 font-mono text-xs text-white focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-white">Card Border Radius</span>
            <div className="grid grid-cols-3 gap-2">
              {RADII.map((r) => {
                const active = r === cardRadius;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => applyRadius(r)}
                    className={`rounded-lg border py-2 font-mono text-xs ${
                      active ? 'border-brand bg-[#18181B] text-white' : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
        </article>

        <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-7">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium text-white">Live White-Label Preview</h2>
              <p className="text-xs text-[#A1A1AA]">Real-time reflection of {slug}.tenantos.io theme tokens</p>
            </div>
            <span className="rounded-full bg-[#84CC16] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
              {canEdit ? 'Editable' : 'Read-only'}
            </span>
          </header>

          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#27272A] bg-[#09090B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F23] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#09090B]" style={{ backgroundColor: primaryColor }}>
                  <Palette className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-white">{companyName}</span>
                <span className="font-mono text-xs text-[#A1A1AA]">{slug}.tenantos.io</span>
              </div>
              <div className="flex items-center gap-1 text-xs">
                <span className="rounded-full bg-white px-3 py-1 text-[#09090B]">Overview</span>
                <span className="px-3 py-1 text-[#A1A1AA]">Projects</span>
                <span className="px-3 py-1 text-[#A1A1AA]">RBAC</span>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-semibold text-white">{companyName} Workspace Overview</span>
                <span className="rounded-full px-4 py-1.5 text-xs font-medium text-[#09090B]" style={{ backgroundColor: primaryColor }}>
                  + Invite User
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="border border-[#27272A] bg-[#111114] p-4" style={{ borderRadius: cardRadius }}>
                  <span className="text-xs text-[#A1A1AA]">Active Tenant Users</span>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-2xl font-semibold text-white tabular-nums">1,248</span>
                    <span className="rounded-full bg-[#84CC16] px-2 py-0.5 text-xs font-medium text-[#09090B]">▲ +12%</span>
                  </div>
                </div>
                <div className="border border-[#27272A] bg-[#111114] p-4" style={{ borderRadius: cardRadius }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#A1A1AA]">System Isolation</span>
                    <ShieldCheck className="h-4 w-4" style={{ color: primaryColor }} />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-2xl font-semibold text-white tabular-nums">98%</span>
                    <span className="text-xs text-[#A1A1AA]">Isolated</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border border-[#27272A] bg-[#111114] p-3" style={{ borderRadius: cardRadius }}>
                <span className="font-mono text-xs text-[#A1A1AA]">
                  :root {'{'} --tenant-primary: {primaryColor}; --card-radius: {cardRadius}; {'}'}
                </span>
                <Code className="h-4 w-4 text-brand-soft" />
              </div>
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}
