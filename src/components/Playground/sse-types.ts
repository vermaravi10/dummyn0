// SSE Event Types based on Phase 1 Streaming Contract

export interface SSEEventEnvelope {
  event_id: string;
  event_type: string;
  timestamp: string;
  project_id: string;
  conversation_id: string;
  payload: Record<string, unknown>;
}

// Chat Events
export interface ChatMessageSSEEvent {
  event_type: "chat.message";
  payload: {
    content: string;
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
    kind: "file";
    language?: string;
    content: string;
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

// Suggestion Events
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
  payload: Record<string, never>;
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

// Union type for all events
export type SSEEvent =
  | ChatMessageSSEEvent
  | ThinkingStartEvent
  | ThinkingEndEvent
  | ProgressInitEvent
  | ProgressUpdateEvent
  | ProgressTransitionEvent
  | FSCreateEvent
  | FSWriteEvent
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
  | StreamAwaitInputEvent
  | StreamFailedEvent
  | StreamErrorEvent;
