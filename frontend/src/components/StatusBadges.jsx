import React from "react";
import { BookOpen, GraduationCap, Laptop, Layers } from "lucide-react";
import { useLang } from "../context/LanguageContext";

export function ProjectIconBadge({ icon }) {
  if (icon === "graduation") {
    return (
      <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center shrink-0">
        <GraduationCap className="w-5 h-5" />
      </div>
    );
  }
  if (icon === "book") {
    return (
      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-[#0A6B38] flex items-center justify-center shrink-0">
        <BookOpen className="w-5 h-5" />
      </div>
    );
  }
  if (icon === "layers") {
    return (
      <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
        <Layers className="w-5 h-5" />
      </div>
    );
  }
  return (
    <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
      <Laptop className="w-5 h-5" />
    </div>
  );
}

export function TaskStatusBadge({ status }) {
  const { t } = useLang();

  const styles = {
    Todo: "bg-amber-50 text-amber-700 border-amber-200",
    "In Progress": "bg-blue-50 text-blue-700 border-blue-200",
    "Ready for Review": "bg-purple-50 text-purple-700 border-purple-200",
    "In Review": "bg-indigo-50 text-indigo-700 border-indigo-200",
    "Changes Requested": "bg-red-50 text-red-700 border-red-200",
    Completed: "bg-emerald-50 text-[#0A6B38] border-emerald-200",
    Blocked: "bg-slate-100 text-slate-600 border-slate-200",
  };

  const labelMap = {
    Todo: t("statusTodo"),
    "In Progress": t("statusInProgress"),
    "Ready for Review": t("statusReadyForReview"),
    "In Review": t("statusInReview"),
    "Changes Requested": t("statusChangesRequested"),
    Completed: t("statusCompleted"),
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || "bg-slate-50 text-slate-700 border-slate-200"
      }`}
    >
      {labelMap[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const styles = {
    Critical: "bg-red-100 text-red-700",
    High: "bg-orange-100 text-orange-700",
    Medium: "bg-sky-100 text-sky-700",
    Low: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
        styles[priority] || styles.Medium
      }`}
    >
      {priority}
    </span>
  );
}
