import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// Request timestamp for debugging
api.interceptors.request.use((config) => {
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config || {};
    const url = original.url || "";
    const isAuthAttempt =
      url.includes("/auth/refresh") ||
      url.includes("/auth/login") ||
      url.includes("/auth/register");

    if (err.response?.status === 401 && !original._retry && !isAuthAttempt) {
      original._retry = true;
      try {
        await api.post("/auth/refresh");
        return api(original);
      } catch (refreshErr) {
        // refresh failed; let the app handle logout
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(err);
  }
);

export default api;
