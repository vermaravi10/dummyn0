import { usePlaygroundStore } from "@/stores/playground-store";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import {
  CodeFileEntry,
  PreviewEntry,
} from "@/lib/snapshot-builder";
import { ChatMessage } from "@/components/Playground/types";
import {
  EditTimelineEntry,
  ProgressInstance,
  SuggestionEntry,
  ThinkingEntry,
} from "@/stores/playground-store";
import {
  ProgressStep,
  QuestionContent,
  QuestionType,
} from "@/components/Playground/sse-types";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import { trackableTransformer } from "@/ast/pipeline/trackableTransformer";
import traverse from "@babel/traverse";
import { injectPreviewBridge } from "@/lib/preview-bridge";
import { isLikelyAbsoluteHttpUrl } from "@/lib/preview-proxy";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";
import { isModelFamily } from "@/lib/model-family";

type ReplayChatTimelineItem =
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
      baselineTimestamp?: number;
      steps: ProgressStep[];
      mode: "inline" | "modal";
    }
  | {
      type: "plan";
      id: string;
      timestamp: number;
      baselineTimestamp?: number;
      steps: ProgressStep[];
      mode?: "inline" | "modal";
    }
  | {
      type: "editTimeline";
      id: string;
      timestamp: number;
      baselineTimestamp?: number;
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
    }
  | {
      type: "thinking";
      id: string;
      timestamp: number;
      durationMs?: number | null;
      isActive?: boolean;
    }
  | {
      type: "question";
      id: string;
      timestamp: number;
      q_id: string;
      backendQId?: string;
      questionType?: QuestionType | string;
      typeValue?: QuestionType | string;
      label: string;
      isSkippable: boolean;
      content: QuestionContent;
      optionIdByLabel?: Record<string, string>;
      eventType?: "chat.question" | "chat.suggestion";
      batchId?: string;
    }
  | {
      type: "questionCarousel";
      id: string;
      timestamp: number;
      batchId?: string;
      questions?: Array<{
        q_id: string;
        backendQId?: string;
        type: QuestionType;
        label: string;
        isSkippable: boolean;
        content: QuestionContent;
        optionIdByLabel?: Record<string, string>;
      }>;
    };

