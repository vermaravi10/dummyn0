import type { AuthResponse, Session } from "./auth";
import type {
  CreateProjectInput,
  ProjectKnowledge,
  CreateProjectResult,
  CreateProjectVersionInput,
  CreateProjectVersionResult,
} from "./projects";
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceDetail,
  WorkspaceKnowledge,
  WorkspaceRow,
  WorkspaceSummary,
} from "./workspaces";
import type { ProjectSummary, PromptHistoryEntry } from "./project-history";
import type { ChatFeedResponse } from "./chat-feed";
import type { Result } from "./result";
import type { AppError } from "@/lib/errors/app-error";

export type AuthApi = {
  getOnboardingCurrent: () => Promise<
    Result<
      {
        data: {
          flow: {
            key: string;
            questions: Array<{ key: string } & Record<string, unknown>>;
          };
          session: {
            status: "not_started" | "in_progress" | "completed" | "skipped";
            answers: Record<string, unknown>;
            currentQuestionKey: string | null;
          };
        };
      },
      AppError
    >
  >;
  saveOnboardingCurrent: (input: {
    answers: Record<string, unknown>;
    currentQuestionKey?: string;
  }) => Promise<
    Result<
      {
        data: {
          saved: boolean;
          session: {
            status: "not_started" | "in_progress" | "completed" | "skipped";
            answers: Record<string, unknown>;
            currentQuestionKey: string | null;
          };
        };
      },
      AppError
    >
  >;
  completeOnboardingCurrent: (input: {
    answers: Record<string, unknown>;
  }) => Promise<
    Result<
      {
        data: {
          completed: boolean;
          session: {
            status: "completed";
            answers: Record<string, unknown>;
            currentQuestionKey: string | null;
          };
          user?: {
            id: string;
            email: string | null;
            displayName: string | null;
          };
        };
      },
      AppError
    >
  >;
  skipOnboardingCurrent: () => Promise<
    Result<
      {
        data: {
          skipped: boolean;
          session: {
            status: "skipped";
            answers: Record<string, unknown>;
            currentQuestionKey: string | null;
          };
        };
      },
      AppError
    >
  >;
  login: (
    email: string,
    password: string,
  ) => Promise<Result<AuthResponse, AppError>>;
  signup: (
    email: string,
    password: string,
    name?: string,
  ) => Promise<Result<AuthResponse, AppError>>;
  oauthLogin: (
    provider: "google" | "github",
    redirectTo?: string,
  ) => Promise<Result<{ data: { url: string } }, AppError>>;
  oauthExchange: (code: string) => Promise<Result<AuthResponse, AppError>>;
  forgotPassword: (email: string) => Promise<Result<{ data: null }, AppError>>;
  checkResetPasswordLink: (
    token: string,
  ) => Promise<Result<{ data: null }, AppError>>;
  resetPassword: (
    token: string,
    newPassword: string,
  ) => Promise<Result<{ data: null }, AppError>>;
  logout: () => Promise<Result<{ data: null }, AppError>>;
  getSession: () => Promise<Result<AuthResponse, AppError>>;
  checkProfileGate: (
    userId?: string,
  ) => Promise<
    Result<
      {
        status: "missing" | "incomplete" | "complete";
        profile: Session["profile"] | null;
      },
      AppError
    >
  >;
};

export type PublishProjectResult = {
  projectId: string;
  workspaceId: string;
  sourceDirectory: string;
  destinationDirectory: string;
  domain: string;
  publishUrl: string;
  copiedAt: string;
};

export type ProjectApi = {
  getProjectChatId: (
    projectId: string,
  ) => Promise<Result<string | null, AppError>>;
  createProjectFromPrompt: (
    prompt: string,
  ) => Promise<Result<CreateProjectResult, AppError>>;
  createProject: (
    input: CreateProjectInput,
  ) => Promise<Result<CreateProjectResult, AppError>>;
  createProjectVersion: (
    input: CreateProjectVersionInput,
  ) => Promise<Result<CreateProjectVersionResult, AppError>>;
  getProjectKnowledge: (
    projectId: string,
    workspaceId: string,
  ) => Promise<Result<ProjectKnowledge, AppError>>;
  updateProjectKnowledge: (
    projectId: string,
    workspaceId: string,
    content: string,
  ) => Promise<Result<ProjectKnowledge, AppError>>;
  publishProject: (
    projectId: string,
    input?: {
      /**
       * Optional custom publish domain.
       * Expected format from UI: "<subdomain>-alpha.n0.dev"
       */
      domain?: string | null;
    },
  ) => Promise<Result<PublishProjectResult, AppError>>;
};

export type ProjectHistoryApi = {
  getUserProjects: (
    workspaceId?: string | null,
  ) => Promise<Result<ProjectSummary[], AppError>>;
  getProjectPromptHistory: (
    projectId: string,
  ) => Promise<Result<PromptHistoryEntry[], AppError>>;
};

export type WorkspaceApi = {
  getUserWorkspaces: () => Promise<Result<WorkspaceSummary[], AppError>>;
  getWorkspace: (
    workspaceId: string,
  ) => Promise<Result<WorkspaceDetail, AppError>>;
  updateWorkspace: (
    input: UpdateWorkspaceInput,
  ) => Promise<Result<WorkspaceDetail, AppError>>;
  deleteWorkspace: (workspaceId: string) => Promise<Result<void, AppError>>;
  createWorkspace: (
    input: CreateWorkspaceInput,
  ) => Promise<Result<WorkspaceRow, AppError>>;
  getWorkspaceKnowledge: (
    workspaceId: string,
  ) => Promise<Result<WorkspaceKnowledge, AppError>>;
  updateWorkspaceKnowledge: (
    workspaceId: string,
    content: string,
  ) => Promise<Result<WorkspaceKnowledge, AppError>>;
};

export type ChatFeedApi = {
  getChatFeed: (
    chatId: string,
  ) => Promise<Result<ChatFeedResponse, AppError>>;
};

export type ApiLayer = {
  auth: AuthApi;
  projects: ProjectApi;
  projectHistory: ProjectHistoryApi;
  workspaces: WorkspaceApi;
  chatFeed: ChatFeedApi;
};
