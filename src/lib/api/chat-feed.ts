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
