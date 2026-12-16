import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock, Folder, PlusCircle } from "lucide-react";
import { dashboardApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { ProjectIconBadge, TaskStatusBadge } from "../components/StatusBadges";

export default function UserDashboardPage() {
  const { user, isAdmin } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .user()
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 bg-[#DCECE0] rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-24 bg-white rounded-2xl border border-[#DCECE0]" />
          <div className="h-24 bg-white rounded-2xl border border-[#DCECE0]" />
          <div className="h-24 bg-white rounded-2xl border border-[#DCECE0]" />
        </div>
      </div>
    );
  }

  const stats = data?.stats || { total_projects: 0, completed_tasks: 0, pending_tasks: 0 };
  const projects = data?.projects || [];
  const tasks = data?.tasks || [];

  return (
    <div className="space-y-6">
      {/* Welcome Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
            {t("welcome")}, {user?.name}! 👋
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{t("welcomeSub")}</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              to="/admin"
              className="px-3.5 py-2 rounded-xl bg-[#E9F5EC] text-[#0A6B38] border border-[#CFE6D4] text-xs font-semibold hover:bg-[#D4ECD9] transition"
            >
              {t("navAdminDashboard")}
            </Link>
          )}
          <Link
            to="/requirements/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs sm:text-sm font-semibold shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("navNewRequirement")}</span>
          </Link>
        </div>
      </div>

      {/* 3 Summary Cards matching mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#EEF6FD] border border-blue-100 rounded-2xl p-4 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center shrink-0">
            <Folder className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">{t("totalProjects")}</p>
            <p className="text-2xl font-bold text-slate-800 mt-0.5">{stats.total_projects}</p>
          </div>
        </div>

        <div className="bg-[#ECF9EF] border border-emerald-100 rounded-2xl p-4 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-[#108A47] text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">{t("completedTasks")}</p>
            <p className="text-2xl font-bold text-slate-800 mt-0.5">{stats.completed_tasks}</p>
          </div>
        </div>

        <div className="bg-[#FFF7EA] border border-amber-100 rounded-2xl p-4 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">{t("pendingTasks")}</p>
            <p className="text-2xl font-bold text-slate-800 mt-0.5">{stats.pending_tasks}</p>
          </div>
        </div>
      </div>

      {/* My Projects Section matching mockup */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0A6B38]" />
            <span>{t("myProjects")}</span>
          </h2>
          <Link
            to="/projects"
            className="text-xs sm:text-sm font-semibold text-[#0A6B38] hover:underline inline-flex items-center gap-1"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {projects.slice(0, 4).map((project) => (
            <div
              key={project.id}
              className="devflow-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#0A6B38]/40 transition"
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <ProjectIconBadge icon={project.icon} />
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-slate-800 truncate">{project.name}</h3>
                  <p className="text-xs text-slate-500 truncate">{project.subtitle || project.description}</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex-1 h-2 bg-[#E9F5EC] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0A6B38] rounded-full transition-all"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-700 w-9 text-right">{project.progress}%</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/projects/${project.id}`)}
                className="px-4 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold shrink-0 transition"
              >
                {t("details")}
              </button>
            </div>
          ))}
          {projects.length === 0 && (
            <div className="devflow-card p-6 text-center text-sm text-slate-500">
              {isAdmin
                ? "No projects created yet. Create your first project in the Admin Panel."
                : "No projects assigned yet. Ask your Super Admin to grant project access."}
            </div>
          )}
        </div>
      </section>

      {/* My Active Tasks Quick List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">{t("myTasks")}</h2>
          <Link
            to="/tasks"
            className="text-xs sm:text-sm font-semibold text-[#0A6B38] hover:underline inline-flex items-center gap-1"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="devflow-card divide-y divide-slate-100">
          {tasks.slice(0, 5).map((task) => (
            <div
              key={task.id}
              onClick={() => navigate("/tasks")}
              className="p-4 flex items-center justify-between gap-3 hover:bg-[#F7FBF8] cursor-pointer transition first:rounded-t-2xl last:rounded-b-2xl"
            >
              <div className="min-w-0">
                <p className="font-semibold text-sm text-slate-800 truncate">{task.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {task.project_name} • <span className="text-[#0A6B38] font-medium">{task.type}</span>
                  {task.deadline ? ` • ${task.deadline}` : ""}
                </p>
              </div>
              <TaskStatusBadge status={task.status} />
            </div>
          ))}
          {tasks.length === 0 && (
            <div className="p-6 text-center text-sm text-slate-500">No tasks assigned yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}
