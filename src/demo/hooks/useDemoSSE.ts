/**
 * useDemoSSE Hook - Demo-specific SSE handler for ChatGPT streaming
 *
 * This hook provides a Lovable-like streaming experience:
 * - Shows thinking animation as LLM reasons
 * - Creates files one by one with content streaming
 * - Displays real-time progress in ChatPanel
 * - Handles follow-up suggestions
 */

"use client";

import { useCallback, useRef } from "react";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useDemoStore, GeneratedFile } from "../store/demo-store";
import {
  streamChatCompletion,
  getApiKey,
  ChatGPTStreamCallbacks,
} from "../api/chatgpt-client";
import { streamGeminiCompletion } from "../api/gemini-client";
import {
  parseCompleteResponse,
  isStreamingFormat,
} from "../utils/streaming-parser";
import { mergeWithBaseTemplate } from "../utils/file-parser";
import { clearWebContainerFiles } from "../components/WebContainerPreview";

/**
 * Clean code content by removing artifacts and normalizing
 * - Removes any leftover markers or artifacts from streaming
 * - Normalizes line endings
 * - Removes trailing whitespace from lines
 * - Ensures proper final newline
 */
function cleanCodeContent(content: string): string {
  if (!content) return "";

  let cleaned = content;

  // Remove any leftover streaming markers or artifacts
  cleaned = cleaned
    .replace(/\[\[THINKING\]\]/g, "")
    .replace(/\[\[FILE:[^\]]+\]\]/g, "")
    .replace(/\[\[MESSAGE\]\]/g, "")
    .replace(/\[\[FOLLOWUP\]\]/g, "")
    .replace(/\[\[END\]\]/g, "");

  // Normalize line endings (ensure \n)
  cleaned = cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // Remove trailing whitespace from each line
  cleaned = cleaned
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n");

  // Remove multiple consecutive empty lines (max 2)
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

  // Ensure file ends with a single newline (if not empty)
  if (cleaned && !cleaned.endsWith("\n")) {
    cleaned += "\n";
  }

  return cleaned.trimEnd() + (cleaned.trimEnd() ? "\n" : "");
}

export interface UseDemoSSEReturn {
  startDemoStream: (prompt: string) => Promise<void>;
  stopDemoStream: () => void;
  isDemoMode: boolean;
}

/**
 * Hook for handling demo LLM code generation with real-time streaming events
 */
