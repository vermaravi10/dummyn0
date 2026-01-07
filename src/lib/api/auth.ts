import { apiFetch } from "./client";
import { ApiResult } from "./types";
import { API_ENDPOINTS } from "./endpoints";

export type Profile = {
  id: string;
  full_name?: string | null;
  email?: string | null;
};

export type Session = {
  userId: string;
  email: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  profile?: Profile | null;
  workspaceName?: string | null;
};
export type AuthResponse = ApiResult<{ session: Session }>;

export const authApi = {
  login(body: { email: string; password: string }) {
    return apiFetch<AuthResponse>(API_ENDPOINTS.auth.login, { method: "POST", body });
  },
  signup(body: { email: string; password: string; name?: string }) {
    return apiFetch<AuthResponse>(API_ENDPOINTS.auth.signup, { method: "POST", body });
  },
  oauthLogin(provider: "google" | "github", redirectTo?: string) {
    return apiFetch<ApiResult<{ url: string }>>(API_ENDPOINTS.auth.oauth, {
      method: "POST",
      body: { provider, redirectTo },
    });
  },
  logout() {
    return apiFetch<ApiResult<null>>(API_ENDPOINTS.auth.logout, { method: "POST" });
  },
  getSession() {
    return apiFetch<AuthResponse>(API_ENDPOINTS.auth.session);
  },
  initializeUser(body: {
    userId: string;
    fullName?: string;
    email?: string;
    platformPreferences?: string[];
    projectType?: string | null;
  }) {
    return apiFetch<ApiResult<{ initialized: boolean; profile?: Profile; workspaceName?: string | null }>>(
      API_ENDPOINTS.auth.initializeUser,
      {
        method: "POST",
        body,
      }
    );
  },
};
