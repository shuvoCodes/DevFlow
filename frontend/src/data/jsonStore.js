import seedData from "./db.json";

const DB_STORAGE_KEY = "devflow_json_db_v2";
const SESSION_STORAGE_KEY = "devflow_session_v2";
const TOKEN_STORAGE_KEY = "devflow_token";
const USER_STORAGE_KEY = "devflow_user";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function nowIso() {
  return new Date().toISOString();
}

function nextId(items) {
  if (!Array.isArray(items) || items.length === 0) return 1;
  return Math.max(...items.map((item) => Number(item.id) || 0)) + 1;
}

function httpError(status, detail) {
  const err = new Error(detail);
  err.response = { status, data: { detail } };
  return err;
}

function normalizeDb(raw) {
  const fallback = clone(seedData);
  return {
    roles: Array.isArray(raw?.roles) && raw.roles.length ? raw.roles : fallback.roles,
    users: Array.isArray(raw?.users) ? raw.users : [],
    projects: Array.isArray(raw?.projects) ? raw.projects : [],
    project_access: Array.isArray(raw?.project_access) ? raw.project_access : [],
    requirements: Array.isArray(raw?.requirements) ? raw.requirements : [],
    tasks: Array.isArray(raw?.tasks) ? raw.tasks : [],
    subtasks: Array.isArray(raw?.subtasks) ? raw.subtasks : [],
    task_dependencies: Array.isArray(raw?.task_dependencies) ? raw.task_dependencies : [],
    reviews: Array.isArray(raw?.reviews) ? raw.reviews : [],
    comments: Array.isArray(raw?.comments) ? raw.comments : [],
    notifications: Array.isArray(raw?.notifications) ? raw.notifications : [],
    activity_logs: Array.isArray(raw?.activity_logs) ? raw.activity_logs : [],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      return normalizeDb(JSON.parse(raw));
    }
  } catch {
    // Fall back to empty seed if storage is corrupted
  }
  const initial = normalizeDb(seedData);
  saveDb(initial);
  return initial;
}

function saveDb(db) {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

function createSession(user) {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const token = `json-token:${user.id}:${expiresAt}`;
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({ token, user_id: user.id, expires_at: expiresAt })
  );
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  return { token, expiresAt };
}

function clearSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

function getValidSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw || !token) return null;
    const session = JSON.parse(raw);
    if (!session || session.token !== token || !session.expires_at) {
      clearSession();
      return null;
    }
    if (Date.now() > Number(session.expires_at)) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
}

function getRoleById(db, roleId) {
  return db.roles.find((r) => r.id === Number(roleId));
}

function getRoleByName(db, roleName) {
  const key = String(roleName || "").toLowerCase();
  return db.roles.find((r) => r.name.toLowerCase() === key);
}

function getUserById(db, userId) {
  return db.users.find((u) => u.id === Number(userId));
}

function isAdminUser(db, user) {
  if (!user) return false;
  const role = getRoleById(db, user.role_id);
  return Boolean(user.is_super_admin) || role?.name === "admin";
}

function hasSuperAdmin(db) {
  return db.users.some((u) => isAdminUser(db, u));
}

function requireCurrentUser(db) {
  const session = getValidSession();
  if (!session) {
    throw httpError(401, "Session expired or not authenticated. Please log in.");
  }
  const user = getUserById(db, session.user_id);
  if (!user || user.is_active === false) {
    clearSession();
    throw httpError(401, "Invalid or inactive user session");
  }
  return { user, session };
}

function requireAdmin(db) {
  const { user, session } = requireCurrentUser(db);
  if (!isAdminUser(db, user)) {
    throw httpError(403, "Super Admin privileges required");
  }
  return { user, session };
}

function requireReviewerOrAdmin(db) {
  const { user, session } = requireCurrentUser(db);
  const role = getRoleById(db, user.role_id);
  if (!isAdminUser(db, user) && role?.name !== "reviewer") {
    throw httpError(403, "Reviewer or Super Admin privileges required");
  }
  return { user, session };
}

function getUserProjectIds(db, userId) {
  return db.project_access
    .filter((pa) => pa.user_id === Number(userId))
    .map((pa) => pa.project_id);
}

function setUserProjectAccess(db, userId, projectIds, grantedBy) {
  const uid = Number(userId);
  db.project_access = db.project_access.filter((pa) => pa.user_id !== uid);
  const uniqueProjectIds = [...new Set((projectIds || []).map((id) => Number(id)))].filter((pid) =>
    db.projects.some((p) => p.id === pid)
  );
  for (const pid of uniqueProjectIds) {
    db.project_access.push({
      id: nextId(db.project_access),
      project_id: pid,
      user_id: uid,
      granted_by: grantedBy,
      created_at: nowIso(),
    });
  }
}

function canAccessProject(db, user, projectId) {
  if (isAdminUser(db, user)) return true;
  return db.project_access.some(
    (pa) => pa.user_id === user.id && pa.project_id === Number(projectId)
  );
}

function requireProjectAccess(db, user, projectId) {
  if (!canAccessProject(db, user, projectId)) {
    throw httpError(403, "You do not have access to this project");
  }
}

function getAccessibleProjects(db, user) {
  const sorted = [...db.projects].sort((a, b) => a.id - b.id);
  if (isAdminUser(db, user)) return sorted;
  return sorted.filter((p) => canAccessProject(db, user, p.id));
}

function userToOut(db, user, session = null) {
  const role = getRoleById(db, user.role_id);
  return {
    id: user.id,
    firebase_uid: user.firebase_uid ?? null,
    name: user.name,
    email: user.email,
    role_id: user.role_id,
    role_name: role?.name || "developer",
    is_super_admin: Boolean(user.is_super_admin) || role?.name === "admin",
    project_ids: isAdminUser(db, user)
      ? db.projects.map((p) => p.id)
      : getUserProjectIds(db, user.id),
    avatar_url: user.avatar_url ?? null,
    phone: user.phone ?? null,
    auth_provider: user.auth_provider || "local",
    is_active: user.is_active !== false,
    created_at: user.created_at || null,
    session_expires_at: session?.expires_at ? new Date(session.expires_at).toISOString() : null,
  };
}

