import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Download,
  HelpCircle,
  Info,
  LogOut,
  Settings,
  Shield,
  User as UserIcon,
} from "lucide-react";
import { dashboardApi, usersApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saved, setSaved] = useState(false);

  const initials = (user?.name || "S").slice(0, 1).toUpperCase();

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaved(false);
    await usersApi.updateMe({ name, email, phone });
    await refreshUser();
    setSaved(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="devflow-card p-6 flex flex-col items-center text-center justify-center">
          <div className="w-20 h-20 rounded-full bg-[#0A6B38] text-white text-3xl font-bold flex items-center justify-center shadow-md mb-3">
            {initials}
          </div>
          <h2 className="text-lg font-bold text-slate-800">{user?.name}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
          <span className="mt-2.5 px-3 py-1 rounded-full bg-[#E9F5EC] text-[#0A6B38] text-xs font-semibold capitalize">
            {user?.is_super_admin ? "Super Admin" : user?.role_name}
          </span>
        </div>

        <div className="md:col-span-2 devflow-card p-6">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
            <Settings className="w-5 h-5 text-[#0A6B38]" />
            <span>{t("profileSettings")}</span>
          </h2>

          {saved && (
            <div className="mb-4 px-3 py-2 rounded-xl bg-[#E9F5EC] text-[#0A6B38] text-xs font-semibold">
              Profile updated successfully!
            </div>
          )}

          <form onSubmit={handleUpdate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{t("nameLabel")}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{t("emailLabel")}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{t("roleLabel")}</label>
                <input
                  type="text"
                  disabled
                  value={user?.is_super_admin ? "Super Admin" : user?.role_name || "developer"}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500 capitalize"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-sm font-semibold shadow-xs"
            >
              {t("updateBtn")}
            </button>
          </form>
        </div>
      </div>

      <div className="devflow-card divide-y divide-slate-100">
        <button
          type="button"
          onClick={() => navigate("/settings")}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 text-sm text-slate-700"
        >
          <span className="flex items-center gap-3">
            <UserIcon className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("editProfile")}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={() => navigate("/settings")}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 text-sm text-slate-700"
        >
          <span className="flex items-center gap-3">
            <Settings className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("navSettings")}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={() => navigate("/settings")}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 text-sm text-slate-700"
        >
          <span className="flex items-center gap-3">
            <Shield className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("securityPrivacy")}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
        <div className="px-5 py-3.5 flex items-center justify-between text-sm text-slate-700">
          <span className="flex items-center gap-3">
            <HelpCircle className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("helpSupport")}</span>
          </span>
          <span className="text-xs text-slate-400">support@devflow.bd</span>
        </div>
        <div className="px-5 py-3.5 flex items-center justify-between text-sm text-slate-700">
          <span className="flex items-center gap-3">
            <Info className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("aboutApp")}</span>
          </span>
          <span className="text-xs text-slate-400">DevFlow v1.0</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          logout();
          navigate("/login");
        }}
        className="w-full py-3 rounded-2xl bg-red-50 hover:bg-red-100 text-[#D9383A] border border-red-100 font-semibold text-sm flex items-center justify-center gap-2 transition"
      >
        <LogOut className="w-4 h-4" />
        <span>{t("logout")}</span>
      </button>
    </div>
  );
}

export function SettingsPage() {
  const { lang, setLang, t } = useLang();
  const { user } = useAuth();
  const [exportMsg, setExportMsg] = useState("");

  const handleExportJson = async () => {
    const data = await dashboardApi.personalJson();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "devflow_personal_project.json";
    a.click();
    URL.revokeObjectURL(url);
    setExportMsg("Exported JSON Personal Project data.");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold text-slate-800">{t("navSettings")}</h1>

      <div className="devflow-card p-6 space-y-4">
        <h2 className="font-bold text-base text-slate-800">Language / ভাষা</h2>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setLang("bn")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
              lang === "bn" ? "bg-[#0A6B38] text-white border-[#0A6B38]" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            বাংলা (Bengali)
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
              lang === "en" ? "bg-[#0A6B38] text-white border-[#0A6B38]" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            English (EN)
          </button>
        </div>
      </div>

      <div className="devflow-card p-6 space-y-3">
        <h2 className="font-bold text-base text-slate-800">Export Backup</h2>
        <p className="text-xs text-slate-500">
          Export your accessible projects, requirements, tasks, and activity logs from FastAPI as JSON.
        </p>
        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E9F5EC] hover:bg-[#D4ECD9] text-[#0A6B38] text-xs font-semibold"
        >
          <Download className="w-4 h-4" />
          <span>Export JSON Backup</span>
        </button>
        {exportMsg && <p className="text-xs text-[#0A6B38] font-medium">{exportMsg}</p>}
      </div>

      <div className="devflow-card p-6 space-y-2 text-xs text-slate-600">
        <h2 className="font-bold text-base text-slate-800">Authentication & Session Info</h2>
        <p>
          Signed in as <strong>{user?.email}</strong> ({user?.is_super_admin ? "Super Admin" : user?.role_name}) via{" "}
          <span className="font-mono">{user?.auth_provider}</span>.
        </p>
        {user?.session_expires_at && (
          <p>
            30-day session valid until:{" "}
            <strong>{new Date(user.session_expires_at).toLocaleString()}</strong>
          </p>
        )}
        <p>
          Active backend:{" "}
          <span className="font-mono font-semibold text-[#0A6B38]">FastAPI + SQLAlchemy</span>
        </p>
      </div>
    </div>
  );
}
