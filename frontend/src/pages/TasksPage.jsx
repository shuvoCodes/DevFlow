import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  GitBranch,
  ListTree,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  commentsApi,
  requirementsApi,
  subtasksApi,
  tasksApi,
  usersApi,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { PriorityBadge, TaskStatusBadge } from "../components/StatusBadges";

export default function TasksPage() {
  const { isAdmin } = useAuth();
  const { lang, t } = useLang();

  const [tasks, setTasks] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState("all"); // all | active | completed
  const [scope, setScope] = useState(isAdmin ? "all" : "mine");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Inline subtasks state per task
  const [expandedTasks, setExpandedTasks] = useState({});
  const [newSubtaskInputs, setNewSubtaskInputs] = useState({});
  const [editingSubtask, setEditingSubtask] = useState(null); // { id, title }

  // Task create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    requirement_id: "",
    title: "",
    description: "",
    type: "Backend",
    priority: "Medium",
    assignee_id: "",
    deadline: "",
  });

  // Task detail / edit modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [modalSubtaskTitle, setModalSubtaskTitle] = useState("");
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    type: "Backend",
    priority: "Medium",
    deadline: "",
    git_branch: "",
    pr_url: "",
    technical_notes: "",
    status: "Todo",
  });

  const loadTasks = async () => {
    setLoading(true);
    setError("");
    try {
      const [items, reqs, userList] = await Promise.all([
        tasksApi.list(scope === "mine" ? { mine: true } : {}),
        requirementsApi.list(),
        usersApi.list(),
      ]);
      setTasks(items);
      setRequirements(reqs);
      setUsers(userList);
      if (selectedTask) {
        const refreshed = items.find((item) => item.id === selectedTask.id);
        if (refreshed) {
          setSelectedTask(refreshed);
        } else {
          setSelectedTask(null);
        }
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [scope]);

  const openTaskModal = async (task) => {
    setSelectedTask(task);
    setEditForm({
      title: task.title || "",
      description: task.description || "",
      type: task.type || "Backend",
      priority: task.priority || "Medium",
      deadline: task.deadline || "",
      git_branch: task.git_branch || "",
      pr_url: task.pr_url || "",
      technical_notes: task.technical_notes || "",
      status: task.status,
    });
    const list = await commentsApi.list({ task_id: task.id });
    setComments(list);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await tasksApi.create({
        ...createForm,
        requirement_id: Number(createForm.requirement_id),
        assignee_id: createForm.assignee_id ? Number(createForm.assignee_id) : null,
      });
      setShowCreateModal(false);
      setCreateForm({
        requirement_id: "",
        title: "",
        description: "",
        type: "Backend",
        priority: "Medium",
        assignee_id: "",
        deadline: "",
      });
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create task");
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    setError("");
    try {
      const updated = await tasksApi.update(selectedTask.id, editForm);
      setSelectedTask(updated);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update task");
    }
  };

  const handleDeleteTask = async (taskId) => {
    setError("");
    try {
      await tasksApi.remove(taskId);
      if (selectedTask?.id === taskId) {
        setSelectedTask(null);
      }
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not delete task");
    }
  };

  const handleQuickStatus = async (task, nextStatus) => {
    await tasksApi.update(task.id, { status: nextStatus });
    await loadTasks();
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedTask) return;
    const created = await commentsApi.create({ task_id: selectedTask.id, body: newComment });
    setComments((prev) => [...prev, created]);
    setNewComment("");
  };

  // Sub-task handlers
  const handleAddSubtask = async (taskId, titleValue, clearFn) => {
    const trimmed = String(titleValue || "").trim();
    if (!trimmed) return;
    setError("");
    try {
      await subtasksApi.create(taskId, { title: trimmed });
      clearFn();
      setExpandedTasks((prev) => ({ ...prev, [taskId]: true }));
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not add sub-task");
    }
  };

  const handleToggleSubtask = async (subtask) => {
    await subtasksApi.update(subtask.id, { is_completed: !subtask.is_completed });
    await loadTasks();
  };

  const handleSaveSubtaskEdit = async () => {
    if (!editingSubtask) return;
    const trimmed = editingSubtask.title.trim();
    if (!trimmed) return;
    await subtasksApi.update(editingSubtask.id, { title: trimmed });
    setEditingSubtask(null);
    await loadTasks();
  };

  const handleDeleteSubtask = async (subtaskId) => {
    await subtasksApi.remove(subtaskId);
    await loadTasks();
  };

  const activeTasks = tasks.filter((x) => x.status !== "Completed");
  const completedTasks = tasks.filter((x) => x.status === "Completed");
  const visibleTasks =
    tab === "active" ? activeTasks : tab === "completed" ? completedTasks : tasks;

  const renderSubtaskRow = (st) => {
    const isEditing = editingSubtask?.id === st.id;
    return (
      <div
        key={st.id}
        className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-[#F7FBF8] border border-[#E5EFE7]"
      >
        {isEditing ? (
          <div className="flex items-center gap-1.5 flex-1">
            <input
              type="text"
              value={editingSubtask.title}
              onChange={(e) => setEditingSubtask({ ...editingSubtask, title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveSubtaskEdit();
                } else if (e.key === "Escape") {
                  setEditingSubtask(null);
                }
              }}
              autoFocus
              className="flex-1 px-2 py-1 rounded-md border border-[#0A6B38] bg-white text-xs outline-none"
            />
            <button
              type="button"
              onClick={handleSaveSubtaskEdit}
              className="p-1 rounded-md bg-[#0A6B38] text-white"
              title="Save"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingSubtask(null)}
              className="p-1 rounded-md bg-slate-200 text-slate-600"
              title="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => handleToggleSubtask(st)}
              className="flex items-center gap-2 text-left flex-1 min-w-0"
            >
              {st.is_completed ? (
                <CheckSquare className="w-4 h-4 text-[#0A6B38] shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span
                className={`text-xs truncate ${
                  st.is_completed ? "line-through text-slate-400" : "text-slate-700 font-medium"
                }`}
              >
                {st.title}
              </span>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setEditingSubtask({ id: st.id, title: st.title })}
                className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-[#0A6B38]"
                title="Edit sub-task"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSubtask(st.id)}
                className="p-1 rounded hover:bg-red-100 text-slate-500 hover:text-red-600"
                title="Delete sub-task"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <CheckCircle2 className="w-6 h-6 text-[#0A6B38]" />
          <span>{t("myTasks")}</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#E9F5EC] p-1 rounded-xl border border-[#D4E8D8] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`px-3 py-1 rounded-lg ${scope === "mine" ? "bg-white text-[#0A6B38] shadow-xs" : "text-slate-600"}`}
            >
              Assigned to Me
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-3 py-1 rounded-lg ${scope === "all" ? "bg-white text-[#0A6B38] shadow-xs" : "text-slate-600"}`}
            >
              All Project Tasks
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (requirements[0] && !createForm.requirement_id) {
                setCreateForm((prev) => ({ ...prev, requirement_id: String(requirements[0].id) }));
              }
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === "bn" ? "নতুন টাস্ক" : "New Task"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
      )}

      {/* Filter Tabs */}
      <div className="inline-flex items-center bg-white border border-[#DCECE0] rounded-xl p-1 gap-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("all")}
          className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === "all" ? "bg-[#E9F5EC] text-[#0A6B38]" : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          {t("allTab")} ({tasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("active")}
          className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === "active" ? "bg-[#E9F5EC] text-[#0A6B38]" : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          {t("inProgressTab")} ({activeTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("completed")}
          className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === "completed" ? "bg-[#E9F5EC] text-[#0A6B38]" : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          {t("completedTab")} ({completedTasks.length})
        </button>
      </div>

      {loading ? (
        <div className="p-6 text-slate-500">Loading tasks...</div>
      ) : (
        <div className="space-y-3">
          {visibleTasks.map((task) => {
            const isDone = task.status === "Completed";
            const isExpanded = Boolean(expandedTasks[task.id]);
            const subtasks = task.subtasks || [];

            return (
              <div
                key={task.id}
                className="devflow-card p-4 space-y-3 hover:border-[#0A6B38]/40 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 cursor-pointer" onClick={() => openTaskModal(task)}>
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-[#0A6B38] shrink-0 mt-0.5" />
                    ) : (
                      <Circle
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          task.status === "In Progress" ? "text-blue-500 fill-blue-500/20" : "text-slate-300"
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm sm:text-base text-slate-800">{task.title}</h3>
                        <PriorityBadge priority={task.priority} />
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E9F5EC] text-[#0A6B38] text-[11px] font-semibold">
                          <ListTree className="w-3 h-3" />
                          <span>
                            {task.subtasks_completed || 0}/{task.subtasks_total || 0} subtasks
                          </span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {task.project_name} • {task.type}
                        {task.assignee_name ? ` • ${task.assignee_name}` : ""}
                      </p>
                      {task.deadline && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-slate-400 mt-1">
                          <Calendar className="w-3 h-3" />
                          <span>{task.deadline}</span>
                        </p>
                      )}
                      {task.blocked_by?.length > 0 && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md mt-1.5 ml-2">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Blocked because "{task.blocked_by[0].title}" is not completed.</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <TaskStatusBadge status={task.status} />
                    {task.status === "Todo" && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, "In Progress")}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                      >
                        Start
                      </button>
                    )}
                    {(task.status === "In Progress" || task.status === "Changes Requested") && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, "Ready for Review")}
                        className="px-2.5 py-1 rounded-lg bg-[#E9F5EC] hover:bg-[#D4ECD9] text-[#0A6B38] text-xs font-semibold"
                      >
                        Submit Review
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTasks((prev) => ({ ...prev, [task.id]: !prev[task.id] }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Subtasks</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openTaskModal(task)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {t("details")}
                    </button>
                  </div>
                </div>

                {/* Expandable Sub-tasks Section (+ Add, Edit, Delete, Toggle) */}
                {isExpanded && (
                  <div className="pt-2.5 border-t border-slate-100 pl-0 sm:pl-8 space-y-2">
                    <div className="space-y-1.5">
                      {subtasks.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          {lang === "bn" ? "এখনো কোনো সাব-টাস্ক নেই।" : "No sub-tasks yet."}
                        </p>
                      ) : (
                        subtasks.map(renderSubtaskRow)
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddSubtask(task.id, newSubtaskInputs[task.id], () =>
                          setNewSubtaskInputs((prev) => ({ ...prev, [task.id]: "" }))
                        );
                      }}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={newSubtaskInputs[task.id] || ""}
                        onChange={(e) =>
                          setNewSubtaskInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        placeholder={lang === "bn" ? "নতুন সাব-টাস্ক লিখুন..." : "Add a sub-task..."}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-[#0A6B38]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
          {visibleTasks.length === 0 && (
            <div className="devflow-card p-8 text-center text-sm text-slate-500">
              {lang === "bn"
                ? "এই ট্যাবে কোনো টাস্ক নেই।"
                : "No tasks in this tab yet."}
            </div>
          )}
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTask} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">{lang === "bn" ? "নতুন টাস্ক" : "Create New Task"}</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {requirements.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
                <p>
                  {lang === "bn"
                    ? "টাস্ক যোগ করার আগে একটি প্রজেক্ট ও রিকোয়ারমেন্ট থাকতে হবে।"
                    : "You need at least one accessible project and requirement before creating a task."}
                </p>
                <Link to="/requirements/new" className="inline-block font-semibold text-[#0A6B38] underline">
                  + {t("navNewRequirement")}
                </Link>
              </div>
            ) : (
              <>
                <select
                  required
                  value={createForm.requirement_id}
                  onChange={(e) => setCreateForm({ ...createForm, requirement_id: e.target.value })}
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
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
                />
                <textarea
                  rows={2}
                  placeholder="Description..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#0A6B38]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={createForm.type}
                    onChange={(e) => setCreateForm({ ...createForm, type: e.target.value })}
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
                    value={createForm.priority}
                    onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}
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
                    value={createForm.assignee_id}
                    onChange={(e) => setCreateForm({ ...createForm, assignee_id: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <option value="">Assign to me</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role_name})
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={createForm.deadline}
                    onChange={(e) => setCreateForm({ ...createForm, deadline: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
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
              </>
            )}
          </form>
        </div>
      )}

      {/* Task Detail + Edit + Subtasks + Comments Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">{selectedTask.title}</h2>
                <p className="text-xs text-slate-500">
                  {selectedTask.project_name} • {selectedTask.requirement_title}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDeleteTask(selectedTask.id)}
                  className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                  title="Delete Task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sub-tasks inside Modal */}
            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <ListTree className="w-4 h-4 text-[#0A6B38]" />
                <span>
                  Sub-tasks ({selectedTask.subtasks_completed || 0}/{selectedTask.subtasks_total || 0})
                </span>
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(selectedTask.subtasks || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No sub-tasks added yet.</p>
                ) : (
                  (selectedTask.subtasks || []).map(renderSubtaskRow)
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddSubtask(selectedTask.id, modalSubtaskTitle, () => setModalSubtaskTitle(""));
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={modalSubtaskTitle}
                  onChange={(e) => setModalSubtaskTitle(e.target.value)}
                  placeholder="Add new sub-task..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0A6B38]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>

            {/* Edit Task Form */}
            <form onSubmit={handleSaveTask} className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-bold text-slate-800">Edit Task & Implementation</h3>
              <input
                type="text"
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="Task Title"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              />
              <textarea
                rows={2}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                placeholder="Description"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  {["Todo", "In Progress", "Ready for Review", "In Review", "Changes Requested", "Completed"].map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
                <select
                  value={editForm.priority}
                  onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                >
                  {["Low", "Medium", "High", "Critical"].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={editForm.deadline}
                  onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5" /> Git Branch
                    </span>
                  </label>
                  <input
                    type="text"
                    value={editForm.git_branch}
                    onChange={(e) => setEditForm({ ...editForm, git_branch: e.target.value })}
                    placeholder="feature/my-branch"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Pull Request URL</label>
                  <input
                    type="text"
                    value={editForm.pr_url}
                    onChange={(e) => setEditForm({ ...editForm, pr_url: e.target.value })}
                    placeholder="https://github.com/org/repo/pull/12"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Implementation Notes</label>
                <textarea
                  rows={2}
                  value={editForm.technical_notes}
                  onChange={(e) => setEditForm({ ...editForm, technical_notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white text-xs font-semibold"
              >
                Save Changes
              </button>
            </form>

            {/* Comments Thread */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#0A6B38]" />
                <span>Comments ({comments.length})</span>
              </h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 text-xs">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                      <span className="font-bold text-slate-700">
                        {c.author_name} ({c.author_role})
                      </span>
                      <span>{c.created_at ? new Date(c.created_at).toLocaleDateString() : ""}</span>
                    </div>
                    <p className="text-slate-700">{c.body}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#0A6B38]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-[#0A6B38] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
