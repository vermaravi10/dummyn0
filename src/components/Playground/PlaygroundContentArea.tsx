"use client";

import { usePlaygroundStore } from "@/stores/playground-store";
import { DesktopContentView, PlaygroundView } from "./types";
import { cn } from "@/lib/utils";
import { AlertCircle, RefreshCw } from "lucide-react";
import { FileExplorer } from "./FileExplorer";
import { CodeEditor } from "./CodeEditor";
import { MobileCodeView } from "./MobileCodeView";
import { usePreview } from "@/hooks/usePreview";
import { usePreviewStore } from "@/stores/preview-store";
import { useCodeStore } from "@/stores/code-store";
import { useEffect, useState, useCallback, useRef } from "react";
import { MobileFrame, TabletFrame, SafeIframe } from "./DeviceFrames";
import { BuildingPreviewModal } from "./BuildingPreviewModal";
import { Tablet, Smartphone, X } from "lucide-react";
import { VisualEditPanel } from "./VisualEditPanel";
import { TimelineBuild } from "./TimelineBuild";
import { MobileTimelineBuildDiffPreview } from "./MobileTimelineBuildDiffPreview";
import {
  getSelectedNodeId,
  onSelectedNodeChange,
  setSelectedNodeId as setVisualSelectedNodeId,
} from "@/ast/visual-edit";

// Horizontal slide transition for device view changes (similar to mobile footer)

interface PlaygroundContentAreaProps {
  view?: DesktopContentView;
  isMobile?: boolean;
}

