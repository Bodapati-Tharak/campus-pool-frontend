import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  Bot,
  Building2,
  Compass,
  LayoutDashboard,
  MapPin,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useUserContext } from '../context/UserContext';
import { MISCONFIGURED_API_MESSAGE, api, isMisconfiguredProductionApi } from '../services/api';
import type { Notification } from '../types';

export function AppLayout() {
  const { student } = useUserContext();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    if (!student) return;
    api
      .getNotifications()
      .then(setNotifications)
      .catch(() => {});
  }, [student]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = async (id: number) => {
    try {
      const updated = await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // ignore
    }
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/universities', label: 'Universities', icon: Building2 },
    { to: '/restaurants', label: 'Restaurants', icon: Store },
    { to: '/food-menu', label: 'Menu', icon: Compass },
    { to: '/pools', label: 'Pools', icon: Users },
    { to: '/orders', label: 'Orders', icon: Receipt },
    { to: '/savings', label: 'Savings', icon: PiggyBank },
    { to: '/assistant', label: 'AI', icon: Bot },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#DCE8DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Logo size="md" to="/" />
              <span className="hidden xl:inline-flex items-center rounded-full bg-[#FFF3E8] border border-[#FCD9B6] px-2.5 py-0.5 text-[10px] font-bold text-[#C2410C]">
                Swiggy Feature • Demo
              </span>
            </div>
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#DFF3E6] text-[#0B4F2E]'
                          : 'text-slate-600 hover:bg-[#F7F9F7] hover:text-[#0B4F2E]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/pools/manage"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-[#F7F9F7] px-3 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#DFF3E6] transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              My Pools
            </Link>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-[#DCE8DF] bg-white hover:bg-[#F7F9F7] text-[#0B4F2E] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#16A34A] text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl border border-[#DCE8DF] shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100">
                    <span className="font-display font-bold text-sm text-[#0B4F2E]">
                      Notifications
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/notifications"
                        onClick={() => setShowNotifs(false)}
                        className="text-xs font-bold text-[#16A34A] hover:underline"
                      >
                        View all
                      </Link>
                      <button
                        onClick={() => setShowNotifs(false)}
                        className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && markRead(n.id)}
                          className={`p-2.5 cursor-pointer rounded-xl mt-1 ${
                            n.is_read ? 'bg-white' : 'bg-[#ECF8F0]'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#11241A]">{n.title}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Campus & Hostel Pickup Selector Pill */}
            <Link
              to="/profile"
              data-testid="campus-preferences-pill"
              className="flex items-center gap-2 rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] px-3 py-1.5 hover:bg-[#DFF3E6] transition-colors"
              title="Change Campus & Hostel Pickup Zone"
            >
              <MapPin className="w-4 h-4 text-[#0B4F2E]" />
              <div className="text-left leading-tight">
                <div className="text-xs font-bold text-[#0B4F2E]">
                  {student?.hostel_name || 'Campus Pickup'}
                </div>
                <div className="text-[10px] text-[#3B6B52]">
                  {student?.campus_name ? 'Pickup Zone' : 'Select Campus'}
                </div>
              </div>
            </Link>

            <Link
              to="/simulator"
              title="Live Hackathon Simulator Console"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-[#DCE8DF] px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B4F2E] hover:bg-[#F7F9F7]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Simulator
            </Link>
          </div>
        </div>
      </header>

      {/* Configuration warning if static deployment lacks VITE_API_BASE_URL */}
      {isMisconfiguredProductionApi() && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-center text-xs font-semibold text-amber-900"
        >
          {MISCONFIGURED_API_MESSAGE}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-20 lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#DCE8DF] px-2 py-1.5 flex justify-around">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-semibold ${
                  isActive ? 'text-[#0B4F2E]' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