export type PromptHistorySnapshot = {
  chat: ReplayChatTimelineItem[] | null;
  code: Array<CodeFileEntry & { language?: string }> | null;
  preview: PreviewEntry[] | null;
  deployment?: {
    deployed_url?: string;
    status?: string;
    error?: string | null;
  } | null;
  questionAnswers?: ReturnType<typeof usePlaygroundStore.getState>["questionAnswers"];
  submittedQuestionIds?: string[] | Record<string, boolean>;
  currentQuestionBatchId?: string | null;
  multiselect?: ReturnType<typeof usePlaygroundStore.getState>["multiselect"];
  streamState?: "streaming" | "awaiting_question" | "completed";
  metadata: {
    project_id?: string;
    chat_id?: string;
    conversation_id?: string;
    input_prompt?: string;
    last_input_prompt?: string;
    current_prompt_value?: string | null;
    model_family?: string;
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

  // Don't reset code/preview until the feed snapshot actually includes code.
  // Feed responses without code should hydrate chat only and leave the current
  // editor state untouched.

  // Use a single baseline for the entire replayed snapshot (all from one prompt)
  const replayBaseline = Date.now();

  // Restore chat timeline
  const snapshotCodeLineCountByPath = new Map<string, number>();
  if (snapshot?.code && snapshot.code.length > 0) {
    for (const file of snapshot.code) {
      const row = file as CodeFileEntry & {
        lineCount?: number;
        line_count?: number;
        total_line?: number;
        totalLine?: number;
      };
      const parseLineCountValue = (value: unknown): number | null => {
        if (typeof value === "number" && Number.isFinite(value)) return value;
        if (typeof value === "string" && value.trim().length > 0) {
          const parsed = Number(value);
          return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
      };
      const lineCount =
        parseLineCountValue(row.lineCount) ??
        parseLineCountValue(row.line_count) ??
        parseLineCountValue(row.total_line) ??
        parseLineCountValue(row.totalLine);
      if (file.path && lineCount !== null && lineCount > 0) {
        snapshotCodeLineCountByPath.set(
          file.path.replace(/\\/g, "/").replace(/^\.?\//, ""),
          Math.floor(lineCount),
        );
      }
    }
  }

  const hydrateEditEntryLineCount = (entry: EditTimelineEntry) => {
    if (
      typeof entry.lineCount === "number" &&
      Number.isFinite(entry.lineCount) &&
      entry.lineCount > 0
    ) {
      return { ...entry };
    }
    const normalizedPath = (entry.path || "")
      .replace(/\\/g, "/")
      .replace(/^\.?\//, "");
    const lineCount = snapshotCodeLineCountByPath.get(normalizedPath);
    return lineCount ? { ...entry, lineCount } : { ...entry };
  };

  if (snapshot?.chat && snapshot?.chat?.length > 0) {
    const messages: ChatMessage[] = [];
    let progressMode: "modal" | "inline" | null = null;
    let progressSteps: ProgressStep[] = [];
    let inlineProgressSteps: ProgressStep[] = [];
    let progressInitTimestamp: number | null = null;
    const editTimeline: EditTimelineEntry[] = [];
    let editTimelineInitTimestamp: number | null = null;
    const suggestions: SuggestionEntry[] = [];
    const thinkingEntries: ThinkingEntry[] = [];
    const progressInstancesFromSnapshot: ProgressInstance[] = [];
    const editTimelineInstancesFromSnapshot: Array<{
      id: string;
      baselineTimestamp: number;
      entries: EditTimelineEntry[];
      initTimestamp: number;
    }> = [];
    const restoredQuestions: ReturnType<
      typeof usePlaygroundStore.getState
    >["questions"] = [];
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
        case "plan":
          // Feed chat items should render in the chat section; keep modal
          // progress only for live generation, not restored feed snapshots.
          const restoredMode = "inline";
          console.log(
            "[replay-service] Restoring progress:",
            item?.mode,
            "steps:",
            item?.steps?.length || 0,
          );
          progressInstancesFromSnapshot.push({
            id: item.id || `progress_${item.timestamp}`,
            baselineTimestamp: item.baselineTimestamp ?? item.timestamp,
            mode: restoredMode,
            steps: (item.steps || []).map((step) => ({ ...step })),
            initTimestamp: item.timestamp,
          });
          inlineProgressSteps = item?.steps || [];
          progressMode = restoredMode;
          if (!progressInitTimestamp) {
            progressInitTimestamp = item?.timestamp;
          }
          break;

        case "editTimeline":
          editTimeline?.push(...item?.entries);
          editTimelineInitTimestamp = item?.timestamp;
          editTimelineInstancesFromSnapshot.push({
            id: item.id || `edit_timeline_${item.timestamp}`,
            baselineTimestamp: item.baselineTimestamp ?? item.timestamp,
            entries: (item.entries || []).map(hydrateEditEntryLineCount),
            initTimestamp: item.timestamp,
          });
          break;

        case "suggestion":
          suggestions?.push(item?.suggestion);
          break;

        case "thinking":
          thinkingEntries.push({
            id: item.id,
            timestamp: item.timestamp,
            durationMs: item.durationMs ?? null,
            isActive: item.isActive ?? false,
          });
          break;

        case "question": {
          const normalizedType = String(
            item.typeValue ?? item.questionType ?? "open_ended",
          ) as QuestionType;
          const batchId = item.batchId || `q_batch_${item.timestamp}`;
          restoredQuestions.push({
            q_id: item.q_id,
            backendQId: item.backendQId || item.q_id.split("__")[0] || item.q_id,
            type: normalizedType,
            label: item.label,
            isSkippable: item.isSkippable,
            content: item.content,
            optionIdByLabel: item.optionIdByLabel,
            eventType: item.eventType || "chat.question",
            batchId,
            timestamp: item.timestamp,
          });
          break;
        }

        case "questionCarousel": {
          const batchId = item.batchId || `q_batch_${item.timestamp}`;
          (item.questions || []).forEach((question, index) => {
            restoredQuestions.push({
              q_id: question.q_id,
              backendQId:
                question.backendQId ||
                question.q_id.split("__")[0] ||
                question.q_id,
              type: question.type,
              label: question.label,
              isSkippable: question.isSkippable,
              content: question.content,
              optionIdByLabel: question.optionIdByLabel,
              eventType: "chat.question",
              batchId,
              timestamp: item.timestamp + index,
            });
          });
          break;
        }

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
    usePlaygroundStore.setState({
      thinkingEntries,
      thinkingDuration:
        thinkingEntries
          .slice()
          .reverse()
          .find((entry) => entry.durationMs !== null)?.durationMs ?? null,
      isThinking: thinkingEntries.some((entry) => entry.isActive),
      questions: restoredQuestions,
      currentQuestionBatchId:
        restoredQuestions[restoredQuestions.length - 1]?.batchId ?? null,
    });

    if (progressInstancesFromSnapshot.length > 0) {
      const latestProgress =
        progressInstancesFromSnapshot[progressInstancesFromSnapshot.length - 1];
      usePlaygroundStore.setState({
        progressInstances: progressInstancesFromSnapshot,
        currentProgressBaseline: latestProgress.baselineTimestamp,
        progressMode: latestProgress.mode,
        progressSteps:
          latestProgress.mode === "modal" ? latestProgress.steps : [],
        inlineProgressSteps:
          latestProgress.mode === "inline" ? latestProgress.steps : [],
        currentStepId:
          latestProgress.steps.find((step) => step.status === "in_progress")
            ?.id ||
          latestProgress.steps.find((step) => step.status === "pending")?.id ||
          null,
        progressInitTimestamp: latestProgress.initTimestamp,
      });
    }

    if (editTimelineInstancesFromSnapshot.length > 0) {
      const allEntries = editTimelineInstancesFromSnapshot.flatMap(
        (instance) => instance.entries,
      );
      const latestEditTimeline =
        editTimelineInstancesFromSnapshot[
          editTimelineInstancesFromSnapshot.length - 1
        ];
      usePlaygroundStore.setState({
        editTimelineInstances: editTimelineInstancesFromSnapshot,
        currentEditTimelineBaseline: latestEditTimeline.baselineTimestamp,
        editTimeline: allEntries,
        editTimelineInitTimestamp:
          editTimelineInstancesFromSnapshot[0]?.initTimestamp ?? null,
      });
    }

    // Restore progress - create instance with baseline
    if (
      progressInstancesFromSnapshot.length === 0 &&
      progressMode === "inline" &&
      inlineProgressSteps?.length > 0
    ) {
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
    }

    // Restore edit timeline - create instance with baseline
    if (
      editTimelineInstancesFromSnapshot.length === 0 &&
      editTimeline?.length > 0
    ) {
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
      // Prefer backend language from feed, fallback to extension detection.
      const ext = file?.path?.split(".")?.pop()?.toLowerCase();
      let language = file.language;
      if (!language && (ext === "ts" || ext === "tsx")) {
        language = "typescript";
      } else if (!language && (ext === "js" || ext === "jsx")) {
        language = "javascript";
      } else if (!language && ext === "json") {
        language = "json";
      } else if (!language && ext === "html") {
        language = "html";
      } else if (!language && ext === "css") {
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
    const snapshotPreviewUrl =
      snapshot?.preview?.[0]?.url || snapshot?.deployment?.deployed_url;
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
    const snapshotPreviewUrl =
      snapshot?.preview?.[0]?.url || snapshot?.deployment?.deployed_url;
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
    if (snapshot?.metadata?.project_id) {
      playgroundStore?.setProjectId(snapshot.metadata.project_id);
    }
    if (snapshot?.metadata?.chat_id) {
      playgroundStore?.setChatId(snapshot.metadata.chat_id);
    }
    if (snapshot?.metadata?.conversation_id) {
      playgroundStore?.setConversationId(snapshot.metadata.conversation_id);
    }
    if (snapshot?.metadata?.current_prompt_value !== undefined) {
      playgroundStore?.setCurrentPromptValue(
        snapshot.metadata.current_prompt_value,
      );
    }
    if (
      snapshot?.metadata?.model_family &&
      isModelFamily(snapshot.metadata.model_family)
    ) {
      playgroundStore?.setModelFamily(snapshot.metadata.model_family);
    }
  }

  const submittedQuestionIds = Array.isArray(snapshot?.submittedQuestionIds)
    ? snapshot.submittedQuestionIds.reduce<Record<string, boolean>>(
        (acc, id) => {
          acc[id] = true;
          return acc;
        },
        {},
      )
    : snapshot?.submittedQuestionIds ?? undefined;

  usePlaygroundStore.setState({
    questionAnswers: snapshot?.questionAnswers ?? {},
    submittedQuestionIds: submittedQuestionIds ?? {},
    currentQuestionBatchId: snapshot?.currentQuestionBatchId ?? null,
    multiselect: snapshot?.multiselect ?? null,
    streamState: snapshot?.streamState ?? "completed",
  });

  console.log("[replay-service] Snapshot replayed:", {
    chatItems: snapshot.chat?.length || 0,
    codeFiles: snapshot.code?.length || 0,
    hasPreview: (snapshot.preview?.length || 0) > 0,
  });
}
