import { ApiError } from "@/lib/api/client";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";
import type { HttpClient } from "@/lib/api/client/http-client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import { requireNonEmptyString, unwrapData } from "@/lib/api/services/nest/common";
import { createReadDedupe } from "@/lib/api/services/nest/read-dedupe";

type ProjectSummary = {
  id: string;
  name: string | null;
  created_at: string;
  chat_id: string | null;
  slug?: string | null;
};

type PromptHistoryEntry = {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string | null;
  storage_data: unknown;
  created_at: string;
  updated_at: string;
};
const READ_DEDUPE_WINDOW_MS = 1200;
const recentProjectsReadDedupe = createReadDedupe<ProjectSummary[]>(
  READ_DEDUPE_WINDOW_MS
);

const normalizeProjectSummary = (value: unknown): ProjectSummary => {
  const row = (value ?? {}) as Record<string, unknown>;
  const id = (row.id as string | undefined) ?? "";
  if (!id) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidProjectSummaryResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return {
    id,
    name:
      (row.name as string | null | undefined) ??
      (row.project_name as string | null | undefined) ??
      null,
    created_at:
      (row.created_at as string | undefined) ??
      (row.createdAt as string | undefined) ??
      new Date(0).toISOString(),
    chat_id:
      (row.chat_id as string | null | undefined) ??
      (row.project_chat_id as string | null | undefined) ??
      (row.chatId as string | null | undefined) ??
      (row.projectChatId as string | null | undefined) ??
      null,
    slug:
      (row.slug as string | null | undefined) ??
      (row.project_slug as string | null | undefined) ??
      (row.projectSlug as string | null | undefined) ??
      null,
  };
};

const normalizeProjectSummaryListPayload = (value: unknown): ProjectSummary[] => {
  if (Array.isArray(value)) {
    return value.map(normalizeProjectSummary);
  }
  const record = (value ?? {}) as Record<string, unknown>;
  const records = record.records as unknown;
  const items = record.items as unknown;
  const list = Array.isArray(records)
    ? records
    : Array.isArray(items)
    ? items
    : [];
  return list.map(normalizeProjectSummary);
};

const normalizePromptHistoryEntry = (value: unknown): PromptHistoryEntry => {
  const row = (value ?? {}) as Record<string, unknown>;
  const id = (row.id as string | undefined) ?? "";
  const projectId =
    (row.project_id as string | undefined) ??
    (row.projectId as string | undefined) ??
    "";
  const createdAt =
    (row.created_at as string | undefined) ??
    (row.createdAt as string | undefined) ??
    "";
  const updatedAt =
    (row.updated_at as string | undefined) ??
    (row.updatedAt as string | undefined) ??
    createdAt;
  if (!id || !projectId || !createdAt || !updatedAt) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidPromptHistoryResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return {
    id,
    project_id: projectId,
    project_chat_id: (
      (row.project_chat_id as string | null | undefined) ??
      (row.projectChatId as string | null | undefined) ??
      ""
    ) || "",
    prompt_id:
      (row.prompt_id as string | null | undefined) ??
      (row.promptId as string | null | undefined) ??
      null,
    storage_data:
      (row.storage_data as unknown) ??
      (row.storageData as unknown) ??
      null,
    created_at: createdAt,
    updated_at: updatedAt,
  };
};

export const createNestProjectHistoryService = (
  http: HttpClient
) => ({
  async getUserProjects(workspaceId?: string | null): Promise<ProjectSummary[]> {
    if (!workspaceId) {
      return [];
    }
    return recentProjectsReadDedupe.run(workspaceId, async () => {
      const payload = await http.post<
        ProjectSummary[] | { data?: ProjectSummary[]; records?: ProjectSummary[]; items?: ProjectSummary[] }
      >(NEST_ENDPOINTS.projectHistory.userProjects, {
        workspaceId,
      });
      const data = unwrapData(payload);
      return normalizeProjectSummaryListPayload(data);
    });
  },

  async getProjectPromptHistory(projectId: string): Promise<PromptHistoryEntry[]> {
    const id = requireNonEmptyString(projectId, NEST_API_ERROR_MESSAGES.missingProjectId);
    const payload = await http.get<
      PromptHistoryEntry[] | { data?: PromptHistoryEntry[] }
    >(NEST_ENDPOINTS.projectHistory.promptHistory(id));
    const data = unwrapData(payload);
    return Array.isArray(data) ? data.map(normalizePromptHistoryEntry) : [];
  },
});
