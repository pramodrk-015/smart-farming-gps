import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Tractor,
  Search,
  ShieldCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  Sprout,
  Navigation,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/fields', label: 'My Fields & GPS', icon: MapPin },
    { to: '/tractors', label: 'Tractors & Tracking', icon: Tractor },
    { to: '/search', label: 'Find Field', icon: Search },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
  ];

  if (user?.role === 'admin') {
    navItems.push({ to: '/admin', label: 'Admin Panel', icon: ShieldCheck });
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#f4f8f2]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-gradient-to-b from-farm-900 via-farm-800 to-farm-900 text-white shadow-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-farm-400 to-earth-400 text-farm-950 shadow-md">
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <div className="text-lg font-extrabold leading-tight tracking-tight">Smart Farming</div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-farm-200">
                GPS Field &amp; Tractor
              </div>
            </div>
          </div>
          <button
            className="rounded-lg p-1.5 text-farm-200 hover:bg-white/10 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition ${
                  isActive
                    ? 'bg-white text-farm-900 shadow-md'
                    : 'text-farm-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/15 p-4">
          <div className="mb-3 rounded-xl bg-white/10 p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-earth-400 text-sm font-extrabold text-farm-950">
                {(user?.name || 'F').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{user?.name}</div>
                <div className="truncate text-xs capitalize text-farm-200">
                  {user?.role} · {user?.village || 'Farm Account'}
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-600/90"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-farm-200 bg-white/95 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-farm-200 p-2 text-farm-800 hover:bg-farm-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-sm font-semibold text-farm-700 sm:flex">
              <Navigation className="h-4 w-4 text-farm-600" />
              <span>GPS-Based Agricultural Land &amp; Tractor Dispatch Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user?.latestGps?.latitude != null && (
              <span className="hidden rounded-full bg-farm-100 px-3 py-1 text-xs font-bold text-farm-800 md:inline-flex">
                Last GPS: {Number(user.latestGps.latitude).toFixed(4)}, {Number(user.latestGps.longitude).toFixed(4)}
              </span>
            )}
            <NavLink to="/fields" className="btn-farm py-2 px-4 text-xs sm:text-sm">
              + Save Field GPS
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">{children}</main>

        <footer className="border-t border-farm-200 bg-white px-4 py-4 text-center text-xs font-medium text-slate-500">
          Smart Farming — GPS-Based Field Location &amp; Tractor Management System · Powered by React, Leaflet, OpenStreetMap, Express &amp; MongoDB
        </footer>
      </div>
    </div>
  );
}
