import { useShallow } from "zustand/react/shallow";
import { usePlaygroundStore } from "@/stores/playground-store";

export const usePlaygroundUiSlice = () =>
  usePlaygroundStore(
    useShallow((state) => ({
      mobileView: state.mobileView,
      setMobileView: state.setMobileView,
      desktopContentView: state.desktopContentView,
      setDesktopContentView: state.setDesktopContentView,
      deviceView: state.deviceView,
      setDeviceView: state.setDeviceView,
      toggleDeviceView: state.toggleDeviceView,
      isChatSidebarOpen: state.isChatSidebarOpen,
      toggleChatSidebar: state.toggleChatSidebar,
    }))
  );

export const usePlaygroundStreamSlice = () =>
  usePlaygroundStore(
    useShallow((state) => ({
      isStreaming: state.isStreaming,
      setIsStreaming: state.setIsStreaming,
      isGenerating: state.isGenerating,
      setIsGenerating: state.setIsGenerating,
      conversationId: state.conversationId,
      setConversationId: state.setConversationId,
      projectId: state.projectId,
      setProjectId: state.setProjectId,
      chatId: state.chatId,
      setChatId: state.setChatId,
      currentPromptValue: state.currentPromptValue,
      setCurrentPromptValue: state.setCurrentPromptValue,
    }))
  );

export const usePlaygroundHistorySlice = () =>
  usePlaygroundStore(
    useShallow((state) => ({
      promptHistory: state.promptHistory,
      setPromptHistory: state.setPromptHistory,
      promptHistoryIds: state.promptHistoryIds,
      setPromptHistoryIds: state.setPromptHistoryIds,
      addPromptHistoryId: state.addPromptHistoryId,
      currentPromptId: state.currentPromptId,
      setCurrentPromptId: state.setCurrentPromptId,
      clearCurrentPrompt: state.clearCurrentPrompt,
    }))
  );

export const usePlaygroundErrorsSlice = () =>
  usePlaygroundStore(
    useShallow((state) => ({
      errors: state.errors,
      addError: state.addError,
      clearErrors: state.clearErrors,
    }))
  );