export function useDemoSSE(): UseDemoSSEReturn {
  const {
    setIsStreaming,
    setIsGenerating,
    addMessage,
    updateMessage,
    setMessages,
    setThinking,
    addSuggestion,
    clearSuggestions,
    addEditEntry,
    clearEditTimeline,
    setDesktopContentView,
    setPreviewUrl: setPlaygroundPreviewUrl,
    clearErrors,
    setProgress,
  } = usePlaygroundStore();

  const {
    isDemoMode,
    setPhase,
    setFiles,
    addFile,
    updateFile,
    clearFiles,
    addProgressStep,
    updateProgressStep,
    clearProgressSteps,
    setError,
    appendStreamingContent,
    clearStreamingContent,
    resetDemo,
    setPreviewUrl: setDemoPreviewUrl,
    // Streaming state
    setCurrentThinking,
    appendThinking,
    clearThinking,
    setStreamingFile,
    appendToStreamingFile,
    completeStreamingFile,
    clearStreamingEvents,
    setFollowUpSuggestions,
    clearFollowUpSuggestions,
    appendStreamingMessage,
    clearStreamingMessage,
    addToFileCreationOrder,
    clearFileCreationOrder,
    setActiveFilePath,
  } = useDemoStore();

  // Track current streaming state for abort
  const abortControllerRef = useRef<AbortController | null>(null);
  const statusMessageIdRef = useRef<string>("");

  /**
   * Start the demo streaming flow with real-time events
   */
  const startDemoStream = useCallback(
    async (prompt: string) => {
      // Reset state for new generation
      resetDemo();
      useDemoStore.getState().setDemoMode(true);

      // Clear demo store state
      clearProgressSteps();
      clearFiles();
      clearStreamingContent();
      clearThinking();
      clearStreamingEvents();
      clearFollowUpSuggestions();
      clearStreamingMessage();
      clearFileCreationOrder();
      setError(null);

      // Clear playground store state for fresh start
      setMessages([]); // Clear chat messages
      clearEditTimeline();
      clearSuggestions();
      clearErrors();
      setProgress(null, []); // Clear progress state
      setPlaygroundPreviewUrl(null); // Clear playground preview URL
      setDemoPreviewUrl(null); // Clear demo preview URL

      // Clear WebContainer filesystem
      try {
        await clearWebContainerFiles();
        console.log("[Demo] Cleared WebContainer filesystem");
      } catch (error) {
        console.warn("[Demo] Failed to clear WebContainer filesystem:", error);
      }

      console.log("[Demo] Cleared all store state for new generation");

      // Create abort controller
      abortControllerRef.current = new AbortController();

      // Mark as generating
      setIsGenerating(true);
      setIsStreaming(true);
      setThinking(true);

      // Add user message to chat
      addMessage({
        id: `msg_user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        role: "user",
        content: prompt,
        events: [
          {
            type: "text",
            content: prompt,
            timestamp: Date.now(),
          },
        ],
        timestamp: Date.now(),
      });

      // Set phase to generating and switch to preview view
      setPhase("generating");
      setDesktopContentView("preview"); // Default to preview to show building modal

      // Create assistant message for streaming updates (no initial connecting message)

      const statusMessageId = `msg_status_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`;
      statusMessageIdRef.current = statusMessageId;

      // Get LLM selection from store
      const { llmSelection } = useDemoStore.getState();
      const { provider, model } = llmSelection;

      // Get appropriate API key based on provider
      // Note: Gemini uses Vertex AI backend proxy (no frontend API key needed)
      const apiKey =
        provider === "gemini" ? "VERTEX_AI_BACKEND_PROXY" : getApiKey();
      const providerName =
        provider === "gemini" ? "Gemini (Vertex AI)" : "OpenAI";

      // Debug logging
      console.log(
        "[Demo] Starting stream with prompt:",
        prompt.substring(0, 50) + "..."
      );
      console.log(`[Demo] Using ${providerName} with model: ${model}`);

      // Only check API key for OpenAI (Gemini uses backend proxy with service account auth)
      if (provider === "openai" && !apiKey) {
        const errorMsg =
          "OpenAI API key not configured. Please:\n1. Create .env.local file in project root\n2. Add: NEXT_PUBLIC_OPENAI_API_KEY=sk-proj-your-key\n3. Restart the dev server";
        console.error("[Demo]", errorMsg);
        setError(errorMsg);
        setPhase("error");
        setIsGenerating(false);
        setIsStreaming(false);
        setThinking(false);

        updateMessage(statusMessageId, {
          content: `❌ **API Key Missing**\n\nPlease configure your OpenAI API key.`,
        });

        return;
      }

      console.log(`[Demo] Making API call to ${providerName}...`);

      // Track file content accumulation
      const fileContents = new Map<string, string>();
      let thinkingContent = "";
      let currentFileBeingStreamed = "";
      let filesCreated = 0;

      // Define callbacks for streaming
      const streamCallbacks: ChatGPTStreamCallbacks = {
        onStart: () => {
          console.log("[Demo] Stream started");
          updateProgressStep("llm_call", {
            status: "in_progress",
            message: "Connected",
          });
        },

        onChunk: (chunk: any, accumulated: any) => {
          // Track raw content
          appendStreamingContent(chunk);
          console.log(
            "[Demo] Chunk received, total length:",
            accumulated.length
          );
        },

        // === Real-time streaming callbacks ===

        onThinkingStart: () => {
          console.log("[Demo] Thinking started");
          setThinking(true);
          updateMessage(statusMessageId, {
            content: "🤔 **Thinking...**\n\n_Analyzing your request..._",
          });
          addProgressStep({
            id: "thinking",
            message: "Analyzing your request...",
            status: "in_progress",
          });
        },

        onThinkingChunk: (chunk: any, full: any) => {
          thinkingContent += chunk;
          appendThinking(chunk);

          // Update message with thinking content (show first 300 chars)
          const preview =
            thinkingContent.length > 300
              ? thinkingContent.slice(0, 300) + "..."
              : thinkingContent;

          updateMessage(statusMessageId, {
            content: `🤔 **Thinking...**\n\n_${preview}_`,
          });
        },

        onThinkingEnd: (content) => {
          console.log("[Demo] Thinking ended, content length:", content.length);
          setCurrentThinking(content);
          updateProgressStep("thinking", {
            status: "completed",
            message: "Planning complete",
          });
          setThinking(false);

          updateMessage(statusMessageId, {
            content: `✅ **Planning complete**\n\n_${content.slice(
              0,
              200
            )}..._\n\nNow generating code...`,
          });

          addProgressStep({
            id: "generating_files",
            message: "Generating files...",
            status: "in_progress",
          });
        },

        onFileStart: (path) => {
          console.log("[Demo] File started:", path);
          filesCreated++;
          currentFileBeingStreamed = path;

          // Create streaming file state
          setStreamingFile({
            path,
            content: "",
            isComplete: false,
            startedAt: Date.now(),
          });

          // Add to file creation order
          addToFileCreationOrder(path);

          // Create empty file entry
          addFile({
            path,
            content: "",
            language: getLanguageFromPath(path),
          });

          // Auto-select this file in Monaco
          setActiveFilePath(path);

          // Add edit timeline entry
          addEditEntry({
            id: `edit_start_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            type: "start",
            path,
            timestamp: Date.now(),
          });

          // Track in map
          fileContents.set(path, "");

          // Update status with file being created
          updateMessage(statusMessageId, {
            content: `📝 **Creating file ${filesCreated}:** \`${path}\`\n\n\`\`\`\nStarting...\n\`\`\``,
          });
        },

        onFileChunk: (path, chunk, fullContent) => {
          // Use fullContent as source of truth (already accumulated by parser)
          // This prevents duplicate accumulation
          const cleanContent = fullContent || "";

          // Update streaming file state directly (don't use appendToStreamingFile to avoid double accumulation)
          const currentStreaming = useDemoStore.getState().streamingFile;
          if (currentStreaming && currentStreaming.path === path) {
            setStreamingFile({
              ...currentStreaming,
              content: cleanContent,
            });
          }

          // Update file contents map (single source of truth)
          fileContents.set(path, cleanContent);

          // Update the file in the store directly (no duplicate accumulation)
          updateFile(path, cleanContent);

          // Show streaming content in message (last 300 chars)
          const lines = cleanContent.split("\n");
          const lineCount = lines.length;
          const preview =
            cleanContent.length > 300
              ? "..." + cleanContent.slice(-300)
              : cleanContent;

          updateMessage(statusMessageId, {
            content: `📝 **Creating file ${filesCreated}:** \`${path}\` (${lineCount} lines)\n\n\`\`\`\n${preview}\n\`\`\``,
          });
        },

        onFileEnd: (path, content) => {
          console.log(
            "[Demo] File ended:",
            path,
            "lines:",
            content.split("\n").length
          );

          // Clean the final content (remove artifacts, normalize)
          const cleanContent = cleanCodeContent(content);

          // Update file contents map with clean content
          fileContents.set(path, cleanContent);

          // Update the file in store with clean content (source of truth)
          updateFile(path, cleanContent);

          // Complete the streaming file
          completeStreamingFile();

          // Clear streaming file
          setStreamingFile(null);

          // Add completion entry
          addEditEntry({
            id: `edit_end_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            type: "end",
            path,
            timestamp: Date.now(),
          });

          const lineCount = cleanContent.split("\n").length;
          updateMessage(statusMessageId, {
            content: `✅ **Created ${filesCreated} file(s)**\n\nLast: \`${path}\` (${lineCount} lines)`,
          });
        },

        onMessageStart: () => {
          console.log("[Demo] Message started");
        },

        onChatMessage: (content) => {
          // Add chat.message events as separate messages in chat panel
          addMessage({
            id: `msg_chat_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            role: "assistant",
            content: content,
            events: [
              {
                type: "text",
                content: content,
                timestamp: Date.now(),
              },
            ],
            timestamp: Date.now(),
          });
        },

        onMessageChunk: (chunk, full) => {
          appendStreamingMessage(chunk);
          // Update status message in real-time
          updateMessage(statusMessageId, {
            content: full || chunk,
          });
        },

        onMessageEnd: (content) => {
          console.log("[Demo] Message ended:", content.slice(0, 50));
          updateProgressStep("generating_files", {
            status: "completed",
            message: `Generated ${filesCreated} files`,
          });

          // Update status message with final content
          updateMessage(statusMessageId, {
            content: content || `✅ Generated ${filesCreated} file(s)`,
          });

          // Add final assistant message with summary if content is substantial
          if (content && content.length > 20) {
            addMessage({
              id: `msg_complete_${Date.now()}_${Math.random()
                .toString(36)
                .substr(2, 9)}`,
              role: "assistant",
              content: content,
              events: [
                {
                  type: "text",
                  content,
                  timestamp: Date.now(),
                },
              ],
              timestamp: Date.now(),
            });
          }
        },

        onFollowUp: (suggestions) => {
          console.log("[Demo] Follow-up suggestions:", suggestions);
          setFollowUpSuggestions(suggestions);

          // Add suggestions to playground store
          suggestions.forEach((suggestion, index) => {
            addSuggestion({
              id: `suggestion_${Date.now()}_${index}_${Math.random()
                .toString(36)
                .substr(2, 9)}`,
              label: suggestion,
              options: [suggestion],
              timestamp: Date.now(),
            });
          });
        },

        onProgress: (message) => {
          console.log("[Demo] Progress:", message);
        },

        onComplete: (fullContent, files) => {
          console.log("[Demo] Complete! Callback files count:", files.size);
          console.log("[Demo] Full content length:", fullContent.length);

          // DEBUG: Save raw response to verify output
          if (typeof window !== "undefined") {
            const debugData = {
              timestamp: new Date().toISOString(),
              prompt: prompt,
              fullContent: fullContent,
              callbackFilesCount: files.size,
              callbackFiles: Object.fromEntries(
                Array.from(files.entries()).map(([path, file]) => [path, file])
              ),
              storeFiles: Object.fromEntries(
                Array.from(useDemoStore.getState().files.entries()).map(
                  ([path, file]) => [path, file]
                )
              ),
            };
            (window as any).__LAST_LLM_RESPONSE__ = debugData;
            console.log(
              "[Demo] Raw response saved to window.__LAST_LLM_RESPONSE__"
            );

            // Auto-download JSON file for debugging
            try {
              const blob = new Blob([JSON.stringify(debugData, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `llm-response-${Date.now()}.json`;
              a.click();
              URL.revokeObjectURL(url);
              console.log("[Demo] Debug JSON downloaded");
            } catch (downloadError) {
              console.warn(
                "[Demo] Failed to download debug JSON:",
                downloadError
              );
            }
          }

          // FIXED: Prioritize files from callback (source of truth from fs.write events)
          // over store files which may have incomplete streaming content
          let filesToUse: Map<string, GeneratedFile>;

          if (files.size > 0) {
            // Use files from the callback (parsed from fs.write events - source of truth)
            console.log("[Demo] Using files from callback (source of truth)");
            filesToUse = files;
          } else {
            // Fallback to store files only if callback has no files
            const storeFiles = useDemoStore.getState().files;
            console.log("[Demo] Falling back to store files:", storeFiles.size);
            filesToUse = storeFiles;
          }

          // Merge with base template to ensure essential files exist
          const mergedFiles = mergeWithBaseTemplate(filesToUse);
          setFiles(mergedFiles);

          // Log final files for debugging
          console.log(
            "[Demo] Final merged files:",
            Array.from(mergedFiles.keys())
          );

          // Mark LLM call as complete
          updateProgressStep("llm_call", { status: "completed" });

          // Immediately transition to parsing phase (triggers WebContainer auto-start)
          setPhase("parsing");

          const finalCount = useDemoStore.getState().files.size;
          updateMessage(statusMessageId, {
            content: `✅ **Generated ${finalCount} files!**\n\n🚀 Starting preview...`,
          });

          // Add progress for preview
          addProgressStep({
            id: "preview",
            message: "Booting preview container...",
            status: "in_progress",
          });

          setThinking(false);
          setIsStreaming(false);
          setIsGenerating(false); // Stop generating flag
        },

        onError: (error) => {
          console.error("[Demo] Error:", error.message);
          setError(error.message);
          setPhase("error");
          setIsGenerating(false);
          setIsStreaming(false);
          setThinking(false);

          updateProgressStep("llm_call", { status: "error" });

          updateMessage(statusMessageId, {
            content: `❌ **Error:** ${error.message}`,
          });

          addMessage({
            id: `msg_error_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            role: "assistant",
            content: `Failed to generate code: ${error.message}`,
            events: [
              {
                type: "text",
                content: `Failed to generate code: ${error.message}`,
                timestamp: Date.now(),
              },
            ],
            timestamp: Date.now(),
          });
        },
      };

      try {
        // Call the appropriate API based on provider selection
        if (provider === "gemini") {
          await streamGeminiCompletion(
            prompt,
            {
              apiKey,
              model,
              useStreamingFormat: true,
            },
            streamCallbacks
          );
        } else {
          await streamChatCompletion(
            prompt,
            {
              apiKey,
              model,
              useStreamingFormat: true,
            },
            streamCallbacks
          );
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        console.error("[Demo] Caught error:", errorMessage);
        setError(errorMessage);
        setPhase("error");
        setIsGenerating(false);
        setIsStreaming(false);
        setThinking(false);

        updateMessage(statusMessageId, {
          content: `❌ **Error:** ${errorMessage}`,
        });
      }
    },
    [
      resetDemo,
      clearProgressSteps,
      clearFiles,
      clearStreamingContent,
      clearThinking,
      clearStreamingEvents,
      clearFollowUpSuggestions,
      clearStreamingMessage,
      clearFileCreationOrder,
      clearEditTimeline,
      setDesktopContentView,
      clearSuggestions,
      setError,
      setIsGenerating,
      setIsStreaming,
      setThinking,
      addMessage,
      updateMessage,
      setMessages,
      setPhase,
      addProgressStep,
      updateProgressStep,
      appendStreamingContent,
      appendThinking,
      setCurrentThinking,
      setStreamingFile,
      appendToStreamingFile,
      completeStreamingFile,
      addFile,
      updateFile,
      addToFileCreationOrder,
      setActiveFilePath,
      addEditEntry,
      appendStreamingMessage,
      setFollowUpSuggestions,
      addSuggestion,
      setFiles,
      clearErrors,
      setProgress,
      setPlaygroundPreviewUrl,
      setDemoPreviewUrl,
    ]
  );

  /**
   * Stop the current demo stream
   */
  const stopDemoStream = useCallback(() => {
    // Abort any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setIsGenerating(false);
    setIsStreaming(false);
    setThinking(false);
    setPhase("idle");

    // Update status message if exists
    if (statusMessageIdRef.current) {
      updateMessage(statusMessageIdRef.current, {
        content: "⏹️ Generation stopped",
      });
    }
  }, [setIsGenerating, setIsStreaming, setThinking, setPhase, updateMessage]);

  return {
    startDemoStream,
    stopDemoStream,
    isDemoMode,
  };
}

/**
 * Helper to check if demo mode should be active based on URL
 */
export function shouldUseDemoMode(): boolean {
  if (typeof window === "undefined") return false;

  const params = new URLSearchParams(window.location.search);
  return params.get("demo") === "true";
}

/**
 * Helper to get language from file path
 */
function getLanguageFromPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  const languageMap: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    json: "json",
    css: "css",
    html: "html",
    md: "markdown",
    svg: "xml",
  };
  return languageMap[ext] || "plaintext";
}
