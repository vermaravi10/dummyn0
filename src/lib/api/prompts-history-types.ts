// Storage snapshot schema for prompt history persistence and restoration.

export type PromptHistoryStorage = {
  chat: ChatTimelineItem[] | null;
  code: CodeFileEntry[] | null;
  preview: PreviewEntry[] | null;
  metadata: PromptHistoryMetadata;
};

export type PromptHistoryMetadata = {
  project_id: string;
  chat_id: string;
  input_prompt: string;
};

// Chat timeline items are UI-focused markers for the prompt lifecycle.
export type ChatTimelineItem =
  | ChatTimelineMessage
  | ChatTimelineProgress
  | ChatTimelineEdit
  | ChatTimelineSuggestion
  | ChatTimelineError;

export type ChatTimelineMessage = {
  type: "message";
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  events?: Array<{
    type: "thinking" | "text" | "code" | "file_create" | "file_update" | "preview_ready" | "error" | "complete";
    content: string;
    timestamp: number;
    metadata?: Record<string, unknown>;
  }>;
  created_at?: string;
};

export type ChatTimelineProgress = {
  type: "progress";
  id: string;
  label: string;
  status: "pending" | "in_progress" | "completed" | "failed";
  mode: "inline" | "modal";
  steps: Array<{
    id: string;
    label: string;
    status: "pending" | "in_progress" | "completed" | "failed";
  }>;
  created_at?: string;
};

export type ChatTimelineEdit = {
  type: "edit_timeline";
  id: string;
  description?: string; // Optional for backward compatibility
  file_path?: string; // Optional for backward compatibility
  entries: Array<{
    id: string;
    type: "read" | "start" | "end" | "security_check";
    path: string;
    timestamp: number;
    duration_ms?: number;
    status?: "passed" | "failed";
    content?: string;
  }>;
  created_at?: string;
};

export type ChatTimelineSuggestion = {
  type: "suggestion";
  id: string;
  title: string;
  description?: string;
  created_at?: string;
};

export type ChatTimelineError = {
  type: "error";
  id: string;
  message: string;
  recoverable?: boolean;
  created_at?: string;
};

// Flat file snapshot entry for generated code.
export type CodeFileEntry = {
  path: string;
  content: string;
  language?: string;
};

// Preview entries for rendered output.
export type PreviewEntry = {
  url: string;
  status: "idle" | "loading" | "ready" | "error";
  created_at?: string;
};