function projectToOut(db, project) {
  const owner = getUserById(db, project.owner_id);
  const reqs = db.requirements.filter((r) => r.project_id === project.id);
  const tasks = db.tasks.filter((t) => t.project_id === project.id);
  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const memberIds = db.project_access
    .filter((pa) => pa.project_id === project.id)
    .map((pa) => pa.user_id);

  return {
    id: project.id,
    name: project.name,
    subtitle: project.subtitle || "",
    description: project.description || "",
    icon: project.icon || "laptop",
    owner_id: project.owner_id,
    owner_name: owner?.name || "",
    status: project.status || "active",
    progress: Number(project.progress ?? 0),
    requirements_count: reqs.length,
    tasks_count: tasks.length,
    completed_tasks_count: completedTasks,
    member_user_ids: memberIds,
    created_at: project.created_at || null,
  };
}

function parseCriteria(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) =>
    typeof item === "object" && item !== null
      ? { text: String(item.text || ""), done: Boolean(item.done) }
      : { text: String(item), done: false }
  );
}

function requirementToOut(db, req) {
  const project = db.projects.find((p) => p.id === req.project_id);
  const creator = getUserById(db, req.created_by);
  const tasks = db.tasks.filter((t) => t.requirement_id === req.id);
  const completed = tasks.filter((t) => t.status === "Completed").length;

  return {
    id: req.id,
    project_id: req.project_id,
    project_name: project?.name || "",
    title: req.title,
    description: req.description || "",
    business_purpose: req.business_purpose || "",
    type: req.type,
    priority: req.priority,
    status: req.status,
    acceptance_criteria: parseCriteria(req.acceptance_criteria),
    created_by: req.created_by,
    creator_name: creator?.name || "",
    deadline: req.deadline ?? null,
    tasks_total: tasks.length,
    tasks_completed: completed,
    created_at: req.created_at || null,
  };
}

function taskToOut(db, task) {
  const req = db.requirements.find((r) => r.id === task.requirement_id);
  const project = db.projects.find((p) => p.id === task.project_id);
  const assignee = task.assignee_id ? getUserById(db, task.assignee_id) : null;
  const reviewer = task.reviewer_id ? getUserById(db, task.reviewer_id) : null;

  const depIds = db.task_dependencies
    .filter((d) => d.task_id === task.id)
    .map((d) => d.depends_on_task_id);

  const blockedBy = depIds
    .map((depId) => db.tasks.find((t) => t.id === depId))
    .filter((dep) => dep && dep.status !== "Completed")
    .map((dep) => ({ id: dep.id, title: dep.title, status: dep.status }));

  const subtasks = db.subtasks
    .filter((st) => st.task_id === task.id)
    .sort((a, b) => a.id - b.id);
  const subtasksCompleted = subtasks.filter((st) => st.is_completed).length;

  return {
    id: task.id,
    requirement_id: task.requirement_id,
    requirement_title: req?.title || "",
    project_id: task.project_id,
    project_name: project?.name || "",
    assignee_id: task.assignee_id ?? null,
    assignee_name: assignee?.name || "",
    reviewer_id: task.reviewer_id ?? null,
    reviewer_name: reviewer?.name || "",
    title: task.title,
    description: task.description || "",
    type: task.type,
    priority: task.priority,
    status: task.status,
    estimated_hours: task.estimated_hours ?? 4,
    actual_hours: task.actual_hours ?? 0,
    git_branch: task.git_branch || "",
    pr_url: task.pr_url || "",
    commit_url: task.commit_url || "",
    technical_notes: task.technical_notes || "",
    deadline: task.deadline ?? null,
    blocked_by: blockedBy,
    subtasks,
    subtasks_total: subtasks.length,
    subtasks_completed: subtasksCompleted,
    created_at: task.created_at || null,
  };
}

function activityToOut(db, entry) {
  const user = getUserById(db, entry.user_id);
  const project = entry.project_id ? db.projects.find((p) => p.id === entry.project_id) : null;
  return {
    id: entry.id,
    user_id: entry.user_id,
    user_name: user?.name || "",
    project_id: entry.project_id ?? null,
    project_name: project?.name || "",
    action: entry.action,
    metadata: entry.metadata || {},
    created_at: entry.created_at || null,
  };
}

function addNotification(db, userId, type, title, message) {
  db.notifications.push({
    id: nextId(db.notifications),
    user_id: Number(userId),
    type,
    title,
    message,
    is_read: false,
    created_at: nowIso(),
  });
}

function addActivity(db, userId, action, projectId = null, metadata = {}) {
  db.activity_logs.push({
    id: nextId(db.activity_logs),
    user_id: Number(userId),
    project_id: projectId ? Number(projectId) : null,
    action,
    metadata,
    created_at: nowIso(),
  });
}

function recalculateRequirementAndProject(db, requirementId) {
  const req = db.requirements.find((r) => r.id === Number(requirementId));
  if (!req) return;

  const tasks = db.tasks.filter((t) => t.requirement_id === req.id);
  const criteria = parseCriteria(req.acceptance_criteria);
  const criteriaDone = criteria.length > 0 ? criteria.every((c) => c.done) : true;

  if (tasks.length > 0) {
    const allCompleted = tasks.every((t) => t.status === "Completed");
    const anyInReview = tasks.some((t) => t.status === "Ready for Review" || t.status === "In Review");
    const anyInProgress = tasks.some((t) =>
      ["In Progress", "Changes Requested", "Completed"].includes(t.status)
    );

    if (allCompleted && criteriaDone) {
      req.status = "Completed";
    } else if (anyInReview || (allCompleted && !criteriaDone)) {
      req.status = "In Review";
    } else if (anyInProgress) {
      req.status = "In Progress";
    }
  }

  const project = db.projects.find((p) => p.id === req.project_id);
  if (!project) return;

  const projectTasks = db.tasks.filter((t) => t.project_id === project.id);
  const projectReqs = db.requirements.filter((r) => r.project_id === project.id);

  if (projectTasks.length > 0) {
    const completedCount = projectTasks.filter((t) => t.status === "Completed").length;
    project.progress = Math.round((completedCount / projectTasks.length) * 100);
    if (completedCount === projectTasks.length && projectReqs.every((r) => r.status === "Completed")) {
      project.status = "completed";
    } else if (project.status === "completed") {
      project.status = "active";
    }
  } else if (projectReqs.length > 0) {
    const completedReqs = projectReqs.filter((r) => r.status === "Completed").length;
    project.progress = Math.round((completedReqs / projectReqs.length) * 100);
  } else {
    project.progress = 0;
  }
}

