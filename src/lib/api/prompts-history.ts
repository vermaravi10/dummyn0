import { ApiError } from "./client";
import { api } from "@/lib/api";
import type { PromptHistoryStorage } from "@/lib/api/prompts-history-types";

export type PromptHistorySnapshot = {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string | null;
  storage_data: PromptHistoryStorage;
  created_at: string;
  updated_at: string;
};

const toPromptHistorySnapshot = (row: {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string | null;
  storage_data: unknown;
  created_at: string;
  updated_at: string;
}): PromptHistorySnapshot => ({
  id: row.id,
  project_id: row.project_id,
  project_chat_id: row.project_chat_id,
  prompt_id: row.prompt_id,
  storage_data: (row.storage_data ?? null) as PromptHistoryStorage,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const promptsHistoryApi = {
  async getProjectPrompts(projectId: string): Promise<PromptHistorySnapshot[]> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    // Prompt-history API is temporarily disabled.
    const promptHistoryDisabled = true;
    if (promptHistoryDisabled) return [];

    const result = await api.projectHistory.getProjectPromptHistory(projectId);
    if (!result.ok) {
      throw new ApiError(
        result.error.status ?? 500,
        result.error.message ?? "Failed to fetch prompt history",
        result.error
      );
    }
    return result.data.map(toPromptHistorySnapshot);
  },
};
