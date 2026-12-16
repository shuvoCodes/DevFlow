import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckSquare, FolderKanban, PlusCircle, ShieldAlert, Square } from "lucide-react";
import { projectsApi, requirementsApi, tasksApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { PriorityBadge, ProjectIconBadge, TaskStatusBadge } from "../components/StatusBadges";

export function ProjectsPage() {
  const { isAdmin } = useAuth();
  const { lang, t } = useLang();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    projectsApi
      .list()
      .then(setProjects)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-slate-500">Loading projects...</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">{t("myProjects")}</h1>
        {projects.length > 0 && (
          <Link
            to="/requirements/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs sm:text-sm font-semibold"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("navNewRequirement")}</span>
          </Link>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="devflow-card p-8 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-[#0A6B38] mx-auto opacity-80" />
          <h2 className="text-base font-bold text-slate-800">
            {isAdmin
              ? lang === "bn"
                ? "এখনো কোনো প্রজেক্ট তৈরি করা হয়নি"
                : "No projects created yet"
              : lang === "bn"
                ? "আপনাকে এখনো কোনো প্রজেক্টের অ্যাক্সেস দেওয়া হয়নি"
                : "No projects assigned yet"}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isAdmin
              ? lang === "bn"
                ? "অ্যাডমিন প্যানেল থেকে নতুন প্রজেক্ট তৈরি করুন এবং ইউজারদের অ্যাক্সেস দিন।"
                : "Create your first project from the Admin Dashboard and grant access to team members."
              : lang === "bn"
                ? "Super Admin আপনাকে যে প্রজেক্টের অ্যাক্সেস দেবেন, কেবল সেই প্রজেক্টগুলোই এখানে দেখতে পারবেন।"
                : "You will only see projects that the Super Admin grants you access to."}
          </p>
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
            >
              {t("navAdminDashboard")}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {projects.map((project) => (
          <div key={project.id} className="devflow-card p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <ProjectIconBadge icon={project.icon} />
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-base text-slate-800">{project.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{project.subtitle}</p>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2">{project.description}</p>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-2 bg-[#E9F5EC] rounded-full overflow-hidden">
                  <div className="h-full bg-[#0A6B38]" style={{ width: `${project.progress}%` }} />
                </div>
                <span className="text-xs font-bold text-slate-700">{project.progress}%</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {project.requirements_count} requirements • {project.completed_tasks_count}/{project.tasks_count} tasks
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${project.id}`)}
                  className="px-4 py-1.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold"
                >
                  {t("details")}
                </button>
              </div>
            </div>
          </div>
        ))}
        </div>
      )}
    </div>
  );
}

export function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLang();

  const [project, setProject] = useState(null);
  const [requirements, setRequirements] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetails = async () => {
    setLoading(true);
    setError("");
    try {
      const [p, reqs, tsks] = await Promise.all([
        projectsApi.get(id),
        requirementsApi.list({ project_id: id }),
        tasksApi.list({ project_id: id }),
      ]);
      setProject(p);
      setRequirements(reqs);
      setTasks(tsks);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load project.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const toggleRequirementDone = async (req) => {
    const nextStatus = req.status === "Completed" ? "In Progress" : "Completed";
    await requirementsApi.update(req.id, { status: nextStatus });
    await loadDetails();
  };

  if (loading) return <div className="p-6 text-slate-500">Loading project details...</div>;
  if (error) {
    return (
      <div className="devflow-card p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">{error}</h2>
        <button
          type="button"
          onClick={() => navigate("/projects")}
          className="px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
        >
          Back to Projects
        </button>
      </div>
    );
  }
  if (!project) return <div className="p-6 text-slate-500">Project not found.</div>;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0A6B38]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t("projectDetails")}</span>
      </button>

      {/* Main Project Card matching mockup */}
      <div className="devflow-card p-6 space-y-5">
        <div className="flex items-center gap-4">
          <ProjectIconBadge icon={project.icon} />
          <div>
            <h1 className="text-xl font-bold text-slate-800">{project.name}</h1>
            <p className="text-sm text-slate-500">{project.subtitle}</p>
          </div>
        </div>

        {project.description && <p className="text-sm text-slate-600">{project.description}</p>}

        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 bg-[#E9F5EC] rounded-full overflow-hidden">
            <div className="h-full bg-[#0A6B38] transition-all" style={{ width: `${project.progress}%` }} />
          </div>
          <span className="text-sm font-bold text-slate-800">{project.progress}%</span>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base text-slate-800">{t("requirementsList")}</h2>
            <Link
              to={`/requirements/new?project=${project.id}`}
              className="text-xs font-semibold text-[#0A6B38] hover:underline"
            >
              + {t("navNewRequirement")}
            </Link>
          </div>

          <div className="space-y-2.5">
            {requirements.map((req) => {
              const isDone = req.status === "Completed";
              return (
                <div
                  key={req.id}
                  className="p-3 rounded-xl border border-[#E5EFE7] bg-[#FAFDFB] flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => toggleRequirementDone(req)}
                    className="flex items-start gap-2.5 text-left"
                  >
                    {isDone ? (
                      <CheckSquare className="w-5 h-5 text-[#0A6B38] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className={`text-sm font-semibold ${isDone ? "text-slate-700" : "text-slate-800"}`}>
                        {req.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {req.type} • {req.tasks_completed}/{req.tasks_total} tasks completed
                      </p>
                    </div>
                  </button>
                  <PriorityBadge priority={req.priority} />
                </div>
              );
            })}
            {requirements.length === 0 && (
              <p className="text-sm text-slate-500">No requirements added to this project yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Tasks under this project */}
      <div className="devflow-card p-6 space-y-3">
        <h2 className="font-bold text-base text-slate-800">Project Tasks ({tasks.length})</h2>
        <div className="divide-y divide-slate-100">
          {tasks.map((task) => (
            <div
              key={task.id}
              onClick={() => navigate("/tasks")}
              className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F7FBF8] px-2 rounded-lg transition"
            >
              <div>
                <p className="text-sm font-semibold text-slate-800">{task.title}</p>
                <p className="text-xs text-slate-500">
                  {task.type} • {task.assignee_name || "Unassigned"}
                  {task.subtasks_total > 0 ? ` • ${task.subtasks_completed}/${task.subtasks_total} subtasks` : ""}
                  {task.deadline ? ` • ${task.deadline}` : ""}
                </p>
              </div>
              <TaskStatusBadge status={task.status} />
            </div>
          ))}
          {tasks.length === 0 && (
            <p className="py-4 text-sm text-slate-500">No tasks added to this project yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
