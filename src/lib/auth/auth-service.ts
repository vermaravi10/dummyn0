import type { Session } from "../api/auth";
import { api } from "@/lib/api";
import { unwrapResult } from "@/lib/api/result";

export type { Session };

export const auth = {
  getOnboardingCurrent: async () =>
    unwrapResult(await api.auth.getOnboardingCurrent()),
  saveOnboardingCurrent: async (input: {
    answers: Record<string, unknown>;
    currentQuestionKey?: string;
  }) =>
    unwrapResult(await api.auth.saveOnboardingCurrent(input)),
  completeOnboardingCurrent: async (input: {
    answers: Record<string, unknown>;
  }) =>
    unwrapResult(await api.auth.completeOnboardingCurrent(input)),
  skipOnboardingCurrent: async () =>
    unwrapResult(await api.auth.skipOnboardingCurrent()),
  login: async (email: string, password: string) =>
    unwrapResult(await api.auth.login(email, password)),
  signup: async (email: string, password: string, name?: string) =>
    unwrapResult(await api.auth.signup(email, password, name)),
  oauthLogin: async (provider: "google" | "github", redirectTo?: string) =>
    unwrapResult(await api.auth.oauthLogin(provider, redirectTo)),
  oauthExchange: async (code: string) =>
    unwrapResult(await api.auth.oauthExchange(code)),
  forgotPassword: async (email: string) =>
    unwrapResult(await api.auth.forgotPassword(email)),
  checkResetPasswordLink: async (token: string) =>
    unwrapResult(await api.auth.checkResetPasswordLink(token)),
  resetPassword: async (token: string, newPassword: string) =>
    unwrapResult(await api.auth.resetPassword(token, newPassword)),
  logout: async () => unwrapResult(await api.auth.logout()),
  getSession: async () => unwrapResult(await api.auth.getSession()),
  checkProfileGate: async (userId?: string) =>
    unwrapResult(await api.auth.checkProfileGate(userId)),
};
