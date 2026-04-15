"use client";

import { useState, useEffect, useRef } from "react";
import { FileExplorer } from "./FileExplorer";
import { CodeEditor } from "./CodeEditor";
import { Folder, FileCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";

type MobileCodeTab = "explorer" | "editor";

export function MobileCodeView() {
  const [activeTab, setActiveTab] = useState<MobileCodeTab>("editor");
  const { activeTab: activeFileTab, openTabs } = useCodeStore();
  const prevActiveFileTabRef = useRef<string | null>(null);
  const wasInExplorerRef = useRef<boolean>(false);

  // Initialize ref with current activeFileTab to prevent false triggers
  useEffect(() => {
    if (prevActiveFileTabRef.current === null) {
      prevActiveFileTabRef.current = activeFileTab;
    }
  }, []);

  // Switch to editor tab ONLY when a file is clicked in explorer (not when just switching tabs)
  useEffect(() => {
    // Track if we're in explorer view
    const isInExplorer = activeTab === "explorer";

    // Only switch if:
    // 1. We're currently in explorer view
    // 2. We were already in explorer view (not just switching to it)
    // 3. A file was just opened (activeFileTab changed from previous value)
    // 4. There's actually a file tab now
    if (
      isInExplorer &&
      wasInExplorerRef.current &&
      activeFileTab &&
      activeFileTab !== prevActiveFileTabRef.current &&
      openTabs.length > 0
    ) {
      setActiveTab("editor");
    }

    // Update refs
    wasInExplorerRef.current = isInExplorer;
    prevActiveFileTabRef.current = activeFileTab;
  }, [activeFileTab, openTabs.length, activeTab]);

  const handleExplorerClick = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setActiveTab("explorer");
  };

  const handleEditorClick = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setActiveTab("editor");
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Tabs Header - Centered */}
      <div className="flex items-center justify-center gap-1 bg-[var(--n0-bg-hover)] px-2 py-1.5 border-b border-[var(--n0-border-primary)] relative z-50 flex-shrink-0 pointer-events-auto">
        <button
          type="button"
          onClick={handleExplorerClick}
          onTouchStart={handleExplorerClick}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all relative z-50 cursor-pointer",
            "touch-manipulation select-none",
            "active:scale-95",
            activeTab === "explorer"
              ? "bg-white shadow-sm text-[var(--n0-text-primary)]"
              : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
          )}
          style={{ pointerEvents: "auto" }}
          aria-label="Explorer"
        >
          <Folder className="w-4 h-4 pointer-events-none" />
          <span className="pointer-events-none">Explorer</span>
        </button>
        <button
          type="button"
          onClick={handleEditorClick}
          onTouchStart={handleEditorClick}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all relative z-50 cursor-pointer",
            "touch-manipulation select-none",
            "active:scale-95",
            activeTab === "editor"
              ? "bg-white shadow-sm text-[var(--n0-text-primary)]"
              : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
          )}
          style={{ pointerEvents: "auto" }}
          aria-label="Editor"
        >
          <FileCode className="w-4 h-4 pointer-events-none" />
          <span className="pointer-events-none">Editor</span>
        </button>
      </div>

      {/* Content with slide animation */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <div
          className="flex h-full w-[200%] transition-transform duration-300 ease-in-out"
          style={{
            transform:
              activeTab === "explorer" ? "translateX(0)" : "translateX(-50%)",
          }}
        >
          {/* Explorer Panel */}
          <div className="w-1/2 flex-shrink-0 h-full overflow-hidden">
            <FileExplorer className="!w-full !h-full !rounded-none !border-l-0 !border-r-0" />
          </div>
          {/* Editor Panel */}
          <div className="w-1/2 flex-shrink-0 h-full overflow-hidden">
            <CodeEditor isMobile />
          </div>
        </div>
      </div>
    </div>
  );
}

