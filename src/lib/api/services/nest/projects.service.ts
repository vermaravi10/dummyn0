import { ApiError } from "@/lib/api/client";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";
import type {
  CreateProjectInput,
  CreateProjectResult,
  CreateProjectVersionInput,
  CreateProjectVersionResult,
} from "@/lib/api/projects";
import type { HttpClient } from "@/lib/api/client/http-client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import { requireNonEmptyString, unwrapData } from "@/lib/api/services/nest/common";
import { useWorkspaceStore } from "@/stores/workspace.store";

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
    versionId: String(raw.versionId ?? raw.version_id ?? raw.id ?? ""),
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
});
