import { usePlaygroundStore } from "@/stores/playground-store";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { ChatMessage } from "@/components/Playground/types";
import { EditTimelineEntry, SuggestionEntry } from "@/stores/playground-store";
import { ProgressStep } from "@/components/Playground/sse-types";

// Chat timeline item types for snapshot
export type ChatTimelineItem =
  | {
      type: "message";
      id: string;
      timestamp: number;
      message: ChatMessage;
    }
  | {
      type: "progress";
      id: string;
      timestamp: number;
      steps: ProgressStep[];
      mode: "inline" | "modal";
    }
  | {
      type: "editTimeline";
      id: string;
      timestamp: number;
      entries: EditTimelineEntry[];
    }
  | {
      type: "suggestion";
      id: string;
      timestamp: number;
      suggestion: SuggestionEntry;
    }
  | {
      type: "error";
      id: string;
      timestamp: number;
      message: string;
      details?: string;
      scope: string;
    };

// Code file entry for snapshot
export type CodeFileEntry = {
  path: string;
  content: string;
};

// Preview entry for snapshot
export type PreviewEntry = {
  url: string;
};

/**
 * Build chat snapshot from current playground store state
 * Returns final resolved UI state, not intermediate events
 * @param baselineTimestamp - Only include items created after this timestamp (for prompt isolation)
 */
export function buildChatSnapshot(
  baselineTimestamp?: number | null,
  inputPrompt?: string | null
): ChatTimelineItem[] {
  const state = usePlaygroundStore?.getState();
  const timelineItems: ChatTimelineItem[] = [];

  // First, add user message from input_prompt if provided
  // This ensures the user's prompt is always included in the snapshot
  if (inputPrompt) {
    // Find the most recent user message that matches the input prompt
    // This handles the case where user message was added before baseline
    const userMessage = state.messages
      ?.slice()
      .reverse()
      .find(
        (m) =>
          m.role === "user" &&
          m.content === inputPrompt &&
          (!baselineTimestamp ||
            baselineTimestamp === null ||
            m.timestamp >= baselineTimestamp - 5000) // Allow 5s window before baseline
      );

    if (userMessage && !userMessage.isStreaming) {
      timelineItems?.push({
        type: "message",
        id: userMessage.id,
        timestamp: userMessage.timestamp,
        message: {
          ...userMessage,
          isStreaming: false,
        },
      });
    } else if (!userMessage) {
      // If no matching user message found, create one from input_prompt
      // Use baseline timestamp - 1000ms to ensure it appears before other items
      const userMessageTimestamp =
        baselineTimestamp && baselineTimestamp !== null
          ? baselineTimestamp - 1000
          : Date.now() - 1000;
      timelineItems?.push({
        type: "message",
        id: `msg_user_snapshot_${userMessageTimestamp}`,
        timestamp: userMessageTimestamp,
        message: {
          id: `msg_user_snapshot_${userMessageTimestamp}`,
          role: "user",
          content: inputPrompt,
          events: [
            {
              type: "text",
              content: inputPrompt,
              timestamp: userMessageTimestamp,
            },
          ],
          timestamp: userMessageTimestamp,
          isStreaming: false,
        },
      });
    }
  }

  // Add messages (include both streaming and final messages to capture all chat.message events)
  // Include messages from this prompt - use a window to catch early messages
  state.messages?.forEach((message) => {
    // Include all messages (both streaming and final) to capture all chat.message events
    // Skip if this is the user message we already added from input_prompt
    if (
      inputPrompt &&
      message.role === "user" &&
      message.content === inputPrompt
    ) {
      // Check if we already added this message above
      const alreadyAdded = timelineItems.some(
        (item) => item.type === "message" && item.message.id === message.id
      );
      if (alreadyAdded) {
        return; // Skip, already added
      }
    }

    // If baseline is set, include messages from this prompt
    // Use a 5 second window before baseline to catch early messages (like "Build started...")
    // This ensures we capture all messages from the current prompt session
    if (
      baselineTimestamp === null ||
      baselineTimestamp === undefined ||
      message?.timestamp >= baselineTimestamp - 5000 // 5 second window for early messages
    ) {
      timelineItems?.push({
        type: "message",
        id: message?.id,
        timestamp: message?.timestamp,
        message: {
          ...message,
          isStreaming: false, // Mark as complete for snapshot (even if it was streaming)
          // Preserve all events to show the full chat.message event history
        },
      });
    }
  });

  // Add progress instances (one per prompt) - filter by baseline timestamp
  state.progressInstances?.forEach((instance) => {
    const include =
      baselineTimestamp === null ||
      baselineTimestamp === undefined ||
      instance.baselineTimestamp === baselineTimestamp;
    if (!include || instance.steps.length === 0) return;
    timelineItems.push({
      type: "progress",
      id: instance.id,
      timestamp: instance.initTimestamp,
      steps: instance.steps,
      mode: instance.mode,
    });
  });

  // Add edit timeline instances (one per prompt) - filter by baseline timestamp
  state.editTimelineInstances?.forEach((instance) => {
    const include =
      baselineTimestamp === null ||
      baselineTimestamp === undefined ||
      instance.baselineTimestamp === baselineTimestamp;
    if (!include || instance.entries.length === 0) return;
    timelineItems.push({
      type: "editTimeline",
      id: instance.id,
      timestamp: instance.initTimestamp,
      entries: instance.entries,
    });
  });

  // Add suggestions (final state)
  state.suggestions?.forEach((suggestion) => {
    if (
      baselineTimestamp === null ||
      baselineTimestamp === undefined ||
      suggestion.timestamp >= baselineTimestamp
    ) {
      timelineItems.push({
        type: "suggestion",
        id: suggestion.id,
        timestamp: suggestion.timestamp,
        suggestion,
      });
    }
  });

  // Add errors (final state)
  state.errors?.forEach((error) => {
    if (
      baselineTimestamp === null ||
      baselineTimestamp === undefined ||
      error?.timestamp >= baselineTimestamp
    ) {
      timelineItems?.push({
        type: "error",
        id: error.id,
        timestamp: error?.timestamp,
        message: error?.message,
        details: error?.details,
        scope: error?.scope,
      });
    }
  });

  // Sort by timestamp to preserve render order
  timelineItems?.sort((a, b) => a?.timestamp - b?.timestamp);

  return timelineItems;
}

