import { create } from "zustand";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import {
  ChatMessage,
  DesktopContentView,
  PlaygroundView,
  DeviceView,
} from "@/components/Playground/types";
import { DEFAULT_MODEL_FAMILY, type ModelFamily } from "@/lib/model-family";
import {
  ProgressStep,
  ProgressStepStatus,
  MultiselectOption,
  ChatQuestionEvent,
  ChatSuggestionEvent,
  QuestionType,
  QuestionContent,
} from "@/components/Playground/sse-types";

// Edit timeline entry
export interface EditTimelineEntry {
  id: string;
  type: "read" | "start" | "end" | "security_check";
  path: string;
  timestamp: number;
  duration_ms?: number;
  status?: "passed" | "failed";
  content?: string;
  oldContent?: string;
  lineCount?: number;
  fromFeed?: boolean;
  baselineTimestamp?: number; // Track which prompt this entry belongs to
}

// Edit timeline instance - one per prompt
export interface EditTimelineInstance {
  id: string;
  baselineTimestamp: number;
  entries: EditTimelineEntry[];
  initTimestamp: number;
}

// Progress instance - one per prompt
export interface ProgressInstance {
  id: string;
  baselineTimestamp: number;
  mode: "modal" | "inline";
  steps: ProgressStep[];
  initTimestamp: number;
}

// Suggestion entry
export interface SuggestionEntry {
  id: string;
  label: string;
  options: string[];
  timestamp: number;
}

export type PreviewMode = "live" | "timelineBuild";

export interface TimelineBuildFile {
  id: string;
  entryId: string;
  path: string;
  resolvedPath: string;
  content: string;
  oldContent?: string;
  lineCount?: number;
}

export interface TimelineBuildSelection {
  activeFileId: string | null;
  expandedFileIds: string[];
  files: TimelineBuildFile[];
}

export interface ChatMentionedFile {
  path: string;
  resolvedPath: string;
  label: string;
}
export interface ThinkingEntry {
  id: string;
  timestamp: number;
  durationMs: number | null;
  isActive: boolean;
}

interface PlaygroundState {
  // Mobile view state
  mobileView: PlaygroundView;
  setMobileView: (view: PlaygroundView) => void;

  // Desktop content area state
  desktopContentView: DesktopContentView;
  setDesktopContentView: (view: DesktopContentView) => void;

  // Chat messages
  messages: ChatMessage[];
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;

  // Chat input
  inputValue: string;
  setInputValue: (value: string) => void;
  isGenerating: boolean;
  setIsGenerating: (generating: boolean) => void;
  mentionedFiles: ChatMentionedFile[];
  addMentionedFile: (file: ChatMentionedFile) => void;
  removeMentionedFile: (resolvedPath: string) => void;
  clearMentionedFiles: () => void;

  /** Passed to generate/SSE as `model_family` and `requested_model` (case-sensitive). */
  modelFamily: ModelFamily;
  setModelFamily: (family: ModelFamily) => void;

  // Preview state
  previewUrl: string | null;
  setPreviewUrl: (url: string | null) => void;
  publishedUrl: string | null;
  setPublishedUrl: (url: string | null) => void;
  isPreviewLoading: boolean;
  setIsPreviewLoading: (loading: boolean) => void;
  previewMode: PreviewMode;
  timelineBuildSelection: TimelineBuildSelection | null;
  openTimelineBuildPreview: (selection: TimelineBuildSelection) => void;
  closeTimelineBuildPreview: () => void;
  setTimelineBuildActiveFile: (fileId: string | null) => void;
  toggleTimelineBuildFile: (fileId: string) => void;

  // Device view state (desktop/tablet/mobile)
  deviceView: DeviceView;
  setDeviceView: (view: DeviceView) => void;
  toggleDeviceView: () => void;

  // Sidebar state
  isChatSidebarOpen: boolean;
  toggleChatSidebar: () => void;
  isVisualEditEnabled: boolean;
  setVisualEditEnabled: (enabled: boolean) => void;
  toggleVisualEditEnabled: () => void;

  // SSE & Stream state
  isStreaming: boolean;
  setIsStreaming: (streaming: boolean) => void;
  conversationId: string | null;
  setConversationId: (id: string | null) => void;
  projectId: string | null;
  setProjectId: (id: string | null) => void;
  chatId: string | null;
  setChatId: (id: string | null) => void;

  // Prompt history management
  promptHistoryIds: string[]; // Array of all prompt history IDs for current chat
  currentPromptId: string | null; // Current active prompt history ID
  setPromptHistoryIds: (ids: string[]) => void;
  addPromptHistoryId: (id: string) => void;
  setCurrentPromptId: (id: string | null) => void;
  clearCurrentPrompt: () => void;

  // Prompt history list (for history dropdown)
  promptHistory: Array<{
    id: string;
    project_id: string;
    project_chat_id: string;
    prompt_id: string | null;
    storage_data: any;
    created_at: string;
    updated_at: string;
  }>;
  setPromptHistory: (
    history: Array<{
      id: string;
      project_id: string;
      project_chat_id: string;
      prompt_id: string | null;
      storage_data: any;
      created_at: string;
      updated_at: string;
    }>,
  ) => void;

