"use client";

import { useEffect, useRef, useCallback } from "react";
import { sseService } from "@/lib/sse-service";
import {
  SSEEvent,
  ProgressStep,
  ProgressStepStatus,
} from "@/components/Playground/sse-types";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { stopStream } from "@/lib/api/playground-api";
import {
  buildChatSnapshot,
  buildCodeSnapshot,
  buildPreviewSnapshot,
} from "@/lib/snapshot-builder";
import { promptsHistoryApi } from "@/lib/api/prompts-history";
import type {
  ChatTimelineItem as ApiChatTimelineItem,
  PreviewEntry as ApiPreviewEntry,
} from "@/lib/api/prompts-history-types";
import type {
  ChatTimelineItem as BuilderChatTimelineItem,
  PreviewEntry as BuilderPreviewEntry,
} from "@/lib/snapshot-builder";

// Transform chat snapshot from builder format to API format
function transformChatSnapshot(
  items: BuilderChatTimelineItem[]
): ApiChatTimelineItem[] {
  return items.map((item) => {
    if (item.type === "message") {
      return {
        type: "message",
        id: item.id,
        role: item.message.role,
        content: item.message.content,
        events: item.message.events?.map((event) => ({
          type: event.type,
          content: event.content,
          timestamp: event.timestamp,
          metadata: event.metadata,
        })),
        created_at: new Date(item.timestamp).toISOString(),
      };
    } else if (item.type === "progress") {
      // Find the overall status from steps
      const allCompleted = item.steps.every(
        (s) => s.status === "completed" || s.status === "failed"
      );
      const anyFailed = item.steps.some((s) => s.status === "failed");
      const anyInProgress = item.steps.some((s) => s.status === "in_progress");
      let status: "pending" | "in_progress" | "completed" | "failed";
      if (anyFailed) {
        status = "failed";
      } else if (allCompleted) {
        status = "completed";
      } else if (anyInProgress) {
        status = "in_progress";
      } else {
        status = "pending";
      }
      return {
        type: "progress",
        id: item.id,
        label: `Progress (${item.mode})`,
        status,
        mode: item.mode,
        steps: item.steps.map((step) => ({
          id: step.id,
          label: step.label,
          status: step.status,
        })),
        created_at: new Date(item.timestamp).toISOString(),
      };
    } else if (item.type === "editTimeline") {
      // Store all entries with full details
      const filePath = item.entries[0]?.path;
      const uniqueFiles = new Set(item.entries.map((e) => e.path));
      return {
        type: "edit_timeline",
        id: item.id,
        description: `Edited ${uniqueFiles.size} file(s)`, // Keep for backward compatibility
        file_path: filePath, // Keep for backward compatibility
        entries: item.entries.map((entry) => ({
          id: entry.id,
          type: entry.type,
          path: entry.path,
          timestamp: entry.timestamp,
          duration_ms: entry.duration_ms,
          status: entry.status,
          content: entry.content,
        })),
        created_at: new Date(item.timestamp).toISOString(),
      };
    } else if (item.type === "suggestion") {
      return {
        type: "suggestion",
        id: item.id,
        title: item.suggestion.label,
        description: item.suggestion.options?.join(", "),
        created_at: new Date(item.timestamp).toISOString(),
      };
    } else if (item.type === "error") {
      return {
        type: "error",
        id: item.id,
        message: item.message,
        recoverable: item.scope !== "runtime",
        created_at: new Date(item.timestamp).toISOString(),
      };
    }
    // Fallback (shouldn't happen) - TypeScript exhaustiveness check
    // eslint-disable-next-line @typescript-eslint/no-unused-vars

    return {
      type: "error",
      id: String(Date.now()),
      message: "Unknown item type",
      created_at: new Date().toISOString(),
    };
  });
}

// Transform preview snapshot from builder format to API format
function transformPreviewSnapshot(
  items: BuilderPreviewEntry[]
): ApiPreviewEntry[] {
  return items.map((item) => ({
    url: item.url,
    status: "ready" as const,
    created_at: new Date().toISOString(),
  }));
}

