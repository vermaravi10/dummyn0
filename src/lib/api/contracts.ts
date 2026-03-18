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
import type { ProjectSummary, PromptHistoryEntry } from "./project-history";
import type { Result } from "./result";
import type { AppError } from "@/lib/errors/app-error";

export type AuthApi = {
  login: (email: string, password: string) => Promise<Result<AuthResponse, AppError>>;
  signup: (
    email: string,
    password: string,
    name?: string
  ) => Promise<Result<AuthResponse, AppError>>;
  oauthLogin: (
    provider: "google" | "github",
    redirectTo?: string
  ) => Promise<Result<{ data: { url: string } }, AppError>>;
  logout: () => Promise<Result<{ data: null }, AppError>>;
  getSession: () => Promise<Result<AuthResponse, AppError>>;
  checkProfileGate: (
    userId?: string
  ) => Promise<
    Result<
      { status: "missing" | "incomplete" | "complete"; profile: Session["profile"] | null },
      AppError
    >
  >;
  initializeUser: (
    userId: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null
  ) => Promise<
    Result<
      { data: { initialized: boolean; profile?: Session["profile"]; workspaceName?: string | null } },
      AppError
    >
  >;
};

export type ProjectApi = {
  getProjectChatId: (projectId: string) => Promise<Result<string | null, AppError>>;
  createProjectFromPrompt: (prompt: string) => Promise<Result<CreateProjectResult, AppError>>;
  createProject: (input: CreateProjectInput) => Promise<Result<CreateProjectResult, AppError>>;
  createProjectVersion: (
    input: CreateProjectVersionInput
  ) => Promise<Result<CreateProjectVersionResult, AppError>>;
};

export type ProjectHistoryApi = {
  getUserProjects: (
    workspaceId?: string | null
  ) => Promise<Result<ProjectSummary[], AppError>>;
  getProjectPromptHistory: (
    projectId: string
  ) => Promise<Result<PromptHistoryEntry[], AppError>>;
};

export type WorkspaceApi = {
  getUserWorkspaces: () => Promise<Result<WorkspaceSummary[], AppError>>;
  deleteWorkspace: (workspaceId: string) => Promise<Result<void, AppError>>;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<Result<WorkspaceRow, AppError>>;
};

export type ApiLayer = {
  auth: AuthApi;
  projects: ProjectApi;
  projectHistory: ProjectHistoryApi;
  workspaces: WorkspaceApi;
};
