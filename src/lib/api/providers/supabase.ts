import type { ApiLayer } from "@/lib/api/contracts";
import { authApi } from "@/lib/api/auth";
import { projectApi } from "@/lib/api/projects";
import { projectHistoryApi } from "@/lib/api/project-history";
import { workspaceApi } from "@/lib/api/workspaces";
import { err, ok } from "@/lib/api/result";
import { toAppError, type ErrorScope } from "@/lib/errors/app-error";
import {
  parseAuthResponse,
  parseCreateProjectResult,
  parseCreateProjectVersionResult,
  parseNullableString,
  parseOAuthResponse,
  parseProjectSummaryList,
  parsePromptHistoryList,
  parseWorkspaceRow,
  parseWorkspaceSummaryList,
} from "@/lib/api/response-parsers";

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

export const supabaseApi: ApiLayer = {
  auth: {
    savePersonalization: (input) =>
      attempt(
        async () => {
          const session = await authApi.getSession();
          const userId = session.data.session.userId;
          await authApi.initializeUser(
            userId,
            input.name,
            session.data.session.email ?? undefined,
            input.platforms,
            input.projectType
          );
          return {
            data: {
              saved: true,
              user: {
                id: userId,
                email: session.data.session.email ?? null,
                displayName: input.name,
                isEmailVerified: input.isEmailVerified,
                metadata: {
                  platforms: input.platforms,
                  projectType: input.projectType,
                },
              },
            },
          };
        },
        "auth"
      ),
    login: (email, password) =>
      guard(() => authApi.login(email, password), parseAuthResponse, "auth"),
    signup: (email, password, name) =>
      guard(
        () => authApi.signup(email, password, name),
        parseAuthResponse,
        "auth"
      ),
    oauthLogin: (provider, redirectTo) =>
      guard(
        () => authApi.oauthLogin(provider, redirectTo),
        parseOAuthResponse,
        "auth"
      ),
    oauthExchange: (code) =>
      guard(() => authApi.oauthExchange(code), parseAuthResponse, "auth"),
    logout: () => attempt(() => authApi.logout(), "auth"),
    getSession: () => guard(() => authApi.getSession(), parseAuthResponse, "auth"),
    checkProfileGate: (userId) => attempt(() => authApi.checkProfileGate(userId), "auth"),
  },
  projects: {
    getProjectChatId: (projectId) =>
      guard(
        () => projectApi.getProjectChatId(projectId),
        parseNullableString,
        "project"
      ),
    createProjectFromPrompt: (prompt) =>
      guard(
        () => projectApi.createProjectFromPrompt(prompt),
        parseCreateProjectResult,
        "project"
      ),
    createProject: (input) =>
      guard(() => projectApi.createProject(input), parseCreateProjectResult, "project"),
    createProjectVersion: (input) =>
      guard(
        () => projectApi.createProjectVersion(input),
        parseCreateProjectVersionResult,
        "project"
      ),
  },
  projectHistory: {
    getUserProjects: (workspaceId) =>
      guard(
        () => projectHistoryApi.getUserProjects(workspaceId),
        parseProjectSummaryList,
        "project"
      ),
    getProjectPromptHistory: (projectId) =>
      guard(
        () => projectHistoryApi.getProjectPromptHistory(projectId),
        parsePromptHistoryList,
        "project"
      ),
  },
  workspaces: {
    getUserWorkspaces: () =>
      guard(() => workspaceApi.getUserWorkspaces(), parseWorkspaceSummaryList, "workspace"),
    deleteWorkspace: async (workspaceId) => {
      try {
        await workspaceApi.deleteWorkspace(workspaceId);
        return ok<void>(undefined);
      } catch (error) {
        return err<void>(toAppError(error, { scope: "workspace" }));
      }
    },
    createWorkspace: (input) =>
      guard(() => workspaceApi.createWorkspace(input), parseWorkspaceRow, "workspace"),
  },
};

