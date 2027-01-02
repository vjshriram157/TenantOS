import { NavLink } from 'react-router-dom';
import { Building2, FolderKanban, Gauge, ListTodo, LogOut, Palette, ToggleRight, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { BuildingMark } from './Facade';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  { to: '/dashboard', label: 'Overview', icon: Building2 },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/team', label: 'Team', icon: Users },
  // Members cannot save branding, so they do not see the link.
  { to: '/branding', label: 'Branding', icon: Palette, roles: ['owner', 'admin'], feature: 'customBranding' },
  { to: '/features', label: 'Features', icon: ToggleRight, roles: ['owner'] },
  { to: '/usage', label: 'Usage', icon: Gauge, roles: ['owner'] },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { slug, companyName, hasFeature } = useTenant();
  const links = LINKS.filter(
    ({ roles, feature }) => (!roles || roles.includes(user?.role)) && (!feature || hasFeature(feature))
  );

  return (
    <header className="flex flex-col bg-brand text-on-brand lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
      <div className="flex items-center gap-4 px-5 pt-5 lg:flex-col lg:items-start lg:px-6 lg:pt-8">
        <BuildingMark seed={slug} className="w-9 shrink-0 lg:w-14" />
        <div className="min-w-0 flex-1">
          <p className="sign text-xl lg:text-[1.75rem]">{companyName}</p>
          <p className="mt-1 break-all text-sm font-medium">{slug}.tenantos.io</p>
        </div>
        <div className="flex lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>

      <nav
        aria-label="Workspace"
        className="mt-3 flex overflow-x-auto px-3 [scrollbar-width:none] lg:mt-10 lg:flex-col lg:gap-1 lg:overflow-visible lg:pl-3 lg:pr-0"
      >
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-12 shrink-0 items-center gap-3 rounded-t-xl px-3.5 text-base font-semibold lg:rounded-l-xl lg:rounded-tr-none ${
                isActive ? 'bg-page text-ink' : 'hover:underline hover:underline-offset-4'
              }`
            }
          >
            <Icon className="hidden h-5 w-5 lg:block" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto hidden items-end justify-between gap-2 p-6 lg:flex">
        <div className="min-w-0">
          <p className="truncate font-semibold">{user?.fullName || user?.email}</p>
          <p className="text-sm font-medium capitalize">{user?.role}</p>
          <button type="button" onClick={logout} className="mt-2 inline-flex min-h-8 items-center gap-2 font-semibold hover:underline">
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
        <ThemeToggle className="-mb-1.5 -mr-3" />
      </div>
    </header>
  );
}
