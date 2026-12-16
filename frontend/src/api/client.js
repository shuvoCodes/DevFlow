import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "https://devflow-eopz.onrender.com/api";

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("devflow_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem("devflow_token")) {
      localStorage.removeItem("devflow_token");
      localStorage.removeItem("devflow_user");
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  status: () => api.get("/auth/status").then((r) => r.data),
  setupSuperAdmin: (payload) => api.post("/auth/setup-admin", payload).then((r) => r.data),
  login: (payload) => api.post("/auth/login", payload).then((r) => r.data),
  register: (payload) => api.post("/auth/register", payload).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  logout: () => {},
};

export const dashboardApi = {
  user: () => api.get("/dashboard/user").then((r) => r.data),
  admin: () => api.get("/dashboard/admin").then((r) => r.data),
  activity: () => api.get("/dashboard/activity").then((r) => r.data),
  personalJson: () => api.get("/dashboard/personal-json").then((r) => r.data),
};

export const projectsApi = {
  list: () => api.get("/projects").then((r) => r.data),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  create: (payload) => api.post("/projects", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/projects/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/projects/${id}`),
};

export const requirementsApi = {
  list: (params) => api.get("/requirements", { params }).then((r) => r.data),
  get: (id) => api.get(`/requirements/${id}`).then((r) => r.data),
  create: (payload) => api.post("/requirements", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/requirements/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/requirements/${id}`),
};

export const tasksApi = {
  list: (params) => api.get("/tasks", { params }).then((r) => r.data),
  get: (id) => api.get(`/tasks/${id}`).then((r) => r.data),
  create: (payload) => api.post("/tasks", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/tasks/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`),
};

export const subtasksApi = {
  list: (taskId) => api.get(`/tasks/${taskId}/subtasks`).then((r) => r.data),
  create: (taskId, payload) => api.post(`/tasks/${taskId}/subtasks`, payload).then((r) => r.data),
  update: (subtaskId, payload) => api.patch(`/subtasks/${subtaskId}`, payload).then((r) => r.data),
  remove: (subtaskId) => api.delete(`/subtasks/${subtaskId}`),
};

export const reviewsApi = {
  byTask: (taskId) => api.get(`/reviews/task/${taskId}`).then((r) => r.data),
  submit: (payload) => api.post("/reviews", payload).then((r) => r.data),
};

export const commentsApi = {
  list: (params) => api.get("/comments", { params }).then((r) => r.data),
  create: (payload) => api.post("/comments", payload).then((r) => r.data),
};

export const notificationsApi = {
  list: () => api.get("/notifications").then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post("/notifications/mark-all-read").then((r) => r.data),
};

export const usersApi = {
  list: () => api.get("/users").then((r) => r.data),
  create: (payload) => api.post("/users", payload).then((r) => r.data),
  updateMe: (payload) => api.patch("/users/me", payload).then((r) => r.data),
  adminUpdate: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
};

export default api;