export function useSSE(projectId: string): {
  startStream: (prompt: string) => Promise<void>;
  sendMessage: (input: {
    project_id: string;
    chat_id: string;
    responses: Array<{
      q_id: string;
      q_type: string;
      content: Record<string, unknown>;
      skipped: boolean;
    }>;
    user_input?: string;
  }) => Promise<void>;
  stopStreaming: () => Promise<void>;
  isConnected: boolean;
} {
  const {
    setIsStreaming,
    setConversationId,
    conversationId,
    addMessage,
    setThinking,
    setProgress,
    updateProgressStep,
    setInlineProgress,
    updateInlineProgressStep,
    addEditEntry,
    addSuggestion,
    setMultiselect,
    setPreviewUrl,
    addError,
    setIsGenerating,
    setDesktopContentView,
    setMobileView,
    currentPromptId,
    setCurrentPromptId,
    addPromptHistoryId,
    clearCurrentPrompt,
    currentPromptValue,
    setCurrentPromptValue,
    clearEditTimeline,
    clearSuggestions,
    clearErrors,
    createNewEditTimelineInstance,
    createNewProgressInstance,
    addQuestion,
    setStreamState,
  } = usePlaygroundStore();

  // Track if we've already switched to code mode for this stream
  const hasSwitchedToCodeRef = useRef(false);

  // Collect events for future POST to backend (on stream.complete)
  const collectedEventsRef = useRef<SSEEvent[]>([]);

  // Track the last preview URL we've updated to avoid duplicate calls
  const lastUpdatedPreviewUrlRef = useRef<string | null>(null);

  // Track baseline timestamp for current prompt - only include data after this timestamp in snapshots
  const currentPromptBaselineRef = useRef<number | null>(null);

  // Track the preview URL that existed before the current prompt started
  // This helps us identify which preview URL belongs to the new prompt
  const previewUrlBeforePromptRef = useRef<string | null>(null);

  // Track the current prompt value in a ref to ensure it's available when saving snapshots
  // This prevents issues where the store value might be cleared or not updated yet
  const currentPromptValueRef = useRef<string | null>(null);

  const handleEvent = useCallback(
    (event: SSEEvent) => {
      console.log("Handling event:", event.event_type, event);

      // Collect all events for future POST (except stream.complete itself)
      if (event.event_type !== "stream.complete") {
        collectedEventsRef.current.push(event);
      }

      switch (event.event_type) {
        case "chat.message":
          // Append to last assistant message if streaming, otherwise create new
          const { messages } = usePlaygroundStore.getState();
          const lastMessage = messages[messages.length - 1];
          if (lastMessage?.role === "assistant" && lastMessage.isStreaming) {
            // Append to existing message
            const updatedContent =
              lastMessage.content + (event.payload.content as string);
            usePlaygroundStore.getState().updateMessage(lastMessage.id, {
              content: updatedContent,
              events: [
                ...lastMessage.events,
                {
                  type: "text",
                  content: event.payload.content as string,
                  timestamp: Date.now(),
                },
              ],
            });
          } else {
            // Create new message
            addMessage({
              id: `msg_assistant_${Date.now()}_${Math.random()
                .toString(36)
                .substr(2, 9)}`,
              role: "assistant",
              content: event.payload.content as string,
              events: [
                {
                  type: "text",
                  content: event.payload.content as string,
                  timestamp: Date.now(),
                },
              ],
              timestamp: Date.now(),
              isStreaming: true,
            });
          }
          break;

        case "thinking.start":
          setThinking(true);
          break;

        case "thinking.end":
          // Keep isThinking true to show "Thought for Xs", then hide after delay
          setThinking(false, event.payload.duration_ms as number);
          // Hide thinking indicator after 3 seconds
          setTimeout(() => {
            setThinking(false);
          }, 3000);
          break;

        case "progress.init":
          const mode = event.payload.mode as "modal" | "inline";
          const steps = event.payload.steps as ProgressStep[];
          console.log("progress.init:", {
            mode,
            stepsCount: steps.length,
            steps,
          });
          if (mode === "inline") {
            const baseline = currentPromptBaselineRef.current;
            if (!baseline) {
              console.error("[useSSE] progress.init: baseline not set!");
              return;
            }
            setInlineProgress(steps, baseline);
          } else {
            const baseline = currentPromptBaselineRef.current;
            if (!baseline) {
              console.error("[useSSE] progress.init: baseline not set!");
              return;
            }
            setProgress(mode, steps, baseline);
          }
          break;

        case "progress.update": {
          const stepId = event.payload.step_id as string;
          const status = event.payload.status as ProgressStepStatus;
          const baseline = currentPromptBaselineRef.current;
          if (!baseline) {
            console.error("[useSSE] progress.update: baseline not set!");
            break;
          }

          // Get fresh values from store to check which progress instance contains this step
          const progressStore = usePlaygroundStore.getState();

          // Check current instance first (most likely)
          const currentInstance = progressStore.progressInstances.find(
            (inst) => inst.baselineTimestamp === baseline
          );

          if (currentInstance) {
            const hasInCurrent = currentInstance.steps.some(
              (s) => s.id === stepId
            );
            if (hasInCurrent) {
              console.log("Updating progress step in current instance:", {
                stepId,
                status,
                mode: currentInstance.mode,
                baseline,
              });
              if (currentInstance.mode === "inline") {
                updateInlineProgressStep(stepId, status, baseline);
              } else {
                updateProgressStep(stepId, status, baseline);
              }
              break;
            }
          }

          // Fallback: check all instances (shouldn't happen, but just in case)
          let found = false;
          for (const instance of progressStore.progressInstances) {
            if (instance.steps.some((s) => s.id === stepId)) {
              console.log("Updating progress step in instance:", {
                stepId,
                status,
                mode: instance.mode,
                baseline: instance.baselineTimestamp,
              });
              if (instance.mode === "inline") {
                updateInlineProgressStep(
                  stepId,
                  status,
                  instance.baselineTimestamp
                );
              } else {
                updateProgressStep(stepId, status, instance.baselineTimestamp);
              }
              found = true;
              break;
            }
          }

          if (!found) {
            console.warn(
              `[useSSE] progress.update: step ${stepId} not found in any progress instance`
            );
          }
          break;
        }

        case "progress.transition": {
          const transitionMode = event.payload.mode as "modal" | "inline";
          const baseline = currentPromptBaselineRef.current;
          if (!baseline) {
            console.error("[useSSE] progress.transition: baseline not set!");
            // Fallback to legacy behavior
            usePlaygroundStore.getState().transitionProgress(transitionMode);
            break;
          }
          console.log("progress.transition:", {
            mode: transitionMode,
            baseline,
          });
          // Use transitionProgress method from store with baseline
          usePlaygroundStore
            .getState()
            .transitionProgress(transitionMode, baseline);
          break;
        }

        case "edit.read":
          {
            const editBaseline = currentPromptBaselineRef.current;
            if (!editBaseline) {
              console.error("[useSSE] edit.read: baseline not set!");
              break;
            }
            addEditEntry(
              {
                id: `edit_read_${Date.now()}_${Math.random()
                  .toString(36)
                  .substr(2, 9)}`,
                type: "read",
                path: event.payload.path as string,
                timestamp: Date.now(),
              },
              editBaseline
            );
            break;
          }
          break;

        case "edit.start": {
          // edit.start may be emitted multiple times with content chunks
          // Find existing edit.start entry for this path or create new one
          const editPath = event.payload.path as string;
          const editContent =
            (event.payload as { content?: string }).content || "";

          // Check if there's an existing "start" entry for this path
          const editStoreState = usePlaygroundStore.getState();
          const existingEntry = editStoreState?.editTimeline
            ?.filter((e) => e.path === editPath && e.type === "start")
            .sort((a, b) => b.timestamp - a.timestamp)[0];

          if (existingEntry) {
            // Append to existing content (accumulate chunks)
            const updatedContent = (existingEntry.content || "") + editContent;
            console.log("Updating existing edit.start entry:", {
              path: editPath,
              oldLength: existingEntry.content?.length || 0,
              newLength: updatedContent.length,
            });
            // Update the entry by removing old and adding new
            usePlaygroundStore.setState((state) => ({
              editTimeline: state.editTimeline
                .filter((e) => e.id !== existingEntry.id)
                .concat({
                  ...existingEntry,
                  content: updatedContent,
                  timestamp: Date.now(), // Update timestamp to keep it fresh
                }),
            }));
          } else {
            // Create new entry
            console.log("Creating new edit.start entry:", {
              path: editPath,
              contentLength: editContent.length,
            });
            const newEntry = {
              id: `edit_start_${Date.now()}_${Math.random()
                .toString(36)
                .substr(2, 9)}`,
              type: "start" as const,
              path: editPath,
              timestamp: Date.now(),
              content: editContent,
            };
            addEditEntry(newEntry);

            // Verify entry was added
            setTimeout(() => {
              const verifyState = usePlaygroundStore.getState();
              const addedEntry = verifyState?.editTimeline?.find(
                (e) => e.id === newEntry.id
              );
              console.log("edit.start: Verified entry in store:", {
                entryId: newEntry.id,
                found: !!addedEntry,
                entryType: addedEntry?.type,
                entryPath: addedEntry?.path,
                hasContent: !!addedEntry?.content,
                contentLength: addedEntry?.content?.length || 0,
                totalTimelineLength: verifyState?.editTimeline?.length,
              });
            }, 0);
          }
          break;
        }

        case "edit.end": {
          const endPath = event.payload.path as string;
          const duration_ms = (event.payload as { duration_ms?: number })
            .duration_ms;

          console.log("edit.end event:", { path: endPath, duration_ms });

          // TEMPORARY: Add delay for testing TypingCode functionality
          // TODO: Remove this delay after testing
          const TEST_DELAY_MS = 2500; // 15 seconds delay for testing

          setTimeout(() => {
            // Get current state to check for start entries
            const endStoreState = usePlaygroundStore.getState();
            const startEntries = endStoreState.editTimeline.filter(
              (e) => e.path === endPath && e.type === "start"
            );

            console.log(
              "edit.end: Processing after delay - Found start entries to remove:",
              {
                path: endPath,
                startEntriesCount: startEntries.length,
                startEntries: startEntries.map((e) => ({
                  id: e.id,
                  path: e.path,
                  contentLength: e.content?.length || 0,
                })),
                currentTimelineLength: endStoreState.editTimeline.length,
              }
            );

            // Remove the start entry for this path and add end entry
            // Use the current baseline to add to the correct instance
            const baseline = currentPromptBaselineRef.current;
            if (baseline) {
              const newEntry = {
                id: `edit_end_${Date.now()}_${Math.random()
                  .toString(36)
                  .substr(2, 9)}`,
                type: "end" as const,
                path: endPath,
                timestamp: Date.now(),
                duration_ms: duration_ms,
              };
              // Find and update the instance for this baseline
              usePlaygroundStore.setState((state) => {
                const instance = state.editTimelineInstances.find(
                  (inst) => inst.baselineTimestamp === baseline
                );
                if (instance) {
                  // Remove start entries for this path and add end entry (deep copy)
                  const filtered = instance.entries
                    .filter((e) => !(e.path === endPath && e.type === "start"))
                    .map((e) => ({ ...e })); // Deep copy
                  const updatedInstances = state.editTimelineInstances.map(
                    (inst) =>
                      inst.baselineTimestamp === baseline
                        ? { ...inst, entries: [...filtered, { ...newEntry }] } // Deep copy
                        : inst // Keep old instances untouched
                  );
                  // Legacy support - only update if this is the current baseline
                  const allEntries = updatedInstances.flatMap(
                    (inst) => inst.entries
                  );
                  return {
                    editTimelineInstances: updatedInstances,
                    editTimeline:
                      baseline === state.currentEditTimelineBaseline
                        ? allEntries
                        : state.editTimeline,
                  };
                }
                return state;
              });
            } else {
              // Fallback to old method if no baseline
              usePlaygroundStore.setState((state) => {
                const filtered = state.editTimeline.filter(
                  (e) => !(e.path === endPath && e.type === "start")
                );
                const newEntry = {
                  id: `edit_end_${Date.now()}_${Math.random()
                    .toString(36)
                    .substr(2, 9)}`,
                  type: "end" as const,
                  path: endPath,
                  timestamp: Date.now(),
                  duration_ms: duration_ms,
                };
                return { editTimeline: filtered.concat(newEntry) };
              });
            }
          }, TEST_DELAY_MS);

          break;
        }

        case "edit.security_check":
          {
            const securityBaseline = currentPromptBaselineRef.current;
            if (!securityBaseline) {
              console.error("[useSSE] edit.security_check: baseline not set!");
              break;
            }
            addEditEntry(
              {
                id: `edit_security_${Date.now()}_${Math.random()
                  .toString(36)
                  .substr(2, 9)}`,
                type: "security_check",
                path: event.payload.path as string,
                timestamp: Date.now(),
                status: (event.payload as { status: "passed" | "failed" })
                  .status,
              },
              securityBaseline
            );
            break;
          }
          break;

        case "suggestion":
          addSuggestion({
            id: event.payload.id as string,
            label: event.payload.label as string,
            options: event.payload.options as string[],
            timestamp: Date.now(),
          });
          break;

        case "ui.multiselect":
          setMultiselect({
            id: event.payload.id as string,
            title: event.payload.title as string,
            options: event.payload.options as Array<{
              id: string;
              label: string;
            }>,
          });
          break;

        case "error":
          addError({
            scope: event.payload.scope as string,
            message: event.payload.message as string,
            details: event.payload.details as string | undefined,
          });
          break;

        case "fs.create": {
          const path = event.payload.path as string;
          const kind = event.payload.kind as "folder" | "file";
          useCodeStore.getState().handleFSCreate(path, kind);
          console.log("FS create:", path, kind);

          // Auto-switch to code mode when first file/folder is created
          if (!hasSwitchedToCodeRef.current) {
            const playgroundStore = usePlaygroundStore.getState();
            if (playgroundStore.desktopContentView !== "code") {
              setDesktopContentView("code");
            }
            if (playgroundStore.mobileView !== "code") {
              setMobileView("code");
            }
            hasSwitchedToCodeRef.current = true;
          }
          break;
        }

        case "fs.write": {
          const path = event.payload.path as string;
          const content = event.payload.content as string;
          const language = (event.payload.language as string) || undefined;

          // Handle incremental writes with typing effect
          useCodeStore.getState().handleFSWrite(path, content, language);

          // Auto-switch to code mode when first file is written
          if (!hasSwitchedToCodeRef.current) {
            const playgroundStore = usePlaygroundStore.getState();
            if (playgroundStore.desktopContentView !== "code") {
              setDesktopContentView("code");
            }
            if (playgroundStore.mobileView !== "code") {
              setMobileView("code");
            }
            hasSwitchedToCodeRef.current = true;
          }

          // Auto-open file if it's the first write and relevant
          const store = useCodeStore.getState();
          if (!store.openTabs.includes(path)) {
            // Check if it's an entry point file
            const isEntryPoint =
              /^(src\/)?(main|index|App)\.(tsx?|jsx?)$/i.test(path) ||
              /^index\.html$/i.test(path);
            if (isEntryPoint || store.openTabs.length === 0) {
              store.openFile(path);
            }
          }

          console.log("FS write:", path, `(${content.length} chars)`);
          break;
        }

        case "fs.delete": {
          const path = event.payload.path as string;
          useCodeStore.getState().handleFSDelete(path);
          console.log("FS delete:", path);
          break;
        }

        case "build.start":
          // Build started - could show in chat or build panel
          addMessage({
            id: `msg_build_start_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            role: "assistant",
            content: "Build started...",
            events: [
              {
                type: "text",
                content: "Build started...",
                timestamp: Date.now(),
              },
            ],
            timestamp: Date.now(),
          });
          break;

        case "build.log":
          // Build log - could show in chat or build panel
          const logLevel = (event.payload as { level: string }).level;
          const logMessage = (event.payload as { message: string }).message;
          addMessage({
            id: `msg_build_log_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            role: "assistant",
            content: `${logMessage}`,
            events: [
              {
                type: "text",
                content: `${logMessage}`,
                timestamp: Date.now(),
              },
            ],
            timestamp: Date.now(),
          });
          break;

        case "build.error":
          addError({
            scope: "build",
            message: (event.payload as { message: string }).message,
            details: (event.payload as { details?: string }).details,
          });
          break;

        case "version.created":
          // Version created - backend owned, log for now
          console.log("Version created:", event.payload);
          break;

        case "version.deployed":
          // Version deployed - backend owned, log for now
          console.log("Version deployed:", event.payload);
          break;

        case "stream.complete": {
          console.log("[useSSE] 🎯 stream.complete event received");
          // Mark last streaming message as complete
          const { messages: allMessages } = usePlaygroundStore.getState();
          const lastStreamingMessage = allMessages
            .slice()
            .reverse()
            .find((m) => m.role === "assistant" && m.isStreaming);
          if (lastStreamingMessage) {
            usePlaygroundStore
              .getState()
              .updateMessage(lastStreamingMessage.id, { isStreaming: false });
          }
          setIsStreaming(false);
          setIsGenerating(false);
          setStreamState("completed");

          // Auto-switch to preview view when stream completes (if currently in code editor)
          const {
            desktopContentView: currentDesktopView,
            mobileView: currentMobileView,
          } = usePlaygroundStore.getState();

          // Check if we're on mobile (we can infer this from window size or use a flag)
          // For now, we'll check both and let the component handle the logic
          if (currentDesktopView === "code") {
            console.log(
              "[useSSE] Stream complete - switching desktop to preview view"
            );
            setDesktopContentView("preview");
          }

          // Also handle mobile view switching
          if (currentMobileView === "code") {
            console.log(
              "[useSSE] Stream complete - switching mobile to preview view"
            );
            usePlaygroundStore.getState().setMobileView("preview");
          }

          // Persist snapshot to backend
          const {
            projectId,

            chatId,
            currentPromptValue,
          } = usePlaygroundStore.getState();

          // Use ref value first (most reliable), fallback to store value
          const promptValueForSnapshot =
            currentPromptValueRef.current || currentPromptValue || "";

          if (projectId && chatId) {
            // Build snapshots - only include data from current prompt (after baseline)
            const baseline = currentPromptBaselineRef.current;
            const chatSnapshot = buildChatSnapshot(
              baseline,
              promptValueForSnapshot
            );
            const codeSnapshot = buildCodeSnapshot(baseline);
            const previewSnapshot = buildPreviewSnapshot();

            console.log("[useSSE] Snapshots built:", {
              chatItems: chatSnapshot.length,
              codeFiles: codeSnapshot.length,
              previewItems: previewSnapshot.length,
              promptValue: promptValueForSnapshot,
            });

            // Transform snapshots to API format
            const transformedChat = transformChatSnapshot(chatSnapshot);
            const transformedPreview =
              transformPreviewSnapshot(previewSnapshot);

            console.log(
              "[useSSE] Calling saveSnapshot (POST) - creating new promptHistoryId",
              { input_prompt: promptValueForSnapshot }
            );

            // Persist snapshot (preview may be empty initially)
            // First call - will generate promptHistoryId in response
            // TypeScript: We know these are strings due to the if check above
            promptsHistoryApi
              .saveSnapshot({
                projectId: projectId as string,
                projectChatId: chatId as string,
                storageData: {
                  chat: transformedChat.length > 0 ? transformedChat : null,
                  code: codeSnapshot.length > 0 ? codeSnapshot : null,
                  preview:
                    transformedPreview.length > 0 ? transformedPreview : null,
                  metadata: {
                    project_id: projectId,
                    chat_id: chatId,
                    input_prompt: promptValueForSnapshot,
                  },
                },
              })
              .then(async (result) => {
                // Update store with new promptHistoryId
                const newPromptHistoryId = result.promptHistoryId;
                addPromptHistoryId(newPromptHistoryId);
                setCurrentPromptId(newPromptHistoryId);
                console.log(
                  "[useSSE] ✅ Snapshot saved successfully (POST), promptHistoryId:",
                  newPromptHistoryId
                );

                // Fetch and update prompt history list
                try {
                  const prompts = await promptsHistoryApi.getProjectPrompts(
                    projectId as string
                  );
                  usePlaygroundStore.getState().setPromptHistory(prompts || []);
                  console.log(
                    "[useSSE] ✅ Prompt history updated:",
                    prompts?.length || 0
                  );
                } catch (error) {
                  console.error(
                    "[useSSE] ❌ Failed to fetch prompt history:",
                    error
                  );
                }
              })
              .catch((error) => {
                console.error("[useSSE] ❌ Failed to persist snapshot:", error);
              });
          } else {
            console.warn(
              "[useSSE] ⚠️ Missing required IDs for snapshot save:",
              {
                projectId,

                chatId,
              }
            );
          }

          // Reset collected events for next stream
          collectedEventsRef.current = [];
          // Clear current prompt value for next stream
          setCurrentPromptValue(null);
          break;
        }

        case "chat.question":
        case "chat.suggestion": {
          // Handle LLM question events - add to questions array
          console.log("[useSSE] Question event received:", event.event_type);
          addQuestion(event as any); // Type assertion needed due to union type
          // Set stream state to awaiting_question
          setStreamState("awaiting_question");
          // Re-enable input but keep stream alive
          setIsGenerating(false);
          // Don't set isStreaming to false - stream is still active, just waiting
          break;
        }

        case "stream.await_input":
          // Stream is waiting for user input (legacy - now handled by chat.question/chat.suggestion)
          // Re-enable input but keep stream alive
          setIsGenerating(false);
          setStreamState("awaiting_question");
          // Don't set isStreaming to false - stream is still active, just waiting
          break;

        case "stream.failed":
          // Mark last streaming message as failed
          const { messages: failedMessages } = usePlaygroundStore.getState();
          const lastFailedMessage = failedMessages
            .slice()
            .reverse()
            .find((m) => m.role === "assistant" && m.isStreaming);
          if (lastFailedMessage) {
            usePlaygroundStore
              .getState()
              .updateMessage(lastFailedMessage.id, { isStreaming: false });
          }
          setIsStreaming(false);
          setIsGenerating(false);
          addError({
            scope: "runtime",
            message: "Stream failed",
          });

          // Persist partial snapshot on failure
          const failedStoreState = usePlaygroundStore.getState();
          // Use ref value first (most reliable), fallback to store value
          const promptValueForFailedSnapshot =
            currentPromptValueRef.current ||
            failedStoreState.currentPromptValue ||
            "";

          if (failedStoreState.projectId && failedStoreState.chatId) {
            // Build snapshots - only include data from current prompt (after baseline)
            const baseline = currentPromptBaselineRef.current;
            const promptValueForFailedSnapshot =
              currentPromptValueRef.current ||
              failedStoreState.currentPromptValue ||
              "";
            const chatSnapshot = buildChatSnapshot(
              baseline,
              promptValueForFailedSnapshot
            );
            const codeSnapshot = buildCodeSnapshot(baseline);

            // Transform snapshots to API format
            const transformedChat = transformChatSnapshot(chatSnapshot);

            // Persist snapshot using direct Supabase API
            // First call - will generate promptHistoryId in response
            promptsHistoryApi
              .saveSnapshot({
                projectId: failedStoreState.projectId as string,
                projectChatId: failedStoreState.chatId as string,
                storageData: {
                  chat: transformedChat.length > 0 ? transformedChat : null,
                  code: codeSnapshot.length > 0 ? codeSnapshot : null,
                  preview: null,
                  metadata: {
                    project_id: failedStoreState.projectId,
                    chat_id: failedStoreState.chatId,
                    input_prompt: promptValueForFailedSnapshot,
                  },
                },
              })
              .then((result) => {
                // Update store with new promptHistoryId
                const newPromptHistoryId = result.promptHistoryId;
                addPromptHistoryId(newPromptHistoryId);
                setCurrentPromptId(newPromptHistoryId);
                console.log(
                  "[useSSE] Failed snapshot saved, promptHistoryId:",
                  newPromptHistoryId
                );
              })
              .catch((error) => {
                console.error(
                  "[useSSE] Failed to persist failed snapshot:",
                  error
                );
              });
          }
          setCurrentPromptValue(null);
          break;

        case "stream.error":
          // Mark last streaming message as failed
          const { messages: errorMessages } = usePlaygroundStore.getState();
          const lastErrorMessage = errorMessages
            .slice()
            .reverse()
            .find((m) => m.role === "assistant" && m.isStreaming);
          if (lastErrorMessage) {
            usePlaygroundStore
              .getState()
              .updateMessage(lastErrorMessage.id, { isStreaming: false });
          }
          setIsStreaming(false);
          setIsGenerating(false);
          addError({
            scope: "runtime",
            message:
              (event.payload as { message: string }).message || "Stream error",
            details: (event.payload as { details?: string }).details,
          });

          // Persist partial snapshot on error
          const errorStoreState = usePlaygroundStore.getState();
          // Use ref value first (most reliable), fallback to store value
          const promptValueForErrorSnapshot =
            currentPromptValueRef.current ||
            errorStoreState.currentPromptValue ||
            "";

          if (errorStoreState.projectId && errorStoreState.chatId) {
            // Build snapshots - only include data from current prompt (after baseline)
            const baseline = currentPromptBaselineRef.current;
            const chatSnapshot = buildChatSnapshot(
              baseline,
              promptValueForErrorSnapshot
            );
            const codeSnapshot = buildCodeSnapshot(baseline);

            // Transform snapshots to API format
            const transformedChat = transformChatSnapshot(chatSnapshot);

            // Persist snapshot using direct Supabase API
            // First call - will generate promptHistoryId in response
            promptsHistoryApi
              .saveSnapshot({
                projectId: errorStoreState.projectId as string,
                projectChatId: errorStoreState.chatId as string,
                storageData: {
                  chat: transformedChat.length > 0 ? transformedChat : null,
                  code: codeSnapshot.length > 0 ? codeSnapshot : null,
                  preview: null,
                  metadata: {
                    project_id: errorStoreState.projectId,
                    chat_id: errorStoreState.chatId,
                    input_prompt: promptValueForErrorSnapshot,
                  },
                },
              })
              .then((result) => {
                // Update store with new promptHistoryId
                const newPromptHistoryId = result.promptHistoryId;
                addPromptHistoryId(newPromptHistoryId);
                setCurrentPromptId(newPromptHistoryId);
                console.log(
                  "[useSSE] Error snapshot saved, promptHistoryId:",
                  newPromptHistoryId
                );
              })
              .catch((error) => {
                console.error(
                  "[useSSE] Failed to persist error snapshot:",
                  error
                );
              });
          }
          setCurrentPromptValue(null);
          break;

        default:
          console.log("Unhandled event:", event);
      }
    },
    [
      addMessage,
      setThinking,
      setProgress,
      setInlineProgress,
      updateProgressStep,
      updateInlineProgressStep,
      addEditEntry,
      addSuggestion,
      setMultiselect,
      setPreviewUrl,
      addError,
      setIsStreaming,
      setIsGenerating,
      setDesktopContentView,
      setMobileView,
    ]
  );

  const startStream = useCallback(
    async (prompt: string) => {
      try {
        console.log("[useSSE] 🚀 Starting new stream for prompt:", prompt);

        // Reset the code mode switch flag for new stream
        hasSwitchedToCodeRef.current = false;
        // Reset collected events for new stream
        collectedEventsRef.current = [];
        // Clear streaming state to ensure files from history don't interfere with new stream typing animation
        useCodeStore.getState().clearStreamingState();

        // Update current prompt value in store and ref
        setCurrentPromptValue(prompt);
        currentPromptValueRef.current = prompt; // Store in ref for reliable access during snapshot save
        // Clear current prompt ID for new stream (will be set when snapshot is saved)
        clearCurrentPrompt();
        // Reset last updated preview URL for new stream
        // This ensures we track the new preview when it becomes ready
        lastUpdatedPreviewUrlRef.current = null;

        // Store the current preview URL before new prompt starts
        // This helps us identify which preview belongs to the new prompt
        const currentPreviewUrl = usePreviewStore.getState().previewUrl;
        previewUrlBeforePromptRef.current = currentPreviewUrl;
        console.log(
          "[useSSE] 📍 Stored preview URL before new prompt:",
          currentPreviewUrl
        );

        // Set baseline timestamp for this prompt - snapshots will only include data after this
        currentPromptBaselineRef.current = Date.now();
        console.log(
          "[useSSE] 📍 Baseline timestamp set:",
          currentPromptBaselineRef.current
        );

        // Create new instances for edit timeline and progress for this prompt
        // Old instances remain visible, new ones are created for the new prompt
        const baseline = currentPromptBaselineRef.current;
        if (baseline) {
          createNewEditTimelineInstance(baseline);
          createNewProgressInstance(baseline);
          console.log(
            `[useSSE] ✅ Created new edit timeline and progress instances for prompt (baseline: ${baseline})`
          );
        }

        // Don't clear preview URL - keep old preview visible in iframe until new one is ready
        // Only clear the preview snapshot tracking so new preview gets associated with new prompt
        // The preview panel will continue showing the old preview without rerendering
        console.log(
          "[useSSE] ✅ New stream started - keeping old preview visible, will replace when new preview is ready"
        );
        setIsGenerating(true);
        setIsStreaming(true);

        // Get conversation ID or generate one
        const convId = conversationId || `conversation_${Date.now()}`;
        setConversationId(convId);

        // Connect directly to SSE endpoint - API call is made in SSE service
        const sseEndpoint = process.env.NEXT_PUBLIC_SSE_ENDPOINT || "";

        sseService.connect(
          sseEndpoint,
          {
            onEvent: handleEvent,
            onError: (error) => {
              console.error("SSE error:", error);
              setIsStreaming(false);
              setIsGenerating(false);
              addError({
                scope: "runtime",
                message: "Connection error",
                details: error.message,
              });
            },
            onComplete: () => {
              setIsStreaming(false);
              setIsGenerating(false);
            },
            onOpen: () => {
              console.log("SSE connection opened");
            },
            onClose: () => {
              console.log("SSE connection closed");
              setIsStreaming(false);
              setIsGenerating(false);
            },
          },
          projectId,
          convId,
          prompt // Pass prompt for POST request
        );
      } catch (error) {
        console.error("Failed to start stream:", error);
        setIsStreaming(false);
        setIsGenerating(false);
        addError({
          scope: "runtime",
          message: "Failed to start stream",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
    [
      projectId,
      conversationId,
      setIsGenerating,
      setIsStreaming,
      setConversationId,
      setThinking,
      setProgress,
      setInlineProgress,
      addMessage,
      addEditEntry,
      updateProgressStep,
      updateInlineProgressStep,
      handleEvent,
      addError,
      currentPromptId,
      setCurrentPromptId,
      addPromptHistoryId,
      clearCurrentPrompt,
      currentPromptValue,
      setCurrentPromptValue,
    ]
  );

  const stopStreaming = useCallback(async () => {
    if (conversationId) {
      try {
        await stopStream(projectId, conversationId);
      } catch (error) {
        console.error("Failed to stop stream:", error);
      }
    }
    sseService.disconnect();
    setIsStreaming(false);
    setIsGenerating(false);
  }, [projectId, conversationId, setIsStreaming, setIsGenerating]);

  const sendMessage = useCallback(
    async (input: {
      project_id: string;
      chat_id: string;
      responses: Array<{
        q_id: string;
        q_type: string;
        content: Record<string, unknown>;
        skipped: boolean;
      }>;
      user_input?: string;
    }) => {
      try {
        console.log("[useSSE] 🚀 Starting /message stream", {
          responses: input.responses.length,
        });

        // Reset flags for new stream
        hasSwitchedToCodeRef.current = false;
        collectedEventsRef.current = [];
        useCodeStore.getState().clearStreamingState();

        // Baseline timestamp for this turn
        currentPromptBaselineRef.current = Date.now();
        const baseline = currentPromptBaselineRef.current;
        if (baseline) {
          createNewEditTimelineInstance(baseline);
          createNewProgressInstance(baseline);
        }

        setIsGenerating(true);
        setIsStreaming(true);
        setStreamState("streaming");

        const convId =
          conversationId || input.chat_id || `conversation_${Date.now()}`;
        setConversationId(convId);

        const base = process.env.NEXT_PUBLIC_SSE_ENDPOINT || "";
        const messageUrl = `${base}/message`;

        sseService.connect(
          messageUrl,
          {
            onEvent: handleEvent,
            onError: (error) => {
              console.error("SSE error:", error);
              setIsStreaming(false);
              setIsGenerating(false);
              addError({
                scope: "runtime",
                message: "Connection error",
                details: error.message,
              });
            },
            onComplete: () => {
              setIsStreaming(false);
              setIsGenerating(false);
            },
            onOpen: () => {
              console.log("SSE /message connection opened");
            },
            onClose: () => {
              console.log("SSE /message connection closed");
              setIsStreaming(false);
              setIsGenerating(false);
            },
          },
          projectId,
          convId,
          undefined,
          input as unknown as Record<string, unknown>
        );
      } catch (error) {
        console.error("Failed to start /message stream:", error);
        setIsStreaming(false);
        setIsGenerating(false);
        addError({
          scope: "runtime",
          message: "Failed to start /message stream",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
    [
      projectId,
      conversationId,
      setConversationId,
      setIsGenerating,
      setIsStreaming,
      setStreamState,
      addError,
      handleEvent,
      createNewEditTimelineInstance,
      createNewProgressInstance,
    ]
  );

  // Watch previewUrl from preview store and update prompt history when ready
  const previewUrl = usePreviewStore((state) => state.previewUrl);
  const previewStatus = usePreviewStore((state) => state.status);

  useEffect(() => {
    // Only update when preview is ready and we have a URL
    if (previewStatus === "ready" && previewUrl) {
      // Skip if we've already updated this preview URL
      if (lastUpdatedPreviewUrlRef.current === previewUrl) {
        console.log(
          "[useSSE] Preview URL already updated, skipping:",
          previewUrl
        );
        return;
      }

      const {
        projectId,

        chatId,
        currentPromptValue,
        currentPromptId,
      } = usePlaygroundStore.getState();

      // Use ref value first (most reliable), fallback to store value
      const promptValueForPreview =
        currentPromptValueRef.current || currentPromptValue || "";

      console.log("[useSSE] Preview ready - Preparing to update:", {
        previewUrl,
        previewStatus,
        projectId,

        chatId,
        currentPromptId,
        promptValue: promptValueForPreview,
      });

      if (projectId && chatId) {
        // Only include preview URL if it's different from the one before prompt started
        // This ensures we only send the new preview URL, not the old one
        const previewUrlBeforePrompt = previewUrlBeforePromptRef.current;
        const isNewPreview =
          !previewUrlBeforePrompt || previewUrl !== previewUrlBeforePrompt;

        if (!isNewPreview) {
          console.log(
            "[useSSE] Preview URL is from previous prompt, skipping snapshot:",
            previewUrl
          );
          return;
        }

        // Build preview snapshot - only includes the new preview URL
        const previewSnapshot = buildPreviewSnapshot();
        console.log("[useSSE] Preview snapshot (new preview):", {
          snapshotLength: previewSnapshot?.length,
          snapshot: previewSnapshot,
          isNewPreview,
        });

        if (previewSnapshot?.length > 0) {
          // Transform preview snapshot to API format
          const transformedPreview = transformPreviewSnapshot(previewSnapshot);

          // Use currentPromptId from POST response for PATCH, otherwise POST will create new
          const promptHistoryIdForPreview = currentPromptId;
          const hasPromptHistoryId = !!promptHistoryIdForPreview;
          console.log(
            `[useSSE] Calling saveSnapshot (${
              hasPromptHistoryId ? "PATCH" : "POST"
            }) - promptHistoryId: ${promptHistoryIdForPreview || "none"}`
          );

          // Use promptHistoryId from POST response for PATCH, otherwise POST will create new
          promptsHistoryApi
            .saveSnapshot({
              projectId: projectId,
              projectChatId: chatId,
              promptHistoryId: promptHistoryIdForPreview || undefined,
              storageData: {
                chat: null, // Don't update chat
                code: null, // Don't update code
                preview:
                  transformedPreview.length > 0 ? transformedPreview : null,
                metadata: {
                  project_id: projectId,
                  chat_id: chatId,
                  input_prompt: promptValueForPreview,
                },
              },
            })
            .then(async (result) => {
              // Update store with promptHistoryId if we didn't have it before
              const newPromptHistoryId = result.promptHistoryId;
              if (!promptHistoryIdForPreview) {
                addPromptHistoryId(newPromptHistoryId);
                setCurrentPromptId(newPromptHistoryId);
              }
              // Mark this preview URL as updated
              lastUpdatedPreviewUrlRef.current = previewUrl;
              console.log(
                `[useSSE] ✅ Preview updated successfully (${
                  hasPromptHistoryId ? "PATCH" : "POST"
                }), promptHistoryId:`,
                newPromptHistoryId
              );

              // Fetch and update prompt history list
              try {
                const prompts = await promptsHistoryApi.getProjectPrompts(
                  projectId
                );
                usePlaygroundStore.getState().setPromptHistory(prompts || []);
                console.log(
                  "[useSSE] ✅ Prompt history updated (preview):",
                  prompts?.length || 0
                );
              } catch (error) {
                console.error(
                  "[useSSE] ❌ Failed to fetch prompt history (preview):",
                  error
                );
              }
            })
            .catch((error) => {
              console.error(
                "[useSSE] ❌ Failed to update preview in history:",
                error
              );
            });
        } else {
          console.warn(
            "[useSSE] ⚠️ Preview snapshot is empty, skipping update"
          );
        }
      } else {
        console.warn("[useSSE] ⚠️ Missing required IDs for preview update:", {
          projectId,

          chatId,
        });
      }
    }
  }, [
    previewUrl,
    previewStatus,
    currentPromptId,
    currentPromptValue,
    addPromptHistoryId,
    setCurrentPromptId,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      sseService.disconnect();
    };
  }, []);

  return {
    startStream,
    sendMessage,
    stopStreaming,
    isConnected: sseService.getIsConnected(),
  };
}
