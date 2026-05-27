import type { ApiLayer } from "@/lib/api/contracts";
import { createNestHttpClient } from "@/lib/api/client/http-client";
import { applyDefaultNestInterceptors } from "@/lib/api/interceptors/http-interceptors";
import { createNestAuthService } from "@/lib/api/services/nest/auth.service";
import { createNestProjectService } from "@/lib/api/services/nest/projects.service";
import { createNestProjectHistoryService } from "@/lib/api/services/nest/project-history.service";
import { createNestWorkspaceService } from "@/lib/api/services/nest/workspaces.service";
import { createNestChatFeedService } from "@/lib/api/services/nest/chat-feed.service";
import { err, ok } from "@/lib/api/result";
import { toAppError, type ErrorScope } from "@/lib/errors/app-error";
import {
  parseAuthResponse,
  parseCreateProjectResult,
  parseCreateProjectVersionResult,
  parseNullableString,
  parseOAuthResponse,
  parseProjectKnowledge,
  parseProjectSummaryList,
  parsePromptHistoryList,
  parseWorkspaceKnowledge,
  parseWorkspaceRow,
  parseWorkspaceSummaryList,
} from "@/lib/api/response-parsers";
import type { PublishProjectResult } from "@/lib/api/contracts";

const http = applyDefaultNestInterceptors(createNestHttpClient());
const authService = createNestAuthService(http);
const projectService = createNestProjectService(http);
const projectHistoryService = createNestProjectHistoryService(http);
const workspaceService = createNestWorkspaceService(http);
const chatFeedService = createNestChatFeedService(http);

const guard = async <T>(
  run: () => Promise<unknown>,
  parse: (value: unknown) => T,
  scope: ErrorScope
) => {
  try {
    return ok(parse(await run()));
  } catch (error) {
    return err<T>(toAppError(error, { scope }));
  }
};

const attempt = async <T>(run: () => Promise<T>, scope: ErrorScope) => {
  try {
    return ok(await run());
  } catch (error) {
    return err<T>(toAppError(error, { scope }));
  }
};

export const nestApi: ApiLayer = {
  auth: {
    getOnboardingCurrent: () =>
      attempt(() => authService.getOnboardingCurrent(), "auth"),
    saveOnboardingCurrent: (input) =>
      attempt(() => authService.saveOnboardingCurrent(input), "auth"),
    completeOnboardingCurrent: (input) =>
      attempt(() => authService.completeOnboardingCurrent(input), "auth"),
    skipOnboardingCurrent: () =>
      attempt(() => authService.skipOnboardingCurrent(), "auth"),
    login: (email, password) =>
      guard(() => authService.login(email, password), parseAuthResponse, "auth"),
    signup: (email, password, name) =>
      guard(() => authService.signup(email, password, name), parseAuthResponse, "auth"),
    oauthLogin: (provider, redirectTo) =>
      guard(
        () => authService.oauthLogin(provider, redirectTo),
        parseOAuthResponse,
        "auth"
      ),
    oauthExchange: (code) =>
      guard(() => authService.oauthExchange(code), parseAuthResponse, "auth"),
    forgotPassword: (email) => attempt(() => authService.forgotPassword(email), "auth"),
    checkResetPasswordLink: (token) =>
      attempt(() => authService.checkResetPasswordLink(token), "auth"),
    resetPassword: (token, newPassword) =>
      attempt(() => authService.resetPassword(token, newPassword), "auth"),
    logout: () => attempt(() => authService.logout(), "auth"),
    getSession: () => guard(() => authService.getSession(), parseAuthResponse, "auth"),
    checkProfileGate: (userId) => attempt(() => authService.checkProfileGate(userId), "auth"),
  },
  projects: {
    getProjectChatId: (projectId) =>
      guard(
        () => projectService.getProjectChatId(projectId),
        parseNullableString,
        "project"
      ),
    createProjectFromPrompt: (prompt) =>
      guard(
        () => projectService.createProjectFromPrompt(prompt),
        parseCreateProjectResult,
        "project"
      ),
    createProject: (input) =>
      guard(() => projectService.createProject(input), parseCreateProjectResult, "project"),
    createProjectVersion: (input) =>
      guard(
        () => projectService.createProjectVersion(input),
        parseCreateProjectVersionResult,
        "project"
      ),
    getProjectKnowledge: (projectId, workspaceId) =>
      guard(
        () => projectService.getProjectKnowledge(projectId, workspaceId),
        parseProjectKnowledge,
        "project"
      ),
    updateProjectKnowledge: (projectId, workspaceId, content) =>
      guard(
        () => projectService.updateProjectKnowledge(projectId, workspaceId, content),
        parseProjectKnowledge,
        "project"
      ),
    publishProject: (projectId, input) =>
      attempt(() => projectService.publishProject(projectId, input), "project") as Promise<
        import("@/lib/api/result").Result<
          PublishProjectResult,
          import("@/lib/errors/app-error").AppError
        >
      >,
  },
  projectHistory: {
    getUserProjects: (workspaceId) =>
      guard(
        () => projectHistoryService.getUserProjects(workspaceId),
        parseProjectSummaryList,
        "project"
      ),
    getProjectPromptHistory: (projectId) =>
      guard(
        () => projectHistoryService.getProjectPromptHistory(projectId),
        parsePromptHistoryList,
        "project"
      ),
  },
  workspaces: {
    getUserWorkspaces: () =>
      guard(
        () => workspaceService.getUserWorkspaces(),
        parseWorkspaceSummaryList,
        "workspace"
      ),
    getWorkspace: (workspaceId) =>
      attempt(() => workspaceService.getWorkspace(workspaceId), "workspace"),
    updateWorkspace: (input) =>
      attempt(() => workspaceService.updateWorkspace(input), "workspace"),
    deleteWorkspace: async (workspaceId) => {
      try {
        await workspaceService.deleteWorkspace(workspaceId);
        return ok<void>(undefined);
      } catch (error) {
        return err<void>(toAppError(error, { scope: "workspace" }));
      }
    },
    createWorkspace: (input) =>
      guard(() => workspaceService.createWorkspace(input), parseWorkspaceRow, "workspace"),
    getWorkspaceKnowledge: (workspaceId) =>
      guard(
        () => workspaceService.getWorkspaceKnowledge(workspaceId),
        parseWorkspaceKnowledge,
        "workspace"
      ),
    updateWorkspaceKnowledge: (workspaceId, content) =>
      guard(
        () => workspaceService.updateWorkspaceKnowledge(workspaceId, content),
        parseWorkspaceKnowledge,
        "workspace"
      ),
  },
  chatFeed: {
    getChatFeed: (chatId) =>
      attempt(() => chatFeedService.getChatFeed(chatId), "project"),
  },
};
