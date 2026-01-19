import type { Session } from "../api/auth";
import { api } from "@/lib/api";

export type { Session };

export const auth = {
  login: (email: string, password: string) => api.auth.login(email, password),
  signup: (email: string, password: string, name?: string) =>
    api.auth.signup(email, password, name),
  oauthLogin: (provider: "google" | "github", redirectTo?: string) =>
    api.auth.oauthLogin(provider, redirectTo),
  logout: () => api.auth.logout(),
  getSession: () => api.auth.getSession(),
  initializeUser: (
    userId: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null
  ) =>
    api.auth.initializeUser(userId, fullName, email, platformPreferences, projectType),
  checkProfileGate: (userId?: string) => api.auth.checkProfileGate(userId),
};
