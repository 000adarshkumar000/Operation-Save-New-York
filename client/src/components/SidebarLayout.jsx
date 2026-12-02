/**
 * @file client/src/components/SidebarLayout.jsx
 * @description Responsive dark command-center layout shell featuring a fixed
 * dark sidebar with orange accents, role-scoped navigation, and mobile drawer.
 */

import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PlusCircle,
  Radio,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

/**
 * Build role-specific navigation links so restricted screens remain hidden
 * from unauthorized roles on the frontend as well as enforced on the backend.
 *
 * @param {string} role - Active user role.
 * @returns {Array<{ to: string, label: string, icon: Function }>} Nav items.
 */
function getNavItems(role) {
  if (role === 'coordinator') {
    return [
      { to: '/coordinator', label: 'Priority Board', icon: LayoutDashboard },
      { to: '/map', label: 'NYC Live Map', icon: MapPin },
      { to: '/teams', label: 'Response Teams', icon: Users },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/report', label: 'Log Incident', icon: PlusCircle },
    ];
  }

  if (role === 'responder') {
    return [
      { to: '/responder', label: 'Team Assignments', icon: Radio },
      { to: '/map', label: 'NYC Live Map', icon: MapPin },
      { to: '/teams', label: 'Unit Status', icon: Users },
    ];
  }

  return [
    { to: '/reporter', label: 'My Incidents', icon: ClipboardList },
    { to: '/report', label: 'Report Emergency', icon: PlusCircle },
  ];
}

/**
 * Render the authenticated application shell around page content.
 *
 * @param {{ children: React.ReactNode }} props - Layout children.
 * @returns {JSX.Element} Sidebar + main viewport.
 */
export default function SidebarLayout({ children }) {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = getNavItems(user?.role);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 border-r border-slate-800 px-4 py-6">
      <div>
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-2"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-slate-950 shadow-lg shadow-orange-500/20">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
              NYC OEM
            </p>
            <h1 className="text-sm font-bold text-white leading-tight">
              Operation: Save NY
            </h1>
          </div>
        </Link>

        <nav className="mt-8 space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 pt-4">
        <div className="mb-2 flex items-center gap-2 px-2 text-xs text-slate-400">
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? 'bg-emerald-400' : 'bg-slate-600'
            }`}
          />
          <span>{connected ? 'Live Socket Connected' : 'Connecting Live Feed...'}</span>
        </div>
        <div className="rounded-xl bg-slate-950/80 p-3 border border-slate-800/80">
          <p className="truncate text-sm font-semibold text-white">
            {user?.name}
          </p>
          <p className="mt-0.5 text-xs uppercase tracking-wider text-orange-400 font-semibold">
            {user?.role}
          </p>
          {user?.teamId?.name && (
            <p className="mt-1 truncate text-xs text-slate-400">
              {user.teamId.name}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-white">
            Operation: Save New York
          </span>
          <span className="rounded-md bg-orange-500/20 px-2 py-0.5 text-xs font-semibold uppercase text-orange-300">
            {user?.role}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