  // Current prompt value - tracks the current user prompt being processed
  currentPromptValue: string | null;
  setCurrentPromptValue: (prompt: string | null) => void;

  // Thinking state
  isThinking: boolean;
  thinkingDuration: number | null;
  thinkingEntries: ThinkingEntry[];
  setThinking: (thinking: boolean, duration?: number) => void;

  // Progress state - support multiple instances (one per prompt)
  progressInstances: ProgressInstance[];
  currentProgressBaseline: number | null; // Current prompt's baseline for adding progress
  setProgress: (
    mode: "modal" | "inline" | null,
    steps?: ProgressStep[],
    baselineTimestamp?: number,
  ) => void;
  updateProgressStep: (
    stepId: string,
    status: ProgressStepStatus,
    baselineTimestamp?: number,
  ) => void;
  transitionProgress: (
    mode: "modal" | "inline",
    baselineTimestamp?: number,
  ) => void;
  createNewProgressInstance: (baselineTimestamp: number) => void;

  // Inline progress (separate from modal for testing both simultaneously)
  inlineProgressSteps: ProgressStep[];
  setInlineProgress: (
    steps: ProgressStep[],
    baselineTimestamp?: number,
  ) => void;
  updateInlineProgressStep: (
    stepId: string,
    status: ProgressStepStatus,
    baselineTimestamp?: number,
  ) => void;

  // Legacy support - get current instance for backward compatibility
  progressMode: "modal" | "inline" | null;
  progressSteps: ProgressStep[];
  currentStepId: string | null;
  progressInitTimestamp: number | null;

  // Edit timeline - support multiple instances (one per prompt)
  editTimelineInstances: EditTimelineInstance[];
  currentEditTimelineBaseline: number | null; // Current prompt's baseline for adding entries
  addEditEntry: (entry: EditTimelineEntry, baselineTimestamp?: number) => void;
  createNewEditTimelineInstance: (baselineTimestamp: number) => void;
  clearEditTimeline: () => void;
  isEditTimelineOpen: boolean;
  toggleEditTimeline: () => void;
  setEditTimelineOpen: (open: boolean) => void;

  // Legacy support - get current instance for backward compatibility
  editTimeline: EditTimelineEntry[];
  editTimelineInitTimestamp: number | null;

  // Suggestions
  suggestions: SuggestionEntry[];
  addSuggestion: (suggestion: SuggestionEntry) => void;
  removeSuggestion: (id: string) => void;
  clearSuggestions: () => void;

  // Multi-select
  multiselect: {
    id: string;
    title: string;
    options: MultiselectOption[];
  } | null;
  setMultiselect: (
    multiselect: {
      id: string;
      title: string;
      options: MultiselectOption[];
    } | null,
  ) => void;

  // Question state (LLM Contract)
  streamState: "streaming" | "awaiting_question" | "completed";
  currentQuestionBatchId: string | null;
  setStreamState: (
    state: "streaming" | "awaiting_question" | "completed",
  ) => void;

  // Active questions from LLM
  questions: Array<{
    q_id: string;
    backendQId: string;
    type: QuestionType;
    label: string;
    isSkippable: boolean;
    content: QuestionContent;
    optionIdByLabel?: Record<string, string>;
    eventType: "chat.question" | "chat.suggestion";
    batchId: string;
    timestamp: number;
  }>;
  addQuestion: (question: ChatQuestionEvent | ChatSuggestionEvent) => void;
  removeQuestion: (q_id: string) => void;
  clearQuestions: () => void;

  // Answers to questions (keyed by q_id)
  questionAnswers: Record<
    string,
    | { type: "open_ended"; answer: string; skipped: boolean }
    | { type: "mcq"; selectedOption: string; skipped: boolean }
    | { type: "multi_select"; selectedOptions: string[]; skipped: boolean }
    | {
        type: "form";
        answers: Array<{ label: string; answer: string | string[] }>;
        skipped: boolean;
      }
  >;
  setQuestionAnswer: (
    q_id: string,
    answer:
      | { type: "open_ended"; answer: string; skipped: boolean }
      | { type: "mcq"; selectedOption: string; skipped: boolean }
      | { type: "multi_select"; selectedOptions: string[]; skipped: boolean }
      | {
          type: "form";
          answers: Array<{ label: string; answer: string | string[] }>;
          skipped: boolean;
        },
  ) => void;
  clearQuestionAnswers: () => void;

  // Once user submits answers, lock rendering (show selected values under labels)
  submittedQuestionIds: Record<string, boolean>;
  markQuestionsSubmitted: (q_ids: string[]) => void;

  // Errors
  errors: Array<{
    id: string;
    scope: string;
    message: string;
    details?: string;
    timestamp: number;
  }>;
  addError: (error: {
    scope: string;
    message: string;
    details?: string;
  }) => void;
  clearErrors: () => void;

  // Reset function for cleanup
  reset: () => void;
}

