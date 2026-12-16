import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  FolderKey,
  FolderPlus,
  ListChecks,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  dashboardApi,
  projectsApi,
  reviewsApi,
  tasksApi,
  usersApi,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { PriorityBadge, ProjectIconBadge, TaskStatusBadge } from "../components/StatusBadges";

export default function AdminDashboardPage() {
  const { isAdmin, isReviewer } = useAuth();
  const { lang, t } = useLang();

  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewComments, setReviewComments] = useState({});

  // Modals
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: "",
    subtitle: "",
    description: "",
    icon: "laptop",
    member_user_ids: [],
  });

  const [showUserModal, setShowUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role_name: "developer",
    project_ids: [],
  });

  const [accessModalUser, setAccessModalUser] = useState(null);
  const [accessProjectIds, setAccessProjectIds] = useState([]);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [newTask, setNewTask] = useState({
    requirement_id: "",
    assignee_id: "",
    reviewer_id: "",
    title: "",
    description: "",
    type: "Backend",
    priority: "Medium",
    deadline: "",
  });

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [adminRes, usersRes] = await Promise.all([
        isAdmin ? dashboardApi.admin() : Promise.resolve(null),
        usersApi.list(),
      ]);
      if (adminRes) {
        setData(adminRes);
      } else {
        const [projs, allTasks] = await Promise.all([projectsApi.list(), tasksApi.list()]);
        setData({
          stats: {
            total_projects: projs.length,
            total_requirements: projs.reduce((acc, p) => acc + p.requirements_count, 0),
            total_tasks: allTasks.length,
            completed_tasks: allTasks.filter((t) => t.status === "Completed").length,
            pending_reviews: allTasks.filter((t) => ["Ready for Review", "In Review"].includes(t.status)).length,
            team_members: usersRes.length,
          },
          category_progress: { Frontend: 0, Backend: 0, Database: 0, Testing: 0 },
          projects: projs,
          requirements: [],
          review_queue: allTasks.filter((t) => ["Ready for Review", "In Review"].includes(t.status)),
          activities: [],
        });
      }
      setUsers(usersRes);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load admin dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isAdmin]);

  const handleReview = async (taskId, status) => {
    try {
      await reviewsApi.submit({
        task_id: taskId,
        status,
        comment: reviewComments[taskId] || (status === "approved" ? "Approved!" : "Please revise and resubmit."),
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Review submission failed");
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await projectsApi.create(newProject);
      setShowProjectModal(false);
      setNewProject({ name: "", subtitle: "", description: "", icon: "laptop", member_user_ids: [] });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create project");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await usersApi.create(newUser);
      setShowUserModal(false);
      setNewUser({
        name: "",
        email: "",
        password: "",
        phone: "",
        role_name: "developer",
        project_ids: [],
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create user");
    }
  };

  const handleSaveProjectAccess = async (e) => {
    e.preventDefault();
    if (!accessModalUser) return;
    setError("");
    try {
      await usersApi.adminUpdate(accessModalUser.id, { project_ids: accessProjectIds });
      setAccessModalUser(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update project access");
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await tasksApi.create({
        ...newTask,
        requirement_id: Number(newTask.requirement_id),
        assignee_id: newTask.assignee_id ? Number(newTask.assignee_id) : null,
        reviewer_id: newTask.reviewer_id ? Number(newTask.reviewer_id) : null,
      });
      setShowTaskModal(false);
      setNewTask({
        requirement_id: "",
        assignee_id: "",
        reviewer_id: "",
        title: "",
        description: "",
        type: "Backend",
        priority: "Medium",
        deadline: "",
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create task");
    }
  };

  const handleRoleChange = async (userId, roleName) => {
    setError("");
    try {
      await usersApi.adminUpdate(userId, { role_name: roleName });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update user role");
    }
  };

  const toggleSelection = (list, id) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  if (!isAdmin && !isReviewer) {
    return (
      <div className="devflow-card p-8 text-center">
        <ShieldCheck className="w-10 h-10 text-amber-500 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-slate-800">Admin / Reviewer Access Required</h2>
        <p className="text-sm text-slate-500 mt-1">Only Super Admin or Reviewers can access this control panel.</p>
      </div>
    );
  }

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading Admin Dashboard...</div>;
  }

  const stats = data?.stats || {};
  const categoryProgress = data?.category_progress || {};
  const projects = data?.projects || [];
  const requirements = data?.requirements || [];
  const reviewQueue = data?.review_queue || [];
  const activities = data?.activities || [];
  const nonAdminUsers = users.filter((u) => !u.is_super_admin && u.role_name !== "admin");

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E9F5EC] text-[#0A6B38] text-xs font-semibold mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAdmin ? "Super Admin Control Center" : "Reviewer Panel"}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">{t("adminTitle")}</h1>
          <p className="text-sm text-slate-500">{t("adminSubtitle")}</p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProjectModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{t("createProject")}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowUserModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>{lang === "bn" ? "নতুন ইউজার তৈরি" : "Create User"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (requirements[0] && !newTask.requirement_id) {
                  setNewTask((prev) => ({ ...prev, requirement_id: String(requirements[0].id) }));
                }
                setShowTaskModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#0A6B38] text-[#0A6B38] hover:bg-[#E9F5EC] text-xs sm:text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t("createTask")}</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
      )}

      {/* Admin KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="devflow-card p-4">
          <p className="text-xs text-slate-500">{t("totalProjects")}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{stats.total_projects ?? 0}</p>
        </div>
        <div className="devflow-card p-4">
          <p className="text-xs text-slate-500">{t("activeRequirements")}</p>
          <p className="text-2xl font-bold text-[#0A6B38] mt-1">{stats.total_requirements ?? 0}</p>
        </div>
        <div className="devflow-card p-4">
          <p className="text-xs text-slate-500">{t("pendingReviews")}</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats.pending_reviews ?? 0}</p>
        </div>
        <div className="devflow-card p-4">
          <p className="text-xs text-slate-500">{t("teamMembers")}</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats.team_members ?? 0}</p>
        </div>
      </div>

      {/* Category Progress + Review Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="devflow-card p-5 space-y-4">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("categoryProgress")}</span>
          </h2>
          <div className="space-y-3.5">
            {["Frontend", "Backend", "Database", "Testing"].map((cat) => {
              const pct = categoryProgress[cat] ?? 0;
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-700">{cat}</span>
                    <span className="text-[#0A6B38]">{pct}%</span>
                  </div>
                  <div className="h-2 bg-[#E9F5EC] rounded-full overflow-hidden">
                    <div className="h-full bg-[#0A6B38] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 devflow-card p-5 space-y-4">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("reviewQueue")}</span>
          </h2>

          {reviewQueue.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 bg-[#F7FBF8] rounded-xl">
              No tasks currently waiting for review.
            </div>
          ) : (
            <div className="space-y-3">
              {reviewQueue.map((task) => (
                <div key={task.id} className="p-4 rounded-xl border border-[#DCECE0] bg-[#FAFDFB] space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-slate-800">{task.title}</h3>
                      <p className="text-xs text-slate-500">
                        {task.project_name} • Assignee: <strong>{task.assignee_name || "Unassigned"}</strong> •{" "}
                        {task.type}
                      </p>
                      {task.git_branch && (
                        <p className="text-[11px] font-mono text-[#0A6B38] mt-1">
                          Branch: {task.git_branch} {task.pr_url ? `• PR: ${task.pr_url}` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={task.priority} />
                      <TaskStatusBadge status={task.status} />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={reviewComments[task.id] || ""}
                      onChange={(e) => setReviewComments({ ...reviewComments, [task.id]: e.target.value })}
                      placeholder="Review feedback or approval note..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-[#0A6B38]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReview(task.id, "approved")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t("approve")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(task.id, "changes_requested")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t("requestChanges")}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Projects Overview */}
      <div className="devflow-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-800">{t("myProjects")}</h2>
          <Link to="/projects" className="text-xs font-semibold text-[#0A6B38] hover:underline">
            {t("viewAll")} →
          </Link>
        </div>
        {projects.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 bg-[#F7FBF8] rounded-xl">
            {lang === "bn"
              ? "এখনো কোনো প্রজেক্ট তৈরি করা হয়নি। উপরের 'নতুন প্রজেক্ট তৈরি করুন' বাটনে ক্লিক করুন।"
              : "No projects created yet. Click 'Create New Project' above to get started."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {projects.map((p) => (
              <Link
                key={p.id}
                to={`/projects/${p.id}`}
                className="p-4 rounded-xl border border-[#DCECE0] hover:border-[#0A6B38] bg-[#FAFDFB] transition space-y-2.5"
              >
                <div className="flex items-center gap-3">
                  <ProjectIconBadge icon={p.icon} />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-800 truncate">{p.name}</h3>
                    <p className="text-xs text-slate-500 truncate">{p.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-[#E9F5EC] rounded-full overflow-hidden">
                    <div className="h-full bg-[#0A6B38]" style={{ width: `${p.progress}%` }} />
                  </div>
                  <span className="text-xs font-bold text-slate-700">{p.progress}%</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {p.requirements_count} requirements • {p.completed_tasks_count}/{p.tasks_count} tasks done
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Team Management & Project Access + Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="devflow-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0A6B38]" />
              <span>{t("teamManagement")}</span>
            </h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowUserModal(true)}
                className="text-xs font-semibold text-[#0A6B38] hover:underline"
              >
                + {lang === "bn" ? "ইউজার যোগ করুন" : "Add User"}
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {users.map((u) => {
              const isSuper = u.is_super_admin || u.role_name === "admin";
              return (
                <div key={u.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{u.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {u.email}
                      {!isSuper && ` • ${u.project_ids?.length || 0} project(s)`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isSuper ? (
                      <span className="px-2.5 py-1 rounded-full bg-[#0A6B38] text-white text-[11px] font-semibold">
                        Super Admin
                      </span>
                    ) : isAdmin ? (
                      <>
                        <select
                          value={u.role_name}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#CFE6D4] bg-[#F4FAF5] text-xs font-semibold text-[#0A6B38] capitalize"
                        >
                          <option value="developer">developer</option>
                          <option value="reviewer">reviewer</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setAccessModalUser(u);
                            setAccessProjectIds(u.project_ids || []);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                        >
                          <FolderKey className="w-3.5 h-3.5" />
                          <span>{lang === "bn" ? "প্রজেক্ট অ্যাক্সেস" : "Access"}</span>
                        </button>
                      </>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E9F5EC] text-[#0A6B38] text-xs font-semibold capitalize">
                        {u.role_name}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="devflow-card p-5 space-y-3">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0A6B38]" />
            <span>{t("activityLog")}</span>
          </h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              activities.map((a) => (
                <div key={a.id} className="text-xs flex items-start gap-2.5 py-1.5 border-b border-slate-50">
                  <span className="w-2 h-2 rounded-full bg-[#0A6B38] mt-1.5 shrink-0" />
                  <div>
                    <p className="text-slate-700 font-medium">{a.action}</p>
                    <p className="text-[11px] text-slate-400">
                      {a.project_name ? `${a.project_name} • ` : ""}
                      {a.created_at ? new Date(a.created_at).toLocaleString() : ""}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Create Project Modal */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateProject} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-800">{t("createProject")}</h3>
            <input
              type="text"
              required
              placeholder="Project Name (e.g. FinTech Wallet)"
              value={newProject.name}
              onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <input
              type="text"
              placeholder="Subtitle (e.g. মোবাইল ব্যাংকিং অ্যাপ)"
              value={newProject.subtitle}
              onChange={(e) => setNewProject({ ...newProject, subtitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <textarea
              rows={3}
              placeholder="Project description..."
              value={newProject.description}
              onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <select
              value={newProject.icon}
              onChange={(e) => setNewProject({ ...newProject, icon: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="laptop">Laptop / Software</option>
              <option value="graduation">Education / Portal</option>
              <option value="book">Library / Knowledge</option>
              <option value="layers">Platform / API</option>
            </select>

            {nonAdminUsers.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-semibold text-slate-700">
                  {lang === "bn" ? "কোন ইউজাররা এই প্রজেক্ট দেখতে পারবে:" : "Grant access to users:"}
                </p>
                <div className="max-h-32 overflow-y-auto space-y-1 border border-slate-100 rounded-xl p-2.5 bg-slate-50">
                  {nonAdminUsers.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProject.member_user_ids.includes(u.id)}
                        onChange={() =>
                          setNewProject({
                            ...newProject,
                            member_user_ids: toggleSelection(newProject.member_user_ids, u.id),
                          })
                        }
                        className="accent-[#0A6B38]"
                      />
                      <span>
                        {u.name} ({u.role_name})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
              >
                {t("submitBtn")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User Modal (Admin only; cannot create Admin) */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateUser} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-800">
              {lang === "bn" ? "নতুন ইউজার তৈরি করুন" : "Create New User"}
            </h3>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <input
              type="password"
              required
              minLength={4}
              placeholder="Password (min 4 characters)"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Phone (optional)"
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <select
                value={newUser.role_name}
                onChange={(e) => setNewUser({ ...newUser, role_name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0A6B38]"
              >
                <option value="developer">Developer</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">
                {lang === "bn" ? "প্রজেক্ট অ্যাক্সেস নির্বাচন করুন:" : "Assign Project Access:"}
              </p>
              {projects.length === 0 ? (
                <p className="text-xs text-slate-400">No projects created yet. You can grant access later.</p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1 border border-slate-100 rounded-xl p-2.5 bg-slate-50">
                  {projects.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUser.project_ids.includes(p.id)}
                        onChange={() =>
                          setNewUser({
                            ...newUser,
                            project_ids: toggleSelection(newUser.project_ids, p.id),
                          })
                        }
                        className="accent-[#0A6B38]"
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
              >
                {t("submitBtn")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Project Access Modal */}
      {accessModalUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveProjectAccess} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                {lang === "bn" ? "প্রজেক্ট অ্যাক্সেস নির্ধারণ" : "Manage Project Access"}
              </h3>
              <p className="text-xs text-slate-500">
                {accessModalUser.name} ({accessModalUser.role_name})
              </p>
            </div>
            {projects.length === 0 ? (
              <p className="text-xs text-slate-500">Create a project first before assigning access.</p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-2 border border-slate-100 rounded-xl p-3 bg-slate-50">
                {projects.map((p) => (
                  <label key={p.id} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accessProjectIds.includes(p.id)}
                      onChange={() => setAccessProjectIds(toggleSelection(accessProjectIds, p.id))}
                      className="accent-[#0A6B38]"
                    />
                    <span className="font-medium">{p.name}</span>
                  </label>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccessModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
              >
                Save Access
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create & Assign Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTask} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-xl">
            <h3 className="text-lg font-bold text-slate-800">{t("createTask")}</h3>
            {requirements.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
                <p>
                  {lang === "bn"
                    ? "টাস্ক তৈরি করার আগে একটি প্রজেক্ট ও রিকোয়ারমেন্ট তৈরি করুন।"
                    : "Create a project and requirement first before adding tasks."}
                </p>
                <Link
                  to="/requirements/new"
                  className="inline-block font-semibold text-[#0A6B38] underline"
                >
                  + {t("navNewRequirement")}
                </Link>
              </div>
            ) : (
              <>
                <select
                  required
                  value={newTask.requirement_id}
                  onChange={(e) => setNewTask({ ...newTask, requirement_id: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="">Select Requirement</option>
                  {requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.project_name}] {r.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Task Title"
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
                />
                <textarea
                  rows={2}
                  placeholder="Technical description..."
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={newTask.type}
                    onChange={(e) => setNewTask({ ...newTask, type: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    {["Frontend", "Backend", "Database", "API", "Authentication", "Testing", "DevOps", "UI/UX", "Bug Fix"].map(
                      (tp) => (
                        <option key={tp} value={tp}>
                          {tp}
                        </option>
                      )
                    )}
                  </select>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    {["Low", "Medium", "High", "Critical"].map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={newTask.assignee_id}
                    onChange={(e) => setNewTask({ ...newTask, assignee_id: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <option value="">Assign Developer</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role_name})
                      </option>
                    ))}
                  </select>
                  <select
                    value={newTask.reviewer_id}
                    onChange={(e) => setNewTask({ ...newTask, reviewer_id: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <option value="">Assign Reviewer</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role_name})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="date"
                  value={newTask.deadline}
                  onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTaskModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              {requirements.length > 0 && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold"
                >
                  {t("submitBtn")}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
