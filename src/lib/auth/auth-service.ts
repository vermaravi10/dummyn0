import type { Session } from "../api/auth";
import { api } from "@/lib/api";
import { unwrapResult } from "@/lib/api/result";

export type { Session };

export const auth = {
  savePersonalization: async (input: {
    name: string;
    platforms: string[];
    projectType: string;
    isEmailVerified: boolean;
  }) =>
    unwrapResult(await api.auth.savePersonalization(input)),
  login: async (email: string, password: string) =>
    unwrapResult(await api.auth.login(email, password)),
  signup: async (email: string, password: string, name?: string) =>
    unwrapResult(await api.auth.signup(email, password, name)),
  oauthLogin: async (provider: "google" | "github", redirectTo?: string) =>
    unwrapResult(await api.auth.oauthLogin(provider, redirectTo)),
  oauthExchange: async (code: string) =>
    unwrapResult(await api.auth.oauthExchange(code)),
  logout: async () => unwrapResult(await api.auth.logout()),
  getSession: async () => unwrapResult(await api.auth.getSession()),
  checkProfileGate: async (userId?: string) =>
    unwrapResult(await api.auth.checkProfileGate(userId)),
};
