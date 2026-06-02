import { ApiError } from "@/lib/api/client";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";
import type {
  CreateProjectInput,
  ProjectKnowledge,
  CreateProjectResult,
  CreateProjectVersionInput,
  CreateProjectVersionResult,
} from "@/lib/api/projects";
import type { HttpClient } from "@/lib/api/client/http-client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import {
  requireAuthorizationHeaders,
  requireNonEmptyString,
  unwrapData,
} from "@/lib/api/services/nest/common";
import { createReadDedupe } from "@/lib/api/services/nest/read-dedupe";
import { useWorkspaceStore } from "@/stores/workspace.store";
const READ_DEDUPE_WINDOW_MS = 1200;
const projectKnowledgeReadDedupe = createReadDedupe<ProjectKnowledge>(
  READ_DEDUPE_WINDOW_MS
);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const normalizeUuidProjectId = (value: string) => {
  const trimmed = value.trim();
  const candidate = trimmed.startsWith("prj_") ? trimmed.slice(4) : trimmed;
  if (!UUID_REGEX.test(candidate)) {
    throw new ApiError(400, "projectId must be a UUID", {
      code: NEST_API_ERROR_CODES.requestInvalid,
      projectId: value,
    });
  }
  return candidate;
};

const normalizeCreateProjectResult = (
  value: unknown,
  fallbackPrompt = ""
): CreateProjectResult => {
  const raw = (value ?? {}) as Record<string, unknown>;
  const currentVersionRaw =
    (raw.currentVersion as Record<string, unknown> | undefined) ??
    (raw.current_version as Record<string, unknown> | undefined) ??
    {};

  const result: CreateProjectResult = {
    id: String(raw.id ?? ""),
    chatId: String(raw.chatId ?? raw.chat_id ?? raw.project_chat_id ?? ""),
    prompt: String(raw.prompt ?? raw.seedPrompt ?? fallbackPrompt),
    name: String(raw.name ?? "Default"),
    status: String(raw.status ?? raw.statusId ?? "ready"),
    currentVersion: {
      versionNumber: Number(
        currentVersionRaw.versionNumber ?? currentVersionRaw.version_number ?? 1
      ),
      entryPoint:
        (currentVersionRaw.entryPoint as string | null | undefined) ??
        (currentVersionRaw.entry_point as string | null | undefined) ??
        null,
    },
  };

  if (!result.id || !result.chatId) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidProjectResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return result;
};

const normalizeCreateProjectVersionResult = (
  value: unknown
): CreateProjectVersionResult => {
  const raw = (value ?? {}) as Record<string, unknown>;
  const result: CreateProjectVersionResult = {
    versionId: String(
      raw.versionId ?? raw.version_id ?? raw.visitorId ?? raw.id ?? ""
    ),
    versionNumber: Number(raw.versionNumber ?? raw.version_number ?? 1),
    entryPoint:
      (raw.entryPoint as string | null | undefined) ??
      (raw.entry_point as string | null | undefined) ??
      null,
    storagePath: String(raw.storagePath ?? raw.storage_path ?? ""),
  };
  if (!result.versionId) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidProjectVersionResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return result;
};

const asOptionalString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

const asOptionalNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** Published app URLs must not include the API gateway /auth prefix. */
const normalizePublishUrl = (url: string): string => {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.startsWith("/auth/")) {
      parsed.pathname = parsed.pathname.slice("/auth".length) || "/";
    } else if (parsed.pathname === "/auth") {
      parsed.pathname = "/";
    }
    return parsed.toString();
  } catch {
    return trimmed.replace(/\/auth\//g, "/").replace(/\/auth$/g, "");
  }
};

const normalizeProjectKnowledge = (
  value: unknown,
  fallbackProjectId?: string
): ProjectKnowledge => {
  const row = (value ?? {}) as Record<string, unknown>;
  const projectId =
    (row.projectId as string | undefined) ??
    (row.project_id as string | undefined) ??
    fallbackProjectId ??
    "";
  if (!projectId) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidProjectResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return {
    projectId,
    content: typeof row.content === "string" ? row.content : "",
    version: asOptionalNumber(row.version),
    createdAt:
      asOptionalString(row.createdAt) ??
      asOptionalString(row.created_at),
    updatedAt:
      asOptionalString(row.updatedAt) ??
      asOptionalString(row.updated_at),
    createdBy:
      asOptionalString(row.createdBy) ??
      asOptionalString(row.created_by),
    updatedBy:
      asOptionalString(row.updatedBy) ??
      asOptionalString(row.updated_by),
  };
};