export function PlaygroundContentArea({
  view,
  isMobile = false,
}: PlaygroundContentAreaProps) {
  const {
    desktopContentView,
    deviceView,
    setDesktopContentView,
    setDeviceView,
    previewUrl: storePreviewUrl,
    mobileView,
    setMobileView,
    isVisualEditEnabled,
    previewMode,
    timelineBuildSelection,
  } = usePlaygroundStore();
  const { previewUrl, status, error } = usePreview();
  const { status: previewStatus } = usePreviewStore();

  // Set default device view to mobile when in mobile mode (only on initial mount)
  // Also ensure desktop view is not used on mobile screens
  const hasSetDefaultDeviceView = useRef(false);
  useEffect(() => {
    if (isMobile) {
      const currentDeviceView = usePlaygroundStore.getState().deviceView;
      // If desktop is selected on mobile, switch to mobile
      if (currentDeviceView === "desktop") {
        setDeviceView("mobile");
      } else if (
        !hasSetDefaultDeviceView.current &&
        currentDeviceView !== "mobile"
      ) {
        setDeviceView("mobile");
      }
      hasSetDefaultDeviceView.current = true;
    }
  }, [isMobile, setDeviceView, deviceView]);

  // Device Toggle Component for Mobile
  const DeviceToggleBar = () => {
    const effectivePreviewUrl = previewUrl || storePreviewUrl;
    const isPreviewReady = effectivePreviewUrl && previewStatus === "ready";

    if (!isPreviewReady) {
      return null;
    }

    return (
      <div className="flex items-center justify-center py-2 px-4 bg-white border-b border-[var(--n0-border-primary)]">
        <div className="flex items-center gap-1 bg-[var(--n0-bg-hover)] rounded-2xl p-1">
          <button
            onClick={() => setDeviceView("tablet")}
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200",
              deviceView === "tablet"
                ? "bg-white shadow-sm text-[var(--n0-text-strong)]"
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
                ? "bg-white shadow-sm text-[var(--n0-text-strong)]"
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
  };

  // Use provided view or fall back to store state
  const activeView = view || desktopContentView;

  // Track if we've already auto-switched to preview (to allow manual switching after)
  const hasAutoSwitchedRef = useRef(false);
  const { isStreaming } = usePlaygroundStore();
  const hasSetMobileDefaultViewRef = useRef(false);
  const hasActiveGenerationProgress = usePlaygroundStore((state) => {
    const currentBaseline = state.currentProgressBaseline;
    const activeStatuses = new Set(["pending", "in_progress"]);
    const currentInstance = state.progressInstances.find(
      (instance) => instance.baselineTimestamp === currentBaseline,
    );
    if (currentInstance) {
      return currentInstance.steps.some((step) =>
        activeStatuses.has(step.status),
      );
    }
    return state.progressInstances.some((instance) =>
      instance.steps.some((step) => activeStatuses.has(step.status)),
    );
  });
  const isGenerationActive =
    hasActiveGenerationProgress ||
    status === "booting" ||
    status === "installing" ||
    status === "starting";

  // Sync preview URL to playground store for compatibility
  const { setPreviewUrl, setIsPreviewLoading } = usePlaygroundStore();
  useEffect(() => {
    setPreviewUrl(previewUrl);
    setIsPreviewLoading(
      status === "booting" || status === "installing" || status === "starting",
    );
  }, [previewUrl, status, setPreviewUrl, setIsPreviewLoading]);

  // Reset auto-switch flag when streaming starts (new generation)
  useEffect(() => {
    if (isStreaming) {
      hasAutoSwitchedRef.current = false;
    }
  }, [isStreaming]);

  // WebContainer preview rebuild is temporarily disabled.
  const { getFilesystemSnapshot } = useCodeStore();
  const prevViewRef = useRef<DesktopContentView | undefined>(activeView);
  const prevMobileViewRef = useRef<PlaygroundView | undefined>(mobileView);
  const hasCheckedRestoreRef = useRef(false);

  // Auto-restore via WebContainer is temporarily disabled (backend returns deployed_url on stream.complete).
  useEffect(() => {
    // Only check once on mount (after rehydration)
    if (hasCheckedRestoreRef.current) return;

    // Wait for stores to rehydrate and check multiple times if needed
    let attempts = 0;
    const maxAttempts = 10;
    const checkInterval = 100;

    const checkAndRestore = () => {
      attempts++;
      const snapshot = getFilesystemSnapshot();
      const filesystem = useCodeStore.getState().filesystem;
      const currentStatus = usePreviewStore.getState().status;
      const currentPreviewUrl = usePreviewStore.getState().previewUrl;

      console.log("[PlaygroundContentArea] Checking for restore", {
        attempt: attempts,
        filesystemExists: !!filesystem,
        snapshotSize: snapshot.size,
        status: currentStatus,
        hasPreviewUrl: !!currentPreviewUrl,
      });

      // If filesystem exists or snapshot has files, we can restore
      const hasCode = filesystem !== null || snapshot.size > 0;
      const needsRestore =
        hasCode && (currentStatus === "idle" || !currentPreviewUrl);

      if (needsRestore && snapshot.size > 0) {
        hasCheckedRestoreRef.current = true;
        console.log(
          "[PlaygroundContentArea] Skipping WebContainer restore (backend deployment mode)",
        );
        // buildPreview(snapshot).catch((error) => {
        //   console.error(
        //     "[PlaygroundContentArea] Failed to restore preview:",
        //     error
        //   );
        // });
      } else if (attempts >= maxAttempts) {
        // Give up after max attempts
        hasCheckedRestoreRef.current = true;
        console.log(
          "[PlaygroundContentArea] Max restore attempts reached, giving up",
          {
            hasCode,
            needsRestore,
            snapshotSize: snapshot.size,
          },
        );
      } else if (!hasCode) {
        // Filesystem not ready yet, check again
        setTimeout(checkAndRestore, checkInterval);
      } else {
        // Filesystem ready but no restore needed
        hasCheckedRestoreRef.current = true;
      }
    };

    // Start checking after initial delay
    const timeoutId = setTimeout(checkAndRestore, 200);

    return () => clearTimeout(timeoutId);
  }, [getFilesystemSnapshot]); // Only run once on mount

  useEffect(() => {
    // Check for desktop view switch
    const switchedToPreviewDesktop =
      !isMobile &&
      activeView === "preview" &&
      prevViewRef.current !== "preview";

    // Check for mobile view switch
    const switchedToPreviewMobile =
      isMobile &&
      mobileView === "preview" &&
      prevMobileViewRef.current !== "preview";

    const switchedToPreview =
      switchedToPreviewDesktop || switchedToPreviewMobile;

    if (switchedToPreview) {
      const snapshot = getFilesystemSnapshot();
      const needsRebuild =
        !previewUrl || // No preview URL
        (status === "idle" && snapshot.size > 0); // Preview not loaded but code exists

      if (needsRebuild && snapshot.size > 0) {
        console.log(
          "[PlaygroundContentArea] Skipping WebContainer rebuild on preview switch (backend deployment mode)",
        );
        // buildPreview(snapshot).catch((error) => {
        //   console.error(
        //     "[PlaygroundContentArea] Failed to rebuild preview:",
        //     error
        //   );
        // });
      }
    }

    prevViewRef.current = activeView;
    prevMobileViewRef.current = mobileView;
  }, [
    activeView,
    mobileView,
    isMobile,
    previewUrl,
    status,
    getFilesystemSnapshot,
  ]);

  // Auto-switch to preview when URL is ready (only once, after stream completes)
  // This allows manual switching after the initial auto-switch
  useEffect(() => {
    if (typeof view !== "undefined" || !isMobile) {
      return;
    }
    if (!hasSetMobileDefaultViewRef.current && !isGenerationActive) {
      hasSetMobileDefaultViewRef.current = true;
      setMobileView("chat");
    }
  }, [isMobile, isGenerationActive, setMobileView, view]);

  useEffect(() => {
    if (typeof view !== "undefined" || !isMobile) {
      return;
    }
    if (isGenerationActive) {
      const currentMobileView = usePlaygroundStore.getState().mobileView;
      if (currentMobileView !== "preview") {
        setMobileView("preview");
      }
    }
  }, [isMobile, isGenerationActive, setMobileView, view]);

  useEffect(() => {
    // If parent is controlling the view via the view prop, do not mutate the global store.
    if (typeof view !== "undefined") {
      return;
    }

    // Only check current view inside the effect, don't include it in dependencies
    // This prevents the effect from running when user manually switches views
    const currentDesktopView = usePlaygroundStore.getState().desktopContentView;
    const currentMobileView = usePlaygroundStore.getState().mobileView;

    if (
      previewUrl &&
      status === "ready" &&
      !error &&
      !hasAutoSwitchedRef.current &&
      !isStreaming
    ) {
      if (isMobile) {
        if (currentMobileView === "code") {
          hasAutoSwitchedRef.current = true;
          setMobileView("preview");
        }
      } else {
        if (currentDesktopView !== "preview") {
          hasAutoSwitchedRef.current = true;
          setDesktopContentView("preview");
        }
      }
    }
  }, [
    previewUrl,
    status,
    error,
    setDesktopContentView,
    setMobileView,
    isMobile,
    isStreaming,
    view,
  ]);

  // Desktop:
  // - Preview: transparent container (the page-level auth-surface gradient
  //   shows through), with the iframe floating on top as its own white panel.
  // - Code: full-bleed white so Monaco and the file tree remain readable
  //   against the surrounding gradient.
  const isCodeView = activeView === "code";

  return (
    <div
      className={cn(
        "h-full flex flex-col overflow-hidden",
        isMobile
          ? "bg-transparent"
          : isCodeView
            ? "bg-white border-t border-[var(--n0-border-primary)]"
            : "bg-transparent",
      )}
    >
      {activeView === "preview" ? (
        <>
          {/* Device Toggle Bar - Only visible in preview mode on mobile */}
          {isMobile && previewMode !== "timelineBuild" && <DeviceToggleBar />}
          <div
            className={cn(
              "flex-1 overflow-hidden",
              isMobile && "flex flex-col",
            )}
          >
            <PreviewArea
              url={previewUrl}
              status={status}
              error={error}
              isMobile={isMobile}
              deviceView={deviceView}
              isVisualEditEnabled={isVisualEditEnabled}
              previewMode={previewMode}
              timelineBuildSelection={timelineBuildSelection}
            />
          </div>
        </>
      ) : (
        <CodeEditorArea isMobile={isMobile} />
      )}
    </div>
  );
}

interface PreviewAreaProps {
  url: string | null;
  status: "idle" | "booting" | "installing" | "starting" | "ready" | "error";
  error: string | null;
  isMobile?: boolean;
  deviceView: "desktop" | "tablet" | "mobile";
  isVisualEditEnabled: boolean;
  previewMode: "live" | "timelineBuild";
  timelineBuildSelection: {
    activeFileId: string | null;
    expandedFileIds: string[];
    files: Array<{
      id: string;
      entryId: string;
      path: string;
      resolvedPath: string;
      content: string;
      oldContent?: string;
    }>;
  } | null;
}

function PreviewArea({
  url,
  status,
  error,
  isMobile,
  deviceView,
  isVisualEditEnabled,
  previewMode,
  timelineBuildSelection,
}: PreviewAreaProps) {
  const { getFilesystemSnapshot } = useCodeStore();
  const { isStreaming } = usePlaygroundStore();
  const [selectedNodeId, setSelectedNodeIdState] = useState<string | null>(() =>
    getSelectedNodeId(),
  );
  const [panelSide, setPanelSide] = useState<"left" | "right">("right");

  useEffect(() => {
    return onSelectedNodeChange((nodeId) => {
      setSelectedNodeIdState(nodeId);
    });
  }, []);

  useEffect(() => {
    if (!isVisualEditEnabled) return;
    const interval = window.setInterval(() => {
      const runtimeSelected = getSelectedNodeId();
      setSelectedNodeIdState((prev) =>
        prev === runtimeSelected ? prev : runtimeSelected,
      );
    }, 250);
    return () => window.clearInterval(interval);
  }, [isVisualEditEnabled]);

  useEffect(() => {
    if (!isVisualEditEnabled) {
      setSelectedNodeIdState(null);
      setVisualSelectedNodeId(null);
    }
  }, [isVisualEditEnabled]);

  useEffect(() => {
    const handleSide = (event: Event) => {
      const custom = event as CustomEvent<{ side?: "left" | "right" }>;
      const side = custom.detail?.side;
      if (side === "left" || side === "right") {
        setPanelSide(side);
      }
    };
    window.addEventListener("n0:visual-panel-side", handleSide);
    return () => window.removeEventListener("n0:visual-panel-side", handleSide);
  }, []);

  const handleRetry = useCallback(() => {
    const snapshot = getFilesystemSnapshot();
    if (snapshot.size > 0) {
      console.log(
        "[PreviewArea] Retry requested; waiting for next backend deployed_url event",
      );
      // setRetryCount((prev) => prev + 1);
      // buildPreview(snapshot);
    }
  }, [getFilesystemSnapshot]);

  // Only show BuildingPreviewModal while actively building (booting/installing/starting)
  // Once URL is ready, show the actual preview immediately, not the modal
  const isLoading =
    status === "booting" || status === "installing" || status === "starting";
  const showLoadingModal = isLoading;
  const showErrorInModal = status === "error" && error;
  const showNoUrlBuildingState = !url && !showErrorInModal;
  const showFrameBackdrop = Boolean(url) && status === "ready";

  return (
    <div className={cn("flex flex-col h-full", isMobile ? "" : "")}>
      {/* Preview Content */}
      <div
        className={cn(
          previewMode === "timelineBuild"
            ? "flex-1 overflow-y-auto overflow-x-hidden"
            : "flex-1 flex items-center justify-center overflow-hidden",
          isMobile
            ? previewMode === "timelineBuild"
              ? "bg-[#F1F2F4]"
              : "rounded-2xl mx-4 mb-4 bg-[var(--n0-bg-soft-2)]"
            : // Desktop: iframe floats inside the warm cream container with
              // top radius and visible margin on the sides/top. Bottom extends
              // to the viewport edge (no bottom radius).
              " bg-white border border-[var(--n0-border-primary)] border-b-0",
          previewMode !== "timelineBuild" &&
            (showNoUrlBuildingState || showFrameBackdrop || showErrorInModal) &&
            "overflow-hidden rounded-t-2xl mx-3 mt-3 preview-building-surface-bg",
        )}
      >
        {previewMode === "timelineBuild" && timelineBuildSelection ? (
          <div className="h-full w-full">
            {isMobile ? (
              <MobileTimelineBuildDiffPreview
                selection={timelineBuildSelection}
              />
            ) : (
              <TimelineBuild selection={timelineBuildSelection} />
            )}
          </div>
        ) : showErrorInModal || showLoadingModal ? (
          <BuildingPreviewModal
            status={status}
            isStreaming={isStreaming}
            error={showErrorInModal ? error : null}
            onRetry={showErrorInModal ? handleRetry : undefined}
          />
        ) : url && status === "ready" ? (
          <div className="w-full h-full overflow-hidden relative">
            {isVisualEditEnabled && selectedNodeId ? (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setSelectedNodeIdState(null);
                    setVisualSelectedNodeId(null);
                  }}
                  className={cn(
                    "absolute top-3 z-50 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#D6E1EE] bg-white text-[#6A6E72] shadow-sm hover:bg-[#F4F6F9]",
                    panelSide === "right" ? "right-3" : "left-3",
                  )}
                  aria-label="Close visual editor panel"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
                <div
                  className={cn(
                    "absolute top-3 bottom-3 z-40 w-[360px] max-w-[34vw] min-w-[300px]",
                    panelSide === "right" ? "right-3" : "left-3",
                  )}
                >
                  <VisualEditPanel />
                </div>
              </>
            ) : null}
            {isMobile ? (
              // Mobile mode: Show tablet and mobile views with slide animation
              <div
                className="flex h-full w-[200%] transition-transform duration-300 ease-in-out"
                style={{
                  transform:
                    deviceView === "tablet"
                      ? "translateX(0)"
                      : "translateX(-50%)",
                }}
              >
                {/* Tablet View */}
                <div className="flex w-1/2 flex-shrink-0 h-full items-center justify-center">
                  <TabletFrame
                    url={url}
                    className="w-full h-full"
                    isVisualEditEnabled={isVisualEditEnabled}
                  />
                </div>
                {/* Mobile View */}
                <div className="flex w-1/2 flex-shrink-0 h-full items-center justify-center overflow-hidden">
                  <div className="h-full w-full overflow-hidden bg-white">
                    <SafeIframe
                      url={url}
                      className="w-full h-full border-0"
                      title="Mobile Preview"
                      isVisualEditEnabled={isVisualEditEnabled}
                    />
                  </div>
                </div>
              </div>
            ) : (
              // Desktop mode: Show all three views with slide animation
              <div
                className="flex h-full w-[300%] transition-transform duration-300 ease-in-out"
                style={{
                  transform:
                    deviceView === "desktop"
                      ? "translateX(0)"
                      : deviceView === "tablet"
                        ? "translateX(-33.333%)"
                        : "translateX(-66.666%)",
                }}
              >
                {/* Desktop View */}
                <div className="flex w-1/3 flex-shrink-0 h-full items-center justify-center">
                  <div className="h-full w-full overflow-hidden bg-white">
                    <SafeIframe
                      url={url}
                      className="w-full h-full border-0"
                      title="Desktop Preview"
                      isVisualEditEnabled={isVisualEditEnabled}
                    />
                  </div>
                </div>
                {/* Tablet View */}
                <div className="flex w-1/3 flex-shrink-0 h-full items-center justify-center">
                  <TabletFrame
                    url={url}
                    className="w-full h-full"
                    isVisualEditEnabled={isVisualEditEnabled}
                  />
                </div>
                {/* Mobile View */}
                <div className="flex w-1/3 flex-shrink-0 h-full items-center justify-center">
                  <MobileFrame
                    url={url}
                    className="w-full h-full"
                    isVisualEditEnabled={isVisualEditEnabled}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          // No URL yet - show building modal
          <BuildingPreviewModal status="idle" isStreaming={isStreaming} />
        )}
      </div>
    </div>
  );
}

interface CodeEditorAreaProps {
  isMobile?: boolean;
}

function CodeEditorArea({ isMobile }: CodeEditorAreaProps) {
  if (isMobile) {
    // Mobile: show tabs for explorer and editor
    return <MobileCodeView />;
  }

  // Desktop: show file explorer + editor
  return (
    <div className="flex h-full ">
      {/* Left: File Explorer */}
      <FileExplorer />

      {/* Right: Monaco Editor with Tabs */}
      <CodeEditor />
    </div>
  );
}