export const jsonAuthApi = {
  async status() {
    const db = loadDb();
    return {
      has_admin: hasSuperAdmin(db),
      total_users: db.users.length,
    };
  },

  async setupSuperAdmin(payload) {
    const db = loadDb();
    if (hasSuperAdmin(db)) {
      throw httpError(403, "Super Admin already exists. Only one Super Admin is allowed.");
    }

    const email = String(payload?.email || "").trim().toLowerCase();
    const password = String(payload?.password || "");
    const name = String(payload?.name || "").trim();
    if (!name || !email || password.length < 4) {
      throw httpError(400, "Name, valid email, and password (min 4 characters) are required.");
    }

    let adminRole = getRoleByName(db, "admin");
    if (!adminRole) {
      adminRole = { id: 1, name: "admin", description: "Super Admin" };
      db.roles.push(adminRole);
    }

    const user = {
      id: nextId(db.users),
      firebase_uid: null,
      name,
      email,
      password,
      role_id: adminRole.id,
      is_super_admin: true,
      avatar_url: null,
      phone: payload?.phone || null,
      auth_provider: "local",
      is_active: true,
      created_at: nowIso(),
    };
    db.users.push(user);

    addNotification(
      db,
      user.id,
      "success",
      "Super Admin অ্যাকাউন্ট তৈরি হয়েছে",
      "আপনি এখন প্রজেক্ট তৈরি করতে, ইউজার যোগ করতে ও অ্যাক্সেস নির্ধারণ করতে পারবেন।"
    );
    addActivity(db, user.id, `${user.name} initialized workspace as Super Admin`);
    saveDb(db);

    const { token, expiresAt } = createSession(user);
    return {
      access_token: token,
      token_type: "bearer",
      expires_at: new Date(expiresAt).toISOString(),
      user: userToOut(db, user, { expires_at: expiresAt }),
    };
  },

  async login(payload) {
    const db = loadDb();
    if (!hasSuperAdmin(db)) {
      throw httpError(400, "No Super Admin exists yet. Please create the Super Admin account first.");
    }
    const identifier = String(payload?.email || "").trim().toLowerCase();
    const password = String(payload?.password || "");
    const user = db.users.find(
      (u) => u.email.toLowerCase() === identifier || u.name.toLowerCase() === identifier
    );
    if (!user || user.password !== password) {
      throw httpError(401, "Invalid email or password");
    }
    if (user.is_active === false) {
      throw httpError(403, "Account is deactivated by Super Admin");
    }

    const { token, expiresAt } = createSession(user);
    return {
      access_token: token,
      token_type: "bearer",
      expires_at: new Date(expiresAt).toISOString(),
      user: userToOut(db, user, { expires_at: expiresAt }),
    };
  },

  async register(payload) {
    const db = loadDb();
    if (!hasSuperAdmin(db)) {
      return this.setupSuperAdmin(payload);
    }

    const email = String(payload?.email || "").trim().toLowerCase();
    const password = String(payload?.password || "");
    const name = String(payload?.name || "").trim();
    if (!name || !email || password.length < 4) {
      throw httpError(400, "Name, email, and password (min 4 characters) are required.");
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw httpError(400, "Email is already registered");
    }

    // After Super Admin exists, no new Admin can ever be created.
    // Admin decides user roles & project access later; new signups default to developer with 0 projects.
    let devRole = getRoleByName(db, "developer");
    if (!devRole) {
      devRole = { id: nextId(db.roles), name: "developer", description: "Developer role" };
      db.roles.push(devRole);
    }

    const user = {
      id: nextId(db.users),
      firebase_uid: null,
      name,
      email,
      password,
      role_id: devRole.id,
      is_super_admin: false,
      avatar_url: null,
      phone: payload?.phone || null,
      auth_provider: "local",
      is_active: true,
      created_at: nowIso(),
    };
    db.users.push(user);

    addNotification(
      db,
      user.id,
      "info",
      "DevFlow-তে স্বাগতম!",
      "Super Admin আপনার রোল এবং প্রজেক্ট অ্যাক্সেস নির্ধারণ করার পর প্রজেক্টগুলো দেখতে পারবেন।"
    );
    addActivity(db, user.id, `${user.name} registered (awaiting Admin project access)`);
    saveDb(db);

    const { token, expiresAt } = createSession(user);
    return {
      access_token: token,
      token_type: "bearer",
      expires_at: new Date(expiresAt).toISOString(),
      user: userToOut(db, user, { expires_at: expiresAt }),
    };
  },

  async me() {
    const db = loadDb();
    const { user, session } = requireCurrentUser(db);
    return userToOut(db, user, session);
  },

  logout() {
    clearSession();
  },
};

