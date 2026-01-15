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

export function useSSE(projectId: string): {
  startStream: (prompt: string) => Promise<void>;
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
  } = usePlaygroundStore();

  // Track if we've already switched to code mode for this stream
  const hasSwitchedToCodeRef = useRef(false);

  // Collect events for future POST to backend (on stream.complete)
  const collectedEventsRef = useRef<SSEEvent[]>([]);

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
            setInlineProgress(steps);
          } else {
            setProgress(mode, steps);
          }
          break;

        case "progress.update": {
          const stepId = event.payload.step_id as string;
          const status = event.payload.status as ProgressStepStatus;
          // Get fresh values from store to check which progress contains this step
          const progressStore = usePlaygroundStore.getState();
          const hasInModal = progressStore.progressSteps.some(
            (s) => s.id === stepId
          );
          const hasInInline = progressStore.inlineProgressSteps.some(
            (s) => s.id === stepId
          );

          console.log("progress.update:", {
            stepId,
            status,
            hasInModal,
            hasInInline,
          });
          console.log("Modal steps:", progressStore.progressSteps);
          console.log("Inline steps:", progressStore.inlineProgressSteps);

          // Update the progress that contains this step_id
          if (hasInModal) {
            console.log("Updating modal progress step:", stepId, status);
            updateProgressStep(stepId, status);
          }
          if (hasInInline) {
            console.log("Updating inline progress step:", stepId, status);
            updateInlineProgressStep(stepId, status);
          }
          if (!hasInModal && !hasInInline) {
            console.warn(
              "progress.update: step_id not found in any progress",
              stepId
            );
          }
          break;
        }

        case "progress.transition":
          const transitionMode = event.payload.mode as "modal" | "inline";
          console.log("progress.transition:", transitionMode);
          // Use transitionProgress method from store
          usePlaygroundStore.getState().transitionProgress(transitionMode);
          break;

        case "edit.read":
          addEditEntry({
            id: `edit_read_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            type: "read",
            path: event.payload.path as string,
            timestamp: Date.now(),
          });
          break;

        case "edit.start": {
          // edit.start may be emitted multiple times with content chunks
          // Find existing edit.start entry for this path or create new one
          const editPath = event.payload.path as string;
          const editContent =
            (event.payload as { content?: string }).content || "";

          // Check if there's an existing "start" entry for this path
          const editStoreState = usePlaygroundStore.getState();
          const existingEntry = editStoreState.editTimeline
            .filter((e) => e.path === editPath && e.type === "start")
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
              const addedEntry = verifyState.editTimeline.find(
                (e) => e.id === newEntry.id
              );
              console.log("edit.start: Verified entry in store:", {
                entryId: newEntry.id,
                found: !!addedEntry,
                entryType: addedEntry?.type,
                entryPath: addedEntry?.path,
                hasContent: !!addedEntry?.content,
                contentLength: addedEntry?.content?.length || 0,
                totalTimelineLength: verifyState.editTimeline.length,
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
              const updated = filtered.concat(newEntry);

              console.log("edit.end: Timeline updated after delay:", {
                removedStartEntries: startEntries.length,
                addedEndEntry: true,
                newTimelineLength: updated.length,
                timelineTypes: updated.map((e) => e.type),
              });

              return { editTimeline: updated };
            });
          }, TEST_DELAY_MS);

          break;
        }

        case "edit.security_check":
          addEditEntry({
            id: `edit_security_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            type: "security_check",
            path: event.payload.path as string,
            timestamp: Date.now(),
            status: (event.payload as { status: "passed" | "failed" }).status,
          });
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

        case "preview.ready":
          setPreviewUrl(event.payload.url as string);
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
            content: `[${logLevel}] ${logMessage}`,
            events: [
              {
                type: "text",
                content: `[${logLevel}] ${logMessage}`,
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

          // Snapshot everything for future POST to backend
          const {
            projectId: currentProjectId,
            conversationId: currentConversationId,
          } = usePlaygroundStore.getState();
          const filesystemSnapshot = useCodeStore
            .getState()
            .getFilesystemSnapshot();
          const { previewUrl: currentPreviewUrl } = usePreviewStore.getState();

          // Convert Map to Record for JSON serialization
          const filesystemSnapshotRecord: Record<string, string> = {};
          for (const [path, content] of filesystemSnapshot.entries()) {
            filesystemSnapshotRecord[path] = content;
          }

          // Prepare data structure for future POST (not implementing POST yet)
          const snapshotData = {
            project_id: currentProjectId,
            prompt_id: currentConversationId,
            input_prompt: "", // TODO: Store input prompt when stream starts
            output: {
              events: collectedEventsRef.current,
              filesystem_snapshot: filesystemSnapshotRecord,
              preview_url: currentPreviewUrl || null,
            },
          };

          console.log("[useSSE] Stream complete, snapshot prepared:", {
            eventsCount: collectedEventsRef.current.length,
            filesCount: filesystemSnapshot.size,
            previewUrl: currentPreviewUrl,
            // Don't log full snapshot to avoid console spam
          });

          // TODO: POST snapshotData to backend (Supabase) when ready
          // await postStreamSnapshot(snapshotData);

          // Reset collected events for next stream
          collectedEventsRef.current = [];
          break;
        }

        case "stream.await_input":
          // Stream is waiting for user input (suggestion or multiselect)
          // Re-enable input but keep stream alive
          setIsGenerating(false);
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
        // Reset the code mode switch flag for new stream
        hasSwitchedToCodeRef.current = false;
        // Reset collected events for new stream
        collectedEventsRef.current = [];

        // Clear preview URL and reset preview state for new stream
        // New code will be generated, so old preview URL is invalid
        const { reset: resetPreview } = usePreviewStore.getState();
        resetPreview();
        console.log(
          "[useSSE] New stream started - cleared preview URL and reset preview state"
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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      sseService.disconnect();
    };
  }, []);

  return {
    startStream,
    stopStreaming,
    isConnected: sseService.getIsConnected(),
  };
}
