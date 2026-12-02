import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid2x2,
  ClipboardList,
  Coffee,
  Tags,
  Wallet,
  History,
  CreditCard,
  Settings,
  Menu,
  X,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { USER_APP_URL } from '@cafe/shared/lib/appUrls.js';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/tables', label: 'Tables (18)', icon: Grid2x2 },
  { to: '/admin/orders', label: 'Live Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products', icon: Coffee },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/investments', label: 'Investments', icon: Wallet },
  { to: '/admin/history', label: 'Order History', icon: History },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { adminToken, adminStaff, clearAdminAuth } = useSessionStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    if (!adminToken) {
      navigate('/admin/login', { replace: true });
      return;
    }
    api.verifyAdmin().catch(() => {
      clearAdminAuth();
      navigate('/admin/login', { replace: true });
    });
  }, [adminToken, navigate, clearAdminAuth]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      await api.logoutAdmin();
    } catch {
      // ignore
    }
    clearAdminAuth();
    navigate('/admin/login', { replace: true });
  };

  if (!adminToken) return null;

  const currentNav = ADMIN_NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))) || ADMIN_NAV[0];

  return (
    <div className="min-h-dvh bg-[#FAFAF8] text-[#1C1917] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white border-r border-[#E7E5E0] sticky top-0 h-dvh">
        <div className="h-16 px-4 border-b border-[#E7E5E0] flex items-center gap-3">
          <img
            src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
            alt="ApnaTea"
            className="w-11 h-11 rounded-full object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-base font-bold font-display text-[#1C1917] truncate">ApnaTea</div>
            <div className="text-xs text-[#6B6661] truncate">{adminStaff?.staff_name || 'Staff Desk'}</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1B4D3E] text-white'
                      : 'text-[#44403C] hover:bg-[#F3F2EE] hover:text-[#1C1917]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E7E5E0] space-y-1">
          <a
            href={`${USER_APP_URL}/menu`}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#6B6661] hover:bg-[#F3F2EE] hover:text-[#1C1917]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Customer Menu</span>
          </a>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutLoading}
            aria-busy={logoutLoading}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#B91C1C] hover:bg-red-50 disabled:opacity-60"
          >
            {logoutLoading ? <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-r-transparent animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
            <span>{logoutLoading ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E7E5E0] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-xl text-[#1C1917] hover:bg-[#F3F2EE]"
              aria-label="Open admin menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <img
              src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
              alt="ApnaTea"
              className="w-9 h-9 rounded-full object-contain shrink-0"
            />
            <span className="font-display font-bold text-base truncate">{currentNav.label}</span>
          </div>

          <a
            href={`${USER_APP_URL}/menu`}
            className="min-h-[40px] px-3 py-1 rounded-lg border border-[#E7E5E0] text-sm font-medium text-[#1C1917] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Menu</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </header>

        <main className="flex-1 p-3.5 md:p-6 max-w-7xl w-full mx-auto pb-24 lg:pb-10">
          <Outlet />
        </main>

        {/* Mobile Bottom Bar (4 key operational destinations + Drawer trigger) */}
        <nav
          aria-label="Admin mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E7E5E0] pb-safe"
        >
          <div className="grid grid-cols-4 h-14">
            {[
              { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
              { to: '/admin/tables', label: 'Tables', icon: Grid2x2 },
              { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
              { to: '/admin/products', label: 'Products', icon: Coffee },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center min-h-[44px] ${
                      isActive ? 'text-[#1B4D3E] font-semibold' : 'text-[#6B6661]'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] mt-0.5 leading-none">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Mobile Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-[#E7E5E0] shadow-xl">
            <div className="h-16 px-4 border-b border-[#E7E5E0] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
                  alt="ApnaTea"
                  className="w-10 h-10 rounded-full object-contain shrink-0"
                />
                <span className="font-display font-bold text-base">ApnaTea</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B6661]"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium ${
                        isActive ? 'bg-[#1B4D3E] text-white' : 'text-[#44403C] hover:bg-[#F3F2EE]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="p-3 border-t border-[#E7E5E0]">
              <button
                type="button"
                onClick={handleLogout}
                disabled={logoutLoading}
                aria-busy={logoutLoading}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#B91C1C] hover:bg-red-50 disabled:opacity-60"
              >
                {logoutLoading ? <span className="w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin" /> : <LogOut className="w-4 h-4" />}
                <span>{logoutLoading ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