export const jsonDashboardApi = {
  async user() {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const accessibleProjects = getAccessibleProjects(db, currentUser);
    const accessibleIds = new Set(accessibleProjects.map((p) => p.id));

    const myTasks = db.tasks
      .filter(
        (t) =>
          accessibleIds.has(t.project_id) &&
          (isAdminUser(db, currentUser) || t.assignee_id === currentUser.id)
      )
      .sort((a, b) => b.id - a.id);

    const completedCount = myTasks.filter((t) => t.status === "Completed").length;
    const pendingCount = myTasks.length - completedCount;
    const unreadNotifications = db.notifications.filter(
      (n) => n.user_id === currentUser.id && !n.is_read
    ).length;

    return {
      stats: {
        total_projects: accessibleProjects.length,
        completed_tasks: completedCount,
        pending_tasks: pendingCount,
        unread_notifications: unreadNotifications,
      },
      projects: accessibleProjects.map((p) => projectToOut(db, p)),
      tasks: myTasks.map((t) => taskToOut(db, t)),
    };
  },

  async admin() {
    const db = loadDb();
    requireAdmin(db);

    const projects = [...db.projects].sort((a, b) => a.id - b.id);
    const requirements = [...db.requirements].sort((a, b) => b.id - a.id);
    const tasks = [...db.tasks].sort((a, b) => b.id - a.id);
    const users = [...db.users].sort((a, b) => a.id - b.id);
    const activities = [...db.activity_logs].sort((a, b) => b.id - a.id).slice(0, 20);

    const completedTasks = tasks.filter((t) => t.status === "Completed").length;
    const pendingReviews = tasks.filter((t) => ["Ready for Review", "In Review"].includes(t.status));

    const buckets = { Frontend: [], Backend: [], Database: [], Testing: [] };
    for (const t of tasks) {
      if (["UI/UX", "Frontend"].includes(t.type)) buckets.Frontend.push(t);
      else if (["Backend", "API", "Authentication", "Security"].includes(t.type)) buckets.Backend.push(t);
      else if (t.type === "Database") buckets.Database.push(t);
      else if (t.type === "Testing") buckets.Testing.push(t);
    }

    const categoryProgress = {};
    for (const cat of ["Frontend", "Backend", "Database", "Testing"]) {
      const bucket = buckets[cat];
      if (bucket.length > 0) {
        const done = bucket.filter((t) => t.status === "Completed").length;
        categoryProgress[cat] = Math.round((done / bucket.length) * 100);
      } else {
        categoryProgress[cat] = 0;
      }
    }

    return {
      stats: {
        total_projects: projects.length,
        total_requirements: requirements.length,
        total_tasks: tasks.length,
        completed_tasks: completedTasks,
        pending_reviews: pendingReviews.length,
        team_members: users.length,
      },
      category_progress: categoryProgress,
      projects: projects.map((p) => projectToOut(db, p)),
      requirements: requirements.map((r) => requirementToOut(db, r)),
      review_queue: pendingReviews.map((t) => taskToOut(db, t)),
      activities: activities.map((a) => activityToOut(db, a)),
    };
  },

  async activity() {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const accessibleIds = new Set(getAccessibleProjects(db, currentUser).map((p) => p.id));
    return [...db.activity_logs]
      .filter((a) => isAdminUser(db, currentUser) || !a.project_id || accessibleIds.has(a.project_id))
      .sort((a, b) => b.id - a.id)
      .slice(0, 30)
      .map((a) => activityToOut(db, a));
  },

  async personalJson() {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const accessibleProjects = getAccessibleProjects(db, currentUser);
    const accessibleIds = new Set(accessibleProjects.map((p) => p.id));
    const visibleReqs = db.requirements.filter((r) => accessibleIds.has(r.project_id));
    const visibleTasks = db.tasks.filter((t) => accessibleIds.has(t.project_id));
    const visibleTaskIds = new Set(visibleTasks.map((t) => t.id));

    return {
      mode: "json_personal_project",
      exported_at: nowIso(),
      ...(isAdminUser(db, currentUser)
        ? {
            roles: db.roles,
            users: db.users.map(({ password, ...rest }) => rest),
            project_access: db.project_access,
          }
        : {}),
      projects: accessibleProjects.map((p) => projectToOut(db, p)),
      requirements: visibleReqs.map((r) => requirementToOut(db, r)),
      tasks: visibleTasks.map((t) => taskToOut(db, t)),
      subtasks: db.subtasks.filter((st) => visibleTaskIds.has(st.task_id)),
      comments: db.comments.filter((c) => !c.task_id || visibleTaskIds.has(c.task_id)),
      reviews: db.reviews.filter((r) => visibleTaskIds.has(r.task_id)),
      activity_logs: db.activity_logs.filter(
        (a) => isAdminUser(db, currentUser) || !a.project_id || accessibleIds.has(a.project_id)
      ),
    };
  },
};

export const jsonProjectsApi = {
  async list() {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    return getAccessibleProjects(db, user).map((p) => projectToOut(db, p));
  },

  async get(id) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const project = db.projects.find((p) => p.id === Number(id));
    if (!project) throw httpError(404, "Project not found");
    requireProjectAccess(db, user, project.id);
    return projectToOut(db, project);
  },

  async create(payload) {
    const db = loadDb();
    const { user: admin } = requireAdmin(db);
    const project = {
      id: nextId(db.projects),
      name: String(payload?.name || "").trim(),
      subtitle: String(payload?.subtitle || "").trim(),
      description: String(payload?.description || "").trim(),
      icon: payload?.icon || "laptop",
      owner_id: admin.id,
      status: payload?.status || "active",
      progress: 0,
      created_at: nowIso(),
    };
    db.projects.push(project);

    const memberIds = Array.isArray(payload?.member_user_ids) ? payload.member_user_ids : [];
    for (const uid of memberIds) {
      const targetUser = getUserById(db, uid);
      if (targetUser && !isAdminUser(db, targetUser)) {
        db.project_access.push({
          id: nextId(db.project_access),
          project_id: project.id,
          user_id: targetUser.id,
          granted_by: admin.id,
          created_at: nowIso(),
        });
      }
    }

    addActivity(db, admin.id, `Created project "${project.name}"`, project.id);
    saveDb(db);
    return projectToOut(db, project);
  },

  async update(id, payload) {
    const db = loadDb();
    const { user: admin } = requireAdmin(db);
    const project = db.projects.find((p) => p.id === Number(id));
    if (!project) throw httpError(404, "Project not found");

    for (const field of ["name", "subtitle", "description", "icon", "status"]) {
      if (payload?.[field] !== undefined && payload[field] !== null) {
        project[field] = payload[field];
      }
    }

    if (Array.isArray(payload?.member_user_ids)) {
      db.project_access = db.project_access.filter((pa) => pa.project_id !== project.id);
      for (const uid of [...new Set(payload.member_user_ids.map(Number))]) {
        const target = getUserById(db, uid);
        if (target && !isAdminUser(db, target)) {
          db.project_access.push({
            id: nextId(db.project_access),
            project_id: project.id,
            user_id: target.id,
            granted_by: admin.id,
            created_at: nowIso(),
          });
        }
      }
    }

    addActivity(db, admin.id, `Updated project "${project.name}"`, project.id);
    saveDb(db);
    return projectToOut(db, project);
  },

  async remove(id) {
    const db = loadDb();
    requireAdmin(db);
    const projectId = Number(id);
    const idx = db.projects.findIndex((p) => p.id === projectId);
    if (idx === -1) throw httpError(404, "Project not found");

    const removedReqIds = new Set(db.requirements.filter((r) => r.project_id === projectId).map((r) => r.id));
    const removedTaskIds = new Set(db.tasks.filter((t) => t.project_id === projectId).map((t) => t.id));

    db.projects.splice(idx, 1);
    db.project_access = db.project_access.filter((pa) => pa.project_id !== projectId);
    db.requirements = db.requirements.filter((r) => r.project_id !== projectId);
    db.tasks = db.tasks.filter((t) => t.project_id !== projectId);
    db.subtasks = db.subtasks.filter((st) => !removedTaskIds.has(st.task_id));
    db.task_dependencies = db.task_dependencies.filter(
      (d) => !removedTaskIds.has(d.task_id) && !removedTaskIds.has(d.depends_on_task_id)
    );
    db.reviews = db.reviews.filter((r) => !removedTaskIds.has(r.task_id));
    db.comments = db.comments.filter(
      (c) => !removedTaskIds.has(c.task_id) && !removedReqIds.has(c.requirement_id)
    );
    saveDb(db);
  },
};

