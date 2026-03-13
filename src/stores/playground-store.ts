import { create } from "zustand";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import {
  ChatMessage,
  DesktopContentView,
  PlaygroundView,
  DeviceView,
} from "@/components/Playground/types";
import {
  ProgressStep,
  ProgressStepStatus,
  MultiselectOption,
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

  // Preview state
  previewUrl: string | null;
  setPreviewUrl: (url: string | null) => void;
  isPreviewLoading: boolean;
  setIsPreviewLoading: (loading: boolean) => void;

  // Device view state (desktop/tablet/mobile)
  deviceView: DeviceView;
  setDeviceView: (view: DeviceView) => void;
  toggleDeviceView: () => void;

  // Sidebar state
  isChatSidebarOpen: boolean;
  toggleChatSidebar: () => void;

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
    prompt_id: string;
    storage_data: any;
    created_at: string;
    updated_at: string;
  }>;
  setPromptHistory: (
    history: Array<{
      id: string;
      project_id: string;
      project_chat_id: string;
      prompt_id: string;
      storage_data: any;
      created_at: string;
      updated_at: string;
    }>
  ) => void;

  // Current prompt value - tracks the current user prompt being processed
  currentPromptValue: string | null;
  setCurrentPromptValue: (prompt: string | null) => void;

  // Thinking state
  isThinking: boolean;
  thinkingDuration: number | null;
  setThinking: (thinking: boolean, duration?: number) => void;

  // Progress state - support multiple instances (one per prompt)
  progressInstances: ProgressInstance[];
  currentProgressBaseline: number | null; // Current prompt's baseline for adding progress
  setProgress: (
    mode: "modal" | "inline" | null,
    steps?: ProgressStep[],
    baselineTimestamp?: number
  ) => void;
  updateProgressStep: (
    stepId: string,
    status: ProgressStepStatus,
    baselineTimestamp?: number
  ) => void;
  transitionProgress: (
    mode: "modal" | "inline",
    baselineTimestamp?: number
  ) => void;
  createNewProgressInstance: (baselineTimestamp: number) => void;
  setInlineProgress: (
    steps: ProgressStep[],
    baselineTimestamp?: number
  ) => void;
  updateInlineProgressStep: (
    stepId: string,
    status: ProgressStepStatus,
    baselineTimestamp?: number
  ) => void;

  // Edit timeline - support multiple instances (one per prompt)
  editTimelineInstances: EditTimelineInstance[];
  currentEditTimelineBaseline: number | null; // Current prompt's baseline for adding entries
  addEditEntry: (entry: EditTimelineEntry, baselineTimestamp?: number) => void;
  upsertEditStart: (
    path: string,
    content: string,
    baselineTimestamp?: number
  ) => void;
  completeEditEntry: (
    path: string,
    duration_ms?: number,
    baselineTimestamp?: number
  ) => void;
  createNewEditTimelineInstance: (baselineTimestamp: number) => void;
  clearEditTimeline: () => void;
  isEditTimelineOpen: boolean;
  toggleEditTimeline: () => void;
  setEditTimelineOpen: (open: boolean) => void;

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
    } | null
  ) => void;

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

const createUiSlice = (set: any) => ({
  mobileView: "chat" as PlaygroundView,
  setMobileView: (view: PlaygroundView) => set({ mobileView: view }),
  desktopContentView: "preview" as DesktopContentView,
  setDesktopContentView: (view: DesktopContentView) =>
    set({ desktopContentView: view }),
  deviceView: "desktop" as DeviceView,
  setDeviceView: (view: DeviceView) => set({ deviceView: view }),
  toggleDeviceView: () =>
    set((state: PlaygroundState) => {
      if (state.deviceView === "desktop") return { deviceView: "tablet" };
      if (state.deviceView === "tablet") return { deviceView: "mobile" };
      return { deviceView: "desktop" };
    }),
  isChatSidebarOpen: true,
  toggleChatSidebar: () =>
    set((state: PlaygroundState) => ({
      isChatSidebarOpen: !state.isChatSidebarOpen,
    })),
});

