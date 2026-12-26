import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const abortControllerRef = useRef(null);

  const loadUser = useCallback(async () => {
    // Cancel any in-flight request from a previous StrictMode double-mount
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      const res = await api.get("/auth/me", { signal: controller.signal });
      if (abortControllerRef.current !== controller) return;
      setUser(res.data.user || null);
    } catch (err) {
      if (controller.signal.aborted || abortControllerRef.current !== controller) return;
      if (err.response && err.response.status === 429) {
        try {
          const res = await api.get("/auth/me", { signal: controller.signal });
          if (abortControllerRef.current !== controller) return;
          setUser(res.data.user || null);
          return;
        } catch (retryErr) {
          if (controller.signal.aborted || abortControllerRef.current !== controller) return;
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } finally {
      // Only finalize the active request (ignore aborted/stale StrictMode request)
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const res = await api.post("/auth/login", credentials);
    setUser(res.data.user || null);
    return res.data;
  };

  const register = async (data) => {
    const res = await api.post("/auth/register", data);
    setUser(res.data.user || null);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      // ignore
    }
    setUser(null);
  };

  const updateProfile = async (data) => {
    const res = await api.put("/users/me", data);
    setUser(res.data.user || null);
    return res.data;
  };

  const value = { user, loading, login, register, logout, updateProfile, loadUser };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export default AuthContext;