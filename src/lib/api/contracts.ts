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
  savePersonalization: (input: {
    name: string;
    platforms: string[];
    projectType: string;
    isEmailVerified: boolean;
  }) => Promise<
    Result<
      {
        data: {
          saved: boolean;
          user?: {
            id: string;
            email: string | null;
            displayName: string | null;
            isEmailVerified: boolean | null;
            metadata?: {
              platforms?: string[];
              projectType?: string | null;
            } | null;
          };
        };
      },
      AppError
    >
  >;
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
  oauthExchange: (code: string) => Promise<Result<AuthResponse, AppError>>;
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
