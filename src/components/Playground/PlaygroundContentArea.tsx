"use client";

import { usePlaygroundStore } from "@/stores/playground-store";
import { DesktopContentView } from "./types";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { FileExplorer } from "./FileExplorer";
import { CodeEditor } from "./CodeEditor";
import { MobileCodeView } from "./MobileCodeView";

interface PlaygroundContentAreaProps {
  view?: DesktopContentView;
  isMobile?: boolean;
}

export function PlaygroundContentArea({
  view,
  isMobile = false,
}: PlaygroundContentAreaProps) {
  const { desktopContentView, previewUrl, isPreviewLoading } =
    usePlaygroundStore();

  // Use provided view or fall back to store state
  const activeView = view || desktopContentView;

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
          isLoading={isPreviewLoading}
          isMobile={isMobile}
        />
      ) : (
        <CodeEditorArea isMobile={isMobile} />
      )}
    </div>
  );
}

interface PreviewAreaProps {
  url: string | null;
  isLoading: boolean;
  isMobile?: boolean;
}

function PreviewArea({ url, isLoading, isMobile }: PreviewAreaProps) {
  return (
    <div className="flex flex-col h-full ">
      {/* Preview Content */}
      <div className="flex-1 flex items-center rounded-2xl justify-center bg-[#F8FAFC] overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center gap-3 text-[#6A6E72]">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-sm">Loading preview...</span>
          </div>
        ) : url ? (
          <iframe
            src={url}
            className="w-full h-full border-0"
            title="Preview"
            sandbox="allow-scripts allow-same-origin"
          />
        ) : (
          <BuildingPreview />
        )}
      </div>
    </div>
  );
}

function BuildingPreview() {
  return (
    <div className="flex flex-col items-center justify-center gap-6 p-8">
      <h3 className="text-lg font-semibold text-[#192028]">
        Building Your Idea
      </h3>

      {/* Mock preview window */}
      <div className="w-[280px] bg-white rounded-xl border border-[#E3ECF5] shadow-lg overflow-hidden">
        {/* Window header */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-[#F8FAFC] border-b border-[#E3ECF5]">
          <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#27CA40]" />
        </div>

        {/* Window content - Skeleton UI */}
        <div className="p-4 space-y-3">
          {/* Header skeleton */}
          <div className="h-10 bg-[#F4F6F9] rounded-lg animate-pulse" />

          {/* Two column grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="h-8 bg-[#F4F6F9] rounded-lg animate-pulse" />
            <div className="h-8 bg-[#F4F6F9] rounded-lg animate-pulse" />
          </div>

          {/* Full width bars */}
          <div className="h-4 bg-[#D4E4FF] rounded-full animate-pulse" />
          <div className="h-4 bg-[#D4E4FF] rounded-full w-2/3 animate-pulse" />
        </div>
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