/**
 * Build code snapshot from current code store state
 * Converts filesystem Map to array format for backend storage
 * @param baselineTimestamp - Only include files created/modified after this timestamp (for prompt isolation)
 * Note: Since we don't track file creation timestamps, this parameter is for future use
 */
export function buildCodeSnapshot(
  baselineTimestamp?: number | null
): CodeFileEntry[] {
  const filesystemSnapshot = useCodeStore?.getState()?.getFilesystemSnapshot();
  const codeEntries: CodeFileEntry[] = [];

  // Convert Map to array
  // Note: For now, we include all files. In future, we could track file creation timestamps
  // to filter by baselineTimestamp
  for (const [path, content] of filesystemSnapshot?.entries()) {
    codeEntries?.push({
      path,
      content,
    });
  }

  return codeEntries;
}

/**
 * Build preview snapshot from current preview store state
 * Returns preview URL if available
 * @param baselineTimestamp - Only include preview URLs created after this timestamp (for prompt isolation)
 * Note: Since preview URLs don't have timestamps, we track them via lastUpdatedPreviewUrlRef
 */
export function buildPreviewSnapshot(
  baselineTimestamp?: number | null
): PreviewEntry[] {
  const { previewUrl, rawPreviewUrl } = usePreviewStore?.getState();
  const snapshotPreviewUrl = rawPreviewUrl || previewUrl;
  // For now, include preview URL if it exists
  // The baseline filtering is handled by tracking which preview URL was last updated
  // in the useSSE hook via lastUpdatedPreviewUrlRef
  if (snapshotPreviewUrl) {
    return [{ url: snapshotPreviewUrl }];
  }
  return [];
}