const createStreamSlice = (set: any) => ({
  isStreaming: false,
  setIsStreaming: (streaming: boolean) => set({ isStreaming: streaming }),
  conversationId: null as string | null,
  setConversationId: (id: string | null) => set({ conversationId: id }),
  projectId: null as string | null,
  setProjectId: (id: string | null) => set({ projectId: id }),
  chatId: null as string | null,
  setChatId: (id: string | null) => set({ chatId: id }),
  currentPromptValue: null as string | null,
  setCurrentPromptValue: (prompt: string | null) =>
    set({ currentPromptValue: prompt }),
});

const createHistorySlice = (set: any) => ({
  promptHistoryIds: [] as string[],
  currentPromptId: null as string | null,
  setPromptHistoryIds: (ids: string[]) => set({ promptHistoryIds: ids }),
  addPromptHistoryId: (id: string) =>
    set((state: PlaygroundState) => {
      if (!state.promptHistoryIds.includes(id)) {
        return { promptHistoryIds: [...state.promptHistoryIds, id] };
      }
      return state;
    }),
  setCurrentPromptId: (id: string | null) => set({ currentPromptId: id }),
  clearCurrentPrompt: () => set({ currentPromptId: null }),
  promptHistory: [] as Array<{
    id: string;
    project_id: string;
    project_chat_id: string;
    prompt_id: string;
    storage_data: any;
    created_at: string;
    updated_at: string;
  }>,
  setPromptHistory: (
    history: Array<{
      id: string;
      project_id: string;
      project_chat_id: string;
      prompt_id: string;
      storage_data: any;
      created_at: string;
      updated_at: string;
    }>
  ) => set({ promptHistory: history }),
});