export const jsonRequirementsApi = {
  async list(params = {}) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const accessibleIds = new Set(getAccessibleProjects(db, user).map((p) => p.id));

    let items = db.requirements.filter((r) => accessibleIds.has(r.project_id));
    if (params?.project_id !== undefined && params.project_id !== null && params.project_id !== "") {
      const pid = Number(params.project_id);
      requireProjectAccess(db, user, pid);
      items = items.filter((r) => r.project_id === pid);
    }
    if (params?.status) {
      items = items.filter((r) => r.status === params.status);
    }
    return items.sort((a, b) => b.id - a.id).map((r) => requirementToOut(db, r));
  },

  async get(id) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const req = db.requirements.find((r) => r.id === Number(id));
    if (!req) throw httpError(404, "Requirement not found");
    requireProjectAccess(db, user, req.project_id);
    return requirementToOut(db, req);
  },

  async create(payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const project = db.projects.find((p) => p.id === Number(payload?.project_id));
    if (!project) throw httpError(404, "Project not found");
    requireProjectAccess(db, currentUser, project.id);

    const req = {
      id: nextId(db.requirements),
      project_id: project.id,
      title: String(payload?.title || "").trim(),
      description: String(payload?.description || "").trim(),
      business_purpose: String(payload?.business_purpose || "").trim(),
      type: payload?.type || "Frontend",
      priority: payload?.priority || "Medium",
      status: payload?.status || "Planned",
      acceptance_criteria: parseCriteria(payload?.acceptance_criteria),
      created_by: currentUser.id,
      deadline: payload?.deadline ?? null,
      created_at: nowIso(),
    };
    db.requirements.push(req);

    addActivity(
      db,
      currentUser.id,
      `${currentUser.name} submitted requirement "${req.title}" (${req.type})`,
      project.id
    );
    if (project.owner_id !== currentUser.id) {
      addNotification(
        db,
        project.owner_id,
        "project",
        "নতুন রিকোয়ারমেন্ট এসেছে",
        `${currentUser.name} "${project.name}" প্রজেক্টে নতুন রিকোয়ারমেন্ট যোগ করেছেন।`
      );
    }
    recalculateRequirementAndProject(db, req.id);
    saveDb(db);
    return requirementToOut(db, req);
  },

  async update(id, payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const req = db.requirements.find((r) => r.id === Number(id));
    if (!req) throw httpError(404, "Requirement not found");
    requireProjectAccess(db, currentUser, req.project_id);

    for (const field of ["title", "description", "business_purpose", "type", "priority", "status", "deadline"]) {
      if (payload?.[field] !== undefined && payload[field] !== null) {
        req[field] = payload[field];
      }
    }
    if (payload?.acceptance_criteria !== undefined && payload.acceptance_criteria !== null) {
      req.acceptance_criteria = parseCriteria(payload.acceptance_criteria);
    }

    recalculateRequirementAndProject(db, req.id);
    addActivity(
      db,
      currentUser.id,
      `${currentUser.name} updated requirement "${req.title}"`,
      req.project_id
    );
    saveDb(db);
    return requirementToOut(db, req);
  },

  async remove(id) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const reqId = Number(id);
    const idx = db.requirements.findIndex((r) => r.id === reqId);
    if (idx === -1) throw httpError(404, "Requirement not found");
    const projectId = db.requirements[idx].project_id;
    requireProjectAccess(db, currentUser, projectId);

    const removedTaskIds = new Set(db.tasks.filter((t) => t.requirement_id === reqId).map((t) => t.id));
    db.requirements.splice(idx, 1);
    db.tasks = db.tasks.filter((t) => t.requirement_id !== reqId);
    db.subtasks = db.subtasks.filter((st) => !removedTaskIds.has(st.task_id));
    db.comments = db.comments.filter((c) => c.requirement_id !== reqId && !removedTaskIds.has(c.task_id));
    db.reviews = db.reviews.filter((r) => !removedTaskIds.has(r.task_id));

    const project = db.projects.find((p) => p.id === projectId);
    if (project) {
      const remainingReqs = db.requirements.filter((r) => r.project_id === projectId);
      if (remainingReqs[0]) {
        recalculateRequirementAndProject(db, remainingReqs[0].id);
      } else {
        project.progress = 0;
      }
    }
    saveDb(db);
  },
};

