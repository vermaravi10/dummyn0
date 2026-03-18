import type { Session } from "../api/auth";
import { api } from "@/lib/api";
import { unwrapResult } from "@/lib/api/result";

export type { Session };

export const auth = {
  login: async (email: string, password: string) =>
    unwrapResult(await api.auth.login(email, password)),
  signup: async (email: string, password: string, name?: string) =>
    unwrapResult(await api.auth.signup(email, password, name)),
  oauthLogin: async (provider: "google" | "github", redirectTo?: string) =>
    unwrapResult(await api.auth.oauthLogin(provider, redirectTo)),
  logout: async () => unwrapResult(await api.auth.logout()),
  getSession: async () => unwrapResult(await api.auth.getSession()),
  initializeUser: async (
    userId: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null
  ) =>
    unwrapResult(
      await api.auth.initializeUser(
        userId,
        fullName,
        email,
        platformPreferences,
        projectType
      )
    ),
  checkProfileGate: async (userId?: string) =>
    unwrapResult(await api.auth.checkProfileGate(userId)),
};
