// SSE Event Types based on Phase 1 Streaming Contract

export interface SSEEventEnvelope {
  event_id: string;
  event_type: string;
  timestamp: string;
  project_id: string;
  conversation_id: string;
  payload: Record<string, unknown>;
  deployed_url?: string;
  deployment?: {
    status?: string;
    project_id?: string;
    url?: string;
    error?: string | null;
    target_url?: string;
    status_code?: number;
  };
  [key: string]: unknown;
}

// Chat Events
export interface ChatMessageSSEEvent {
  event_type: "chat.message";
  payload: {
    chunk?: string;
    content?: string;
  };
}

// Thinking Events
export interface ThinkingStartEvent {
  event_type: "thinking.start";
  payload: Record<string, never>;
}

export interface ThinkingEndEvent {
  event_type: "thinking.end";
  payload: {
    duration_ms: number;
  };
}

// Progress Events
export type ProgressStepStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "failed";

export interface ProgressStep {
  id: string;
  label: string;
  status: ProgressStepStatus;
}

export interface ProgressInitEvent {
  event_type: "progress.init";
  payload: {
    mode: "modal" | "inline";
    steps: ProgressStep[];
  };
}

export interface ProgressUpdateEvent {
  event_type: "progress.update";
  payload: {
    step_id: string;
    status: ProgressStepStatus;
  };
}

export interface ProgressTransitionEvent {
  event_type: "progress.transition";
  payload: {
    mode: "modal" | "inline";
  };
}

// Filesystem Events
export interface FSCreateEvent {
  event_type: "fs.create";
  payload: {
    path: string;
    kind: "folder" | "file";
  };
}

export interface FSWriteEvent {
  event_type: "fs.write";
  payload: {
    path: string;
    kind?: "file";
    language?: string;
    content: string;
  };
}

export interface FSPatchEvent {
  event_type: "fs.patch";
  payload: {
    path: string;
    language?: string;
    content: string;
    version?: number;
  };
}

export interface FSDeleteEvent {
  event_type: "fs.delete";
  payload: {
    path: string;
  };
}

// Edit Timeline Events
export interface EditReadEvent {
  event_type: "edit.read";
  payload: {
    path: string;
  };
}

export interface EditStartEvent {
  event_type: "edit.start";
  payload: {
    path: string;
    content?: string;
  };
}

export interface EditEndEvent {
  event_type: "edit.end";
  payload: {
    path: string;
    duration_ms: number;
  };
}

export interface EditSecurityCheckEvent {
  event_type: "edit.security_check";
  payload: {
    path: string;
    status: "passed" | "failed";
  };
}

// Build Events
export interface BuildStartEvent {
  event_type: "build.start";
  payload: {
    container_id: string;
  };
}

export interface BuildLogEvent {
  event_type: "build.log";
  payload: {
    level: "info" | "warn" | "error";
    message: string;
  };
}

export interface BuildErrorEvent {
  event_type: "build.error";
  payload: {
    message: string;
    details?: string;
  };
}

// Preview Events
export interface PreviewReadyEvent {
  event_type: "preview.ready";
  payload: {
    url: string;
    port: number;
  };
}

// Version Events
export interface VersionCreatedEvent {
  event_type: "version.created";
  payload: {
    version_id: string;
    label: string;
    status: "stable" | "unstable";
  };
}

export interface VersionDeployedEvent {
  event_type: "version.deployed";
  payload: {
    version_id: string;
    environment: string;
  };
}

// Question Events - LLM Contract
export type QuestionType = "open_ended" | "mcq" | "multi_select" | "form";

export interface QuestionContentBase {
  // Base content structure
}

export interface OpenEndedQuestionContent extends QuestionContentBase {
  // Empty for open_ended
}

export interface MCQQuestionContent extends QuestionContentBase {
  options: string[];
}

export interface MultiSelectQuestionContent extends QuestionContentBase {
  options: string[];
}

export interface FormField {
  field_type: "input" | "select";
  label: string;
  options?: string[]; // Required only for select fields
}