const createErrorsSlice = (set: any) => ({
  errors: [] as Array<{
    id: string;
    scope: string;
    message: string;
    details?: string;
    timestamp: number;
  }>,
  addError: (error: { scope: string; message: string; details?: string }) =>
    set((state: PlaygroundState) => ({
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
});

export const usePlaygroundStore = create<PlaygroundState>()(
  devtools(
    persist(
      (set) => ({
        ...createUiSlice(set),
        ...createStreamSlice(set),
        ...createHistorySlice(set),
        ...createErrorsSlice(set),

        // Messages
        messages: [],
        setMessages: (messages) => set({ messages }),
        addMessage: (message) =>
          set((state) => ({ messages: [...state.messages, message] })),
        updateMessage: (id, updates) =>
          set((state) => ({
            messages: state.messages.map((msg) =>
              msg.id === id ? { ...msg, ...updates } : msg
            ),
          })),

        // Input
        inputValue: "",
        setInputValue: (value) => set({ inputValue: value }),
        isGenerating: false,
        setIsGenerating: (generating) => set({ isGenerating: generating }),

        // Preview
        previewUrl: null,
        setPreviewUrl: (url) => set({ previewUrl: url }),
        isPreviewLoading: false,
        setIsPreviewLoading: (loading) => set({ isPreviewLoading: loading }),
        // Thinking
        isThinking: false,
        thinkingDuration: null,
        setThinking: (thinking, duration) =>
          set({
            isThinking: thinking,
            thinkingDuration: duration || null,
          }),

        // Progress - support multiple instances (one per prompt)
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
              progressInstances: state.progressInstances.filter(
                (inst) =>
                  inst.baselineTimestamp !== state.currentProgressBaseline
              ),
            }));
          }
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] setProgress called without baselineTimestamp"
            );
            return;
          }
          return set((state) => {
            // Find or create instance for this baseline
            let instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline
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
                  : inst // Keep old instances untouched
            );
            return {
              progressInstances: updatedInstances,
              currentProgressBaseline: baseline,
            };
          });
        },
        updateProgressStep: (stepId, status, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] updateProgressStep called without baselineTimestamp"
            );
            return;
          }
          return set((state) => {
            // Find instance for this baseline
            const instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline
            );
            if (!instance) {
              console.warn(
                `[PlaygroundStore] No progress instance found for baseline ${baseline}`
              );
              return state;
            }
            // Update steps in instance with deep copy
            const updatedSteps = instance.steps.map((step) =>
              step.id === stepId ? { ...step, status } : { ...step }
            );
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, steps: updatedSteps } // New array reference
                  : inst // Keep old instances untouched
            );
            return {
              progressInstances: updatedInstances,
            };
          });
        },
        transitionProgress: (mode, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] transitionProgress called without baselineTimestamp"
            );
            return;
          }
          return set((state) => {
            console.log("transitionProgress called:", {
              mode,
              baseline,
              currentBaseline: state.currentProgressBaseline,
            });

            // Find the instance for this baseline
            const instance = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline
            );

            if (!instance) {
              console.warn(
                `[PlaygroundStore] No progress instance found for baseline ${baseline}`
              );
              return state;
            }

            // Update the instance's mode
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, mode } // Update mode
                  : inst // Keep old instances untouched
            );

            // Legacy support - only update if this is the current baseline
            const updatedInstance = updatedInstances.find(
              (inst) => inst.baselineTimestamp === baseline
            );

            return {
              progressInstances: updatedInstances,
              currentProgressBaseline: baseline,
            };
          });
        },

        setInlineProgress: (steps, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) return;
          set((state) => {
            const existing = state.progressInstances.find(
              (inst) => inst.baselineTimestamp === baseline
            );
            if (existing) {
              return {
                progressInstances: state.progressInstances.map((inst) =>
                  inst.baselineTimestamp === baseline
                    ? { ...inst, mode: "inline", steps: steps.map((s) => ({ ...s })) }
                    : inst
                ),
                currentProgressBaseline: baseline,
              };
            }
            return {
              progressInstances: [
                ...state.progressInstances,
                {
                  id: `progress_${baseline}`,
                  baselineTimestamp: baseline,
                  mode: "inline",
                  steps: steps.map((s) => ({ ...s })),
                  initTimestamp: Date.now(),
                },
              ],
              currentProgressBaseline: baseline,
            };
          });
        },
        updateInlineProgressStep: (stepId, status, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) {
            console.warn(
              "[PlaygroundStore] updateInlineProgressStep called without baselineTimestamp"
            );
            return;
          }
          return set((state) => {
            // Find instance for this baseline
            const instance = state.progressInstances.find(
              (inst) =>
                inst.baselineTimestamp === baseline && inst.mode === "inline"
            );
            if (!instance) {
              console.warn(
                `[PlaygroundStore] No inline progress instance found for baseline ${baseline}`
              );
              return state;
            }
            // Update steps in instance with deep copy
            const updatedSteps = instance.steps.map((step) =>
              step.id === stepId ? { ...step, status } : { ...step }
            );
            const updatedInstances = state.progressInstances.map(
              (inst) =>
                inst.baselineTimestamp === baseline && inst.mode === "inline"
                  ? { ...inst, steps: updatedSteps } // New array reference
                  : inst // Keep old instances untouched
            );
            return {
              progressInstances: updatedInstances,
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
              "[PlaygroundStore] addEditEntry called without baselineTimestamp"
            );
            return;
          }
          return set((state) => {
            // Find or create instance for this baseline
            let instance = state.editTimelineInstances.find(
              (inst) => inst.baselineTimestamp === baseline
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
                  : inst
              );
              return {
                editTimelineInstances: finalInstances,
                currentEditTimelineBaseline: baseline,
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
                  : inst // Keep old instances untouched
            );
            return {
              editTimelineInstances: updatedInstances,
              currentEditTimelineBaseline: baseline,
            };
          });
        },
        upsertEditStart: (path, content, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) return;
          set((state) => {
            const target = state.editTimelineInstances.find(
              (inst) => inst.baselineTimestamp === baseline
            );
            const now = Date.now();
            if (!target) {
              const created: EditTimelineInstance = {
                id: `edit_timeline_${baseline}`,
                baselineTimestamp: baseline,
                initTimestamp: now,
                entries: [
                  {
                    id: `edit_start_${now}_${Math.random().toString(36).substr(2, 9)}`,
                    type: "start",
                    path,
                    timestamp: now,
                    content,
                  },
                ],
              };
              return {
                editTimelineInstances: [...state.editTimelineInstances, created],
                currentEditTimelineBaseline: baseline,
              };
            }

            const existingStart = target.entries
              .filter((e) => e.path === path && e.type === "start")
              .sort((a, b) => b.timestamp - a.timestamp)[0];

            const updatedEntries = existingStart
              ? target.entries.map((e) =>
                  e.id === existingStart.id
                    ? {
                        ...e,
                        content: `${e.content || ""}${content}`,
                        timestamp: now,
                      }
                    : e
                )
              : [
                  ...target.entries,
                  {
                    id: `edit_start_${now}_${Math.random().toString(36).substr(2, 9)}`,
                    type: "start" as const,
                    path,
                    timestamp: now,
                    content,
                  },
                ];

            return {
              editTimelineInstances: state.editTimelineInstances.map((inst) =>
                inst.baselineTimestamp === baseline
                  ? { ...inst, entries: updatedEntries }
                  : inst
              ),
              currentEditTimelineBaseline: baseline,
            };
          });
        },
        completeEditEntry: (path, duration_ms, baselineTimestamp) => {
          const baseline = baselineTimestamp;
          if (!baseline) return;
          set((state) => {
            const now = Date.now();
            return {
              editTimelineInstances: state.editTimelineInstances.map((inst) => {
                if (inst.baselineTimestamp !== baseline) return inst;
                const filtered = inst.entries.filter(
                  (entry) => !(entry.path === path && entry.type === "start")
                );
                return {
                  ...inst,
                  entries: [
                    ...filtered,
                    {
                      id: `edit_end_${now}_${Math.random()
                        .toString(36)
                        .substr(2, 9)}`,
                      type: "end",
                      path,
                      timestamp: now,
                      duration_ms,
                    },
                  ],
                };
              }),
              currentEditTimelineBaseline: baseline,
            };
          });
        },
        clearEditTimeline: () =>
          set({
            editTimelineInstances: [],
            currentEditTimelineBaseline: null,
          }),
        isEditTimelineOpen: true, // Default to open so users see edits immediately
        toggleEditTimeline: () =>
          set((state) => ({ isEditTimelineOpen: !state.isEditTimelineOpen })),
        setEditTimelineOpen: (open) => set({ isEditTimelineOpen: open }),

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

        // Reset function for cleanup
        reset: () => {
          set({
            messages: [],
            inputValue: "",
            isGenerating: false,
            isStreaming: false,
            isPreviewLoading: false,
            isThinking: false,
            thinkingDuration: null,
            previewUrl: null,
            progressInstances: [],
            currentProgressBaseline: null,
            editTimelineInstances: [],
            currentEditTimelineBaseline: null,
            suggestions: [],
            errors: [],
            multiselect: null,
            promptHistoryIds: [],
            currentPromptId: null,
            currentPromptValue: null,
            conversationId: null,
            chatId: null,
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

            // Messages and history
            messages: state.messages,
            promptHistoryIds: state.promptHistoryIds,
            currentPromptId: state.currentPromptId,
            promptHistory: state.promptHistory,

            // Progress and edit timeline instances
            progressInstances: state.progressInstances,
            editTimelineInstances: state.editTimelineInstances,

            // Suggestions and errors
            suggestions: state.suggestions,
            errors: state.errors,

            // Project/chat identifiers
            projectId: state.projectId,
            chatId: state.chatId,
            conversationId: state.conversationId,

            // Preview URL (but status will be reset on rehydration)
            previewUrl: state.previewUrl,

            isEditTimelineOpen: state.isEditTimelineOpen,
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
            state.thinkingDuration = null;
            state.inputValue = "";
          }
        },
      }
    ),
    { name: "playground-store" }
  )
);