export const jsonTasksApi = {
  async list(params = {}) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const accessibleIds = new Set(getAccessibleProjects(db, currentUser).map((p) => p.id));

    let items = db.tasks.filter((t) => accessibleIds.has(t.project_id));
    if (params?.project_id !== undefined && params.project_id !== null && params.project_id !== "") {
      const pid = Number(params.project_id);
      requireProjectAccess(db, currentUser, pid);
      items = items.filter((t) => t.project_id === pid);
    }
    if (params?.requirement_id !== undefined && params.requirement_id !== null && params.requirement_id !== "") {
      items = items.filter((t) => t.requirement_id === Number(params.requirement_id));
    }
    if (params?.mine) {
      items = items.filter((t) => t.assignee_id === currentUser.id);
    } else if (params?.assignee_id !== undefined && params.assignee_id !== null && params.assignee_id !== "") {
      items = items.filter((t) => t.assignee_id === Number(params.assignee_id));
    }
    if (params?.status) {
      items = items.filter((t) => t.status === params.status);
    }

    return items.sort((a, b) => b.id - a.id).map((t) => taskToOut(db, t));
  },

  async get(id) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const task = db.tasks.find((t) => t.id === Number(id));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, user, task.project_id);
    return taskToOut(db, task);
  },

  async create(payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const req = db.requirements.find((r) => r.id === Number(payload?.requirement_id));
    if (!req) throw httpError(404, "Requirement not found");
    requireProjectAccess(db, currentUser, req.project_id);

    const task = {
      id: nextId(db.tasks),
      requirement_id: req.id,
      project_id: req.project_id,
      assignee_id: payload?.assignee_id ? Number(payload.assignee_id) : currentUser.id,
      reviewer_id: payload?.reviewer_id ? Number(payload.reviewer_id) : null,
      title: String(payload?.title || "").trim(),
      description: String(payload?.description || "").trim(),
      type: payload?.type || "Backend",
      priority: payload?.priority || "Medium",
      status: payload?.status || "Todo",
      estimated_hours: Number(payload?.estimated_hours ?? 4),
      actual_hours: 0,
      git_branch: "",
      pr_url: "",
      commit_url: "",
      technical_notes: "",
      deadline: payload?.deadline || null,
      created_at: nowIso(),
    };
    db.tasks.push(task);

    const depIds = Array.isArray(payload?.depends_on_task_ids) ? payload.depends_on_task_ids : [];
    for (const depId of depIds) {
      if (Number(depId) !== task.id) {
        db.task_dependencies.push({
          id: nextId(db.task_dependencies),
          task_id: task.id,
          depends_on_task_id: Number(depId),
        });
      }
    }

    if (task.assignee_id && task.assignee_id !== currentUser.id) {
      addNotification(
        db,
        task.assignee_id,
        "task",
        "নতুন টাস্ক এসেছে",
        `আপনাকে "${task.title}" টাস্কটি assign করা হয়েছে।`
      );
    }
    addActivity(
      db,
      currentUser.id,
      `${currentUser.name} created task "${task.title}" (${task.type})`,
      task.project_id
    );
    recalculateRequirementAndProject(db, req.id);
    saveDb(db);
    return taskToOut(db, task);
  },

  async update(id, payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const task = db.tasks.find((t) => t.id === Number(id));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, currentUser, task.project_id);

    const oldAssignee = task.assignee_id;
    const oldStatus = task.status;

    for (const field of [
      "assignee_id",
      "reviewer_id",
      "title",
      "description",
      "type",
      "priority",
      "status",
      "estimated_hours",
      "actual_hours",
      "git_branch",
      "pr_url",
      "commit_url",
      "technical_notes",
      "deadline",
    ]) {
      if (payload?.[field] !== undefined) {
        if (field === "assignee_id" || field === "reviewer_id") {
          task[field] = payload[field] ? Number(payload[field]) : null;
        } else if (payload[field] !== null) {
          task[field] = payload[field];
        }
      }
    }

    if (payload?.assignee_id != null && Number(payload.assignee_id) !== oldAssignee) {
      addNotification(
        db,
        payload.assignee_id,
        "task",
        "নতুন টাস্ক এসেছে",
        `আপনাকে "${task.title}" টাস্কটি assign করা হয়েছে।`
      );
    }

    if (payload?.status && payload.status !== oldStatus) {
      addActivity(
        db,
        currentUser.id,
        `${currentUser.name} updated "${task.title}" status to ${payload.status}`,
        task.project_id
      );
      if (payload.status === "Ready for Review" && task.reviewer_id) {
        addNotification(
          db,
          task.reviewer_id,
          "review",
          "রিভিউ অনুরোধ",
          `${currentUser.name} "${task.title}" টাস্কটি রিভিউয়ের জন্য জমা দিয়েছেন।`
        );
      }
    }

    recalculateRequirementAndProject(db, task.requirement_id);
    saveDb(db);
    return taskToOut(db, task);
  },

  async remove(id) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const taskId = Number(id);
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw httpError(404, "Task not found");
    requireProjectAccess(db, currentUser, db.tasks[idx].project_id);

    const reqId = db.tasks[idx].requirement_id;
    const title = db.tasks[idx].title;
    const projectId = db.tasks[idx].project_id;
    db.tasks.splice(idx, 1);
    db.subtasks = db.subtasks.filter((st) => st.task_id !== taskId);
    db.task_dependencies = db.task_dependencies.filter(
      (d) => d.task_id !== taskId && d.depends_on_task_id !== taskId
    );
    db.reviews = db.reviews.filter((r) => r.task_id !== taskId);
    db.comments = db.comments.filter((c) => c.task_id !== taskId);
    addActivity(db, currentUser.id, `${currentUser.name} deleted task "${title}"`, projectId);
    recalculateRequirementAndProject(db, reqId);
    saveDb(db);
  },
};

export const jsonSubtasksApi = {
  async list(taskId) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const task = db.tasks.find((t) => t.id === Number(taskId));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, user, task.project_id);
    return db.subtasks
      .filter((st) => st.task_id === task.id)
      .sort((a, b) => a.id - b.id);
  },

  async create(taskId, payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const task = db.tasks.find((t) => t.id === Number(taskId));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, currentUser, task.project_id);

    const title = String(payload?.title || "").trim();
    if (!title) throw httpError(400, "Sub-task title is required");

    const subtask = {
      id: nextId(db.subtasks),
      task_id: task.id,
      title,
      is_completed: Boolean(payload?.is_completed),
      created_by: currentUser.id,
      created_at: nowIso(),
    };
    db.subtasks.push(subtask);
    addActivity(
      db,
      currentUser.id,
      `${currentUser.name} added sub-task "${title}" to "${task.title}"`,
      task.project_id
    );
    saveDb(db);
    return subtask;
  },

  async update(subtaskId, payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const subtask = db.subtasks.find((st) => st.id === Number(subtaskId));
    if (!subtask) throw httpError(404, "Sub-task not found");

    const task = db.tasks.find((t) => t.id === subtask.task_id);
    if (!task) throw httpError(404, "Parent task not found");
    requireProjectAccess(db, currentUser, task.project_id);

    if (payload?.title !== undefined) {
      const nextTitle = String(payload.title || "").trim();
      if (!nextTitle) throw httpError(400, "Sub-task title cannot be empty");
      subtask.title = nextTitle;
    }
    if (payload?.is_completed !== undefined) {
      subtask.is_completed = Boolean(payload.is_completed);
    }

    saveDb(db);
    return subtask;
  },

  async remove(subtaskId) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const idx = db.subtasks.findIndex((st) => st.id === Number(subtaskId));
    if (idx === -1) throw httpError(404, "Sub-task not found");

    const subtask = db.subtasks[idx];
    const task = db.tasks.find((t) => t.id === subtask.task_id);
    if (task) {
      requireProjectAccess(db, currentUser, task.project_id);
      addActivity(
        db,
        currentUser.id,
        `${currentUser.name} deleted sub-task "${subtask.title}"`,
        task.project_id
      );
    }
    db.subtasks.splice(idx, 1);
    saveDb(db);
  },
};

