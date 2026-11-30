import axios, { AxiosError } from "axios";
import { clearAuthState, updateTokenCookie } from "@/lib/auth";
import { STORAGE_KEYS } from "@/lib/constants";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 100_000, // 30s — accounts for cold-start on free-tier backends
});

// ── REQUEST INTERCEPTOR ──────────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ── RESPONSE INTERCEPTOR ─────────────────────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    if (!originalRequest) return Promise.reject(error);

    // Cancelled requests (AbortController) — don't treat as errors
    if (axios.isCancel(error)) return Promise.reject(error);

    // Timeout or network error — give a human-readable message
    if (error.code === "ECONNABORTED" || error.message?.includes("timeout")) {
      return Promise.reject(
        new Error("The server is taking too long to respond. Please try again in a moment.")
      );
    }
    if (!error.response) {
      return Promise.reject(
        new Error("Unable to reach the server. Please check your connection.")
      );
    }

    // ── 403 MUST_COMPLETE_PROFILE — redirect new Google patients to profile completion ──
    if (
      error.response?.status === 403 &&
      (error.response?.data as any)?.code === "MUST_COMPLETE_PROFILE" &&
      typeof window !== "undefined"
    ) {
      window.location.href = "/auth/complete-profile";
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      if (typeof window === "undefined") return Promise.reject(error);

      try {
        const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);

        if (!refreshToken) {
          // No refresh token — clear auth and redirect to login
          clearAuthState();
          window.location.href = "/login";
          return Promise.reject(error);
        }

        const res = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
          { refreshToken }
        );

        const newAccessToken = res.data.data.accessToken;

        // Persist new access token
        localStorage.setItem(STORAGE_KEYS.TOKEN, newAccessToken);

        // Also update the cookie so the proxy middleware sees the fresh token
        updateTokenCookie(newAccessToken);

        api.defaults.headers.common["Authorization"] = `Bearer ${newAccessToken}`;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        return api(originalRequest);
      } catch {
        // Refresh failed (expired or invalid refresh token) — full sign-out
        clearAuthState();
        window.location.href = "/login";
      }
    }

    // ── Extract human-readable message from backend GlobalExceptionHandler ────
    // All backend exceptions serialize to: { success: false, message: "..." }
    // MethodArgumentNotValidException adds: { data: { field: "message" } }
    const data = error.response?.data as any;

    let backendMessage: string | null = null;

    if (data?.message) {
      // Standard ApiException / all other handlers
      backendMessage = data.message;

      // If it's a validation error, append the first field error for context
      if (
        data.message === "Validation failed" &&
        data.data &&
        typeof data.data === "object"
      ) {
        const fieldErrors = Object.values(data.data as Record<string, string>);
        if (fieldErrors.length > 0) {
          backendMessage = fieldErrors[0] as string;
        }
      }
    }

    if (backendMessage) {
      const friendly = new Error(backendMessage);
      // Keep the original response attached so callers can still inspect status
      (friendly as any).response = error.response;
      return Promise.reject(friendly);
    }

    return Promise.reject(error);
  }
);

export default api;
