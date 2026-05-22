import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const persistedAuth = window.localStorage.getItem("taskflow-auth");
  if (persistedAuth) {
    try {
      const parsed = JSON.parse(persistedAuth);
      const userId = parsed?.state?.user?.id;
      if (userId) {
        config.headers.set("X-Demo-User-Id", userId);
      }
    } catch {
      window.localStorage.removeItem("taskflow-auth");
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.detail || error.message;
    console.error("API Error:", message);
    return Promise.reject(error);
  },
);
