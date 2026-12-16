import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("devflow_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("devflow_token");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((u) => {
        setUser(u);
        localStorage.setItem("devflow_user", JSON.stringify(u));
      })
      .catch(() => {
        authApi.logout?.();
        localStorage.removeItem("devflow_token");
        localStorage.removeItem("devflow_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSession = (data) => {
    localStorage.setItem("devflow_token", data.access_token);
    localStorage.setItem("devflow_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const setupSuperAdmin = async (payload) => {
    const data = await authApi.setupSuperAdmin(payload);
    return persistSession(data);
  };

  const login = async (email, password) => {
    const data = await authApi.login({ email, password });
    return persistSession(data);
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    return persistSession(data);
  };

  const refreshUser = async () => {
    const u = await authApi.me();
    setUser(u);
    localStorage.setItem("devflow_user", JSON.stringify(u));
    return u;
  };

  const logout = () => {
    authApi.logout?.();
    localStorage.removeItem("devflow_token");
    localStorage.removeItem("devflow_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role_name === "admin" || Boolean(user?.is_super_admin),
        isReviewer:
          user?.role_name === "reviewer" ||
          user?.role_name === "admin" ||
          Boolean(user?.is_super_admin),
        setupSuperAdmin,
        login,
        register,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
