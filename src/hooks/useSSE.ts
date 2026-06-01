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
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useProjectStore } from "@/stores/project.store";
import { promptsHistoryApi } from "@/lib/api/prompts-history";
import { isValidPreviewTargetUrl } from "@/lib/preview-proxy";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { notifyKey } from "@/lib/notify";

const DEFAULT_MODEL = "gpt";
const DEFAULT_SSE_ENDPOINT = "https://uiapi-alpha.n0.dev/ai/generate";
const isEphemeralSeedProject = (id?: string | null) =>
  typeof id === "string" && id.startsWith("prj_");
const isUuid = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim(),
  );
const normalizeRelativePath = (value: string): string | null => {
  if (!value) return null;
  const normalized = value.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (!normalized) return null;
  if (normalized.startsWith("/") || /^[A-Za-z]:\//.test(normalized)) return null;
  return normalized;
};
const createIdempotencyKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `seed-${crypto.randomUUID()}`
    : `seed-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const isCancelStopMessage = (value: string) =>
  /\b(cancel(?:led|ed)?|stop(?:ped)?|abort(?:ed)?)\b/i.test(value);

const withPreviewRefreshToken = (url: string): string => {
  try {
    const next = new URL(url);
    next.searchParams.set("__n0_preview_refresh", Date.now().toString());
    return next.toString();
  } catch {
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}__n0_preview_refresh=${Date.now()}`;
  }
};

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
    prompt?: string;
  }) => Promise<void>;
  stopStreaming: () => Promise<{ message: string | null }>;
  isConnected: boolean;
} {
  const {
    setIsStreaming,
    setConversationId,
    setProjectId,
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
    isGenerating,
    isStreaming,
    setDesktopContentView,
    setMobileView,
    chatId,
    setChatId,
    clearCurrentPrompt,
    setCurrentPromptValue,
    createNewEditTimelineInstance,
    createNewProgressInstance,
    addQuestion,
    setStreamState,
    setPromptHistory,
    modelFamily,
  } = usePlaygroundStore();
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const setCurrentProjectName = useProjectStore(
    (state) => state.setCurrentProjectName,
  );
  const resolveWorkspaceId = () => {
    const store = useWorkspaceStore.getState();
    return (
      store.currentWorkspaceId ??
      currentWorkspaceId ??
      store.workspaces[0]?.id ??
      null
    );
  };
  const resolveStableChatId = (candidate?: string | null): string => {
    const state = usePlaygroundStore.getState();
    const existing =
      (isUuid(state.chatId) ? state.chatId : null) ??
      (isUuid(state.conversationId) ? state.conversationId : null) ??
      (isUuid(candidate) ? candidate : null);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${Date.now()
            .toString()
            .slice(-12)
            .padStart(12, "0")}`;
    setChatId(created);
    setConversationId(created);
    return created;
  };
  const getSelectedFiles = (): string[] => {
    const { openTabs, activeTab } = useCodeStore.getState();
    const candidates = activeTab ? [activeTab, ...openTabs] : openTabs;
    const unique = new Set<string>();
    for (const candidate of candidates) {
      const normalized = normalizeRelativePath(candidate);
      if (normalized) unique.add(normalized);
    }
    return Array.from(unique);
  };

  // Collect events for debugging or future use
  const collectedEventsRef = useRef<SSEEvent[]>([]);

  // Track baseline timestamp for current prompt - only include data after this timestamp in snapshots
  const currentPromptBaselineRef = useRef<number | null>(null);

  // Track the current prompt value in a ref to ensure it's available when saving snapshots
  // This prevents issues where the store value might be cleared or not updated yet
  const currentPromptValueRef = useRef<string | null>(null);
  const isCancellingRef = useRef(false);
  const cancelFinalizedRef = useRef(false);
  const cancelStreamMessageRef = useRef<string | null>(null);
  const cancelStopWaitersRef = useRef<Array<(message: string | null) => void>>(
    [],
  );
  const streamRunIdRef = useRef(0);

  const resolveCancelStopMessage = useCallback((message: string | null) => {
    if (!isCancellingRef.current || cancelFinalizedRef.current) return;
    cancelFinalizedRef.current = true;
    cancelStreamMessageRef.current = message;
    const waiters = cancelStopWaitersRef.current;
    cancelStopWaitersRef.current = [];
    waiters.forEach((resolve) => resolve(message));
  }, []);

  const clearCancelledBuildUi = useCallback(() => {
    collectedEventsRef.current = [];
    currentPromptBaselineRef.current = null;
    currentPromptValueRef.current = null;
    useCodeStore.getState().clearStreamingState();
    const previewStore = usePreviewStore.getState();
    if (previewStore.status !== "ready") {
      previewStore.setStatus("idle");
      previewStore.setError(null);
    }
    usePlaygroundStore.setState({
      isStreaming: false,
      isGenerating: false,
      isPreviewLoading: false,
      isThinking: false,
      thinkingDuration: null,
      progressInstances: [],
      currentProgressBaseline: null,
      progressMode: null,
      progressSteps: [],
      currentStepId: null,
      progressInitTimestamp: null,
      inlineProgressSteps: [],
      editTimelineInstances: [],
      currentEditTimelineBaseline: null,
      editTimeline: [],
      editTimelineInitTimestamp: null,
      streamState: "completed",
      multiselect: null,
      currentQuestionBatchId: null,
      currentPromptValue: null,
    });
  }, []);

  const clearErroredStreamState = useCallback(() => {
    collectedEventsRef.current = [];
    currentPromptBaselineRef.current = null;
    currentPromptValueRef.current = null;
    useCodeStore.getState().clearStreamingState();
    cancelStopWaitersRef.current.forEach((resolve) => resolve(null));
    cancelStopWaitersRef.current = [];
    isCancellingRef.current = false;
    cancelFinalizedRef.current = false;
    cancelStreamMessageRef.current = null;
    usePlaygroundStore.setState({
      isStreaming: false,
      isGenerating: false,
      isPreviewLoading: false,
      isThinking: false,
      thinkingDuration: null,
      streamState: "completed",
      currentPromptValue: null,
    });
  }, []);

  const toUserFriendlyErrorMessage = useCallback((raw: unknown): string => {
    const fallback = "Build failed. Please fix the code and try again.";
    if (raw === null || raw === undefined) return fallback;

    const normalize = (value: string) =>
      value
        .replace(/\r?\n+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/\\n/g, " ")
        .trim();

    const extractBest = (value: unknown): string | null => {
      if (!value) return null;
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed) return null;
        try {
          const parsed = JSON.parse(trimmed) as Record<string, unknown>;
          return (
            extractBest(parsed.error) ||
            extractBest(parsed.message) ||
            extractBest(parsed.details) ||
            extractBest(parsed.data) ||
            normalize(trimmed)
          );
        } catch {
          console.log(
            "[useSSE] toUserFriendlyErrorMessage: value is a string but not JSON, using raw string",
            { value },
          );
          const concise =
            trimmed.match(
              /Build failure:\s*([^]+?)(?:\{"step"|\"logs\"|$)/i,
            )?.[1] ||
            trimmed.match(
              /vite build failed:\s*([^]+?)(?:\{"step"|\"logs\"|$)/i,
            )?.[1] ||
            trimmed.match(
              /Type error:\s*([^]+?)(?:\{"step"|\"logs\"|$)/i,
            )?.[1] ||
            trimmed;
          return normalize(concise);
        }
      }
      if (typeof value === "object") {
        const obj = value as Record<string, unknown>;
        return (
          extractBest(obj.error) ||
          extractBest(obj.message) ||
          extractBest(obj.details) ||
          extractBest(obj.stderr) ||
          extractBest(obj.stdout) ||
          null
        );
      }
      return String(value);
    };

    const extracted = extractBest(raw);
    if (!extracted) return fallback;
    if (extracted.length > 220) {
      return `${extracted.slice(0, 220).trim()}...`;
    }
    return extracted;
  }, []);

  const reportErrorToChatAndPreview = useCallback(
    ({
      scope,
      message,
      details,
    }: {
      scope: string;
      message: string;
      details?: string;
    }) => {
      addError({ scope, message, details });
      usePreviewStore.getState().setStatus("error");
      usePreviewStore.getState().setError(message);
    },
    [addError],
  );

  const refreshPromptHistory = useCallback(
    async (delayMs = 1500, maxAttempts = 6) => {
      if (!projectId) return;
      if (isEphemeralSeedProject(projectId)) return;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if (attempt > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, delayMs * (attempt + 1)),
          );
        } else {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }

        try {
          const prompts = await promptsHistoryApi.getProjectPrompts(projectId);
          setPromptHistory(prompts || []);
          if ((prompts?.length ?? 0) > 0) {
            return;
          }
        } catch (error) {
          console.error("[useSSE] Failed to refresh prompt history:", error);
          return;
        }
      }
    },
    [projectId, setPromptHistory],
  );

  const handleEvent = useCallback(
    (event: SSEEvent) => {
      console.log("Handling event:", event.event_type, event);
      const projectNameFromEvent = (() => {
        const payload =
          event.payload && typeof event.payload === "object"
            ? (event.payload as Record<string, unknown>)
            : null;
        const rawEvent = event as unknown as { project_name?: unknown };
        if (typeof payload?.project_name === "string") {
          return payload.project_name.trim();
        }
        if (typeof rawEvent.project_name === "string") {
          return rawEvent.project_name.trim();
        }
        return "";
      })();
      const rawEvent = event as unknown as Record<string, unknown>;
      const rawEventType =
        typeof rawEvent.event_type === "string" ? rawEvent.event_type : "";
      if (rawEventType === "generation.context") {
        const payload =
          rawEvent.payload && typeof rawEvent.payload === "object"
            ? (rawEvent.payload as Record<string, unknown>)
            : null;
        const nextProjectId =
          typeof rawEvent.project_id === "string"
            ? rawEvent.project_id
            : typeof payload?.project_id === "string"
              ? payload.project_id
              : null;
        const nextChatId =
          typeof rawEvent.chat_id === "string"
            ? rawEvent.chat_id
            : typeof payload?.chat_id === "string"
              ? payload.chat_id
              : null;
        const nextConversationId =
          typeof rawEvent.conversation_id === "string"
            ? rawEvent.conversation_id
            : typeof payload?.conversation_id === "string"
              ? payload.conversation_id
              : nextChatId;
        if (isUuid(nextProjectId)) {
          setProjectId(nextProjectId);
          useProjectStore
            .getState()
            .setCurrentProjectId(nextProjectId as string);
        }
        if (isUuid(nextChatId)) {
          setChatId(nextChatId);
        }
        if (isUuid(nextConversationId)) {
          setConversationId(nextConversationId);
        }
        return;
      }

      if (isCancellingRef.current) {
        if (event.event_type === "chat.message") {
          const chunkText = String(
            event.payload.chunk ?? event.payload.content ?? "",
          ).trim();
          if (chunkText && isCancelStopMessage(chunkText)) {
            resolveCancelStopMessage(chunkText);
          }
        } else if (
          event.event_type === "stream.complete" ||
          event.event_type === "stream.done" ||
          event.event_type === "stream.failed" ||
          event.event_type === "stream.error"
        ) {
          resolveCancelStopMessage(null);
        }
        return;
      }

      // Collect all events for future POST (except stream lifecycle completion events)
      if (
        event.event_type !== "stream.complete" &&
        event.event_type !== "stream.done"
      ) {
        collectedEventsRef.current.push(event);
      }

      switch (event.event_type) {
        case "project.named": {
          if (projectNameFromEvent) {
            setCurrentProjectName(projectNameFromEvent);
          }
          break;
        }

        case "chat.message": {
          // Append to last assistant message if streaming, otherwise create new
          const chunkText = (event.payload.chunk ??
            event.payload.content) as string;
          if (!chunkText) break;
          const { messages } = usePlaygroundStore.getState();
          const lastMessage = messages[messages.length - 1];
          if (lastMessage?.role === "assistant" && lastMessage.isStreaming) {
            // Append to existing message
            const updatedContent = lastMessage.content + chunkText;
            usePlaygroundStore.getState().updateMessage(lastMessage.id, {
              content: updatedContent,
              events: [
                ...lastMessage.events,
                {
                  type: "text",
                  content: chunkText,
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
              content: chunkText,
              events: [
                {
                  type: "text",
                  content: chunkText,
                  timestamp: Date.now(),
                },
              ],
              timestamp: Date.now(),
              isStreaming: true,
            });
          }
          break;
        }

        case "thinking.start":
          setThinking(true);
          break;

        case "thinking.end":
          // Close the latest thinking block and preserve it in timeline.
          setThinking(false, event.payload.duration_ms as number);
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
            (inst) => inst.baselineTimestamp === baseline,
          );

          if (currentInstance) {
            const hasInCurrent = currentInstance.steps.some(
              (s) => s.id === stepId,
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
                  instance.baselineTimestamp,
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
              `[useSSE] progress.update: step ${stepId} not found in any progress instance`,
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
              editBaseline,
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

          const editBaseline = currentPromptBaselineRef.current;
          if (!editBaseline) {
            console.error("[useSSE] edit.start: baseline not set!");
            break;
          }

          // Check if there's an existing "start" entry for this path
          const editStoreState = usePlaygroundStore.getState();
          const instance = editStoreState.editTimelineInstances.find(
            (inst) => inst.baselineTimestamp === editBaseline,
          );
          const existingEntry = instance?.entries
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
            // Update the entry inside the correct instance baseline
            usePlaygroundStore.setState((state) => {
              const updatedInstances = state.editTimelineInstances.map(
                (inst) => {
                  if (inst.baselineTimestamp !== editBaseline) return inst;
                  return {
                    ...inst,
                    entries: inst.entries.map((e) =>
                      e.id === existingEntry.id
                        ? {
                            ...existingEntry,
                            content: updatedContent,
                            timestamp: Date.now(),
                          }
                        : e,
                    ),
                  };
                },
              );

              return {
                editTimelineInstances: updatedInstances,
                currentEditTimelineBaseline: editBaseline,
                editTimeline: updatedInstances.flatMap((inst) => inst.entries),
              };
            });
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
            addEditEntry(newEntry, editBaseline);

            // Verify entry was added
            setTimeout(() => {
              const verifyState = usePlaygroundStore.getState();
              const addedEntry =
                verifyState?.editTimeline?.find((e) => e.id === newEntry.id) ??
                verifyState?.editTimelineInstances
                  ?.find((inst) => inst.baselineTimestamp === editBaseline)
                  ?.entries?.find((e) => e.id === newEntry.id);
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
          const totalLineCount = (() => {
            const raw = (event.payload as { total_line?: unknown }).total_line;
            if (typeof raw === "number" && Number.isFinite(raw)) {
              return Math.max(0, Math.floor(raw));
            }
            if (typeof raw === "string" && raw.trim().length > 0) {
              const parsed = Number(raw);
              if (Number.isFinite(parsed)) {
                return Math.max(0, Math.floor(parsed));
              }
            }
            return undefined;
          })();

          console.log("edit.end event:", {
            path: endPath,
            duration_ms,
            total_line: totalLineCount,
          });

          // TEMPORARY: Add delay for testing TypingCode functionality
          // TODO: Remove this delay after testing
          const TEST_DELAY_MS = 2500; // 15 seconds delay for testing

          setTimeout(() => {
            // Get current state to check for start entries
            const endStoreState = usePlaygroundStore.getState();
            const startEntries = endStoreState.editTimeline.filter(
              (e) => e.path === endPath && e.type === "start",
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
              },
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
                lineCount: totalLineCount,
              };
              // Find and update the instance for this baseline
              usePlaygroundStore.setState((state) => {
                const instance = state.editTimelineInstances.find(
                  (inst) => inst.baselineTimestamp === baseline,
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
                        : inst, // Keep old instances untouched
                  );
                  // Legacy support - only update if this is the current baseline
                  const allEntries = updatedInstances.flatMap(
                    (inst) => inst.entries,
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
                  (e) => !(e.path === endPath && e.type === "start"),
                );
                const newEntry = {
                  id: `edit_end_${Date.now()}_${Math.random()
                    .toString(36)
                    .substr(2, 9)}`,
                  type: "end" as const,
                  path: endPath,
                  timestamp: Date.now(),
                  duration_ms: duration_ms,
                  lineCount: totalLineCount,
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
              securityBaseline,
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
          const runtimeErrorPayload = event.payload as {
            scope?: string;
            message?: unknown;
            details?: unknown;
          };
          reportErrorToChatAndPreview({
            scope: (runtimeErrorPayload.scope as string) || "runtime",
            message: toUserFriendlyErrorMessage(
              runtimeErrorPayload.message ?? runtimeErrorPayload.details,
            ),
          });
          break;

        case "fs.create": {
          const path = event.payload.path as string;
          const kind = event.payload.kind as "folder" | "file";
          useCodeStore.getState().handleFSCreate(path, kind);
          console.log("FS create:", path, kind);
          break;
        }

        case "fs.write":
        case "fs.patch": {
          const path = event.payload.path as string;
          const content = event.payload.content as string;
          const language = (event.payload.language as string) || undefined;

          // Handle incremental writes with typing effect
          const codeStore = useCodeStore.getState();
          codeStore.handleFSWrite(path, content, language);
          // Keep only the actively written file open.
          codeStore.openOnlyFile(path);

          console.log(
            `${event.event_type}:`,
            path,
            `(${content.length} chars)`,
          );
          break;
        }

        case "fs.delete": {
          const path = event.payload.path as string;
          useCodeStore.getState().handleFSDelete(path);
          console.log("FS delete:", path);
          break;
        }

        case "chat.operation": {
          const operation = (event.payload as { operation?: any }).operation;
          if (!operation?.type || !operation?.file) break;

          const path = operation.file as string;
          const content = (operation.new_text ?? "") as string;

          if (
            operation.type === "create_file" ||
            operation.type === "modify_file"
          ) {
            const language = /\.(tsx?|jsx?)$/i.test(path)
              ? "typescript"
              : /\.(css|scss)$/i.test(path)
                ? "css"
                : /\.json$/i.test(path)
                  ? "json"
                  : "text";
            const codeStore = useCodeStore.getState();
            codeStore.handleFSWrite(path, content, language, true);
            codeStore.openOnlyFile(path);
          } else if (operation.type === "delete_file") {
            useCodeStore.getState().handleFSDelete(path);
          }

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
          const buildErrorPayload = event.payload as {
            message?: unknown;
            details?: unknown;
          };
          reportErrorToChatAndPreview({
            scope: "build",
            message: toUserFriendlyErrorMessage(
              buildErrorPayload.message ?? buildErrorPayload.details,
            ),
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

        case "stream.complete":
        case "stream.done": {
          const streamEvent = event as SSEEvent & {
            deployed_url?: string;
            deployment?: {
              url?: string;
              status?: string;
              error?: string | null;
            };
          };
          const finishReason = (event.payload as { finish_reason?: string })
            ?.finish_reason;
          const isFailed = finishReason === "unknown";
          const deployedUrl =
            streamEvent.deployed_url || streamEvent.deployment?.url || null;
          console.log("[useSSE] stream complete/done event received", {
            finishReason,
            isFailed,
            deployedUrl,
          });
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

          // Some backends close the stream immediately after emitting
          // `stream.await_input` (we get `await_input` and `stream.complete`
          // back-to-back). If there are still unanswered questions in the
          // store, downgrading to "completed" here would disable the Submit
          // button in `QuestionCarouselCard` even though the user hasn't
          // submitted yet. Only flip to "completed" when nothing is pending.
          const pendingQuestionsAtComplete = (() => {
            if (isFailed) return false;
            const {
              questions: pendingQuestions,
              submittedQuestionIds: submittedIds,
            } = usePlaygroundStore.getState();
            return pendingQuestions.some((q) => !submittedIds[q.q_id]);
          })();
          if (pendingQuestionsAtComplete) {
            setStreamState("awaiting_question");
          } else {
            setStreamState("completed");
          }

          if (isFailed) {
            reportErrorToChatAndPreview({
              scope: "runtime",
              message: "Stream ended with an error",
            });
            setCurrentPromptValue(null);
            collectedEventsRef.current = [];
          } else {
            if (projectNameFromEvent) {
              setCurrentProjectName(projectNameFromEvent);
            }
            const deploymentError = streamEvent.deployment?.error;
            if (deploymentError && String(deploymentError).trim()) {
              reportErrorToChatAndPreview({
                scope: "build",
                message: String(deploymentError),
              });
            }

            if (deployedUrl && !isValidPreviewTargetUrl(deployedUrl)) {
              reportErrorToChatAndPreview({
                scope: "build",
                message:
                  "Preview URL from the server was invalid; check build output.",
              });
              console.warn(
                "[useSSE] Ignoring non-HTTP deployed_url:",
                deployedUrl,
              );
            } else if (deployedUrl) {
              const previewBeforeUpdate = usePreviewStore.getState();
              const hadReadyPreview =
                previewBeforeUpdate.status === "ready" &&
                Boolean(
                  previewBeforeUpdate.rawPreviewUrl ||
                    previewBeforeUpdate.previewUrl,
                );

              // Always force iframe refresh even if domain/path are identical.
              // Backend often reuses the same deployed URL while content changes.
              const refreshedPreviewUrl = withPreviewRefreshToken(deployedUrl);
              const latestStoreProjectId = usePlaygroundStore.getState().projectId;
              const eventProjectId =
                typeof (event.payload as { project_id?: unknown })?.project_id ===
                "string"
                  ? ((event.payload as { project_id?: string }).project_id ?? null)
                  : null;
              const resolvedPreviewProjectId = isUuid(latestStoreProjectId)
                ? latestStoreProjectId
                : isUuid(eventProjectId)
                  ? eventProjectId
                  : isUuid(projectId)
                    ? projectId
                    : null;

              if (resolvedPreviewProjectId) {
                usePreviewStore
                  .getState()
                  .setPreviewForProject(
                    resolvedPreviewProjectId,
                    refreshedPreviewUrl,
                    deployedUrl,
                  );
              } else {
                usePreviewStore.getState().setRawPreviewUrl(deployedUrl);
                usePreviewStore.getState().setPreviewUrl(refreshedPreviewUrl);
              }
              usePreviewStore.getState().setStatus("ready");
              usePreviewStore.getState().setError(null);
              setPreviewUrl(refreshedPreviewUrl);

              if (hadReadyPreview) {
                notifyKey("playground.preview.updated.success");
              }
            } else {
              console.warn(
                "[useSSE] stream.complete received without deployed_url/deployment.url",
              );
            }

            const {
              desktopContentView: currentDesktopView,
              mobileView: currentMobileView,
            } = usePlaygroundStore.getState();

            if (deployedUrl) {
              // Any fresh deployed URL should bring user back to preview and
              // default to browser (desktop) frame first.
              if (currentDesktopView !== "preview") {
                setDesktopContentView("preview");
              }
              usePlaygroundStore.getState().setDeviceView("desktop");
              // Mobile should default to chat on route entry; preview auto-switch
              // during active generation is handled in PlaygroundContentArea.
            }

            collectedEventsRef.current = [];
            setCurrentPromptValue(null);
            // refreshPromptHistory(1500, 6);

            useCodeStore.getState().establishEditorSaveBaseline();
          }
          if (typeof window !== "undefined") {
            const seedDebug = (window as any).__N0_SEED_DEBUG as
              | { projectId?: string }
              | undefined;
            if (seedDebug?.projectId === projectId) {
              delete (window as any).__N0_SEED_DEBUG;
              console.info("[N0 Seed Debug] Seed flow trace ended", {
                projectId,
              });
            }
          }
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
          reportErrorToChatAndPreview({
            scope: "runtime",
            message: "Stream failed",
          });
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
          reportErrorToChatAndPreview({
            scope: "runtime",
            message: toUserFriendlyErrorMessage(
              (event.payload as { message?: unknown; details?: unknown })
                .message ||
                (event.payload as { details?: unknown }).details ||
                "Stream error",
            ),
          });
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
      reportErrorToChatAndPreview,
      setIsStreaming,
      setIsGenerating,
      setDesktopContentView,
      setMobileView,
      refreshPromptHistory,
      toUserFriendlyErrorMessage,
    ],
  );

  const startStream = useCallback(
    async (prompt: string) => {
      try {
        console.log("[useSSE] ≡ƒÜÇ Starting new stream for prompt:", prompt);

        const runId = ++streamRunIdRef.current;

        // Reset collected events for new stream
        collectedEventsRef.current = [];
        // Clear streaming state to ensure files from history don't interfere with new stream typing animation
        useCodeStore.getState().clearStreamingState();
        useCodeStore.getState().clearEditorSaveBaseline();

        // Track prompt in ref only. Store `currentPromptValue` is reserved for
        // pending bootstrap prompts set before navigating to /project (HeroSection).
        // Writing it here would re-trigger ProjectPage auto-start and duplicate chat messages.
        currentPromptValueRef.current = prompt;
        // Clear current prompt ID for new stream
        clearCurrentPrompt();

        // Set baseline timestamp for this prompt - snapshots will only include data after this
        currentPromptBaselineRef.current = Date.now();
        console.log(
          "[useSSE] ≡ƒôì Baseline timestamp set:",
          currentPromptBaselineRef.current,
        );

        // Create new instances for edit timeline and progress for this prompt
        // Old instances remain visible, new ones are created for the new prompt
        const baseline = currentPromptBaselineRef.current;
        if (baseline) {
          createNewEditTimelineInstance(baseline);
          createNewProgressInstance(baseline);
          console.log(
            `[useSSE] Γ£à Created new edit timeline and progress instances for prompt (baseline: ${baseline})`,
          );
        }

        // Don't clear preview URL - keep old preview visible in iframe until new one is ready
        // Only clear the preview snapshot tracking so new preview gets associated with new prompt
        // The preview panel will continue showing the old preview without rerendering
        console.log();
        setIsGenerating(true);
        setIsStreaming(true);

        // Get conversation ID or generate one
        const convId = resolveStableChatId(chatId || conversationId);
        setConversationId(convId);
        if (!chatId) setChatId(convId);

        // Single endpoint for stream + follow-up answer flows
        const sseEndpoint =
          (process.env.NEXT_PUBLIC_SSE_ENDPOINT ?? "").trim() ||
          DEFAULT_SSE_ENDPOINT;

        const seedFlow = isEphemeralSeedProject(projectId);
        const selectedFiles = getSelectedFiles();
        const resolvedWorkspaceId = resolveWorkspaceId();
        const effectiveWorkspaceId = isUuid(resolvedWorkspaceId)
          ? resolvedWorkspaceId
          : undefined;
        const effectiveProjectId = isUuid(projectId) ? projectId : undefined;
        if (!seedFlow && (!effectiveProjectId || !effectiveWorkspaceId)) {
          addError({
            scope: "runtime",
            message: "Missing project/workspace context for generation request.",
          });
          setIsStreaming(false);
          setIsGenerating(false);
          return;
        }
        const requestPayload = seedFlow
          ? {
              project_id: projectId,
              workspace_id: effectiveWorkspaceId,
              chat_id: convId,
              prompt,
              user_input: prompt,
              model_family: modelFamily,
              model_name: modelFamily,
              stream: true,
              edit_type: "prompt",
              is_seed_prompt: true,
              ...(selectedFiles.length > 0 ? { selected_files: selectedFiles } : {}),
            }
          : {
              project_id: effectiveProjectId,
              workspace_id: effectiveWorkspaceId,
              chat_id: convId,
              prompt,
              user_input: prompt,
              model_family: modelFamily,
              model_name: modelFamily,
              stream: true,
              edit_type: "chat",
              ...(selectedFiles.length > 0 ? { selected_files: selectedFiles } : {}),
            };
        console.debug("[useSSE] /ai/generate payload summary", {
          request_type: "generation",
          chat_id: convId,
          has_selected_files: selectedFiles.length > 0,
          selected_file_count: selectedFiles.length,
        });
        const requestHeaders = {
          "x-idempotency-key": createIdempotencyKey(),
          ...(sessionBoundary.auth.getAccessToken()
            ? {
                Authorization: `Bearer ${sessionBoundary.auth.getAccessToken()}`,
              }
            : {}),
        };

        sseService.connect(
          sseEndpoint,
          {
            onEvent: handleEvent,
            onError: (error) => {
              if (streamRunIdRef.current !== runId) return;
              console.error("SSE error:", error);
              if (isCancellingRef.current) {
                resolveCancelStopMessage(null);
                return;
              }
              clearErroredStreamState();
              reportErrorToChatAndPreview({
                scope: "runtime",
                message: "Connection error",
                details: error.message,
              });
            },
            onComplete: () => {
              if (streamRunIdRef.current !== runId) return;
              setIsStreaming(false);
              setIsGenerating(false);
            },
            onOpen: () => {
              if (streamRunIdRef.current !== runId) return;
              console.log("SSE connection opened");
              setIsGenerating(true);
              setIsStreaming(true);
            },
            onClose: () => {
              if (streamRunIdRef.current !== runId) return;
              console.log("SSE connection closed");
              setIsStreaming(false);
              setIsGenerating(false);
            },
          },
          projectId,
          convId,
          prompt,
          requestPayload as unknown as Record<string, unknown>,
          requestHeaders,
        );
        if (streamRunIdRef.current === runId) {
          setIsGenerating(true);
          setIsStreaming(true);
        }
      } catch (error) {
        console.error("Failed to start stream:", error);
        clearErroredStreamState();
        reportErrorToChatAndPreview({
          scope: "runtime",
          message: "Failed to start stream",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
    [
      projectId,
      conversationId,
      modelFamily,
      currentWorkspaceId,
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
      reportErrorToChatAndPreview,
      clearCurrentPrompt,
      setCurrentPromptValue,
      clearErroredStreamState,
      resolveCancelStopMessage,
    ],
  );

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
      prompt?: string;
    }) => {
      try {
        console.log("[useSSE] 🚀 Starting follow-up stream", {
          responses: input.responses.length,
        });

        const runId = ++streamRunIdRef.current;

        // Reset flags for new stream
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

        const convId = resolveStableChatId(conversationId || input.chat_id);
        setConversationId(convId);

        const streamUrl =
          process.env.NEXT_PUBLIC_SSE_ENDPOINT || DEFAULT_SSE_ENDPOINT;

        const resolvedWorkspaceId = resolveWorkspaceId();
        const storeState = usePlaygroundStore.getState();
        const fallbackPrompt =
          input.prompt ??
          currentPromptValueRef.current ??
          storeState.currentPromptValue ??
          "";
        const seedProjectId =
          typeof storeState.projectId === "string" &&
          isEphemeralSeedProject(storeState.projectId)
            ? storeState.projectId
            : typeof input.project_id === "string" &&
                isEphemeralSeedProject(input.project_id)
              ? input.project_id
              : undefined;
        const effectiveProjectId = isUuid(storeState.projectId)
          ? (storeState.projectId as string)
          : isUuid(input.project_id)
            ? input.project_id
            : seedProjectId;
        const effectiveWorkspaceId = isUuid(resolvedWorkspaceId)
          ? resolvedWorkspaceId
          : undefined;
        const effectiveChatId = resolveStableChatId(
          isUuid(storeState.chatId)
            ? (storeState.chatId as string)
            : isUuid(storeState.conversationId)
              ? (storeState.conversationId as string)
              : isUuid(input.chat_id)
                ? input.chat_id
                : convId,
        );
        console.debug("[useSSE] clarification context", {
          inputProjectId: input.project_id,
          storeProjectId: storeState.projectId,
          effectiveProjectId,
          inputChatId: input.chat_id,
          storeChatId: storeState.chatId,
          storeConversationId: storeState.conversationId,
          effectiveChatId,
          resolvedWorkspaceId,
          effectiveWorkspaceId,
          streamState: storeState.streamState,
          questionCount: storeState.questions.length,
        });
        if (!effectiveProjectId || !effectiveWorkspaceId) {
          console.error("[useSSE] clarification blocked: missing context", {
            missingProjectId: !effectiveProjectId,
            missingWorkspaceId: !effectiveWorkspaceId,
            inputProjectId: input.project_id,
            storeProjectId: storeState.projectId,
            resolvedWorkspaceId,
            currentWorkspaceId,
          });
          addError({
            scope: "runtime",
            message: "Missing project/workspace context for clarification request.",
          });
          setIsStreaming(false);
          setIsGenerating(false);
          return;
        }
        const normalizedResponses = input.responses.map((response) => {
          const responseRecord = response as Record<string, unknown>;
          const {
            project_id: _projectId,
            chat_id: _chatId,
            ...rest
          } = responseRecord;
          return {
            ...rest,
            ...(effectiveProjectId ? { project_id: effectiveProjectId } : {}),
            ...(effectiveChatId ? { chat_id: effectiveChatId } : {}),
          };
        });
        const bodyOverride = {
          ...input,
          responses: normalizedResponses,
          prompt: fallbackPrompt,
          user_input: fallbackPrompt,
          model_family: modelFamily,
          model_name: modelFamily,
          stream: true,
          edit_type: "chat",
          workspace_id: effectiveWorkspaceId,
          project_id: effectiveProjectId,
          chat_id: effectiveChatId,
        } as const;
        console.debug("[useSSE] /ai/generate payload summary", {
          request_type: "clarification_answer",
          chat_id: effectiveChatId,
          has_selected_files: false,
          selected_file_count: 0,
        });
        const requestHeaders = {
          "x-idempotency-key": createIdempotencyKey(),
          ...(sessionBoundary.auth.getAccessToken()
            ? {
                Authorization: `Bearer ${sessionBoundary.auth.getAccessToken()}`,
              }
            : {}),
        };

        sseService.connect(
          streamUrl,
          {
            onEvent: handleEvent,
            onError: (error) => {
              if (streamRunIdRef.current !== runId) return;
              console.error("SSE error:", error);
              if (isCancellingRef.current) {
                resolveCancelStopMessage(null);
                return;
              }
              clearErroredStreamState();
              reportErrorToChatAndPreview({
                scope: "runtime",
                message: "Connection error",
                details: error.message,
              });
            },
            onComplete: () => {
              if (streamRunIdRef.current !== runId) return;
              setIsStreaming(false);
              setIsGenerating(false);
            },
            onOpen: () => {
              if (streamRunIdRef.current !== runId) return;
              console.log("SSE follow-up connection opened");
              setIsGenerating(true);
              setIsStreaming(true);
            },
            onClose: () => {
              if (streamRunIdRef.current !== runId) return;
              console.log("SSE follow-up connection closed");
              setIsStreaming(false);
              setIsGenerating(false);
            },
          },
          projectId,
          convId,
          undefined,
          bodyOverride as unknown as Record<string, unknown>,
          requestHeaders,
        );
        if (streamRunIdRef.current === runId) {
          setIsGenerating(true);
          setIsStreaming(true);
        }
      } catch (error) {
        console.error("Failed to start follow-up stream:", error);
        clearErroredStreamState();
        reportErrorToChatAndPreview({
          scope: "runtime",
          message: "Failed to start follow-up stream",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
    [
      projectId,
      conversationId,
      modelFamily,
      currentWorkspaceId,
      setConversationId,
      setIsGenerating,
      setIsStreaming,
      setStreamState,
      addError,
      reportErrorToChatAndPreview,
      handleEvent,
      createNewEditTimelineInstance,
      createNewProgressInstance,
      setProjectId,
      resolveCancelStopMessage,
      clearErroredStreamState,
    ],
  );

  const stopStreaming = useCallback(async (): Promise<{ message: string | null }> => {
    let cancelMessage: string | null = null;
    let shouldFinalizeCancel = false;
    try {
      const storeState = usePlaygroundStore.getState();
      const busy = storeState.isStreaming || storeState.isGenerating;

      if (!busy && !isStreaming && !isGenerating) {
        console.warn("[useSSE] Nothing to cancel");
        return { message: null };
      }

      console.log("[useSSE] Cancelling build...");
      streamRunIdRef.current += 1;
      isCancellingRef.current = true;
      cancelFinalizedRef.current = false;
      cancelStreamMessageRef.current = null;
      shouldFinalizeCancel = true;
      clearCancelledBuildUi();

      const convId =
        storeState.chatId ||
        storeState.conversationId ||
        chatId ||
        conversationId;
      const sseEndpoint =
        (process.env.NEXT_PUBLIC_SSE_ENDPOINT ?? "").trim() ||
        DEFAULT_SSE_ENDPOINT;
      const resolvedWorkspaceId = resolveWorkspaceId();
      const cancelPayload = {
        project_id : storeState.projectId || projectId,
        chat_id: convId,
        workspace_id: resolvedWorkspaceId ?? undefined,
        type: "cancel",
        stream: false,
      };

      console.log("[useSSE] Cancel payload:", cancelPayload);

      const response = await fetch(sseEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionBoundary.auth.getAccessToken()
            ? {
                Authorization: `Bearer ${sessionBoundary.auth.getAccessToken()}`,
              }
            : {}),
        },
        body: JSON.stringify(cancelPayload),
      });
      try {
        const payload = (await response.json()) as {
          message?: string;
          msg?: string;
          payload?: { message?: string };
          data?: { message?: string; msg?: string };
        };
        cancelMessage =
          payload.payload?.message ??
          payload.data?.message ??
          payload.data?.msg ??
          payload.msg ??
          payload.message ??
          null;
      } catch {
        cancelMessage = null;
      }

      console.log("[useSSE] Cancel request sent");
    } catch (error) {
      console.error("[useSSE] Cancel failed:", error);
    } finally {
      if (shouldFinalizeCancel) {
        const streamStopMessage = await new Promise<string | null>((resolve) => {
          if (cancelFinalizedRef.current) {
            resolve(cancelStreamMessageRef.current);
            return;
          }

          let timeoutId: number;
          const done = (message: string | null) => {
            window.clearTimeout(timeoutId);
            resolve(message);
          };

          timeoutId = window.setTimeout(() => {
            cancelStopWaitersRef.current =
              cancelStopWaitersRef.current.filter((waiter) => waiter !== done);
            resolve(null);
          }, 800);

          cancelStopWaitersRef.current.push(done);
        });
        cancelMessage = streamStopMessage ?? cancelMessage;
        sseService.disconnect();
        isCancellingRef.current = false;
        cancelFinalizedRef.current = false;
        cancelStreamMessageRef.current = null;
        cancelStopWaitersRef.current = [];
        clearCancelledBuildUi();
      }
    }
    return { message: cancelMessage };
  }, [
    chatId,
    conversationId,
    currentWorkspaceId,
    projectId,
    isStreaming,
    isGenerating,
    setIsStreaming,
    setIsGenerating,
    setStreamState,
    clearCancelledBuildUi,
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
