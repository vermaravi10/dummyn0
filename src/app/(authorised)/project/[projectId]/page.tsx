"use client";

import {
  ChatPanel,
  MobileProjectFooter,
} from "@/components/Playground/ChatPanel";
import { DesktopPlaygroundHeader } from "@/components/Playground/DesktopPlaygroundHeader";
import { MobilePlaygroundHeader } from "@/components/Playground/MobilePlaygroundHeader";
import { createProjectFromId } from "@/components/Playground/mock-data";
import { PlaygroundContentArea } from "@/components/Playground/PlaygroundContentArea";
import { SettingsModal } from "@/components/Settings/SettingsModal";
import { SettingsDrawer } from "@/components/Settings/SettingsDrawer";
import { useSSE } from "@/hooks/useSSE";
import { notifyKey } from "@/lib/notify";
import { replaySnapshot } from "@/lib/replay-service";
import { cn } from "@/lib/utils";
import { clearPlaygroundStores } from "@/lib/store-cleanup";
import { PublishFlow } from "@/components/Publish/PublishFlow";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useProjectStore } from "@/stores/project.store";
import { usePreviewStore } from "@/stores/preview-store";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SettingsMenuItemId } from "@/components/Settings/menu-config";
import { auth } from "@/lib/auth/auth-service";
import { useParams, useRouter, useSearchParams } from "next/navigation";

const isEphemeralSeedProject = (id?: string | null) =>
  typeof id === "string" && id.startsWith("prj_");

const isUuid = (value?: string | null) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim(),
  );

function isBrowserReload() {
  if (typeof window === "undefined") return false;
  const [navigationEntry] =
    performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return navigationEntry?.type === "reload";
}