export const usePlaygroundStore = create<PlaygroundState>()(
  devtools(
    persist(
      (set) => ({
        // Mobile view - defaults to chat
        mobileView: "chat",
        setMobileView: (view) => set({ mobileView: view }),

        // Desktop content - defaults to preview
        desktopContentView: "preview",
        setDesktopContentView: (view) => set({ desktopContentView: view }),

        // Messages
        messages: [],
        setMessages: (messages) => set({ messages }),
        addMessage: (message) =>
          set((state) => ({ messages: [...state.messages, message] })),
        updateMessage: (id, updates) =>
          set((state) => ({
            messages: state.messages.map((msg) =>
              msg.id === id ? { ...msg, ...updates } : msg,
            ),
          })),

        // Input
        inputValue: "",
        setInputValue: (value) => set({ inputValue: value }),
        isGenerating: false,
        setIsGenerating: (generating) => set({ isGenerating: generating }),
        mentionedFiles: [],
        addMentionedFile: (file) =>
          set((state) => {
            const exists = state.mentionedFiles.some(
              (item) => item.resolvedPath === file.resolvedPath,
            );
            if (exists) return state;
            return { mentionedFiles: [...state.mentionedFiles, file] };
          }),
        removeMentionedFile: (resolvedPath) =>
          set((state) => ({
            mentionedFiles: state.mentionedFiles.filter(
              (file) => file.resolvedPath !== resolvedPath,
            ),
          })),
        clearMentionedFiles: () => set({ mentionedFiles: [] }),
        modelFamily: DEFAULT_MODEL_FAMILY,
        setModelFamily: (family) => set({ modelFamily: family }),

        // Preview
        previewUrl: null,
        setPreviewUrl: (url) => set({ previewUrl: url }),
        publishedUrl: null,
        setPublishedUrl: (url) => set({ publishedUrl: url }),
        isPreviewLoading: false,
        setIsPreviewLoading: (loading) => set({ isPreviewLoading: loading }),
        previewMode: "live",
        timelineBuildSelection: null,
        openTimelineBuildPreview: (selection) =>
          set(() => ({
            previewMode: "timelineBuild",
            timelineBuildSelection: {
              ...selection,
              expandedFileIds: Array.from(new Set(selection.expandedFileIds)),
            },
            desktopContentView: "preview",
            mobileView: "preview",
          })),
        closeTimelineBuildPreview: () =>
          set({
            previewMode: "live",
            timelineBuildSelection: null,
          }),
        setTimelineBuildActiveFile: (fileId) =>
          set((state) => {
            if (!state.timelineBuildSelection) return state;
            const expandedFileIds = new Set(
              state.timelineBuildSelection.expandedFileIds,
            );
            if (fileId) {
              expandedFileIds.add(fileId);
            }
            return {
              timelineBuildSelection: {
                ...state.timelineBuildSelection,
                activeFileId: fileId,
                expandedFileIds: Array.from(expandedFileIds),
              },
            };
          }),
        toggleTimelineBuildFile: (fileId) =>
          set((state) => {
            if (!state.timelineBuildSelection) return state;
            const expanded = new Set(state.timelineBuildSelection.expandedFileIds);
            if (expanded.has(fileId)) expanded.delete(fileId);
            else expanded.add(fileId);
            return {
              timelineBuildSelection: {
                ...state.timelineBuildSelection,
                expandedFileIds: Array.from(expanded),
              },
            };
          }),

        // Device view - defaults to desktop
        deviceView: "desktop",
        setDeviceView: (view) => set({ deviceView: view }),
        toggleDeviceView: () =>
          set((state) => {
            // Cycle: desktop → tablet → mobile → desktop
            if (state.deviceView === "desktop") return { deviceView: "tablet" };
            if (state.deviceView === "tablet") return { deviceView: "mobile" };
            return { deviceView: "desktop" };
          }),

        // Sidebar
        isChatSidebarOpen: true,
        toggleChatSidebar: () =>
          set((state) => ({ isChatSidebarOpen: !state.isChatSidebarOpen })),
        isVisualEditEnabled: false,
        setVisualEditEnabled: (enabled) =>
          set({ isVisualEditEnabled: enabled }),
        toggleVisualEditEnabled: () =>
          set((state) => ({ isVisualEditEnabled: !state.isVisualEditEnabled })),

        // SSE & Stream
        isStreaming: false,
        setIsStreaming: (streaming) => set({ isStreaming: streaming }),
        conversationId: null,
        setConversationId: (id) => set({ conversationId: id }),
        projectId: null,
        setProjectId: (id) => set({ projectId: id }),
        chatId: null,
        setChatId: (id) => set({ chatId: id }),

        // Prompt history management
        promptHistoryIds: [],
        currentPromptId: null,
        setPromptHistoryIds: (ids) => set({ promptHistoryIds: ids }),
        addPromptHistoryId: (id) =>
          set((state) => {
            // Add id if not already present
            if (!state.promptHistoryIds.includes(id)) {
              return { promptHistoryIds: [...state.promptHistoryIds, id] };
            }
            return state;
          }),
        setCurrentPromptId: (id) => set({ currentPromptId: id }),
        clearCurrentPrompt: () => set({ currentPromptId: null }),

        // Prompt history list
        promptHistory: [],
        setPromptHistory: (history) => set({ promptHistory: history }),

        // Current prompt value
        currentPromptValue: null,
        setCurrentPromptValue: (prompt) => set({ currentPromptValue: prompt }),

        // Thinking
        isThinking: false,
        thinkingDuration: null,
        thinkingEntries: [],
        setThinking: (thinking, duration) =>
          set((state) => {
            if (thinking) {
              const nextEntry: ThinkingEntry = {
                id: `thinking_${Date.now()}_${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
                timestamp: Date.now(),
                durationMs: null,
                isActive: true,
              };
              return {
                isThinking: true,
                thinkingDuration: null,
                thinkingEntries: [...state.thinkingEntries, nextEntry],
              };
            }

            const lastActiveIndex = [...state.thinkingEntries]
              .reverse()
              .findIndex((entry) => entry.isActive);
            const resolvedDuration =
              typeof duration === "number" && Number.isFinite(duration)
                ? Math.max(0, duration)
                : null;

            if (lastActiveIndex === -1) {
              // If we receive thinking.end without a matching start, still render it
              // as its own completed timeline entry to preserve real event history.
              const nextEntry: ThinkingEntry = {
                id: `thinking_${Date.now()}_${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
                timestamp: Date.now(),
                durationMs: resolvedDuration,
                isActive: false,
              };
              return {
                isThinking: false,
                thinkingDuration: resolvedDuration,
                thinkingEntries: [...state.thinkingEntries, nextEntry],
              };
            }

            const actualIndex = state.thinkingEntries.length - 1 - lastActiveIndex;
            const updatedEntries = state.thinkingEntries.map((entry, index) =>
              index === actualIndex
                ? { ...entry, isActive: false, durationMs: resolvedDuration }
                : entry,
            );

            return {
              isThinking: false,
              thinkingDuration: resolvedDuration,
              thinkingEntries: updatedEntries,
            };
          }),

        // Progress - support multiple instances (one per prompt)
        progressMode: null as "modal" | "inline" | null,
        progressSteps: [] as ProgressStep[],
        currentStepId: null as string | null,
        progressInitTimestamp: null as number | null,
        progressInstances: [] as ProgressInstance[],
        currentProgressBaseline: null as number | null,
        createNewProgressInstance: (baselineTimestamp: number) =>
          set((state) => {
            const newInstance: ProgressInstance = {
              id: `progress_${baselineTimestamp}`,
              baselineTimestamp,
              mode: "inline",
              steps: [],
              initTimestamp: Date.now(),
            };
            return {
              progressInstances: [...state.progressInstances, newInstance],
              currentProgressBaseline: baselineTimestamp,
            };
          }),
        setProgress: (mode, steps, baselineTimestamp) => {
          // Deep copy steps to avoid reference sharing
          const progressSteps = steps ? steps.map((s) => ({ ...s })) : [];
          if (!mode) {
            return set((state) => ({
              progressMode: null,
              progressSteps: [],
              currentStepId: null,
              progressInitTimestamp: null,
            }));
          }
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] setProgress called without baselineTimestamp",
            );
            return;
          }
          return set((state) => {
            // Find or create instance for this baseline
            let instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline,
            );
            if (!instance) {
              // Create completely new instance with deep copy
              instance = {
                id: `progress_${baseline}`,
                baselineTimestamp: baseline,
                mode: mode,
                steps: [...progressSteps], // Deep copy array
                initTimestamp: Date.now(),
              };
              return {
                progressInstances: [...state.progressInstances, instance],
                currentProgressBaseline: baseline,
                // Legacy support - only update if this is the current baseline
                progressMode:
                  baseline === state.currentProgressBaseline
                    ? mode
                    : state.progressMode,
                progressSteps:
                  baseline === state.currentProgressBaseline
                    ? [...progressSteps]
                    : state.progressSteps,
                currentStepId:
                  baseline === state.currentProgressBaseline
                    ? progressSteps.find((s) => s.status === "in_progress")
                        ?.id ||
                      progressSteps.find((s) => s.status === "pending")?.id ||
                      null
                    : state.currentStepId,
                progressInitTimestamp:
                  baseline === state.currentProgressBaseline
                    ? Date.now()
                    : state.progressInitTimestamp,
              };
            }
            // Update existing instance with deep copy
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? {
                      ...inst,
                      mode,
                      steps: [...progressSteps], // Deep copy array
                    }
                  : inst, // Keep old instances untouched
            );
            const currentStep =
              progressSteps.find((s) => s.status === "in_progress") ||
              progressSteps.find((s) => s.status === "pending");
            return {
              progressInstances: updatedInstances,
              currentProgressBaseline: baseline,
              // Legacy support - only update if this is the current baseline
              progressMode:
                baseline === state.currentProgressBaseline
                  ? mode
                  : state.progressMode,
              progressSteps:
                baseline === state.currentProgressBaseline
                  ? [...progressSteps]
                  : state.progressSteps,
              currentStepId:
                baseline === state.currentProgressBaseline
                  ? currentStep?.id || null
                  : state.currentStepId,
              progressInitTimestamp:
                baseline === state.currentProgressBaseline
                  ? instance.initTimestamp
                  : state.progressInitTimestamp,
            };
          });
        },
        updateProgressStep: (stepId, status, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] updateProgressStep called without baselineTimestamp",
            );
            return;
          }
          return set((state) => {
            // Find instance for this baseline
            const instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline,
            );
            if (!instance) {
              console.warn(
                `[PlaygroundStore] No progress instance found for baseline ${baseline}`,
              );
              return state;
            }
            // Update steps in instance with deep copy
            const updatedSteps = instance.steps.map((step) =>
              step.id === stepId ? { ...step, status } : { ...step },
            );
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, steps: updatedSteps } // New array reference
                  : inst, // Keep old instances untouched
            );
            // Update current instance's currentStepId only if this is the current baseline
            let newCurrentStepId = state.currentStepId;
            if (baseline === state.currentProgressBaseline) {
              if (status === "in_progress") {
                newCurrentStepId = stepId;
              } else if (
                (status === "completed" || status === "failed") &&
                state.currentStepId === stepId
              ) {
                newCurrentStepId = null;
              }
            }
            // Legacy support - update current progressSteps if this is the current instance
            const currentInstance = updatedInstances.find(
              (inst) =>
                inst.baselineTimestamp === state.currentProgressBaseline,
            );
            return {
              progressInstances: updatedInstances,
              currentStepId: newCurrentStepId,
              progressSteps:
                baseline === state.currentProgressBaseline
                  ? currentInstance?.steps || []
                  : state.progressSteps,
            };
          });
        },
        transitionProgress: (mode, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] transitionProgress called without baselineTimestamp",
            );
            // Fallback to legacy behavior
            return set((state) => {
              console.log("transitionProgress called (legacy):", {
                mode,
                currentMode: state.progressMode,
                modalSteps: state.progressSteps.length,
                inlineSteps: state.inlineProgressSteps.length,
              });
              if (mode === "inline") {
                if (
                  state.inlineProgressSteps.length === 0 &&
                  state.progressSteps.length > 0
                ) {
                  return {
                    progressMode: mode,
                    inlineProgressSteps: state.progressSteps,
                  };
                } else if (state.inlineProgressSteps.length > 0) {
                  return {
                    progressMode: mode,
                  };
                }
              }
              return {
                progressMode: mode,
              };
            });
          }
          return set((state) => {
            console.log("transitionProgress called:", {
              mode,
              baseline,
              currentBaseline: state.currentProgressBaseline,
            });

            // Find the instance for this baseline
            const instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline,
            );

            if (!instance) {
              console.warn(
                `[PlaygroundStore] No progress instance found for baseline ${baseline}`,
              );
              return state;
            }

            // Update the instance's mode
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, mode } // Update mode
                  : inst, // Keep old instances untouched
            );

            // Legacy support - only update if this is the current baseline
            const updatedInstance = updatedInstances.find(
              (inst) => inst.baselineTimestamp === baseline,
            );

            return {
              progressInstances: updatedInstances,
              currentProgressBaseline: baseline,
              // Legacy support
              progressMode:
                baseline === state.currentProgressBaseline
                  ? mode
                  : state.progressMode,
              inlineProgressSteps:
                baseline === state.currentProgressBaseline && mode === "inline"
                  ? updatedInstance?.steps || []
                  : state.inlineProgressSteps,
              progressSteps:
                baseline === state.currentProgressBaseline && mode === "modal"
                  ? updatedInstance?.steps || []
                  : state.progressSteps,
            };
          });
        },

        // Inline progress (separate from modal for testing both simultaneously)
        inlineProgressSteps: [],
        setInlineProgress: (steps) =>
          set((state) => ({
            inlineProgressSteps: steps,
            // Set timestamp only if not already set (first time inline progress appears)
            progressInitTimestamp: state.progressInitTimestamp || Date.now(),
          })),
        updateInlineProgressStep: (stepId, status, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] updateInlineProgressStep called without baselineTimestamp",
            );
            return;
          }
          return set((state) => {
            // Find instance for this baseline
            const instance = state.progressInstances.find(
              (inst) =>
                inst.baselineTimestamp === baseline && inst.mode === "inline",
            );
            if (!instance) {
              console.warn(
                `[PlaygroundStore] No inline progress instance found for baseline ${baseline}`,
              );
              return state;
            }
            // Update steps in instance with deep copy
            const updatedSteps = instance.steps.map((step) =>
              step.id === stepId ? { ...step, status } : { ...step },
            );
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline && inst.mode === "inline"
                  ? { ...inst, steps: updatedSteps } // New array reference
                  : inst, // Keep old instances untouched
            );
            // Legacy support - update current inlineProgressSteps only if this is the current baseline
            const currentInstance = updatedInstances.find(
              (inst) =>
                inst.baselineTimestamp === state.currentProgressBaseline &&
                inst.mode === "inline",
            );
            return {
              progressInstances: updatedInstances,
              inlineProgressSteps:
                baseline === state.currentProgressBaseline
                  ? currentInstance?.steps || []
                  : state.inlineProgressSteps,
            };
          });
        },

        // Edit timeline - support multiple instances (one per prompt)
        editTimelineInstances: [] as EditTimelineInstance[],
        currentEditTimelineBaseline: null as number | null,
        createNewEditTimelineInstance: (baselineTimestamp: number) =>
          set((state) => {
            const newInstance: EditTimelineInstance = {
              id: `edit_timeline_${baselineTimestamp}`,
              baselineTimestamp,
              entries: [],
              initTimestamp: Date.now(),
            };
            return {
              editTimelineInstances: [
                ...state.editTimelineInstances,
                newInstance,
              ],
              currentEditTimelineBaseline: baselineTimestamp,
            };
          }),
        addEditEntry: (entry, baselineTimestamp) => {
          // Deep copy entry to avoid reference sharing
          const newEntry = { ...entry };
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] addEditEntry called without baselineTimestamp",
            );
            return;
          }
          return set((state) => {
            // Find or create instance for this baseline
            let instance = state.editTimelineInstances.find(
              (inst) => inst.baselineTimestamp === baseline,
            );
            if (!instance) {
              // Create completely new instance
              instance = {
                id: `edit_timeline_${baseline}`,
                baselineTimestamp: baseline,
                entries: [],
                initTimestamp: newEntry.timestamp,
              };
              const updatedInstances = [
                ...state.editTimelineInstances,
                instance,
              ];
              // Add entry to new instance
              const finalInstances = updatedInstances.map((inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, entries: [{ ...newEntry }] } // Deep copy entry
                  : inst,
              );
              // Legacy support - only update if this is the current baseline
              const allEntries = finalInstances.flatMap((inst) => inst.entries);
              return {
                editTimelineInstances: finalInstances,
                currentEditTimelineBaseline: baseline,
                editTimeline:
                  baseline === state.currentEditTimelineBaseline
                    ? [{ ...newEntry }]
                    : state.editTimeline,
                editTimelineInitTimestamp:
                  baseline === state.currentEditTimelineBaseline
                    ? newEntry.timestamp
                    : state.editTimelineInitTimestamp,
              };
            }
            // Add entry to existing instance with deep copy
            const updatedInstances = state.editTimelineInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? {
                      ...inst,
                      entries: [...inst.entries, { ...newEntry }], // Deep copy entry
                    }
                  : inst, // Keep old instances untouched
            );
            // Legacy support - get all entries from all instances
            const allEntries = updatedInstances.flatMap((inst) => inst.entries);
            return {
              editTimelineInstances: updatedInstances,
              currentEditTimelineBaseline: baseline,
              editTimeline: allEntries,
              editTimelineInitTimestamp:
                baseline === state.currentEditTimelineBaseline
                  ? instance.initTimestamp
                  : state.editTimelineInitTimestamp,
            };
          });
        },
        clearEditTimeline: () =>
          set({
            editTimelineInstances: [],
            currentEditTimelineBaseline: null,
            editTimeline: [],
            editTimelineInitTimestamp: null,
          }),
        isEditTimelineOpen: true, // Default to open so users see edits immediately
        toggleEditTimeline: () =>
          set((state) => ({ isEditTimelineOpen: !state.isEditTimelineOpen })),
        setEditTimelineOpen: (open) => set({ isEditTimelineOpen: open }),

        // Legacy support - edit timeline
        editTimeline: [] as EditTimelineEntry[],
        editTimelineInitTimestamp: null as number | null,

        // Suggestions
        suggestions: [],
        addSuggestion: (suggestion) =>
          set((state) => ({
            suggestions: [
              ...state.suggestions,
              { ...suggestion, timestamp: suggestion.timestamp || Date.now() },
            ],
          })),
        removeSuggestion: (id) =>
          set((state) => ({
            suggestions: state.suggestions.filter((s) => s.id !== id),
          })),
        clearSuggestions: () => set({ suggestions: [] }),

        // Multi-select
        multiselect: null,
        setMultiselect: (multiselect) => set({ multiselect }),

        // Question state (LLM Contract)
        streamState: "completed" as
          | "streaming"
          | "awaiting_question"
          | "completed",
        currentQuestionBatchId: null,
        setStreamState: (state) =>
          set((current) => ({
            streamState: state,
            currentQuestionBatchId:
              state === "awaiting_question"
                ? current.currentQuestionBatchId
                : null,
          })),

        // Active questions from LLM
        questions: [] as Array<{
          q_id: string;
          backendQId: string;
          type: QuestionType;
          label: string;
          isSkippable: boolean;
          content: QuestionContent;
          optionIdByLabel?: Record<string, string>;
          eventType: "chat.question" | "chat.suggestion";
          batchId: string;
          timestamp: number;
        }>,
        addQuestion: (question) =>
          set((state) => {
            const payload =
              (question as { payload?: Record<string, unknown> }).payload ?? {};
            const nestedQuestion =
              payload.question && typeof payload.question === "object"
                ? (payload.question as Record<string, unknown>)
                : {};
            const qId =
              (nestedQuestion.question_id as string | undefined) ||
              (payload.q_id as string | undefined) ||
              (payload.question_id as string | undefined) ||
              (payload.id as string | undefined) ||
              `q_${Date.now()}`;
            const backendQId = qId;
            const rawType = String(
              nestedQuestion.question_type ??
                payload.type ??
                payload.question_type ??
                "open_ended",
            ).toLowerCase();
            const normalizedType: QuestionType =
              question.event_type === "chat.suggestion"
                ? "multi_select"
                : rawType === "mcq" ||
                    rawType === "single_select" ||
                    rawType === "multiple_choice"
                  ? "mcq"
                  : rawType === "multi_select" || rawType === "multiselect"
                    ? "multi_select"
                    : rawType === "form"
                      ? "form"
                      : "open_ended";
            const label = String(
              nestedQuestion.question ??
                payload.label ??
                payload.question ??
                "",
            );
            const isSkippable = Boolean(
              payload.isSkippable ??
              payload.is_skippable ??
              !(nestedQuestion.required as boolean | undefined),
            );

            const rawContent =
              (payload.content as Record<string, unknown> | undefined) ?? {};
            const rawOptions =
              (nestedQuestion.options as unknown[] | undefined) ||
              (rawContent.options as unknown[] | undefined) ||
              (payload.options as unknown[] | undefined) ||
              [];
            const optionIdByLabel: Record<string, string> = {};
            const options = rawOptions
              .map((option) => {
                if (typeof option === "string") return option;
                if (option && typeof option === "object") {
                  const optionObj = option as Record<string, unknown>;
                  const normalizedLabel = String(
                    optionObj.label ?? optionObj.text ?? optionObj.value ?? "",
                  );
                  const optionId = String(
                    optionObj.option_id ??
                      optionObj.id ??
                      optionObj.value ??
                      "",
                  );
                  if (normalizedLabel && optionId) {
                    optionIdByLabel[normalizedLabel] = optionId;
                  }
                  return normalizedLabel;
                }
                return "";
              })
              .filter((option) => option.length > 0);

            const questionData =
              normalizedType === "open_ended"
                ? {
                    q_id: qId,
                    type: normalizedType,
                    label,
                    isSkippable,
                    content: {},
                  }
                : normalizedType === "form"
                  ? {
                      q_id: qId,
                      type: normalizedType,
                      label,
                      isSkippable,
                      content: {
                        fields: (rawContent.fields as any[]) || [],
                      },
                    }
                  : {
                      q_id: qId,
                      type: normalizedType,
                      label,
                      isSkippable,
                      content: {
                        options,
                      },
                    };
            const batchId =
              state.currentQuestionBatchId ?? `q_batch_${Date.now()}`;
            const localQId = `${qId}__${batchId}`;
            const hasDuplicateLocalId = state.questions.some(
              (q) => q.q_id === localQId,
            );
            if (hasDuplicateLocalId) {
              return { currentQuestionBatchId: batchId };
            }
            return {
              currentQuestionBatchId: batchId,
              questions: [
                ...state.questions,
                {
                  q_id: localQId,
                  backendQId,
                  type: questionData.type,
                  label: questionData.label,
                  isSkippable: questionData.isSkippable,
                  content: questionData.content,
                  optionIdByLabel:
                    Object.keys(optionIdByLabel).length > 0
                      ? optionIdByLabel
                      : undefined,
                  eventType: question.event_type,
                  batchId,
                  timestamp: Date.now(),
                },
              ],
            };
          }),
        removeQuestion: (q_id) =>
          set((state) => ({
            questions: state.questions.filter((q) => q.q_id !== q_id),
          })),
        clearQuestions: () =>
          set({ questions: [], currentQuestionBatchId: null }),

        // Answers to questions (keyed by q_id)
        questionAnswers: {} as Record<
          string,
          | { type: "open_ended"; answer: string; skipped: boolean }
          | { type: "mcq"; selectedOption: string; skipped: boolean }
          | {
              type: "multi_select";
              selectedOptions: string[];
              skipped: boolean;
            }
          | {
              type: "form";
              answers: Array<{ label: string; answer: string | string[] }>;
              skipped: boolean;
            }
        >,
        setQuestionAnswer: (q_id, answer) =>
          set((state) => ({
            questionAnswers: {
              ...state.questionAnswers,
              [q_id]: answer,
            },
          })),
        clearQuestionAnswers: () => set({ questionAnswers: {} }),

        // Submission state
        submittedQuestionIds: {} as Record<string, boolean>,
        markQuestionsSubmitted: (q_ids: string[]) =>
          set((state) => {
            const next = { ...state.submittedQuestionIds };
            q_ids.forEach((id) => {
              next[id] = true;
            });
            return { submittedQuestionIds: next };
          }),

        // Errors
        errors: [],
        addError: (error) =>
          set((state) => ({
            errors: [
              ...state.errors,
              {
                ...error,
                id: `err_${Date.now()}_${Math.random()
                  .toString(36)
                  .substr(2, 9)}`,
                timestamp: Date.now(),
              },
            ],
          })),
        clearErrors: () => set({ errors: [] }),

        // Reset function for cleanup
        reset: () => {
          set({
            messages: [],
            inputValue: "",
            isGenerating: false,
            mentionedFiles: [],
            isStreaming: false,
            isPreviewLoading: false,
            isThinking: false,
            thinkingDuration: null,
            thinkingEntries: [],
            previewUrl: null,
            publishedUrl: null,
            previewMode: "live",
            timelineBuildSelection: null,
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
            suggestions: [],
            errors: [],
            multiselect: null,
            promptHistoryIds: [],
            currentPromptId: null,
            currentPromptValue: null,
            conversationId: null,
            chatId: null,
            streamState: "completed",
            currentQuestionBatchId: null,
            questions: [],
            questionAnswers: {},
            submittedQuestionIds: {},
            modelFamily: DEFAULT_MODEL_FAMILY,
            isVisualEditEnabled: false,
          });
        },
      }),
      {
        name: "n0-playground-v1", // Base storage key
        storage: createJSONStorage(() => sessionStorage),
        partialize: (state) => {
          // Only persist non-transient fields
          return {
            // UI preferences
            mobileView: state.mobileView,
            desktopContentView: state.desktopContentView,
            deviceView: state.deviceView,
            isChatSidebarOpen: state.isChatSidebarOpen,
            isVisualEditEnabled: state.isVisualEditEnabled,

            // Messages and history
            messages: state.messages,
            mentionedFiles: state.mentionedFiles,
            promptHistoryIds: state.promptHistoryIds,
            currentPromptId: state.currentPromptId,
            promptHistory: state.promptHistory,

            // Progress and edit timeline instances
            progressInstances: state.progressInstances,
            editTimelineInstances: state.editTimelineInstances,

            // Suggestions and errors
            suggestions: state.suggestions,
            errors: state.errors,
            thinkingEntries: state.thinkingEntries,
            thinkingDuration: state.thinkingDuration,
            questions: state.questions,
            questionAnswers: state.questionAnswers,
            submittedQuestionIds: state.submittedQuestionIds,
            streamState: state.streamState,
            currentQuestionBatchId: state.currentQuestionBatchId,
            multiselect: state.multiselect,
            currentPromptValue: state.currentPromptValue,

            // Project/chat identifiers
            projectId: state.projectId,
            chatId: state.chatId,
            conversationId: state.conversationId,

            // Preview URL (but status will be reset on rehydration)
            previewUrl: state.previewUrl,
            publishedUrl: state.publishedUrl,
            previewMode: state.previewMode,

            // Legacy support fields (for backward compatibility)
            progressMode: state.progressMode,
            progressSteps: state.progressSteps,
            progressInitTimestamp: state.progressInitTimestamp,
            inlineProgressSteps: state.inlineProgressSteps,
            editTimeline: state.editTimeline,
            editTimelineInitTimestamp: state.editTimelineInitTimestamp,
            isEditTimelineOpen: state.isEditTimelineOpen,

            modelFamily: state.modelFamily,
          };
        },
        // Handle rehydration
        onRehydrateStorage: () => (state) => {
          if (state) {
            // Reset transient fields on rehydration
            state.isStreaming = false;
            state.isGenerating = false;
            state.isPreviewLoading = false;
            state.isThinking = false;
            // Preserve past thinking timeline entries across reloads so repeated
            // thinking.start/end cycles remain visible in chat history. Any
            // active in-flight entries are finalized as inactive on rehydrate.
            state.thinkingEntries = (state.thinkingEntries || []).map((entry) =>
              entry.isActive ? { ...entry, isActive: false } : entry,
            );
            state.thinkingDuration =
              state.thinkingEntries[state.thinkingEntries.length - 1]
                ?.durationMs ?? null;
            state.inputValue = "";
            state.previewMode = "live";
            state.timelineBuildSelection = null;
            if (!state.modelFamily) {
              state.modelFamily = DEFAULT_MODEL_FAMILY;
            }
          }
        },
      },
    ),
    { name: "playground-store" },
  ),
);

