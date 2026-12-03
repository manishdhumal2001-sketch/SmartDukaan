import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  Users,
  BookOpen,
  Truck,
  ClipboardList,
  ReceiptIndianRupee,
  BarChart3,
  Sparkles,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Globe,
  PlusCircle,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES } from '../i18n/translations';

export default function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, shop, logout, language, changeLanguage, t, unreadNotifications } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/products', label: t.nav.products, icon: Package },
    { to: '/inventory', label: t.nav.inventory, icon: Boxes },
    { to: '/pos', label: t.nav.pos, icon: ShoppingCart },
    { to: '/customers', label: t.nav.customers, icon: Users },
    { to: '/khata', label: t.nav.khata, icon: BookOpen },
    { to: '/suppliers', label: t.nav.suppliers, icon: Truck },
    { to: '/purchases', label: t.nav.purchases, icon: ClipboardList },
    { to: '/expenses', label: t.nav.expenses, icon: ReceiptIndianRupee },
    { to: '/analytics', label: t.nav.analytics, icon: BarChart3 },
    { to: '/ai-assistant', label: t.nav.ai, icon: Sparkles },
    { to: '/notifications', label: t.nav.notifications, icon: Bell, badge: unreadNotifications },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate) => (
    <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge > 0 && (
              <span className="ml-2 px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-500 text-slate-950">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
          </NavLink>
        );
      })}

      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          handleLogout();
        }}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-300 hover:bg-red-950/50 hover:text-red-200 transition-all mt-2"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>{t.nav.logout}</span>
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-white border-r border-slate-800">
        <div className="px-4 py-4 border-b border-slate-800">
          <Logo dark />
        </div>
        {renderNavLinks()}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40">
          <div className="text-xs font-semibold text-white truncate">{shop?.name || 'My Shop'}</div>
          <div className="text-[11px] text-slate-400 truncate">{user?.name} • {shop?.category}</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-900 text-white flex flex-col h-full shadow-2xl z-10">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800">
              <Logo dark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {shop?.name || 'SmartDukaan'}
              </h2>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {shop?.address || t.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/pos')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">{t.common.quickBill}</span>
              <span className="sm:hidden">POS</span>
            </button>

            <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 border border-slate-200">
              <Globe className="w-3.5 h-3.5 text-slate-500 ml-1.5 hidden sm:block" />
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => changeLanguage(lang.code)}
                  className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    language === lang.code
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={lang.label}
                >
                  {lang.short}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
