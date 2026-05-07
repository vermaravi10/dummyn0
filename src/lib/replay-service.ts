import { usePlaygroundStore } from "@/stores/playground-store";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import {
  ChatTimelineItem,
  CodeFileEntry,
  PreviewEntry,
} from "@/lib/snapshot-builder";
import { ChatMessage } from "@/components/Playground/types";
import { EditTimelineEntry, SuggestionEntry } from "@/stores/playground-store";
import { ProgressStep } from "@/components/Playground/sse-types";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import { trackableTransformer } from "@/ast/pipeline/trackableTransformer";
import traverse from "@babel/traverse";
import { injectPreviewBridge } from "@/lib/preview-bridge";
import { isLikelyAbsoluteHttpUrl } from "@/lib/preview-proxy";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";

export type PromptHistorySnapshot = {
  chat: ChatTimelineItem[] | null;
  code: CodeFileEntry[] | null;
  preview: PreviewEntry[] | null;
  metadata: {
    project_id: string;
    chat_id: string;
    input_prompt: string;
  };
};

/**
 * Replay a prompt history snapshot
 * Instantly restores UI state without SSE or streaming
 */
export async function replaySnapshot(
  snapshot: PromptHistorySnapshot,
): Promise<void> {
  // Clear current UI state
  const playgroundStore = usePlaygroundStore.getState();
  const codeStore = useCodeStore.getState();
  const previewStore = usePreviewStore.getState();

  // Clear all state
  playgroundStore.setMessages([]);
  playgroundStore.clearEditTimeline();
  playgroundStore.clearSuggestions();
  playgroundStore.clearErrors();
  playgroundStore.setProgress(null, []);
  playgroundStore.setInlineProgress([]);
  playgroundStore.setMultiselect(null);

  // Clear instance-based state
  usePlaygroundStore.setState({
    editTimelineInstances: [],
    progressInstances: [],
    currentEditTimelineBaseline: null,
    currentProgressBaseline: null,
  });

  codeStore.clearFilesystem();
  // Don't reset preview completely - we'll handle it based on whether dev server is running
  // Only reset if we need to rebuild

  // Use a single baseline for the entire replayed snapshot (all from one prompt)
  const replayBaseline = Date.now();

  // Restore chat timeline
  if (snapshot?.chat && snapshot?.chat?.length > 0) {
    const messages: ChatMessage[] = [];
    let progressMode: "modal" | "inline" | null = null;
    let progressSteps: ProgressStep[] = [];
    let inlineProgressSteps: ProgressStep[] = [];
    let progressInitTimestamp: number | null = null;
    const editTimeline: EditTimelineEntry[] = [];
    let editTimelineInitTimestamp: number | null = null;
    const suggestions: SuggestionEntry[] = [];
    const errors: Array<{
      id: string;
      scope: string;
      message: string;
      details?: string;
      timestamp: number;
    }> = [];

    // Process timeline items in order
    console.log(
      "[replay-service] Processing chat items:",
      snapshot?.chat?.length || 0,
    );
    for (const item of snapshot?.chat) {
      switch (item?.type) {
        case "message":
          console.log(
            "[replay-service] Restoring message:",
            item?.message?.content?.substring(0, 50),
          );
          // Ensure message has isStreaming: false for replay
          messages.push({
            ...item?.message,
            isStreaming: false, // Always false for replayed messages
          });
          break;

        case "progress":
          // Handle both inline and modal progress - preserve the mode
          console.log(
            "[replay-service] Restoring progress:",
            item?.mode,
            "steps:",
            item?.steps?.length || 0,
          );
          if (item?.mode === "inline") {
            inlineProgressSteps = item?.steps || [];
            progressMode = "inline";
            // Only set timestamp if not already set (first progress item

            if (!progressInitTimestamp) {
              progressInitTimestamp = item?.timestamp;
            }
          } else if (item?.mode === "modal") {
            progressSteps = item?.steps || [];
            progressMode = "modal";
            // Only set timestamp if not already set (first progress item)
            if (!progressInitTimestamp) {
              progressInitTimestamp = item?.timestamp;
            }
          }
          break;

        case "editTimeline":
          editTimeline?.push(...item?.entries);
          editTimelineInitTimestamp = item?.timestamp;
          break;

        case "suggestion":
          suggestions?.push(item?.suggestion);
          break;

        case "error":
          errors.push({
            id: item?.id,
            scope: item?.scope,
            message: item?.message,
            details: item?.details,
            timestamp: item?.timestamp,
          });
          break;
      }
    }

    // Restore messages - always set messages array (even if empty) to clear previous state
    playgroundStore.setMessages(messages || []);

    // Restore progress - create instance with baseline
    if (progressMode === "inline" && inlineProgressSteps?.length > 0) {
      // Use setProgress with "inline" mode to properly create/update the instance
      playgroundStore?.setProgress(
        "inline",
        inlineProgressSteps,
        replayBaseline,
      );
      // Set the initTimestamp for the instance
      if (progressInitTimestamp) {
        const instances = playgroundStore?.progressInstances || [];
        const instance = instances.find(
          (inst) => inst.baselineTimestamp === replayBaseline,
        );
        if (instance) {
          // Update the instance's initTimestamp
          const updatedInstances = instances.map((inst) =>
            inst.baselineTimestamp === replayBaseline
              ? { ...inst, initTimestamp: progressInitTimestamp }
              : inst,
          );
          usePlaygroundStore.setState({ progressInstances: updatedInstances });
        }
      }
    } else if (progressMode === "modal" && progressSteps?.length > 0) {
      playgroundStore?.setProgress("modal", progressSteps, replayBaseline);
      // Set the initTimestamp for the instance
      if (progressInitTimestamp) {
        const instances = playgroundStore?.progressInstances || [];
        const updatedInstances = instances.map((inst) =>
          inst.baselineTimestamp === replayBaseline
            ? { ...inst, initTimestamp: progressInitTimestamp }
            : inst,
        );
        usePlaygroundStore.setState({ progressInstances: updatedInstances });
      }
    }

    // Restore edit timeline - create instance with baseline
    if (editTimeline?.length > 0) {
      playgroundStore?.createNewEditTimelineInstance(replayBaseline);
      for (const entry of editTimeline) {
        playgroundStore?.addEditEntry(entry, replayBaseline);
      }
    }

    // Restore suggestions
    if (suggestions?.length > 0) {
      for (const suggestion of suggestions) {
        playgroundStore?.addSuggestion(suggestion);
      }
    }

    // Restore errors
    if (errors?.length > 0) {
      for (const error of errors) {
        playgroundStore?.addError({
          scope: error?.scope,
          message: error?.message,
          details: error?.details,
        });
      }
    }
  }

  // Restore code filesystem
  if (snapshot?.code && snapshot?.code?.length > 0) {
    // Clear existing filesystem first
    codeStore?.clearFilesystem();

    // Convert code snapshot to Map for filesystem operations
    const filesystemMap = new Map<string, string>();
    for (const file of snapshot?.code) {
      const content = file?.content || "";
      filesystemMap.set(file?.path, content);
    }

    // First, create all parent folders
    const folderPaths = new Set<string>();
    for (const file of snapshot?.code) {
      const pathParts = file?.path?.split("/");
      for (let i = 1; i < pathParts?.length; i++) {
        const folderPath = pathParts?.slice(0, i)?.join("/");
        if (folderPath) {
          folderPaths?.add(folderPath);
        }
      }
    }

    // Create folders first
    for (const folderPath of folderPaths) {
      codeStore?.handleFSCreate(folderPath, "folder");
    }

    // Then create all files
    for (const file of snapshot?.code) {
      // Extract language from file extension if needed
      const ext = file?.path?.split(".")?.pop()?.toLowerCase();
      let language: string | undefined;
      if (ext === "ts" || ext === "tsx") {
        language = "typescript";
      } else if (ext === "js" || ext === "jsx") {
        language = "javascript";
      } else if (ext === "json") {
        language = "json";
      } else if (ext === "html") {
        language = "html";
      } else if (ext === "css") {
        language = "css";
      }

      // Create file in filesystem - skip typing animation when loading from history
      const contentToWrite = filesystemMap.get(file?.path) ?? file?.content;
      codeStore?.handleFSWrite(file?.path, contentToWrite, language, true);
    }

    codeStore?.establishEditorSaveBaseline();

    // Auto-open first relevant file if available
    const entryFiles = snapshot?.code?.filter(
      (f) =>
        /^(src\/)?(main|index|App)\.(tsx?|jsx?)$/i.test(f.path) ||
        /^index\.html$/i.test(f.path),
    );
    if (entryFiles.length > 0) {
      codeStore.openFile(entryFiles[0].path);
    } else if (snapshot.code.length > 0) {
      // Open first file if no entry file found
      codeStore.openFile(snapshot.code[0].path);
    }

    // Handle preview: if previewUrl exists and dev server is running, use it directly
    // Otherwise rebuild with the new code files
    const snapshotPreviewUrl = snapshot?.preview?.[0]?.url;
    const projectId = snapshot?.metadata?.project_id || "";
    const rawPreviewUrl =
      snapshotPreviewUrl && isLikelyAbsoluteHttpUrl(snapshotPreviewUrl)
        ? snapshotPreviewUrl
        : null;
    const resolvedPreviewUrl = rawPreviewUrl ?? snapshotPreviewUrl;
    const currentPreviewStatus = previewStore?.status;
    const isDevServerRunning =
      currentPreviewStatus === "ready" || currentPreviewStatus === "starting";

    const isFallbackEnabled = isWebContainerFallbackEnabled();

    if (resolvedPreviewUrl && isDevServerRunning && isFallbackEnabled) {
      // Dev server is running, update files in WebContainer and use existing preview URL
      // Mount files to WebContainer so dev server picks up changes via HMR
      try {
        const { webContainerService } =
          await import("@/lib/webcontainer-service");
        const replayTransformer = trackableTransformer(
          "replay-debug",
          (ast, helpers) => {
            traverse(ast, {
              JSXOpeningElement(path) {
                helpers.markTransformed(path.node);
              },
            });
          },
        );
        const previewFiles = new Map(filesystemMap);
        for (const [path, content] of previewFiles.entries()) {
          const ext = path.split(".").pop()?.toLowerCase();
          const shouldTransform =
            ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
          if (shouldTransform && content) {
            try {
              const transformed = runAstPipeline(content, [replayTransformer]);
              previewFiles.set(path, transformed.code);
              if (transformed.transformations.length > 0) {
                console.log(
                  "[replay-service] Transformations:",
                  transformed.transformations,
                );
              }
            } catch (error) {
              console.warn(
                "[replay-service] AST transform failed for preview:",
                error,
              );
            }
          }
        }
        // Mount will replace all files, and the running dev server will pick up changes
        const bridgedFiles = injectPreviewBridge(previewFiles);
        await webContainerService.mount(bridgedFiles);
        // Wait a bit for HMR to process the changes
        await new Promise((resolve) => setTimeout(resolve, 500));
        previewStore?.setRawPreviewUrl(rawPreviewUrl);
        previewStore?.setPreviewUrl(resolvedPreviewUrl);
        previewStore?.setStatus("ready");
        console.log(
          "[replay-service] Files mounted to WebContainer, using existing dev server with HMR",
        );
      } catch (error) {
        console.error(
          "[replay-service] Failed to mount files to WebContainer:",
          error,
        );
        // Fallback: rebuild preview
        console.log("[replay-service] Falling back to rebuild preview");
        previewStore?.buildPreview(filesystemMap).catch((rebuildError) => {
          console.error(
            "[replay-service] Failed to rebuild preview:",
            rebuildError,
          );
        });
      }
    } else if (resolvedPreviewUrl) {
      // Preview URL exists but dev server is not running, set URL directly
      if (projectId) {
        previewStore?.setPreviewForProject(
          projectId,
          resolvedPreviewUrl,
          rawPreviewUrl,
        );
      } else {
        previewStore?.setRawPreviewUrl(rawPreviewUrl);
        previewStore?.setPreviewUrl(resolvedPreviewUrl);
      }
      previewStore?.setStatus("ready");
      console.log(
        "[replay-service] Preview URL restored (dev server not running)",
      );
    } else if (filesystemMap.size > 0 && isFallbackEnabled) {
      // No preview URL but we have code, rebuild preview
      console.log("[replay-service] Rebuilding preview with code files");
      previewStore?.buildPreview(filesystemMap).catch((error) => {
        console.error("[replay-service] Failed to build preview:", error);
      });
    } else if (filesystemMap.size > 0) {
      previewStore?.setStatus("idle");
      console.log(
        "[replay-service] No preview URL and WebContainer fallback disabled; staying idle",
      );
    }
  } else {
    // No code in snapshot, just handle preview URL if available
    const snapshotPreviewUrl = snapshot?.preview?.[0]?.url;
    const projectId = snapshot?.metadata?.project_id || "";
    const rawPreviewUrl =
      snapshotPreviewUrl && isLikelyAbsoluteHttpUrl(snapshotPreviewUrl)
        ? snapshotPreviewUrl
        : null;
    const resolvedPreviewUrl = rawPreviewUrl ?? snapshotPreviewUrl;
    if (resolvedPreviewUrl) {
      if (projectId) {
        previewStore?.setPreviewForProject(
          projectId,
          resolvedPreviewUrl,
          rawPreviewUrl,
        );
      } else {
        previewStore?.setRawPreviewUrl(rawPreviewUrl);
        previewStore?.setPreviewUrl(resolvedPreviewUrl);
      }
      previewStore?.setStatus("ready");
    }
  }

  // Set metadata
  if (snapshot?.metadata) {
    playgroundStore?.setProjectId(snapshot?.metadata?.project_id);
    playgroundStore?.setChatId(snapshot?.metadata?.chat_id);
  }

  console.log("[replay-service] Snapshot replayed:", {
    chatItems: snapshot.chat?.length || 0,
    codeFiles: snapshot.code?.length || 0,
    hasPreview: (snapshot.preview?.length || 0) > 0,
  });
}
