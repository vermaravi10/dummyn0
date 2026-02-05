import type { AuthResponse, Session } from "./auth";
import type {
  CreateProjectInput,
  CreateProjectResult,
  CreateProjectVersionInput,
  CreateProjectVersionResult,
} from "./projects";
import type {
  CreateWorkspaceInput,
  WorkspaceRow,
  WorkspaceSummary,
} from "./workspaces";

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
  getProjectChatId: (projectId: string) => Promise<string | null>;
  createProjectFromPrompt: (prompt: string) => Promise<CreateProjectResult>;
  createProject: (input: CreateProjectInput) => Promise<CreateProjectResult>;
  createProjectVersion: (input: CreateProjectVersionInput) => Promise<CreateProjectVersionResult>;
};

export type ProjectHistoryApi = {
  getUserProjects: (
    workspaceId?: string | null
  ) => Promise<{ id: string; name: string | null; created_at: string }[]>;
  getProjectPromptHistory: (
    projectId: string
  ) => Promise<
    {
      project_id: string;
      project_chat_id: string | null;
      prompt_id: string | null;
      storage_data: unknown;
      created_at: string;
    }[]
  >;
};

export type WorkspaceApi = {
  getUserWorkspaces: () => Promise<WorkspaceSummary[]>;
  deleteWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<WorkspaceRow>;
};

export type ApiLayer = {
  auth: AuthApi;
  projects: ProjectApi;
  projectHistory: ProjectHistoryApi;
  workspaces: WorkspaceApi;
};
