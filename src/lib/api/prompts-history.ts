import { ApiError } from "./client";
import { REST_ENDPOINTS, SUPABASE_TABLES } from "@/lib/api/endpoint";
import {
  getValidAccessToken,
  supabaseAnonKey,
} from "@/lib/api/supabase-session";
import { handleSupabaseRestError } from "@/lib/api/supabase-errors";
import type { PromptHistoryStorage } from "@/lib/api/prompts-history-types";

export type SavePromptHistoryInput = {
  projectId: string;
  projectChatId: string;
  storageData: PromptHistoryStorage;
  promptHistoryId?: string;
};

export type PromptHistorySnapshot = {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string;
  storage_data: PromptHistoryStorage;
  created_at: string;
  updated_at: string;
};

export type SavePromptHistoryResult = {
  promptHistoryId: string;
  createdAt: string;
  updatedAt: string;
};

export type PromptHistoryRow = {
  id: string;
  created_at: string;
  updated_at: string;
};

export type ProjectPromptRow = {
  id: string;
  project_id: string;
  created_at?: string;
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const restFetch = async <T>(
  url: string,
  opts: { method: string; body?: unknown; headers?: Record<string, string> }
) => {
  const token = await getValidAccessToken();
  const res = await fetch(url, {
    method: opts.method,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...opts.headers,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const payload = await safeJson(res);
  if (!res.ok) {
    handleSupabaseRestError(res.status, payload, url);
  }
  return payload as T;
};

export const promptsHistoryApi = {
  // async saveSnapshot(
  //   input: SavePromptHistoryInput
  // ): Promise<SavePromptHistoryResult> {
  //   const { projectId, projectChatId, storageData, promptHistoryId } = input;
  //   if (!projectId || !projectChatId || !storageData) {
  //     throw new ApiError(400, "Missing required fields", {
  //       projectId,
  //       projectChatId,
  //     });
  //   }

  //   const mergeStorageData = (
  //     existing: PromptHistoryStorage | null,
  //     incoming: PromptHistoryStorage
  //   ) => {
  //     if (!existing) return incoming;
  //     return {
  //       chat: incoming.chat ?? existing.chat,
  //       code: incoming.code ?? existing.code,
  //       preview: incoming.preview ?? existing.preview,
  //       metadata: incoming.metadata ?? existing.metadata,
  //     };
  //   };

  //   let resolvedStorageData = storageData;
  //   if (promptHistoryId) {
  //     const existingRows = await restFetch<
  //       { storage_data: PromptHistoryStorage | null }[]
  //     >(
  //       `${REST_ENDPOINTS.table(
  //         SUPABASE_TABLES.promptsHistory
  //       )}?id=eq.${promptHistoryId}&select=storage_data&limit=1`,
  //       { method: "GET" }
  //     );
  //     const existing = Array.isArray(existingRows)
  //       ? existingRows[0]?.storage_data ?? null
  //       : null;
  //     resolvedStorageData = mergeStorageData(existing, storageData);
  //   }

  //   const body = {
  //     project_id: projectId,
  //     project_chat_id: projectChatId,
  //     storage_data: resolvedStorageData,
  //     updated_at: new Date().toISOString(),
  //   };

  //   const tableUrl = REST_ENDPOINTS.table(SUPABASE_TABLES.promptsHistory);
  //   let rows: PromptHistoryRow[];

  //   if (promptHistoryId) {
  //     // Update existing record using PATCH
  //     rows = await restFetch<PromptHistoryRow[]>(
  //       `${tableUrl}?on_conflict=id&select=id,created_at,updated_at`,
  //       {
  //         method: "POST",
  //         headers: {
  //           Prefer: "resolution=merge-duplicates,return=representation",
  //         },
  //         body: {
  //           ...body,
  //           id: promptHistoryId,
  //         },
  //       }
  //     );
  //   } else {
  //     // Create new record using POST
  //     rows = await restFetch<PromptHistoryRow[]>(tableUrl, {
  //       method: "POST",
  //       headers: {
  //         Prefer: "return=representation",
  //       },
  //       body,
  //     });
  //   }

  //   const row = Array.isArray(rows) ? rows[0] : null;
  //   if (!row) {
  //     throw new ApiError(500, "Failed to save prompt history");
  //   }

  //   return {
  //     promptHistoryId: row.id,
  //     createdAt: row.created_at,
  //     updatedAt: row.updated_at,
  //   };
  // },

  // async getProjectPromptIds(projectId: string): Promise<ProjectPromptRow[]> {
  //   if (!projectId) {
  //     throw new ApiError(400, "Missing projectId");
  //   }
  //   return restFetch<ProjectPromptRow[]>(
  //     `${REST_ENDPOINTS.table(
  //       SUPABASE_TABLES.promptsHistory
  //     )}?select=id,project_id,created_at&project_id=eq.${projectId}`,
  //     { method: "GET" }
  //   );
  // },

  async getProjectPrompts(projectId: string): Promise<PromptHistorySnapshot[]> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    try {
      return await restFetch<PromptHistorySnapshot[]>(
        `${REST_ENDPOINTS.table(
          SUPABASE_TABLES.promptsHistory
        )}?select=id,project_id,project_chat_id,prompt_id,storage_data,created_at,updated_at&project_id=eq.${projectId}&order=created_at.desc`,
        { method: "GET" }
      );
    } catch (error) {
      // If there is no active session, treat as "no prompts" instead of crashing the UI.
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.message === "No active session")
      ) {
        return [];
      }
      throw error;
    }
  },

  async getPromptHistoryByPromptId(
    promptId: string
  ): Promise<PromptHistorySnapshot> {
    if (!promptId) {
      throw new ApiError(400, "Missing promptId");
    }
    const rows = await restFetch<PromptHistorySnapshot[]>(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.promptsHistory,
      )}?select=*&prompt_id=eq.${promptId}&limit=1`,
      { method: "GET" },
    );
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) {
      throw new ApiError(404, "Prompt history not found");
    }
    return row;
  },
};
