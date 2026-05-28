export type ProjectSummary = {
  id: string;
  name: string | null;
  created_at: string;
  chat_id: string | null;
  slug?: string | null;
};

export type PromptHistoryEntry = {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string | null;
  storage_data: unknown;
  created_at: string;
  updated_at: string;
};