export const jsonReviewsApi = {
  async byTask(taskId) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const task = db.tasks.find((t) => t.id === Number(taskId));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, user, task.project_id);

    return db.reviews
      .filter((r) => r.task_id === Number(taskId))
      .sort((a, b) => b.id - a.id)
      .map((r) => {
        const reviewer = getUserById(db, r.reviewer_id);
        return {
          id: r.id,
          task_id: r.task_id,
          reviewer_id: r.reviewer_id,
          reviewer_name: reviewer?.name || "",
          status: r.status,
          comment: r.comment || "",
          created_at: r.created_at || null,
        };
      });
  },

  async submit(payload) {
    const db = loadDb();
    const { user: reviewer } = requireReviewerOrAdmin(db);
    const task = db.tasks.find((t) => t.id === Number(payload?.task_id));
    if (!task) throw httpError(404, "Task not found");
    requireProjectAccess(db, reviewer, task.project_id);

    const commentText = String(payload?.comment || "").trim();
    const review = {
      id: nextId(db.reviews),
      task_id: task.id,
      reviewer_id: reviewer.id,
      status: payload?.status,
      comment: commentText,
      created_at: nowIso(),
    };
    db.reviews.push(review);

    let actionText;
    let notifTitle;
    let notifMsg;
    let notifType;

    if (payload?.status === "approved") {
      task.status = "Completed";
      actionText = `${reviewer.name} approved "${task.title}"`;
      notifTitle = "টাস্ক অনুমোদিত হয়েছে";
      notifMsg = `"${task.title}" রিভিউতে অনুমোদিত এবং সম্পন্ন হয়েছে।`;
      notifType = "success";
    } else {
      task.status = "Changes Requested";
      actionText = `${reviewer.name} requested changes on "${task.title}"`;
      notifTitle = "পরিবর্তনের অনুরোধ";
      notifMsg = `"${task.title}" টাস্কে পরিবর্তন প্রয়োজন: ${commentText || "Check review notes."}`;
      notifType = "alert";
    }

    if (task.assignee_id) {
      addNotification(db, task.assignee_id, notifType, notifTitle, notifMsg);
    }
    addActivity(db, reviewer.id, actionText, task.project_id);
    recalculateRequirementAndProject(db, task.requirement_id);
    saveDb(db);

    return {
      id: review.id,
      task_id: review.task_id,
      reviewer_id: review.reviewer_id,
      reviewer_name: reviewer.name,
      status: review.status,
      comment: review.comment,
      created_at: review.created_at,
    };
  },
};

export const jsonCommentsApi = {
  async list(params = {}) {
    const db = loadDb();
    const { user } = requireCurrentUser(db);
    const accessibleIds = new Set(getAccessibleProjects(db, user).map((p) => p.id));

    let items = [...db.comments];
    if (params?.task_id !== undefined && params.task_id !== null) {
      const task = db.tasks.find((t) => t.id === Number(params.task_id));
      if (task) requireProjectAccess(db, user, task.project_id);
      items = items.filter((c) => c.task_id === Number(params.task_id));
    } else if (params?.requirement_id !== undefined && params.requirement_id !== null) {
      const req = db.requirements.find((r) => r.id === Number(params.requirement_id));
      if (req) requireProjectAccess(db, user, req.project_id);
      items = items.filter((c) => c.requirement_id === Number(params.requirement_id));
    } else {
      items = items.filter((c) => {
        if (c.task_id) {
          const t = db.tasks.find((x) => x.id === c.task_id);
          return t && accessibleIds.has(t.project_id);
        }
        return true;
      });
    }

    return items
      .sort((a, b) => a.id - b.id)
      .map((c) => {
        const author = getUserById(db, c.user_id);
        const role = author ? getRoleById(db, author.role_id) : null;
        return {
          id: c.id,
          user_id: c.user_id,
          author_name: author?.name || "",
          author_role: role?.name || "developer",
          task_id: c.task_id ?? null,
          requirement_id: c.requirement_id ?? null,
          body: c.body,
          created_at: c.created_at || null,
        };
      });
  },

  async create(payload) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    if (payload?.task_id == null && payload?.requirement_id == null) {
      throw httpError(400, "Either task_id or requirement_id is required");
    }

    let projectId = null;
    if (payload?.task_id != null) {
      const task = db.tasks.find((t) => t.id === Number(payload.task_id));
      if (!task) throw httpError(404, "Task not found");
      requireProjectAccess(db, currentUser, task.project_id);
      projectId = task.project_id;
      if (task.assignee_id && task.assignee_id !== currentUser.id) {
        addNotification(
          db,
          task.assignee_id,
          "info",
          "প্রজেক্ট নতুন কমেন্ট এসেছে",
          `${currentUser.name} commented on "${task.title}": ${String(payload.body || "").slice(0, 80)}`
        );
      }
    } else if (payload?.requirement_id != null) {
      const req = db.requirements.find((r) => r.id === Number(payload.requirement_id));
      if (!req) throw httpError(404, "Requirement not found");
      requireProjectAccess(db, currentUser, req.project_id);
      projectId = req.project_id;
    }

    const comment = {
      id: nextId(db.comments),
      user_id: currentUser.id,
      task_id: payload?.task_id != null ? Number(payload.task_id) : null,
      requirement_id: payload?.requirement_id != null ? Number(payload.requirement_id) : null,
      body: String(payload?.body || "").trim(),
      created_at: nowIso(),
    };
    db.comments.push(comment);
    addActivity(db, currentUser.id, `${currentUser.name} posted a comment`, projectId);
    saveDb(db);

    const role = getRoleById(db, currentUser.role_id);
    return {
      id: comment.id,
      user_id: comment.user_id,
      author_name: currentUser.name,
      author_role: role?.name || "developer",
      task_id: comment.task_id,
      requirement_id: comment.requirement_id,
      body: comment.body,
      created_at: comment.created_at,
    };
  },
};

export const jsonNotificationsApi = {
  async list() {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    return db.notifications
      .filter((n) => n.user_id === currentUser.id)
      .sort((a, b) => b.id - a.id);
  },

  async markRead(id) {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    const notif = db.notifications.find(
      (n) => n.id === Number(id) && n.user_id === currentUser.id
    );
    if (!notif) throw httpError(404, "Notification not found");
    notif.is_read = true;
    saveDb(db);
    return notif;
  },

  async markAllRead() {
    const db = loadDb();
    const { user: currentUser } = requireCurrentUser(db);
    for (const notif of db.notifications) {
      if (notif.user_id === currentUser.id) {
        notif.is_read = true;
      }
    }
    saveDb(db);
    return { status: "ok" };
  },
};

