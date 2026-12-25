import {
  Bell,
  CheckSquare,
  ChevronsUpDown,
  LayoutGrid,
  LogOut,
  Search,
  Shield,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import ThemeToggle from './ThemeToggle';

const TABS = [
  { id: 'Overview', label: 'Overview', icon: LayoutGrid },
  { id: 'Projects', label: 'Projects', icon: CheckSquare },
  { id: 'Tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'RBAC & Team', label: 'RBAC & Team', icon: Shield },
];

export default function Navbar({ activeTab = 'Overview', onTabChange, onLogout }) {
  const { user } = useAuth();
  const { slug, companyName } = useTenant();

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F1F23] px-6 py-4">
      <div className="flex items-center gap-4">
        <a href="#overview" className="flex items-center gap-2 text-white">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-deep text-on-brand shadow-[0_0_16px_var(--tenant-primary-glow)]">
            <span className="text-sm font-semibold uppercase">{companyName.charAt(0)}</span>
          </span>
          <span className="text-base font-semibold tracking-tight">{companyName}</span>
        </a>

        <button
          type="button"
          aria-label="Switch tenant workspace"
          className="hidden items-center gap-2 rounded-full border border-[#27272A] bg-[#111114] px-4 py-1 text-xs text-[#A1A1AA] transition-colors hover:text-white sm:inline-flex"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#84CC16]" />
          <span className="font-mono">{slug}.tenantos.io</span>
          <ChevronsUpDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation">
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#111114] p-1"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const selected = id === activeTab;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => onTabChange?.(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  selected ? 'bg-white text-[#09090B]' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Search workspace"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-white"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-white"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand" />
        </button>

        <ThemeToggle />

        <button
          type="button"
          aria-label="Account profile"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-deep text-on-brand ring-2 ring-brand shadow-[0_0_20px_var(--tenant-primary-glow)]"
        >
          <User className="h-4 w-4" />
        </button>

        {user && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#27272A] bg-[#111114] px-3 text-xs text-[#A1A1AA] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Sign out</span>
          </button>
        )}
      </div>
    </header>
  );
}