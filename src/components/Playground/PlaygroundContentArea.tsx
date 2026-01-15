"use client";

import { usePlaygroundStore } from "@/stores/playground-store";
import { DesktopContentView } from "./types";
import { cn } from "@/lib/utils";
import { AlertCircle, RefreshCw } from "lucide-react";
import { FileExplorer } from "./FileExplorer";
import { CodeEditor } from "./CodeEditor";
import { MobileCodeView } from "./MobileCodeView";
import { usePreview } from "@/hooks/usePreview";
import { usePreviewStore } from "@/stores/preview-store";
import { useCodeStore } from "@/stores/code-store";
import { useEffect, useState, useCallback, useRef } from "react";
import { MobileFrame, TabletFrame, DesktopFrame } from "./DeviceFrames";
import { BuildingPreviewModal } from "./BuildingPreviewModal";

// Horizontal slide transition for device view changes (similar to mobile footer)

interface PlaygroundContentAreaProps {
  view?: DesktopContentView;
  isMobile?: boolean;
}

export function PlaygroundContentArea({
  view,
  isMobile = false,
}: PlaygroundContentAreaProps) {
  const { desktopContentView, deviceView, setDesktopContentView } =
    usePlaygroundStore();
  const { previewUrl, status, error } = usePreview();

  // Use provided view or fall back to store state
  const activeView = view || desktopContentView;

  // Track if we've already auto-switched to preview (to allow manual switching after)
  const hasAutoSwitchedRef = useRef(false);
  const { isStreaming } = usePlaygroundStore();

  // Sync preview URL to playground store for compatibility
  const { setPreviewUrl, setIsPreviewLoading } = usePlaygroundStore();
  useEffect(() => {
    setPreviewUrl(previewUrl);
    setIsPreviewLoading(
      status === "booting" || status === "installing" || status === "starting"
    );
  }, [previewUrl, status, setPreviewUrl, setIsPreviewLoading]);

  // Reset auto-switch flag when streaming starts (new generation)
  useEffect(() => {
    if (isStreaming) {
      hasAutoSwitchedRef.current = false;
    }
  }, [isStreaming]);

  // Auto-switch to preview when URL is ready (only once, after stream completes)
  // This allows manual switching after the initial auto-switch
  useEffect(() => {
    // If parent is controlling the view via the view prop, do not mutate the global store.
    if (typeof view !== "undefined") {
      return;
    }

    // Only check current view inside the effect, don't include it in dependencies
    // This prevents the effect from running when user manually switches views
    const currentView = usePlaygroundStore.getState().desktopContentView;

    if (
      previewUrl &&
      status === "ready" &&
      !error &&
      currentView !== "preview" &&
      !isMobile &&
      !hasAutoSwitchedRef.current &&
      !isStreaming // Only auto-switch after streaming is complete
    ) {
      console.log(
        "[PlaygroundContentArea] Preview URL ready - auto-switching to preview view (one-time)"
      );
      hasAutoSwitchedRef.current = true;
      setDesktopContentView("preview");
    }
  }, [
    previewUrl,
    status,
    error,
    setDesktopContentView,
    isMobile,
    isStreaming,
    view,
  ]);

  return (
    <div
      className={cn(
        "h-full flex flex-col",
        isMobile ? "bg-white" : "bg-white rounded-2xl border border-[#E3ECF5]"
      )}
    >
      {activeView === "preview" ? (
        <PreviewArea
          url={previewUrl}
          status={status}
          error={error}
          isMobile={isMobile}
          deviceView={deviceView}
        />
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
}

function PreviewArea({
  url,
  status,
  error,
  isMobile,
  deviceView,
}: PreviewAreaProps) {
  const { buildPreview } = usePreviewStore();
  const { getFilesystemSnapshot } = useCodeStore();
  const { isStreaming } = usePlaygroundStore();
  const [retryCount, setRetryCount] = useState(0);

  const handleRetry = useCallback(() => {
    const snapshot = getFilesystemSnapshot();
    if (snapshot.size > 0) {
      setRetryCount((prev) => prev + 1);
      buildPreview(snapshot);
    }
  }, [buildPreview, getFilesystemSnapshot]);

  // Only show BuildingPreviewModal while actively building (booting/installing/starting)
  // Once URL is ready, show the actual preview immediately, not the modal
  const isLoading =
    status === "booting" || status === "installing" || status === "starting";
  const showLoadingModal = isLoading;
  const showErrorInModal = status === "error" && error;

  return (
    <div className="flex flex-col h-full">
      {/* Preview Content */}
      <div className="flex-1 flex items-center rounded-2xl justify-center overflow-hidden bg-[#F8FAFC]">
        {showErrorInModal || showLoadingModal ? (
          <BuildingPreviewModal
            status={status}
            isStreaming={isStreaming}
            error={showErrorInModal ? error : null}
            onRetry={showErrorInModal ? handleRetry : undefined}
          />
        ) : url && status === "ready" ? (
          <div className="w-full h-full overflow-hidden relative">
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
              <div className="w-1/3 flex-shrink-0 h-full">
                <DesktopFrame url={url} className="w-full h-full" />
              </div>
              {/* Tablet View */}
              <div className="w-1/3 flex-shrink-0 h-full">
                <TabletFrame url={url} className="w-full h-full" />
              </div>
              {/* Mobile View */}
              <div className="w-1/3 flex-shrink-0 h-full">
                <MobileFrame url={url} className="w-full h-full" />
              </div>
            </div>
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
