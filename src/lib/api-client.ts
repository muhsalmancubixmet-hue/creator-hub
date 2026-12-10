import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { getApiBaseUrl } from "./env";

const API_BASE_URL = getApiBaseUrl();

const PUBLIC_PATHS = [
  "/login",
  "/signup",
  "/verify-email",
  "/revoke",
  "/forgot-password",
  "/reset-password",
  "/sso-callback",
];

function clearAuthStorage(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("influencers.creator-session");
}

function redirectToLoginIfNeeded(): void {
  if (typeof window === "undefined") return;
  const currentPath = window.location.pathname;
  if (!PUBLIC_PATHS.some((path) => currentPath.startsWith(path))) {
    window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // If request payload is FormData, strip application/json header so Axios
    // preserves FormData and allows the browser to attach the multipart boundary
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
      if (config.headers) {
        delete config.headers["Content-Type"];
        delete config.headers["content-type"];
      }
    }
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      const currentUrl = originalRequest.url || "";
      // Do not attempt refresh on auth endpoints to avoid loops
      if (
        currentUrl.includes("/auth/token/") ||
        currentUrl.includes("/auth/mfa/verify/") ||
        currentUrl.includes("/auth/creator/register/") ||
        currentUrl.includes("/auth/logout/")
      ) {
        return Promise.reject(error);
      }

      const refreshToken =
        typeof window !== "undefined" ? localStorage.getItem("refresh_token") : null;
      if (!refreshToken) {
        clearAuthStorage();
        redirectToLoginIfNeeded();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        const newAccess = res.data.access as string;
        localStorage.setItem("access_token", newAccess);
        if (res.data.refresh) {
          localStorage.setItem("refresh_token", res.data.refresh as string);
        }
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        clearAuthStorage();
        redirectToLoginIfNeeded();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);