export interface FormQuestionContent extends QuestionContentBase {
  fields: FormField[];
}

export type QuestionContent =
  | OpenEndedQuestionContent
  | MCQQuestionContent
  | MultiSelectQuestionContent
  | FormQuestionContent;

export interface ClarificationQuestionOption {
  option_id: string;
  label: string;
  description?: string | null;
}

export interface ClarificationQuestionPayload {
  question_id: string;
  question_type: "single_select" | "multi_select" | "free_text";
  question: string;
  options: ClarificationQuestionOption[];
  required: boolean;
  default_answer?: string | null;
  status?: string;
}

export interface ChatQuestionEvent {
  event_type: "chat.question";
  payload: {
    question?: ClarificationQuestionPayload;
    q_id?: string;
    type?: QuestionType;
    label?: string;
    isSkippable?: boolean;
    content?: QuestionContent;
  };
}

export interface ChatSuggestionEvent {
  event_type: "chat.suggestion";
  payload: {
    q_id: string;
    type: "multi_select"; // Suggestions are always multi_select
    label: string;
    isSkippable: boolean;
    content: MultiSelectQuestionContent;
  };
}

// Legacy Suggestion Events (keeping for backward compatibility)
export interface SuggestionEvent {
  event_type: "suggestion";
  payload: {
    id: string;
    label: string;
    options: string[];
  };
}

// Multi-select Events
export interface MultiselectOption {
  id: string;
  label: string;
}

export interface MultiselectEvent {
  event_type: "ui.multiselect";
  payload: {
    id: string;
    title: string;
    options: MultiselectOption[];
  };
}

// Error Events
export interface ErrorEvent {
  event_type: "error";
  payload: {
    scope: "runtime" | "llm" | "validation" | "build";
    message: string;
    details?: string;
    actions?: string[];
  };
}

// Stream Lifecycle Events
export interface StreamCompleteEvent {
  event_type: "stream.complete";
  payload: {
    finish_reason?: string;
  };
  deployed_url?: string;
  deployment?: {
    status?: string;
    url?: string;
    error?: string | null;
  };
}

export interface StreamDoneEvent {
  event_type: "stream.done";
  payload: {
    finish_reason?: string;
  };
}

export interface StreamAwaitInputEvent {
  event_type: "stream.await_input";
  payload: {
    reason: "suggestion" | "multiselect";
  };
}

export interface StreamFailedEvent {
  event_type: "stream.failed";
  payload: Record<string, never>;
}

export interface StreamErrorEvent {
  event_type: "stream.error";
  payload: {
    message: string;
    details?: string;
  };
}

export interface ProjectNamedEvent {
  event_type: "project.named";
  payload: {
    project_name?: string;
  };
}

export interface ChatOperationEvent {
  event_type: "chat.operation";
  payload: {
    operation?: {
      type?: string;
      file?: string;
      new_text?: string;
    };
  };
}

// Union type for all events
export type SSEEvent =
  | ChatMessageSSEEvent
  | ChatQuestionEvent
  | ChatSuggestionEvent
  | ThinkingStartEvent
  | ThinkingEndEvent
  | ProgressInitEvent
  | ProgressUpdateEvent
  | ProgressTransitionEvent
  | FSCreateEvent
  | FSWriteEvent
  | FSPatchEvent
  | FSDeleteEvent
  | EditReadEvent
  | EditStartEvent
  | EditEndEvent
  | EditSecurityCheckEvent
  | BuildStartEvent
  | BuildLogEvent
  | BuildErrorEvent
  | PreviewReadyEvent
  | VersionCreatedEvent
  | VersionDeployedEvent
  | SuggestionEvent
  | MultiselectEvent
  | ErrorEvent
  | StreamCompleteEvent
  | StreamDoneEvent
  | StreamAwaitInputEvent
  | StreamFailedEvent
  | StreamErrorEvent
  | ProjectNamedEvent
  | ChatOperationEvent;
