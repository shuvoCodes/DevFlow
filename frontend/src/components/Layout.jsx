import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { notificationsApi } from "../api/client";
import { DashboardSkylineWatermark, DevFlowLogo } from "./BangladeshArtwork";

export default function Layout() {
  const { user, isAdmin, isReviewer, logout } = useAuth();
  const { lang, setLang, t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    notificationsApi
      .list()
      .then((items) => setUnreadCount(items.filter((n) => !n.is_read).length))
      .catch(() => {});
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/dashboard", label: t("navDashboard"), icon: LayoutDashboard },
    ...(isAdmin || isReviewer
      ? [{ to: "/admin", label: t("navAdminDashboard"), icon: ShieldCheck }]
      : []),
    { to: "/projects", label: t("navProjects"), icon: FolderKanban },
    { to: "/requirements/new", label: t("navNewRequirement"), icon: PlusCircle },
    { to: "/tasks", label: t("navTasks"), icon: CheckSquare },
    { to: "/notifications", label: t("navNotifications"), icon: Bell, badge: unreadCount },
    { to: "/profile", label: t("navProfile"), icon: UserIcon },
    { to: "/settings", label: t("navSettings"), icon: Settings },
  ];

  const initials = (user?.name || "S").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#F4FAF5]">
      {/* Fixed Deep Bangladesh Green Top Bar */}
      <header className="sticky top-0 z-30 h-14 shrink-0 bg-[#0A6B38] text-white px-4 lg:px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 transition"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <NavLink to={isAdmin ? "/admin" : "/dashboard"}>
            <DevFlowLogo dark />
          </NavLink>
        </div>

        <div className="flex items-center gap-3">
          {/* Bilingual Switcher matching mockup */}
          <div className="inline-flex items-center bg-white/15 rounded-full p-0.5 text-xs font-medium border border-white/20">
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={`px-2.5 py-1 rounded-full transition ${
                lang === "bn" ? "bg-white text-[#0A6B38] font-semibold" : "text-white/90 hover:text-white"
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-1 rounded-full transition ${
                lang === "en" ? "bg-white text-[#0A6B38] font-semibold" : "text-white/90 hover:text-white"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate("/notifications")}
            className="relative p-2 rounded-full hover:bg-white/10 transition"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D9383A] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-white/10 transition"
          >
            <div className="w-8 h-8 rounded-full bg-white text-[#0A6B38] font-bold text-sm flex items-center justify-center shadow-sm">
              {initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <div className="text-xs font-semibold">{user?.name}</div>
              <div className="text-[10px] text-emerald-100 capitalize">{user?.role_name}</div>
            </div>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 relative">
        {/* Fixed Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-64 bg-[#E9F5EC] border-r border-[#D4E8D8] justify-between shrink-0 z-20 overflow-y-auto">
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition ${
                      isActive
                        ? "bg-[#CEEBD4] text-[#0A6B38] font-semibold shadow-xs"
                        : "text-slate-700 hover:bg-[#DDF0E1]"
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-[#D9383A] text-white font-semibold">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#D4E8D8]">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-red-50 hover:text-red-700 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>{t("logout")}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="fixed inset-0 bg-black/35" onClick={() => setMobileOpen(false)} />
            <aside className="relative w-64 bg-[#E9F5EC] h-full flex flex-col justify-between p-3 z-50 shadow-xl">
              <div>
                <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-[#D4E8D8]">
                  <DevFlowLogo />
                  <button type="button" onClick={() => setMobileOpen(false)} className="p-1 text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm ${
                            isActive
                              ? "bg-[#CEEBD4] text-[#0A6B38] font-semibold"
                              : "text-slate-700 hover:bg-[#DDF0E1]"
                          }`
                        }
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-red-700 hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>{t("logout")}</span>
              </button>
            </aside>
          </div>
        )}

        {/* Scrollable Main Content (only page content changes) */}
        <main className="flex-1 relative z-10 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-12">
          <div className="max-w-6xl w-full mx-auto">
            <Outlet />
          </div>
        </main>

        <DashboardSkylineWatermark />
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCECE0] flex items-center justify-around py-1.5 px-2 shadow-lg">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
              isActive ? "text-[#0A6B38] font-semibold" : "text-slate-500"
            }`
          }
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>{t("navDashboard")}</span>
        </NavLink>
        {(isAdmin || isReviewer) && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
                isActive ? "text-[#0A6B38] font-semibold" : "text-slate-500"
              }`
            }
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin</span>
          </NavLink>
        )}
        <NavLink
          to="/projects"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
              isActive ? "text-[#0A6B38] font-semibold" : "text-slate-500"
            }`
          }
        >
          <FolderKanban className="w-4 h-4" />
          <span>{t("navProjects")}</span>
        </NavLink>
        <NavLink
          to="/tasks"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
              isActive ? "text-[#0A6B38] font-semibold" : "text-slate-500"
            }`
          }
        >
          <CheckSquare className="w-4 h-4" />
          <span>{t("navTasks")}</span>
        </NavLink>
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
              isActive ? "text-[#0A6B38] font-semibold" : "text-slate-500"
            }`
          }
        >
          <UserIcon className="w-4 h-4" />
          <span>{t("navProfile")}</span>
        </NavLink>
      </nav>
    </div>
  );
}