export const selectCurrentModalProgressInstance = (state: PlaygroundState) => {
  const byBaseline = state.progressInstances.find(
    (instance) =>
      instance.mode === "modal" &&
      instance.baselineTimestamp === state.currentProgressBaseline,
  );
  if (byBaseline) return byBaseline;

  const modalInstances = state.progressInstances.filter(
    (instance) => instance.mode === "modal",
  );
  return modalInstances[modalInstances.length - 1] ?? null;
};

export const selectCurrentInlineProgressInstance = (state: PlaygroundState) => {
  const byBaseline = state.progressInstances.find(
    (instance) =>
      instance.mode === "inline" &&
      instance.baselineTimestamp === state.currentProgressBaseline,
  );
  if (byBaseline) return byBaseline;

  const inlineInstances = state.progressInstances.filter(
    (instance) => instance.mode === "inline",
  );
  return inlineInstances[inlineInstances.length - 1] ?? null;
};

export const selectInlineProgressInstances = (state: PlaygroundState) =>
  state.progressInstances.filter((instance) => instance.mode === "inline");

export const selectCurrentEditTimelineInstance = (state: PlaygroundState) => {
  const byBaseline = state.editTimelineInstances.find(
    (instance) =>
      instance.baselineTimestamp === state.currentEditTimelineBaseline,
  );
  if (byBaseline) return byBaseline;

  const withEntries = state.editTimelineInstances.filter(
    (instance) => instance.entries.length > 0,
  );
  return withEntries[withEntries.length - 1] ?? null;
};
