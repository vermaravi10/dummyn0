import { authApi, Session } from "../api/auth";

export type { Session };

export const auth = {
  login: (email: string, password: string) => authApi.login({ email, password }),
  signup: (email: string, password: string, name?: string) =>
    authApi.signup({ email, password, name }),
  oauthLogin: (provider: "google" | "github") => authApi.oauthLogin(provider),
  logout: () => authApi.logout(),
  getSession: () => authApi.getSession(),
  initializeUser: (userId: string, fullName?: string, email?: string) =>
    authApi.initializeUser({ userId, fullName, email }),
};
