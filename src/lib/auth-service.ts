import { apiClient } from "./api-client";
import { getMarketplaceUrl } from "./env";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthUserSummary {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role: string;
  is_staff?: boolean;
  profile_id: string | null;
  handle?: string;
  display_name?: string;
  avatar_url?: string;
  mfa_enabled?: boolean;
}

export interface AuthTokens {
  access: string;
  refresh: string;
  user?: AuthUserSummary;
}

export type LoginResult =
  | {
      mfaRequired: true;
      mfaToken: string;
      detail: string;
      user?: AuthUserSummary;
    }
  | {
      mfaRequired: false;
      access: string;
      refresh: string;
      user?: AuthUserSummary;
    };

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    const parsed: unknown = JSON.parse(json);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isTokenExpired(payload: Record<string, unknown>, skewSeconds = 10): boolean {
  const exp = payload["exp"];
  if (typeof exp !== "number") return false;
  return Date.now() >= (exp - skewSeconds) * 1000;
}

export const authService = {
  async login(credentials: LoginPayload): Promise<LoginResult> {
    const response = await apiClient.post<{
      access?: string;
      refresh?: string;
      mfa_required?: boolean;
      mfa_token?: string;
      detail?: string;
      user?: AuthUserSummary;
    }>("/auth/token/", {
      ...credentials,
      portal: "creator",
    });

    const data = response.data;
    if (data.mfa_required && data.mfa_token) {
      return {
        mfaRequired: true,
        mfaToken: data.mfa_token,
        detail: data.detail || "Verification code sent to your registered email address.",
        ...(data.user ? { user: data.user } : {}),
      };
    }

    if (!data.access || !data.refresh) {
      throw new Error("Authentication server did not return valid session tokens.");
    }

    localStorage.setItem("access_token", data.access);
    localStorage.setItem("refresh_token", data.refresh);
    localStorage.removeItem("influencers.creator-session");
    return {
      mfaRequired: false,
      access: data.access,
      refresh: data.refresh,
      ...(data.user ? { user: data.user } : {}),
    };
  },

  async verifyMfa(mfaToken: string, code: string): Promise<AuthTokens> {
    const response = await apiClient.post<AuthTokens>("/auth/mfa/verify/", {
      mfa_token: mfaToken,
      code: code.trim(),
    });
    const { access, refresh } = response.data;
    if (!access || !refresh) {
      throw new Error("Verification did not return valid session tokens.");
    }
    localStorage.setItem("access_token", access);
    localStorage.setItem("refresh_token", refresh);
    localStorage.removeItem("influencers.creator-session");
    return response.data;
  },

  async getMe(): Promise<AuthUserSummary> {
    const response = await apiClient.get<AuthUserSummary>("/auth/me/");
    return response.data;
  },

  clearSession(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("influencers.creator-session");
    window.dispatchEvent(new CustomEvent("creator:session-cleared"));
  },

  async logout(): Promise<void> {
    if (typeof window === "undefined") return;
    const access = localStorage.getItem("access_token");
    const refresh = localStorage.getItem("refresh_token");
    try {
      if (access) {
        await apiClient.post("/auth/logout/", refresh ? { refresh } : {});
      }
    } catch {
      // Best-effort token blacklisting; local session must still clear
    } finally {
      this.clearSession();
    }
  },

  isAuthenticated(): boolean {
    if (typeof window === "undefined") return false;
    const access = localStorage.getItem("access_token");
    if (!access) {
      this.clearSession();
      return false;
    }
    const accessPayload = decodeJwtPayload(access);
    if (!accessPayload) {
      this.clearSession();
      return false;
    }
    if (!isTokenExpired(accessPayload)) {
      return true;
    }
    const refresh = localStorage.getItem("refresh_token");
    if (!refresh) {
      this.clearSession();
      return false;
    }
    const refreshPayload = decodeJwtPayload(refresh);
    if (!refreshPayload || isTokenExpired(refreshPayload, 0)) {
      this.clearSession();
      return false;
    }
    return true;
  },

  getEmailFromToken(): string | null {
    if (typeof window === "undefined") return null;
    const access = localStorage.getItem("access_token");
    if (!access) return null;
    const payload = decodeJwtPayload(access);
    return typeof payload?.["email"] === "string" ? payload["email"] : null;
  },

  async openMarketplaceWithSSO(nextPath = "/"): Promise<void> {
    const marketplaceBase = getMarketplaceUrl();
    const safeNext = nextPath.startsWith("/") ? nextPath : "/";
    try {
      const { data } = await apiClient.post<{ redirect_url?: string; code?: string }>(
        "/auth/sso/ticket/",
        {
          target_portal: "marketplace",
          next_path: safeNext,
        },
      );
      const url =
        data.redirect_url ||
        (data.code
          ? `${marketplaceBase}/sso-callback?code=${encodeURIComponent(data.code)}`
          : `${marketplaceBase}${safeNext}`);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      const target = `${marketplaceBase}${safeNext}`;
      window.open(target, "_blank", "noopener,noreferrer");
    }
  },
};
