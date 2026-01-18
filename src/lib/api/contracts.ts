import type { AuthResponse, Session } from "./auth";
import type {
  CreateProjectInput,
  CreateProjectResult,
  CreateProjectVersionInput,
  CreateProjectVersionResult,
} from "./projects";

export type AuthApi = {
  login: (email: string, password: string) => Promise<AuthResponse>;
  signup: (email: string, password: string, name?: string) => Promise<AuthResponse>;
  oauthLogin: (provider: "google" | "github", redirectTo?: string) => Promise<{ data: { url: string } }>;
  logout: () => Promise<{ data: null }>;
  getSession: () => Promise<AuthResponse>;
  checkProfileGate: (
    userId?: string
  ) => Promise<{ status: "missing" | "incomplete" | "complete"; profile: Session["profile"] | null }>;
  initializeUser: (
    userId: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null
  ) => Promise<{ data: { initialized: boolean; profile?: Session["profile"]; workspaceName?: string | null } }>;
};

export type ProjectApi = {
  createProjectFromPrompt: (prompt: string) => Promise<CreateProjectResult>;
  createProject: (input: CreateProjectInput) => Promise<CreateProjectResult>;
  createProjectVersion: (input: CreateProjectVersionInput) => Promise<CreateProjectVersionResult>;
};

export type ApiLayer = {
  auth: AuthApi;
  projects: ProjectApi;
};
