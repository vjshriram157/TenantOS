import { useEffect, useRef } from 'react';
import { useTenant } from '../context/TenantContext';
import {
  Activity,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Database,
  Palette,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

const HEATMAP_ROWS = [
  { label: '10p', cells: ['hatch', 'container', 'violet', 'container', 'violet', 'hatch', 'hatch'] },
  { label: '8p', cells: ['container', 'violet', 'violet', 'lavender', 'violet', 'container', 'lavender'] },
  { label: '4p', cells: ['lavender', 'lavender', 'violet', 'hatch', 'container', 'lavender', 'hatch'] },
  { label: '12p', cells: ['violet', 'lavender', 'container', 'container', 'violet', 'lavender', 'violet'] },
  { label: '8a', cells: ['hatch', 'lavender', 'hatch', 'container', 'container', 'lavender', 'violet'] },
  { label: '4a', cells: ['lavender', 'hatch', 'container', 'container', 'hatch', 'violet', 'hatch'] },
  { label: '12a', cells: ['lavender', 'container', 'container', 'container', 'hatch', 'violet', 'lavender'] },
];

const HEATMAP_CLASS = {
  hatch: 'heatmap-hatch',
  container: 'bg-brand-ink',
  violet: 'bg-brand',
  lavender: 'bg-brand-soft',
};

export default function Dashboard({ onInviteClick }) {
  const { slug, companyName } = useTenant();
  const ticksRef = useRef(null);

  useEffect(() => {
    const container = ticksRef.current;
    if (!container) return;
    container.innerHTML = '';

    const totalTicks = 21;
    const litTicks = 20;
    const radius = 92;
    const isLight = document.documentElement.classList.contains('light');

    for (let i = 0; i < totalTicks; i++) {
      const angleDeg = -180 + (i * 180) / (totalTicks - 1);
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '-5');
      rect.setAttribute('y', String(-radius - 12));
      rect.setAttribute('width', '10');
      rect.setAttribute('height', '22');
      rect.setAttribute('rx', '5');
      rect.setAttribute('transform', `rotate(${angleDeg + 90})`);
      if (i < litTicks) {
        rect.setAttribute('fill', i > 14 ? 'var(--tenant-primary-soft)' : 'var(--tenant-primary)');
      } else {
        rect.setAttribute('fill', isLight ? '#E4E4E7' : '#27272A');
      }
      container.appendChild(rect);
    }
  }, []);

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-4 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <h1 className="text-2xl font-semibold tracking-tight text-white">{companyName} Workspace Overview</h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#111114] px-4 py-2 text-xs font-medium text-white hover:bg-[#18181B]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" />
            <span className="tabular-nums">Dec 17 – Dec 25</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#A1A1AA]" />
          </button>

          <button
            type="button"
            onClick={onInviteClick}
            className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-brand to-brand-deep px-5 py-2 text-xs font-medium text-on-brand shadow-[0_0_24px_var(--tenant-primary-glow)] hover:opacity-95"
          >
            + Invite User
          </button>
        </div>
      </div>

      <section aria-label="Workspace telemetry and security posture" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-9">
          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
            <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#A1A1AA]">
                  <Users className="h-4 w-4" />
                  <h2>Active Tenant Users</h2>
                </div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </header>
              <div className="flex items-center gap-4">
                <span className="text-[40px] font-semibold leading-[44px] tracking-tight text-white tabular-nums">1,248</span>
                <span className="inline-flex items-center rounded-full bg-[#84CC16] px-2.5 py-1 text-xs font-medium text-[#09090B] tabular-nums">
                  ▲ +12%
                </span>
              </div>
            </article>

            <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#A1A1AA]">
                  <Activity className="h-4 w-4" />
                  <h2>API Requests (24h)</h2>
                </div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </header>
              <div className="flex items-center gap-4">
                <span className="text-[40px] font-semibold leading-[44px] tracking-tight text-white tabular-nums">84.2k</span>
                <span className="inline-flex items-center rounded-full bg-[#84CC16] px-2.5 py-1 text-xs font-medium text-[#09090B] tabular-nums">
                  ▲ +8%
                </span>
              </div>
            </article>

            <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#A1A1AA]">
                  <Database className="h-4 w-4" />
                  <h2>Isolated DB Usage</h2>
                </div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </header>
              <div className="flex items-center gap-4">
                <span className="text-[40px] font-semibold leading-[44px] tracking-tight text-white tabular-nums">34.2GB</span>
                <span className="inline-flex items-center rounded-full bg-[#EA580C] px-2.5 py-1 text-xs font-medium text-[#09090B] tabular-nums">
                  78% cap
                </span>
              </div>
            </article>
          </div>

          <div className="grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-7">
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-base font-medium text-white">Cross-Tenant API Traffic</h2>
                <span className="font-mono text-xs text-[#A1A1AA]">p95 · 42ms</span>
              </header>

              <div className="relative w-full pt-2">
                <svg viewBox="0 0 540 205" className="h-auto w-full overflow-visible" role="img" aria-label="Cross-Tenant API Traffic peaking at 14.2k requests">
                  <defs>
                    <linearGradient id="trafficFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--tenant-primary)" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="var(--tenant-primary)" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hoverBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--tenant-primary-soft)" stopOpacity="0.38" />
                      <stop offset="100%" stopColor="var(--tenant-primary)" stopOpacity="0.06" />
                    </linearGradient>
                  </defs>
                  <g stroke="#27272A" strokeWidth="1" strokeDasharray="2 3">
                    {[24, 60, 96, 132, 168].map((y) => (
                      <line key={y} x1="42" y1={y} x2="528" y2={y} />
                    ))}
                  </g>
                  <g fill="#71717A" fontSize="11" textAnchor="end">
                    <text x="34" y="28">20k</text>
                    <text x="34" y="64">15k</text>
                    <text x="34" y="100">10k</text>
                    <text x="34" y="136">5k</text>
                    <text x="34" y="172">0k</text>
                  </g>
                  <rect x="206" y="42" width="24" height="126" rx="12" fill="url(#hoverBarGrad)" />
                  <path
                    d="M 48 148 C 72 118, 92 106, 114 108 C 136 110, 152 142, 174 138 C 194 134, 202 72, 218 68 C 236 64, 248 102, 272 94 C 296 86, 318 46, 348 44 C 378 42, 396 84, 424 92 C 450 99, 466 130, 488 122 C 504 116, 516 96, 526 86 L 526 168 L 48 168 Z"
                    fill="url(#trafficFill)"
                  />
                  <path
                    d="M 48 148 C 72 118, 92 106, 114 108 C 136 110, 152 142, 174 138 C 194 134, 202 72, 218 68 C 236 64, 248 102, 272 94 C 296 86, 318 46, 348 44 C 378 42, 396 84, 424 92 C 450 99, 466 130, 488 122 C 504 116, 516 96, 526 86"
                    fill="none"
                    stroke="var(--tenant-primary-pale)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="218" cy="68" r="5" fill="#FFFFFF" stroke="var(--tenant-primary)" strokeWidth="2.5" />
                  <g transform="translate(174, 24)">
                    <rect x="0" y="0" width="88" height="26" rx="13" fill="#FFFFFF" />
                    <text x="44" y="17" fill="#09090B" fontSize="11.5" fontWeight="600" textAnchor="middle">
                      14.2k reqs
                    </text>
                  </g>
                </svg>
              </div>
            </article>

            <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5 lg:col-span-5">
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-base font-medium text-white">RBAC Security Posture</h2>
                <ShieldCheck className="h-4 w-4 text-[#A1A1AA]" />
              </header>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <div>
                    <p className="text-[32px] font-semibold leading-9 text-white tabular-nums">88</p>
                    <p className="text-xs text-[#A1A1AA]">Allowed Policies</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="h-2.5 w-full rounded bg-[#18181B] border border-[#27272A]" />
                    {Array.from({ length: 7 }).map((_, i) => (
                      <span key={i} className="h-2.5 w-full rounded bg-[#84CC16]" />
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div>
                    <p className="text-[32px] font-semibold leading-9 text-white tabular-nums">12</p>
                    <p className="text-xs text-[#A1A1AA]">Blocked Attempts</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className="h-2.5 w-full rounded bg-[#18181B] border border-[#27272A]" />
                    ))}
                    {Array.from({ length: 3 }).map((_, i) => (
                      <span key={i} className="h-2.5 w-full rounded bg-[#EA580C]" />
                    ))}
                  </div>
                </div>
              </div>

              <footer className="flex items-start gap-2 border-t border-[#1F1F23] pt-2 text-xs text-[#A1A1AA]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                <span>Audit: 12 cross-tenant token requests denied by namespace isolation rules.</span>
              </footer>
            </article>
          </div>
        </div>

        <aside className="flex lg:col-span-3">
          <article className="flex h-full w-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
            <header className="flex flex-col gap-2">
              <h2 className="text-base font-medium text-white">Tenant Activity Heatmap</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1">
                  <span className="heatmap-hatch h-2.5 w-2.5 rounded border border-[#27272A]" />
                  <span>&lt;100</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded border border-brand-deep bg-brand-ink" />
                  <span>&gt;500</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-brand" />
                  <span>&gt;1k reqs</span>
                </span>
              </div>
            </header>

            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-8 items-center gap-1">
                {HEATMAP_ROWS.map((row) => (
                  <FragmentRow key={row.label} row={row} />
                ))}
              </div>
              <div className="grid grid-cols-8 gap-1 pt-1 text-center text-xs text-[#A1A1AA]">
                <span />
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex h-1.5 w-full gap-1 overflow-hidden rounded-full">
                <span className="w-[28%] rounded-full bg-brand" />
                <span className="w-[60%] rounded-full bg-[#84CC16]" />
                <span className="w-[12%] rounded-full bg-[#27272A]" />
              </div>
              <div className="grid grid-cols-3 gap-1 text-xs">
                <div>
                  <p className="text-base font-medium text-white tabular-nums">28%</p>
                  <p className="text-[#A1A1AA]">Admin</p>
                </div>
                <div>
                  <p className="text-base font-medium text-white tabular-nums">60%</p>
                  <p className="text-[#A1A1AA]">Member</p>
                </div>
                <div>
                  <p className="text-base font-medium text-white tabular-nums">12%</p>
                  <p className="text-[#A1A1AA]">Guest</p>
                </div>
              </div>
            </div>

            <footer className="flex items-start gap-2 rounded-xl border border-[#1F1F23] bg-[#18181B] p-3 text-xs text-[#A1A1AA]">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-soft" />
              <span>Peak tenant API concurrency occurs 12pm–4pm UTC across Member service tokens.</span>
            </footer>
          </article>
        </aside>
      </section>

      <section aria-label="White-labeling, role distribution, and isolation score" className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        <article className="relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-deep p-5 text-on-brand shadow-[0_0_36px_var(--tenant-primary-glow)]">
          <header className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-brand-ink px-3 py-1 text-xs text-brand-pale">
              <Palette className="h-3.5 w-3.5" />
              <span>White-Label</span>
            </span>
          </header>
          <p className="text-xl font-semibold leading-snug">
            Dynamic Theme Active — CSS variables synced across {slug}.tenantos.io
          </p>
          <footer className="flex items-center gap-1 pt-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className={`h-3 flex-1 rounded ${i < 6 ? 'bg-on-brand' : 'bg-on-brand/30'}`} />
            ))}
          </footer>
        </article>

        <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-base font-medium text-white">Role Distribution</h2>
            <span className="rounded-full border border-[#27272A] bg-[#18181B] px-3 py-1 text-xs text-[#A1A1AA]">
              All Roles
            </span>
          </header>
          <div className="flex items-center gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle cx="60" cy="60" r="46" fill="none" stroke="#27272A" strokeWidth="14" />
                <circle cx="60" cy="60" r="46" fill="none" stroke="var(--tenant-primary)" strokeWidth="14" strokeDasharray="134 289" />
                <circle cx="60" cy="60" r="46" fill="none" stroke="var(--tenant-primary-deep)" strokeWidth="14" strokeDasharray="65 289" strokeDashoffset="-139" />
                <circle cx="60" cy="60" r="46" fill="none" stroke="#3F3F46" strokeWidth="14" strokeDasharray="43 289" strokeDashoffset="-209" />
                <circle cx="60" cy="60" r="46" fill="none" stroke="var(--tenant-primary-pale)" strokeWidth="14" strokeDasharray="31 289" strokeDashoffset="-257" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-semibold text-white tabular-nums">1,248</span>
                <span className="text-xs text-[#A1A1AA]">Total</span>
              </div>
            </div>
            <ul className="flex flex-1 flex-col gap-2 text-xs">
              <li className="flex items-center justify-between"><span className="text-[#A1A1AA]">Admin</span><span className="font-medium text-white tabular-nums">12%</span></li>
              <li className="flex items-center justify-between"><span className="text-[#A1A1AA]">Manager</span><span className="font-medium text-white tabular-nums">24%</span></li>
              <li className="flex items-center justify-between"><span className="text-[#A1A1AA]">Developer</span><span className="font-medium text-white tabular-nums">48%</span></li>
              <li className="flex items-center justify-between"><span className="text-[#A1A1AA]">Guest</span><span className="font-medium text-white tabular-nums">16%</span></li>
            </ul>
          </div>
        </article>

        <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#27272A] bg-[#111114] p-5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-base font-medium text-white">System Isolation Score</h2>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#27272A] bg-[#18181B] text-[#A1A1AA]">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </header>
          <div className="relative flex flex-col items-center justify-end pt-2">
            <svg viewBox="0 0 240 132" className="h-auto w-full max-w-[240px]">
              <g ref={ticksRef} transform="translate(120, 118)" />
            </svg>
            <div className="absolute bottom-2 flex flex-col items-center">
              <span className="text-[32px] font-semibold leading-9 text-white tabular-nums">98%</span>
              <span className="text-xs text-[#A1A1AA]">Isolated</span>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}

function FragmentRow({ row }) {
  return (
    <>
      <span className="text-xs text-[#A1A1AA]">{row.label}</span>
      {row.cells.map((cell, idx) => (
        <span key={idx} className={`h-6 rounded ${HEATMAP_CLASS[cell]}`} />
      ))}
    </>
  );
}