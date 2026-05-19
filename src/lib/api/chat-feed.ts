import type {
  ChatMessageEvent,
  MessageRole,
} from "@/components/Playground/types";

export type ChatFeedQuestionType =
  | "single_select"
  | "multi_select"
  | "free_text"
  | "form";

export interface ChatFeedQuestionOption {
  label: string;
  optionId?: string;
  description?: string | null;
}

export interface ChatFeedQuestion {
  questionId: string;
  questionType: ChatFeedQuestionType;
  question: string;
  required: boolean;
  options: ChatFeedQuestionOption[];
  answer?: string | null;
  selectedOptions?: string[];
  selectedOptionIds?: string[];
  status?: string;
}

export interface ChatFeedMessage {
  itemType: "chat_message";
  id: string;
  role: MessageRole;
  content: string;
  events: ChatMessageEvent[];
  timestamp: number;
  questions?: ChatFeedQuestion[];
}

export interface ChatFeedTimelineEvent {
  title: string;
  fileName: string;
  diffPreview: string[];
  content?: string;
  oldContent?: string;
  lineCount?: number;
}

export interface ChatFeedTimelineGroup {
  itemType: "timeline_group";
  id: string;
  timestamp: number;
  groupType: string;
  title: string;
  summary: string;
  status: string;
  durationMs?: number;
  events: ChatFeedTimelineEvent[];
}

export type ChatFeedItem = ChatFeedMessage | ChatFeedTimelineGroup;

export interface ChatFeedCodeFile {
  path: string;
  content: string;
  language?: string;
  lineCount?: number;
}

export interface ChatFeedPreviewEntry {
  url: string;
}

export interface ChatFeedSnapshot {
  metadata?: {
    project_id?: string;
    chat_id?: string;
    conversation_id?: string;
    workspace_id?: string;
    input_prompt?: string;
    last_input_prompt?: string;
    current_prompt_value?: string | null;
    model_family?: string;
    created_at?: string;
    updated_at?: string;
  };
  chat: Array<Record<string, unknown>>;
  code?: ChatFeedCodeFile[] | null;
  preview?: ChatFeedPreviewEntry[] | null;
  deployment?: {
    deployed_url?: string;
    status?: string;
    error?: string | null;
  } | null;
  questionAnswers?: Record<string, unknown>;
  submittedQuestionIds?: string[] | Record<string, boolean>;
  currentQuestionBatchId?: string | null;
  multiselect?: unknown;
  streamState?: "streaming" | "awaiting_question" | "completed";
}

export type ChatFeedResponse = ChatFeedItem[] | ChatFeedSnapshot;

export function isChatFeedSnapshot(
  value: ChatFeedResponse,
): value is ChatFeedSnapshot {
  return !Array.isArray(value) && Array.isArray(value.chat);
}
