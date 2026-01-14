/**
 * Phase 1 Streaming Contract Parser
 *
 * Parses JSON event stream matching PHASE1_STREAMING_CONTRACT.md
 * Each line is a complete JSON event object
 */

export interface Phase1Event {
  event_type: string;
  payload: any;
}

export interface Phase1ParserCallbacks {
  onThinkingStart?: () => void;
  onChatMessage?: (content: string) => void;
  onThinkingEnd?: (duration: number) => void;
  onProgressInit?: (mode: string, steps: any[]) => void;
  onProgressUpdate?: (stepId: string, status: string) => void;
  onFsCreate?: (path: string, kind: string) => void;
  onEditStart?: (path: string, content: string) => void;
  onFsWriteChunk?: (path: string, chunk: string) => void;
  onFsWrite?: (
    path: string,
    kind: string,
    language: string,
    content: string
  ) => void;
  onEditEnd?: (path: string, duration: number) => void;
  onSuggestion?: (id: string, label: string, options: string[]) => void;
  onStreamComplete?: () => void;
  onError?: (message: string) => void;
}

/**
 * Parse a line that might contain a JSON event
 * Handles incomplete JSON gracefully
 */
export function parseEventLine(line: string): Phase1Event | null {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.startsWith("{")) {
    return null;
  }

  try {
    const event = JSON.parse(trimmed);
    if (event.event_type && event.payload !== undefined) {
      return event;
    }
  } catch (e) {
    // Incomplete JSON, ignore for now
    return null;
  }

  return null;
}

/**
 * Process a chunk of streaming content
 * Handles multiple events per chunk (one per line)
 */
export function processPhase1Chunk(
  chunk: string,
  buffer: string,
  callbacks: Phase1ParserCallbacks
): string {
  // Add chunk to buffer
  const newBuffer = buffer + chunk;

  // Split by newlines and process complete lines
  const lines = newBuffer.split("\n");

  // Keep last line in buffer (might be incomplete)
  const remainingBuffer = lines.pop() || "";

  // Process complete lines
  for (const line of lines) {
    const event = parseEventLine(line);
    if (event) {
      handlePhase1Event(event, callbacks);
    }
  }

  return remainingBuffer;
}

/**
 * Handle a parsed Phase 1 event
 */
function handlePhase1Event(
  event: Phase1Event,
  callbacks: Phase1ParserCallbacks
): void {
  const { event_type, payload } = event;

  switch (event_type) {
    case "thinking.start":
      callbacks.onThinkingStart?.();
      break;

    case "chat.message":
      // Support both "content" and "message" keys
      const messageContent = payload?.content || payload?.message;
      if (messageContent) {
        callbacks.onChatMessage?.(messageContent);
      }
      break;

    case "thinking.end":
      callbacks.onThinkingEnd?.(payload?.duration_ms || 0);
      break;

    case "progress.init":
      callbacks.onProgressInit?.(
        payload?.mode || "inline",
        payload?.steps || []
      );
      break;

    case "progress.update":
      if (payload?.step_id && payload?.status) {
        callbacks.onProgressUpdate?.(payload.step_id, payload.status);
      }
      break;

    case "fs.create":
      // Support both "path" and "file" keys
      const createPath = payload?.path || payload?.file;
      if (createPath && payload?.kind) {
        callbacks.onFsCreate?.(createPath, payload.kind);
      }
      break;

    case "edit.start":
      // Support both "path" and "file" keys
      const editStartPath = payload?.path || payload?.file;
      if (editStartPath) {
        callbacks.onEditStart?.(editStartPath, payload.content || "");
      }
      break;

    case "fs.write.chunk":
      // Support both "path" and "file" keys
      const chunkPath = payload?.path || payload?.file;
      if (chunkPath && payload?.chunk) {
        callbacks.onFsWriteChunk?.(chunkPath, payload.chunk);
      }
      break;

    case "fs.write":
      // Support both "path" and "file" keys
      const writePath = payload?.path || payload?.file;
      if (writePath && payload?.content) {
        // "kind" is optional, default to "file"
        callbacks.onFsWrite?.(
          writePath,
          payload?.kind || "file",
          payload.language || "plaintext",
          payload.content
        );
      }
      break;

    case "edit.end":
      // Support both "path" and "file" keys
      const editEndPath = payload?.path || payload?.file;
      if (editEndPath) {
        callbacks.onEditEnd?.(editEndPath, payload.duration_ms || 0);
      }
      break;

    case "suggestion":
      if (payload?.id && payload?.label && payload?.options) {
        callbacks.onSuggestion?.(payload.id, payload.label, payload.options);
      }
      break;

    case "stream.complete":
      callbacks.onStreamComplete?.();
      break;

    case "error":
      if (payload?.message) {
        callbacks.onError?.(payload.message);
      }
      break;

    default:
      // Unknown event type, ignore
      break;
  }
}

/**
 * Finalize parsing when stream ends
 */
export function finalizePhase1Parser(
  buffer: string,
  callbacks: Phase1ParserCallbacks
): void {
  // Try to parse any remaining buffer
  if (buffer.trim()) {
    const event = parseEventLine(buffer);
    if (event) {
      handlePhase1Event(event, callbacks);
    }
  }
}
