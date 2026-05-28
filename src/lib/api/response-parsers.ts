import { ApiError } from "@/lib/api/client";
import type { AuthResponse, Profile, Session } from "@/lib/api/auth";
import type {
  ProjectKnowledge,
  CreateProjectResult,
  CreateProjectVersionResult,
} from "@/lib/api/projects";
import type {
  PromptHistoryEntry,
  ProjectSummary,
} from "@/lib/api/project-history";
import type {
  WorkspaceKnowledge,
  WorkspaceRow,
  WorkspaceSummary,
} from "@/lib/api/workspaces";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

const asStringOrNull = (value: unknown): string | null =>
  value === null || typeof value === "string" ? value : null;

const asOptionalString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

const asStringArrayOrNull = (value: unknown): string[] | null => {
  if (value === null) return null;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return null;
  }
  return value;
};

const invalidContract = (message: string, payload?: unknown): never => {
  throw new ApiError(500, message, {
    code: "invalid_contract",
    payload,
  });
};

const requireRecord = (value: unknown, message: string): Record<string, unknown> => {
  if (!isRecord(value)) {
    invalidContract(message, value);
  }
  return value as Record<string, unknown>;
};

const requireString = (value: unknown, message: string, payload?: unknown): string => {
  if (typeof value !== "string" || value.length === 0) {
    invalidContract(message, payload ?? value);
  }
  return value as string;
};

const requireNumber = (value: unknown, message: string, payload?: unknown): number => {
  if (typeof value !== "number" || Number.isNaN(value)) {
    invalidContract(message, payload ?? value);
  }
  return value as number;
};

const parseProfile = (input: unknown): Profile | null => {
  if (input === null) return null;
  const profile = requireRecord(input, "Invalid profile shape");
  const id = requireString(profile.id, "Missing profile.id", input);
  return {
    id,
    full_name: asOptionalString(profile.full_name) ?? null,
    email: asOptionalString(profile.email) ?? null,
    platform_preferences: asStringArrayOrNull(profile.platform_preferences),
    project_type:
      profile.project_type === null || typeof profile.project_type === "string"
        ? profile.project_type
        : null,
    is_email_verified:
      profile.is_email_verified === null || typeof profile.is_email_verified === "boolean"
        ? (profile.is_email_verified as boolean | null)
        : typeof profile.isEmailVerified === "boolean"
        ? (profile.isEmailVerified as boolean)
        : null,
  };
};

const parseSession = (input: unknown): Session => {
  const session = requireRecord(input, "Invalid session shape");
  const userId = requireString(session.userId, "Missing session.userId", input);
  const email = asStringOrNull(session.email);
  const profile = parseProfile(session.profile ?? null);
  return {
    userId,
    email,
    accessToken: asStringOrNull(session.accessToken),
    refreshToken: asStringOrNull(session.refreshToken),
    profile,
    workspaceName: asStringOrNull(session.workspaceName),
  };
};

export const parseAuthResponse = (input: unknown): AuthResponse => {
  const root = requireRecord(input, "Invalid auth response shape");
  const data = requireRecord(root.data, "Invalid auth response data");
  return { data: { session: parseSession(data.session) } };
};

export const parseOAuthResponse = (
  input: unknown
): { data: { url: string } } => {
  const root = requireRecord(input, "Invalid oauth response shape");
  const data = requireRecord(root.data, "Invalid oauth response data");
  const url = requireString(data.url, "Missing oauth url", input);
  return { data: { url } };
};

const parseWorkspace = (input: unknown): WorkspaceRow => {
  const workspace = requireRecord(input, "Invalid workspace shape");
  const id = requireString(workspace.id, "Invalid workspace.id", input);
  const name = requireString(workspace.name, "Invalid workspace.name", input);
  const owner_id = requireString(
    workspace.owner_id,
    "Invalid workspace.owner_id",
    input
  );
  return {
    id,
    name,
    owner_id,
    created_at: asOptionalString(workspace.created_at),
    description: asStringOrNull(workspace.description) ?? undefined,
    avatarUrl:
      asOptionalString(workspace.avatarUrl) ??
      asOptionalString(workspace.avatar_url) ??
      asOptionalString(workspace.iconUrl) ??
      asOptionalString(workspace.icon_url),
    slug: asOptionalString(workspace.slug),
  };
};

export const parseWorkspaceSummaryList = (input: unknown): WorkspaceSummary[] => {
  if (!Array.isArray(input)) invalidContract("Expected workspace array", input);
  return (input as unknown[]).map(parseWorkspace);
};

export const parseWorkspaceRow = (input: unknown): WorkspaceRow =>
  parseWorkspace(input);

