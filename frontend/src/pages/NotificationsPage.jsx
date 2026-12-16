import React, { useEffect, useState } from "react";
import { AlertCircle, Bell, CheckCircle2, Info } from "lucide-react";
import { notificationsApi } from "../api/client";
import { useLang } from "../context/LanguageContext";

export default function NotificationsPage() {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    notificationsApi
      .list()
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleMarkAll = async () => {
    await notificationsApi.markAllRead();
    load();
  };

  const handleMarkOne = async (id) => {
    await notificationsApi.markRead(id);
    load();
  };

  const renderIcon = (type) => {
    if (type === "success") {
      return (
        <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#0A6B38] flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      );
    }
    if (type === "alert") {
      return (
        <div className="w-10 h-10 rounded-full bg-red-100 text-[#D9383A] flex items-center justify-center shrink-0">
          <AlertCircle className="w-5 h-5" />
        </div>
      );
    }
    if (type === "task") {
      return (
        <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
        <Info className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Bell className="w-6 h-6 text-amber-500" />
          <span>{t("navNotifications")}</span>
        </h1>
        <button
          type="button"
          onClick={handleMarkAll}
          className="px-3.5 py-1.5 rounded-xl bg-[#E9F5EC] hover:bg-[#D4ECD9] text-[#0A6B38] text-xs font-semibold transition"
        >
          {t("markAllRead")}
        </button>
      </div>

      {loading ? (
        <div className="p-6 text-slate-500">Loading notifications...</div>
      ) : (
        <div className="devflow-card divide-y divide-slate-100">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && handleMarkOne(n.id)}
              className={`p-4 flex items-start justify-between gap-3 cursor-pointer transition first:rounded-t-2xl last:rounded-b-2xl ${
                n.is_read ? "bg-white" : "bg-[#F2FAF4]"
              }`}
            >
              <div className="flex items-start gap-3">
                {renderIcon(n.type)}
                <div>
                  <p className="font-bold text-sm text-slate-800">{n.title || "Update"}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-slate-400">
                  {n.created_at ? new Date(n.created_at).toLocaleDateString() : ""}
                </span>
                {!n.is_read && <div className="w-2 h-2 rounded-full bg-[#0A6B38] ml-auto mt-1.5" />}
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500">You are all caught up!</div>
          )}
        </div>
      )}
    </div>
  );
}
