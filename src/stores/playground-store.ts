import { create } from "zustand";
import { devtools } from "zustand/middleware";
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

  // Initial prompt for new projects (temporary, cleared after use)
  initialPrompt: string | null;
  setInitialPrompt: (prompt: string | null) => void;

  // Thinking state
  isThinking: boolean;
  thinkingDuration: number | null;
  setThinking: (thinking: boolean, duration?: number) => void;

  // Progress state
  progressMode: "modal" | "inline" | null;
  progressSteps: ProgressStep[];
  currentStepId: string | null;
  progressInitTimestamp: number | null;
  setProgress: (
    mode: "modal" | "inline" | null,
    steps?: ProgressStep[]
  ) => void;
  updateProgressStep: (stepId: string, status: ProgressStepStatus) => void;
  transitionProgress: (mode: "modal" | "inline") => void;

  // Inline progress (separate from modal for testing both simultaneously)
  inlineProgressSteps: ProgressStep[];
  setInlineProgress: (steps: ProgressStep[]) => void;
  updateInlineProgressStep: (
    stepId: string,
    status: ProgressStepStatus
  ) => void;

  // Edit timeline
  editTimeline: EditTimelineEntry[];
  editTimelineInitTimestamp: number | null;
  addEditEntry: (entry: EditTimelineEntry) => void;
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
}

export const usePlaygroundStore = create<PlaygroundState>()(
  devtools(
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

      // SSE & Stream
      isStreaming: false,
      setIsStreaming: (streaming) => set({ isStreaming: streaming }),
      conversationId: null,
      setConversationId: (id) => set({ conversationId: id }),
      projectId: null,
      setProjectId: (id) => set({ projectId: id }),

      // Initial prompt
      initialPrompt: null,
      setInitialPrompt: (prompt) => set({ initialPrompt: prompt }),

      // Thinking
      isThinking: false,
      thinkingDuration: null,
      setThinking: (thinking, duration) =>
        set({
          isThinking: thinking,
          thinkingDuration: duration || null,
        }),

      // Progress
      progressMode: null,
      progressSteps: [],
      currentStepId: null,
      progressInitTimestamp: null,
      setProgress: (mode, steps) => {
        const progressSteps = steps || [];
        // Find the first in_progress step, or first pending step
        const currentStep =
          progressSteps.find((s) => s.status === "in_progress") ||
          progressSteps.find((s) => s.status === "pending");
        return set((state) => ({
          progressMode: mode,
          progressSteps,
          currentStepId: currentStep?.id || null,
          // Set timestamp only if not already set (first time progress appears)
          progressInitTimestamp: state.progressInitTimestamp || Date.now(),
        }));
      },
      updateProgressStep: (stepId, status) =>
        set((state) => {
          const updatedSteps = state.progressSteps.map((step) =>
            step.id === stepId ? { ...step, status } : step
          );
          // Update currentStepId: set to stepId if in_progress
          // Clear if current step is done/failed (next step will be set to in_progress by backend)
          let newCurrentStepId = state.currentStepId;
          if (status === "in_progress") {
            newCurrentStepId = stepId;
          } else if (
            (status === "completed" || status === "failed") &&
            state.currentStepId === stepId
          ) {
            // Current step is done/failed, clear currentStepId
            // Backend will send next progress.update to set next step to in_progress
            newCurrentStepId = null;
          }
          return {
            progressSteps: updatedSteps,
            currentStepId: newCurrentStepId,
          };
        }),
      transitionProgress: (mode) =>
        set((state) => {
          console.log("transitionProgress called:", {
            mode,
            currentMode: state.progressMode,
            modalSteps: state.progressSteps.length,
            inlineSteps: state.inlineProgressSteps.length,
          });
          // When transitioning to inline, move modal steps to inline if inline is empty
          if (mode === "inline") {
            if (
              state.inlineProgressSteps.length === 0 &&
              state.progressSteps.length > 0
            ) {
              // Move modal steps to inline
              return {
                progressMode: mode,
                inlineProgressSteps: state.progressSteps,
                // Keep currentStepId for inline
              };
            } else if (state.inlineProgressSteps.length > 0) {
              // Inline already has steps, just change mode
              return {
                progressMode: mode,
              };
            }
          }
          // When transitioning to modal, keep modal steps
          return {
            progressMode: mode,
            // Keep existing steps and current step
          };
        }),

      // Inline progress (separate from modal for testing both simultaneously)
      inlineProgressSteps: [],
      setInlineProgress: (steps) =>
        set((state) => ({
          inlineProgressSteps: steps,
          // Set timestamp only if not already set (first time inline progress appears)
          progressInitTimestamp: state.progressInitTimestamp || Date.now(),
        })),
      updateInlineProgressStep: (stepId, status) =>
        set((state) => ({
          inlineProgressSteps: state.inlineProgressSteps.map((step) =>
            step.id === stepId ? { ...step, status } : step
          ),
          // Note: inline progress doesn't use currentStepId, it finds active step by status
        })),

      // Edit timeline
      editTimeline: [],
      editTimelineInitTimestamp: null,
      addEditEntry: (entry) =>
        set((state) => ({
          editTimeline: [...state.editTimeline, entry],
          // Set timestamp only if not already set (first time edit appears)
          editTimelineInitTimestamp:
            state.editTimelineInitTimestamp || entry.timestamp,
        })),
      clearEditTimeline: () => set({ editTimeline: [] }),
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
    }),
    { name: "playground-store" }
  )
);