export const parseProjectSummaryList = (input: unknown): ProjectSummary[] => {
  if (!Array.isArray(input)) invalidContract("Expected projects array", input);
  return (input as unknown[]).map((item) => {
    const summary = requireRecord(item, "Invalid project summary shape");
    const id = requireString(summary.id, "Invalid project summary.id", item);
    const created_at = requireString(
      summary.created_at,
      "Invalid project summary.created_at",
      item
    );
    return {
      id,
      created_at,
      name: asStringOrNull(summary.name),
      chat_id:
        asStringOrNull(summary.chat_id) ??
        asStringOrNull(summary.project_chat_id) ??
        asStringOrNull(summary.chatId) ??
        asStringOrNull(summary.projectChatId),
      slug:
        asStringOrNull(summary.slug) ??
        asStringOrNull(summary.project_slug) ??
        asStringOrNull(summary.projectSlug),
    };
  });
};

export const parsePromptHistoryList = (input: unknown): PromptHistoryEntry[] => {
  if (!Array.isArray(input)) invalidContract("Expected prompt history array", input);
  return (input as unknown[]).map((item) => {
    const history = requireRecord(item, "Invalid prompt history shape");
    const id = requireString(history.id, "Invalid prompt history.id", item);
    const project_id = requireString(
      history.project_id,
      "Invalid prompt history.project_id",
      item
    );
    const project_chat_id = requireString(
      history.project_chat_id,
      "Invalid prompt history.project_chat_id",
      item
    );
    const created_at = requireString(
      history.created_at,
      "Invalid prompt history.created_at",
      item
    );
    const updated_at = requireString(
      history.updated_at,
      "Invalid prompt history.updated_at",
      item
    );
    return {
      id,
      project_id,
      project_chat_id,
      prompt_id: asStringOrNull(history.prompt_id),
      storage_data: history.storage_data,
      created_at,
      updated_at,
    };
  });
};

export const parseCreateProjectResult = (input: unknown): CreateProjectResult => {
  const project = requireRecord(input, "Invalid create project response");
  const currentVersion = requireRecord(
    project.currentVersion,
    "Invalid create project currentVersion"
  );
  const id = requireString(project.id, "Missing create project id", input);
  const chatId = requireString(project.chatId, "Missing create project chatId", input);
  const prompt = requireString(project.prompt, "Missing create project prompt", input);
  const name = requireString(project.name, "Missing create project name", input);
  const status = requireString(project.status, "Missing create project status", input);
  const versionNumber = requireNumber(
    currentVersion.versionNumber,
    "Missing create project currentVersion.versionNumber",
    input
  );
  const entryPoint = asStringOrNull(currentVersion.entryPoint);
  return {
    id,
    chatId,
    prompt,
    name,
    status,
    currentVersion: {
      versionNumber,
      entryPoint,
    },
  };
};

export const parseCreateProjectVersionResult = (
  input: unknown
): CreateProjectVersionResult => {
  const version = requireRecord(input, "Invalid project version response");
  const versionId = requireString(
    version.versionId ?? version.version_id,
    "Missing project versionId",
    input
  );
  const storagePath = requireString(
    version.storagePath,
    "Missing project version storagePath",
    input
  );
  const versionNumber =
    requireNumber(version.versionNumber, "Missing project version number", input);
  const entryPoint = asStringOrNull(version.entryPoint);
  return {
    versionId,
    versionNumber,
    entryPoint,
    storagePath,
  };
};

export const parseNullableString = (input: unknown): string | null => {
  if (input === null) return null;
  if (typeof input === "string") return input;
  invalidContract("Expected string | null", input);
  return null;
};

const parseKnowledgeCommon = (
  input: unknown,
  idKey: "workspaceId" | "projectId"
): WorkspaceKnowledge | ProjectKnowledge => {
  const record = requireRecord(input, `Invalid ${idKey} response shape`);
  const entityId = asString(record[idKey]) ?? "";
  if (!entityId) {
    invalidContract(`Missing ${idKey}`, input);
  }

  const versionValue = record.version;
  const version =
    typeof versionValue === "number" && Number.isFinite(versionValue)
      ? versionValue
      : null;

  const common = {
    content: typeof record.content === "string" ? record.content : "",
    version,
    createdAt: asString(record.createdAt) ?? asString(record.created_at) ?? null,
    updatedAt: asString(record.updatedAt) ?? asString(record.updated_at) ?? null,
    createdBy: asString(record.createdBy) ?? asString(record.created_by) ?? null,
    updatedBy: asString(record.updatedBy) ?? asString(record.updated_by) ?? null,
  };

  if (idKey === "workspaceId") {
    return { workspaceId: entityId, ...common };
  }

  return { projectId: entityId, ...common };
};

export const parseWorkspaceKnowledge = (input: unknown): WorkspaceKnowledge =>
  parseKnowledgeCommon(input, "workspaceId") as WorkspaceKnowledge;

export const parseProjectKnowledge = (input: unknown): ProjectKnowledge =>
  parseKnowledgeCommon(input, "projectId") as ProjectKnowledge;
