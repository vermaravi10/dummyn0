// Chat message types for LLM/Backend streaming
export type MessageRole = "user" | "assistant" | "system";

export type MessageEventType =
  | "thinking"
  | "text"
  | "code"
  | "file_create"
  | "file_update"
  | "preview_ready"
  | "error"
  | "complete";

export interface ChatMessageEvent {
  type: MessageEventType;
  content: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  events: ChatMessageEvent[];
  timestamp: number;
  isStreaming?: boolean;
}

// Playground view modes
export type PlaygroundView = "chat" | "preview" | "code";
export type DesktopContentView = "preview" | "code";
export type DeviceView = "desktop" | "tablet" | "mobile";

// Project data
export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

// Input method types for chat
export type InputMethod = "text" | "voice" | "image" | "file";

export interface InputAttachment {
  type: InputMethod;
  name: string;
  url?: string;
  content?: string;
}