export const selectCurrentProgressInstance = (state: PlaygroundState) => {
  if (state.currentProgressBaseline !== null) {
    const byBaseline = state.progressInstances.find(
      (inst) => inst.baselineTimestamp === state.currentProgressBaseline
    );
    if (byBaseline) return byBaseline;
  }
  return state.progressInstances[state.progressInstances.length - 1] ?? null;
};

export const selectCurrentModalProgressInstance = (state: PlaygroundState) =>
  state.progressInstances
    .filter((inst) => inst.mode === "modal" && inst.steps.length > 0)
    .sort((a, b) => b.initTimestamp - a.initTimestamp)[0] ?? null;

export const selectInlineProgressInstances = (state: PlaygroundState) =>
  state.progressInstances.filter(
    (inst) => inst.mode === "inline" && inst.steps.length > 0
  );

export const selectCurrentEditTimelineInstance = (state: PlaygroundState) => {
  if (state.currentEditTimelineBaseline !== null) {
    const byBaseline = state.editTimelineInstances.find(
      (inst) => inst.baselineTimestamp === state.currentEditTimelineBaseline
    );
    if (byBaseline) return byBaseline;
  }
  const withEntries = state.editTimelineInstances.filter(
    (inst) => inst.entries.length > 0
  );
  return withEntries.sort((a, b) => b.initTimestamp - a.initTimestamp)[0] ?? null;
};