export const jsonUsersApi = {
  async list() {
    const db = loadDb();
    requireCurrentUser(db);
    return [...db.users].sort((a, b) => a.id - b.id).map((u) => userToOut(db, u));
  },

  async create(payload) {
    const db = loadDb();
    const { user: admin } = requireAdmin(db);

    const name = String(payload?.name || "").trim();
    const email = String(payload?.email || "").trim().toLowerCase();
    const password = String(payload?.password || "");
    if (!name || !email || password.length < 4) {
      throw httpError(400, "Name, email, and password (min 4 chars) are required.");
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw httpError(400, "Email is already registered");
    }

    const requestedRole = String(payload?.role_name || "developer").toLowerCase();
    if (requestedRole === "admin") {
      throw httpError(400, "Another Admin cannot be created. Only Developer or Reviewer roles are allowed.");
    }
    const role = getRoleByName(db, requestedRole) || getRoleByName(db, "developer");

    const user = {
      id: nextId(db.users),
      firebase_uid: null,
      name,
      email,
      password,
      role_id: role.id,
      is_super_admin: false,
      avatar_url: null,
      phone: payload?.phone || null,
      auth_provider: "local",
      is_active: true,
      created_at: nowIso(),
    };
    db.users.push(user);

    const projectIds = Array.isArray(payload?.project_ids) ? payload.project_ids : [];
    setUserProjectAccess(db, user.id, projectIds, admin.id);

    addNotification(
      db,
      user.id,
      "success",
      "অ্যাকাউন্ট তৈরি হয়েছে",
      `Super Admin আপনাকে ${role.name} হিসেবে যোগ করেছেন।`
    );
    addActivity(db, admin.id, `Created user ${user.name} (${role.name})`);
    saveDb(db);
    return userToOut(db, user);
  },

  async updateMe(payload) {
    const db = loadDb();
    const { user: currentUser, session } = requireCurrentUser(db);

    if (payload?.name !== undefined && payload.name !== null) {
      currentUser.name = String(payload.name).trim();
    }
    if (
      payload?.email !== undefined &&
      payload.email !== null &&
      String(payload.email).toLowerCase() !== currentUser.email.toLowerCase()
    ) {
      const nextEmail = String(payload.email).trim().toLowerCase();
      if (db.users.some((u) => u.id !== currentUser.id && u.email.toLowerCase() === nextEmail)) {
        throw httpError(400, "Email already in use");
      }
      currentUser.email = nextEmail;
    }
    if (payload?.phone !== undefined) {
      currentUser.phone = payload.phone;
    }
    if (payload?.avatar_url !== undefined) {
      currentUser.avatar_url = payload.avatar_url;
    }

    saveDb(db);
    return userToOut(db, currentUser, session);
  },

  async adminUpdate(id, payload) {
    const db = loadDb();
    const { user: admin } = requireAdmin(db);
    const user = getUserById(db, id);
    if (!user) throw httpError(404, "User not found");

    if (payload?.name !== undefined && payload.name !== null) {
      user.name = String(payload.name).trim();
    }
    if (payload?.phone !== undefined) {
      user.phone = payload.phone;
    }
    if (payload?.is_active !== undefined && payload.is_active !== null) {
      if (isAdminUser(db, user) && payload.is_active === false) {
        throw httpError(400, "Cannot deactivate Super Admin.");
      }
      user.is_active = Boolean(payload.is_active);
    }
    if (payload?.role_name) {
      const nextRoleName = String(payload.role_name).toLowerCase();
      if (isAdminUser(db, user) && nextRoleName !== "admin") {
        throw httpError(400, "Cannot change Super Admin's role.");
      }
      if (!isAdminUser(db, user) && nextRoleName === "admin") {
        throw httpError(400, "Another Admin cannot be created.");
      }
      const role = getRoleByName(db, nextRoleName);
      if (!role) throw httpError(400, "Invalid role name");
      user.role_id = role.id;
      addActivity(db, admin.id, `Updated ${user.name}'s role to ${role.name}`);
    }
    if (Array.isArray(payload?.project_ids) && !isAdminUser(db, user)) {
      setUserProjectAccess(db, user.id, payload.project_ids, admin.id);
      addActivity(db, admin.id, `Updated project access for ${user.name}`);
    }

    saveDb(db);
    return userToOut(db, user);
  },
};

export const jsonStorageAdmin = {
  importJson(rawData) {
    if (!rawData || typeof rawData !== "object") {
      throw new Error("Invalid JSON object");
    }
    const current = loadDb();
    const currentPasswords = new Map(current.users.map((u) => [u.email.toLowerCase(), u.password]));

    const incomingUsers = Array.isArray(rawData.users)
      ? rawData.users.map((u) => ({
          ...u,
          password:
            u.password ||
            currentPasswords.get(String(u.email || "").toLowerCase()) ||
            "1234",
        }))
      : current.users;

    const merged = normalizeDb({
      roles: Array.isArray(rawData.roles) && rawData.roles.length > 0 ? rawData.roles : current.roles,
      users: incomingUsers,
      projects: Array.isArray(rawData.projects) ? rawData.projects : current.projects,
      project_access: Array.isArray(rawData.project_access) ? rawData.project_access : current.project_access,
      requirements: Array.isArray(rawData.requirements) ? rawData.requirements : current.requirements,
      tasks: Array.isArray(rawData.tasks) ? rawData.tasks : current.tasks,
      subtasks: Array.isArray(rawData.subtasks) ? rawData.subtasks : current.subtasks,
      task_dependencies: Array.isArray(rawData.task_dependencies)
        ? rawData.task_dependencies
        : current.task_dependencies,
      reviews: Array.isArray(rawData.reviews) ? rawData.reviews : current.reviews,
      comments: Array.isArray(rawData.comments) ? rawData.comments : current.comments,
      notifications: Array.isArray(rawData.notifications) ? rawData.notifications : current.notifications,
      activity_logs: Array.isArray(rawData.activity_logs) ? rawData.activity_logs : current.activity_logs,
    });

    for (const req of merged.requirements) {
      recalculateRequirementAndProject(merged, req.id);
    }
    saveDb(merged);
    return merged;
  },

  resetToSeed() {
    const fresh = normalizeDb(seedData);
    saveDb(fresh);
    clearSession();
    return fresh;
  },
};