export const createNestProjectService = (http: HttpClient) => ({
   async getProjectChatId(projectId: string): Promise<string | null> {
    const id = requireNonEmptyString(projectId, NEST_API_ERROR_MESSAGES.missingProjectId);
    const payload = await http.get<
      | { chatId: string | null }
      | { id: string | null }
      | { data?: { chatId?: string | null; id?: string | null } }
    >(NEST_ENDPOINTS.projects.chatByProjectId(id));
    const data = unwrapData(payload);
    return (data as { chatId?: string | null; id?: string | null }).chatId ??
      (data as { chatId?: string | null; id?: string | null }).id ??
      null;
  },

  async createProjectFromPrompt(prompt: string): Promise<CreateProjectResult> {
    const value = requireNonEmptyString(prompt, NEST_API_ERROR_MESSAGES.promptRequired);
    const workspaceId =
      typeof window !== "undefined"
        ? useWorkspaceStore.getState().currentWorkspaceId
        : undefined;
    const payload = await http.post<
      CreateProjectResult | { data?: CreateProjectResult }
    >(NEST_ENDPOINTS.projects.createFromPrompt, {
      prompt: value,
      workspaceId: workspaceId ?? undefined,
    });
    return normalizeCreateProjectResult(unwrapData(payload), value);
  },

  async createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
    if (!input.workspaceId || !input.prompt?.trim()) {
      throw new ApiError(400, NEST_API_ERROR_MESSAGES.missingRequiredFields, {
        code: NEST_API_ERROR_CODES.requestInvalid,
        workspaceId: input.workspaceId,
        prompt: input.prompt,
      });
    }
    const payload = await http.post<
      CreateProjectResult | { data?: CreateProjectResult }
    >(NEST_ENDPOINTS.projects.create, input);
    return normalizeCreateProjectResult(unwrapData(payload), input.prompt);
  },

  async createProjectVersion(
    input: CreateProjectVersionInput
  ): Promise<CreateProjectVersionResult> {
    if (!input.projectId || !input.prompt || !Number.isFinite(input.versionNumber)) {
      throw new ApiError(400, NEST_API_ERROR_MESSAGES.missingRequiredFields, {
        code: NEST_API_ERROR_CODES.requestInvalid,
        projectId: input.projectId,
        prompt: input.prompt,
        versionNumber: input.versionNumber,
      });
    }
    const payload = await http.post<
      CreateProjectVersionResult | { data?: CreateProjectVersionResult }
    >(NEST_ENDPOINTS.projects.createVersion, input);
    return normalizeCreateProjectVersionResult(unwrapData(payload));
  },

  async getProjectKnowledge(
    projectId: string,
    workspaceId: string
  ): Promise<ProjectKnowledge> {
    const normalizedProjectId = normalizeUuidProjectId(
      requireNonEmptyString(projectId, NEST_API_ERROR_MESSAGES.missingProjectId)
    );
    const normalizedWorkspaceId = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    const cacheKey = `${normalizedWorkspaceId}:${normalizedProjectId}`;
    return projectKnowledgeReadDedupe.run(cacheKey, async () => {
      const payload = await http.post<unknown>(NEST_ENDPOINTS.projects.knowledgeGet, {
          projectId: normalizedProjectId,
          workspaceId: normalizedWorkspaceId,
        }, {
          headers: requireAuthorizationHeaders(),
        });
      const record = (payload ?? {}) as Record<string, unknown>;
      const data = ("data" in record ? record.data : record) as unknown;
      return normalizeProjectKnowledge(data, normalizedProjectId);
    });
  },

  async publishProject(
    projectId: string,
    input?: {
      /**
       * Optional custom domain for publish.
       * Expected format from UI: "<subdomain>-alpha.n0.dev"
       */
      domain?: string | null;
    },
  ): Promise<{
    projectId: string;
    workspaceId: string;
    sourceDirectory: string;
    destinationDirectory: string;
    domain: string;
    publishUrl: string;
    copiedAt: string;
  }> {
    const id = requireNonEmptyString(
      projectId,
      NEST_API_ERROR_MESSAGES.missingProjectId
    );

    const normalizedDomain = (() => {
      const raw = input?.domain;
      if (typeof raw !== "string") return undefined;
      const trimmed = raw.trim();
      if (!trimmed) return undefined;
      // Be defensive: allow users to paste full URLs; we only want the host.
      return trimmed
        .replace(/^https?:\/\//i, "")
        .replace(/\/+$/g, "");
    })();

    const payload = await http.post<unknown>(
      NEST_ENDPOINTS.versioning.publish,
      normalizedDomain ? { projectId: id, domain: normalizedDomain } : { projectId: id },
      { headers: requireAuthorizationHeaders() },
    );
    const record = (payload ?? {}) as Record<string, unknown>;
    const data = ("data" in record ? record.data : record) as Record<string, unknown>;
    return {
      projectId: String(data.projectId ?? ""),
      workspaceId: String(data.workspaceId ?? ""),
      sourceDirectory: String(data.sourceDirectory ?? ""),
      destinationDirectory: String(data.destinationDirectory ?? ""),
      domain: String(data.domain ?? ""),
      publishUrl: normalizePublishUrl(
        String(data.publishUrl ?? data.domain ?? ""),
      ),
      copiedAt: String(data.copiedAt ?? ""),
    };
  },

  async updateProjectKnowledge(
    projectId: string,
    workspaceId: string,
    content: string
  ): Promise<ProjectKnowledge> {
    const normalizedProjectId = normalizeUuidProjectId(
      requireNonEmptyString(projectId, NEST_API_ERROR_MESSAGES.missingProjectId)
    );
    const normalizedWorkspaceId = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    const payload = await http.post<unknown>(NEST_ENDPOINTS.projects.knowledgeUpdate, {
        projectId: normalizedProjectId,
        workspaceId: normalizedWorkspaceId,
        content: typeof content === "string" ? content : "",
      }, {
        headers: requireAuthorizationHeaders(),
      });
    const record = (payload ?? {}) as Record<string, unknown>;
    const data = ("data" in record ? record.data : record) as unknown;
    const dataRecord = (data ?? {}) as Record<string, unknown>;
    const knowledge =
      "knowledge" in dataRecord ? dataRecord.knowledge : data;
    return normalizeProjectKnowledge(knowledge, normalizedProjectId);
  },
});
