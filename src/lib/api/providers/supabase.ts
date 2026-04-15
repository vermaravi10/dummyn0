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
    getOnboardingCurrent: () =>
      attempt(
        async () => {
          const session = await authApi.getSession();
          const profile = session.data.session.profile;
          const hasName = Boolean(profile?.full_name?.trim());
          return {
            data: {
              flow: {
                key: "default",
                questions: [
                  { key: "name" },
                  { key: "platform_types" },
                  { key: "project_intent" },
                ],
              },
              session: {
                status: hasName ? ("completed" as const) : ("not_started" as const),
                answers: profile?.full_name
                  ? ({ name: profile.full_name } as Record<string, unknown>)
                  : {},
                currentQuestionKey: hasName ? null : "name",
              },
            },
          };
        },
        "auth"
      ),
    saveOnboardingCurrent: (input) =>
      attempt(
        async () => ({
          data: {
            saved: true,
            session: {
              status: "in_progress" as const,
              answers: input.answers,
              currentQuestionKey: input.currentQuestionKey ?? null,
            },
          },
        }),
        "auth"
      ),
    completeOnboardingCurrent: (input) =>
      attempt(
        async () => {
          const session = await authApi.getSession();
          const userId = session.data.session.userId;
          const nameRaw = input.answers.name;
          const name =
            typeof nameRaw === "string" && nameRaw.trim().length > 0
              ? nameRaw.trim()
              : session.data.session.profile?.full_name ?? "";
          const platformsRaw = input.answers.platform_types;
          const platforms = Array.isArray(platformsRaw)
            ? platformsRaw.filter((value): value is string => typeof value === "string")
            : [];
          const projectTypeRaw = input.answers.project_intent;
          const projectType =
            typeof projectTypeRaw === "string" && projectTypeRaw.trim().length > 0
              ? projectTypeRaw.trim()
              : "Just Exploring";

          await authApi.initializeUser(
            userId,
            name,
            session.data.session.email ?? undefined,
            platforms,
            projectType
          );
          return {
            data: {
              completed: true,
              session: {
                status: "completed" as const,
                answers: input.answers,
                currentQuestionKey: null,
              },
              user: {
                id: userId,
                email: session.data.session.email ?? null,
                displayName: name,
              },
            },
          };
        },
        "auth"
      ),
    skipOnboardingCurrent: () =>
      attempt(
        async () => ({
          data: {
            skipped: true,
            session: {
              status: "skipped" as const,
              answers: {},
              currentQuestionKey: null,
            },
          },
        }),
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