// Floating Device Toggle Component for Mobile
function FloatingDeviceToggle() {
  const { mobileView, deviceView, setDeviceView, previewUrl } =
    usePlaygroundStore();
  const { status } = usePreviewStore();

  const isPreviewReady = previewUrl && status === "ready";

  // Only show when in preview mode and preview is ready
  if (mobileView !== "preview" || !isPreviewReady) {
    return null;
  }

  return (
    <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-1 bg-white rounded-2xl p-1 shadow-lg border border-[var(--n0-border-primary)]">
        <button
          onClick={() => setDeviceView("desktop")}
          className={cn(
            "w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200",
            deviceView === "desktop"
              ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-strong)]"
              : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
          )}
          aria-label="Desktop view"
          title="Desktop"
        >
          <Monitor className="w-4 h-4" />
        </button>
        <button
          onClick={() => setDeviceView("tablet")}
          className={cn(
            "w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200",
            deviceView === "tablet"
              ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-strong)]"
              : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
          )}
          aria-label="Tablet view"
          title="Tablet"
        >
          <Tablet className="w-4 h-4" />
        </button>
        <button
          onClick={() => setDeviceView("mobile")}
          className={cn(
            "w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200",
            deviceView === "mobile"
              ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-strong)]"
              : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
          )}
          aria-label="Mobile view"
          title="Mobile"
        >
          <Smartphone className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function ProjectPage() {
  const [isMobile, setIsMobile] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [publishFlowOpen, setPublishFlowOpen] = useState(false);
  const [settingsTargetItem, setSettingsTargetItem] = useState<
    SettingsMenuItemId | undefined
  >(undefined);
  const [settingsModalInstanceKey, setSettingsModalInstanceKey] = useState(0);
  const [settingsDrawerInstanceKey, setSettingsDrawerInstanceKey] = useState(0);
  const router = useRouter();
  const routeParams = useParams<{ projectId: string }>();
  const searchParams = useSearchParams();
  const routeProjectId = routeParams?.projectId?.trim() ?? "";
  const [projectId, setProjectId] = useState<string>("");
  const [project, setProject] = useState<ReturnType<
    typeof createProjectFromId
  > | null>(null);
  const {
    mobileView,
    isChatSidebarOpen,
    currentPromptValue,
    messages,
    progressInstances,
    editTimelineInstances,
    suggestions,
    errors,
    questions,
    setCurrentPromptValue,
    setDesktopContentView,
    setProjectId: setStoreProjectId,
    projectId: storeProjectId,
    
    setChatId,
    isStreaming,
    isGenerating,
    promptHistory,
    previewMode,
  } = usePlaygroundStore();
  const setCurrentProjectId = useProjectStore(
    (state) => state.setCurrentProjectId,
  );
  const currentProjectStoreId = useProjectStore(
    (state) => state.currentProjectId,
  );
  const restorePreviewForProject = usePreviewStore(
    (state) => state.restorePreviewForProject,
  );
  const previewHasHydrated = usePreviewStore((state) => state.hasHydrated);

  // Track if we've already started the initial stream
  const hasStartedInitialStream = useRef(false);
  const prevProjectIdRef = useRef<string | null>(null);
  const hasReplayedHistoryRef = useRef(false);

  // Resolve params and set project ID
  useEffect(() => {
    const currentProjectId = routeProjectId;
    if (!currentProjectId) return;

    const chatIdFromQuery = searchParams.get("chat_id")?.trim() ?? "";

    // Clear stores if projectId changed
    if (
      prevProjectIdRef.current !== null &&
      prevProjectIdRef.current !== currentProjectId
    ) {
      clearPlaygroundStores(prevProjectIdRef.current);
    }

    setProjectId(currentProjectId);
    if (previewHasHydrated) {
      restorePreviewForProject(currentProjectId);
    }
    setProject(createProjectFromId(currentProjectId));
    setStoreProjectId(currentProjectId);
    if (currentProjectStoreId !== currentProjectId) {
      setCurrentProjectId(currentProjectId);
    }
    setChatId(chatIdFromQuery || null);
    // Route default: preview is the selected desktop panel.
    setDesktopContentView("preview");
    prevProjectIdRef.current = currentProjectId;
  }, [
    routeProjectId,
    previewHasHydrated,
    restorePreviewForProject,
    setStoreProjectId,
    setCurrentProjectId,
    currentProjectStoreId,
    setChatId,
    setDesktopContentView,
    searchParams,
  ]);

  // Seed flow starts on a temporary `prj_*` route and later receives a real
  // project UUID from stream context. Keep stream alive by updating URL with
  // history API (no Next router navigation/remount).
  useEffect(() => {
    if (!projectId || !isEphemeralSeedProject(projectId)) return;
    const nextProjectId =
      typeof storeProjectId === "string" && isUuid(storeProjectId)
        ? storeProjectId
        : null;
    if (!nextProjectId || nextProjectId === projectId) return;
    setProjectId(nextProjectId);
    setProject(createProjectFromId(nextProjectId));
    setCurrentProjectId(nextProjectId);
    if (typeof window !== "undefined") {
      const nextPath = `/project/${nextProjectId}`;
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(window.history.state, "", nextPath);
      }
    }
  }, [projectId, storeProjectId, setCurrentProjectId]);

  // Get SSE hook - use projectId from state (will be set after params resolve)
  // Use storeProjectId as fallback in case params haven't resolved yet
  const effectiveProjectId = projectId || storeProjectId || "";
  const { startStream } = useSSE(effectiveProjectId);

  useEffect(() => {
    if (effectiveProjectId) {
      hasReplayedHistoryRef.current = false;
    }
  }, [effectiveProjectId]);

  useEffect(() => {
    if (isBrowserReload()) return;
    if (!effectiveProjectId || isStreaming || currentPromptValue) return;
    if (hasReplayedHistoryRef.current) return;
    const hasLocalChatState =
      messages.length > 0 ||
      questions.length > 0 ||
      suggestions.length > 0 ||
      errors.length > 0 ||
      progressInstances.length > 0 ||
      editTimelineInstances.length > 0;
    // Preserve the current in-progress chat UI across page reloads.
    if (hasLocalChatState) return;

    const latest = promptHistory?.[0];
    if (!latest?.storage_data) return;
    if (latest.project_id !== effectiveProjectId) return;
    replaySnapshot(latest.storage_data as any).catch((error) => {
      console.error("[ProjectPage] Failed to replay history:", error);
    });
    hasReplayedHistoryRef.current = true;
  }, [
    effectiveProjectId,
    isStreaming,
    currentPromptValue,
    promptHistory,
    messages,
    questions,
    suggestions,
    errors,
    progressInstances,
    editTimelineInstances,
  ]);

  // Auto-start SSE with initial prompt when navigating from home (HeroSection sets
  // `currentPromptValue` before router.push). ChatInput adds its own message and calls
  // startStream directly — it must not write to `currentPromptValue`.
  useEffect(() => {
    if (
      projectId &&
      currentPromptValue &&
      projectId === storeProjectId &&
      !hasStartedInitialStream.current &&
      !isStreaming &&
      !isGenerating
    ) {
      const trimmedPrompt = currentPromptValue.trim();
      const alreadyHasUserMessage = messages.some(
        (message) =>
          message.role === "user" && message.content.trim() === trimmedPrompt,
      );
      if (alreadyHasUserMessage) {
        hasStartedInitialStream.current = true;
        setCurrentPromptValue(null);
        return;
      }

      hasStartedInitialStream.current = true;

      // Add user message to chat
      usePlaygroundStore.getState().addMessage({
        id: `msg_user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        role: "user",
        content: currentPromptValue,
        events: [
          {
            type: "text",
            content: currentPromptValue,
            timestamp: Date.now(),
          },
        ],
        timestamp: Date.now(),
      });

      // Start the SSE stream
      startStream(currentPromptValue).catch((error) => {
        notifyKey("project.build.start.failed");
        // Reset the flag on error so user can retry
        hasStartedInitialStream.current = false;
      });

      // Clear the current prompt value after starting
      setCurrentPromptValue(null);
    }
  }, [
    projectId,
    currentPromptValue,
    storeProjectId,
    isStreaming,
    isGenerating,
    messages,
    startStream,
    setCurrentPromptValue,
  ]);

  // Responsive detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const openSettingsSurface = (
    itemId: SettingsMenuItemId | undefined,
    mode: "auto" | "modal" | "drawer" = "auto",
  ) => {
    const shouldUseDrawer = mode === "drawer" || (mode === "auto" && isMobile);
    setSettingsTargetItem(itemId);
    if (shouldUseDrawer) {
      setSettingsModalOpen(false);
      setSettingsDrawerInstanceKey((prev) => prev + 1);
      setSettingsDrawerOpen(true);
      return;
    }
    setSettingsDrawerOpen(false);
    setSettingsModalInstanceKey((prev) => prev + 1);
    setSettingsModalOpen(true);
  };

  const openIntegrationsInSettings = (mode: "modal" | "drawer") => {
    openSettingsSurface("integrations", mode);
  };

  useEffect(() => {
    if (isMobile && settingsModalOpen) {
      setSettingsModalOpen(false);
      setSettingsDrawerInstanceKey((prev) => prev + 1);
      setSettingsDrawerOpen(true);
      return;
    }
    if (!isMobile && settingsDrawerOpen) {
      setSettingsDrawerOpen(false);
      setSettingsModalInstanceKey((prev) => prev + 1);
      setSettingsModalOpen(true);
    }
  }, [isMobile, settingsDrawerOpen, settingsModalOpen]);

  const handleSignOut = async () => {
    try {
      await auth.logout();
    } catch (err) {
      console.warn("Logout error", err);
    }
    notifyKey("auth.logout.success");
    router.push("/");
  };

  const handleSettingsClick = () => {
    openSettingsSurface("project-knowledge", "auto");
  };

  return (
    <div className="n0-auth-shell h-screen w-screen overflow-hidden flex flex-col">
      {/* Headers */}
      {project && (
        <>
          {isMobile && previewMode === "timelineBuild" ? null : isMobile ? (
            <MobilePlaygroundHeader
              project={project}
              onConfigureGithub={() => {
                openIntegrationsInSettings("drawer");
              }}
              onSyncEnabledGithub={() => {
                openIntegrationsInSettings("drawer");
              }}
              onSettingsClick={() => openSettingsSurface(undefined, "drawer")}
              onSignOut={handleSignOut}
              onPublishClick={() => setPublishFlowOpen(true)}
            />
          ) : (
            <DesktopPlaygroundHeader
              project={project}
              onConnectGithub={() => {
                openIntegrationsInSettings("modal");
              }}
              onSettingsClick={handleSettingsClick}
              onSignOut={handleSignOut}
              onPublishClick={() => setPublishFlowOpen(true)}
            />
          )}
        </>
      )}

      {/* Main Content */}
      {isMobile ? (
        // Mobile: Single content area with slide animation.
        // Auth-surface gradient is the shared backdrop on mobile as well.
        <>
          <main className="n0-auth-surface flex-1 overflow-hidden relative">
            <div
              className="flex h-full w-[300%] transition-transform duration-300 ease-in-out"
              style={{
                transform:
                  mobileView === "chat"
                    ? "translateX(0)"
                    : mobileView === "preview"
                      ? "translateX(-33.333%)"
                      : "translateX(-66.666%)",
              }}
            >
              <div className="w-1/3 flex-shrink-0 h-full">
                <ChatPanel projectId={projectId || storeProjectId || ""} />
              </div>
              <div className="w-1/3 flex-shrink-0 h-full">
                {mobileView === "preview" ? (
                  <PlaygroundContentArea view="preview" isMobile />
                ) : (
                  <div className="h-full" />
                )}
              </div>
              <div className="w-1/3 flex-shrink-0 h-full">
                {mobileView === "code" ? (
                  <PlaygroundContentArea view="code" isMobile />
                ) : (
                  <div className="h-full" />
                )}
              </div>
            </div>
          </main>
          {previewMode === "timelineBuild" ? null : <MobileProjectFooter />}
        </>
      ) : (
        // Desktop: Split layout with Chat on left, Content on right.
        // The auth-surface gradient is the single backdrop for the whole
        // playground — chat panel and preview container render transparent
        // so this gradient flows through everything.
        <main className="n0-auth-surface flex-1 flex overflow-hidden transition-all duration-300 ease-in-out">
          {/* Left Sidebar - Chat Panel */}
          <aside
            className={cn(
              "flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden",
              isChatSidebarOpen ? "w-[380px] opacity-100" : "w-0 opacity-0",
            )}
          >
            <div className="w-[380px] h-full">
              <ChatPanel projectId={projectId || storeProjectId || ""} />
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 transition-all duration-300 ease-in-out min-w-0">
            <PlaygroundContentArea />
          </div>
        </main>
      )}
      <SettingsModal
        key={`settings-modal-${settingsModalInstanceKey}`}
        open={settingsModalOpen}
        onOpenChange={setSettingsModalOpen}
        initialSelectedItemId={settingsTargetItem}
        allowProjectKnowledge
        workspaceListMode="selected-only"
      />
      <SettingsDrawer
        key={`settings-drawer-${settingsDrawerInstanceKey}`}
        open={settingsDrawerOpen}
        onOpenChange={setSettingsDrawerOpen}
        initialSelectedItemId={settingsTargetItem}
        allowProjectKnowledge
        workspaceListMode="selected-only"
      />
      <PublishFlow
        open={publishFlowOpen}
        onOpenChange={setPublishFlowOpen}
        projectName=""
        isMobile={isMobile}
      />
    </div>
  );
}
