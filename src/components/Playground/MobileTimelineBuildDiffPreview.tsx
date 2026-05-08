"use client";

import {
  ArrowLeft,
  ChevronDown,
  ChevronsUpDown,
  Copy,
  FileCode2,
  FileText,
  MessageCircleCode,
} from "lucide-react";
import { useMemo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import {
  TimelineBuildFile,
  TimelineBuildSelection,
  usePlaygroundStore,
} from "@/stores/playground-store";
import { DiffPreview } from "./DiffPreview";

interface MobileTimelineBuildDiffPreviewProps {
  selection: TimelineBuildSelection;
  title?: string;
}

const drawerHeightClass = "h-full";

function getFileName(path: string) {
  const normalized = path.replace(/\\/g, "/");
  return normalized.split("/").pop() || path;
}

function getLanguage(path: string) {
  const extension = getFileName(path).split(".").pop()?.toLowerCase();

  switch (extension) {
    case "js":
    case "jsx":
      return "javascript";
    case "json":
      return "json";
    case "css":
    case "scss":
      return "css";
    case "html":
      return "html";
    case "md":
      return "markdown";
    default:
      return "typescript";
  }
}

function getLineCount(content: string, lineCount?: number) {
  if (
    typeof lineCount === "number" &&
    Number.isFinite(lineCount) &&
    lineCount > 0
  ) {
    return Math.max(0, Math.floor(lineCount));
  }
  return content.length === 0 ? 0 : content.split(/\r\n|\r|\n/).length;
}

export function MobileTimelineBuildDiffPreview({
  selection,
  title = "Architecture Platform UI Change.",
}: MobileTimelineBuildDiffPreviewProps) {
  const {
    addMentionedFile,
    closeTimelineBuildPreview,
    isChatSidebarOpen,
    openTimelineBuildPreview,
    setMobileView,
    setTimelineBuildActiveFile,
    toggleTimelineBuildFile,
    toggleChatSidebar,
  } = usePlaygroundStore();
  const { openOnlyFile } = useCodeStore();

  const activeFile = useMemo(() => {
    return (
      selection.files.find((file) => file.id === selection.activeFileId) ||
      selection.files[0] ||
      null
    );
  }, [selection.activeFileId, selection.files]);

  const activePath = activeFile?.resolvedPath || activeFile?.path || "";
  const areAllFilesExpanded = useMemo(() => {
    if (selection.files.length === 0) return false;
    return selection.files.every((file) =>
      selection.expandedFileIds.includes(file.id),
    );
  }, [selection.expandedFileIds, selection.files]);

  const handleToggleAllFiles = () => {
    const expandedFileIds = areAllFilesExpanded
      ? []
      : selection.files.map((file) => file.id);

    openTimelineBuildPreview({
      ...selection,
      expandedFileIds,
      activeFileId:
        selection.activeFileId || selection.files[0]?.id || null,
    });
  };

  const handleSelectFile = (file: TimelineBuildFile) => {
    setTimelineBuildActiveFile(file.id);
  };

  const handleToggleFile = (file: TimelineBuildFile) => {
    const isExpanded = selection.expandedFileIds.includes(file.id);
    if (isExpanded) {
      toggleTimelineBuildFile(file.id);
      return;
    }

    setTimelineBuildActiveFile(file.id);
  };

  const handleOpenInEditor = (file: TimelineBuildFile) => {
    const filePath = file.resolvedPath || file.path;
    if (!filePath) return;

    closeTimelineBuildPreview();
    openOnlyFile(filePath);
    setMobileView("code");
  };

  const handleMentionInChat = (file: TimelineBuildFile) => {
    const filePath = file.resolvedPath || file.path;
    if (!filePath) return;

    addMentionedFile({
      path: file.path,
      resolvedPath: filePath,
      label: getFileName(filePath),
    });

    if (!isChatSidebarOpen) {
      toggleChatSidebar();
    }

    closeTimelineBuildPreview();
    setMobileView("chat");
    window.dispatchEvent(new CustomEvent("playground:focus-chat-input"));
  };

  const handleCopyCode = async (file: TimelineBuildFile) => {
    if (!file.content) return;

    try {
      await navigator.clipboard.writeText(file.content);
    } catch {
      // Clipboard access can be blocked on non-secure origins.
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden bg-[#F1F2F4]",
        drawerHeightClass,
      )}
    >
      <div className="flex h-10 flex-shrink-0 items-center border-b border-[var(--n0-border-primary)] bg-[#F7F8FA] px-2">
        <button
          type="button"
          onClick={closeTimelineBuildPreview}
          className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
          aria-label="Back to live preview"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.8]" />
        </button>
        <div className="min-w-0 flex-1 px-2 text-center text-xs font-semibold text-[var(--n0-text-primary)]">
          <span className="block truncate">{title}</span>
        </div>
        <button
          type="button"
          onClick={handleToggleAllFiles}
          className="flex h-8 w-8 items-center justify-center rounded-full border-[var(--n0-border-primary)] bg-white text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
          title={areAllFilesExpanded ? "Hide all files" : "Show all files"}
          aria-label={areAllFilesExpanded ? "Hide all files" : "Show all files"}
        >
          <ChevronsUpDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-3 pt-3">
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pb-3">
          {selection.files.map((file) => {
            const isExpanded = selection.expandedFileIds.includes(file.id);
            const isActive = activeFile?.id === file.id;
            const displayPath = file.resolvedPath || file.path;
            const language = getLanguage(displayPath);
            const lineCount = getLineCount(file.content, file.lineCount);

            return (
              <article
                key={file.id}
                className={cn(
                  "overflow-hidden rounded-lg border border-[var(--n0-border-primary)] bg-white",
                  isExpanded && "ring-1 ring-[#B6CBDD]",
                )}
              >
                <button
                  type="button"
                  onClick={() => handleToggleFile(file)}
                  className="flex h-11 w-full items-center gap-2 px-3 text-left"
                >
                  <FileCode2 className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate font-monoCustom text-xs text-[var(--n0-text-primary)]",
                      isActive && "font-medium",
                    )}
                  >
                    {displayPath}
                  </span>
                  {/* <span className="flex-shrink-0 text-[11px] text-[var(--n0-text-muted)]">
                    {lineCount} line{lineCount === 1 ? "" : "s"}
                  </span> */}
                  <ChevronsUpDown className="h-3.5 w-3.5 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                </button>

                {isExpanded ? (
                  <div className="border-t border-[var(--n0-border-primary)]">
                    <div className="flex items-center justify-between bg-white px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenInEditor(file)}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[var(--n0-border-primary)] bg-white px-2.5 text-[11px] font-medium text-[var(--n0-text-primary)]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View File
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMentionInChat(file)}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[var(--n0-border-primary)] bg-white px-2.5 text-[11px] font-medium text-[var(--n0-text-primary)]"
                        >
                          <MessageCircleCode className="h-3.5 w-3.5" />
                          Mention in Chat
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(file)}
                        className="ml-2 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                        aria-label="Copy code"
                        title="Copy code"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="border-t border-[var(--n0-border-primary)]">
                      <DiffPreview
                        oldContent={file.oldContent ?? ""}
                        newContent={file.content}
                        language={language}
                        height="calc(100dvh - 210px)"
                      />
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="-mx-3 flex h-10 flex-shrink-0 items-center gap-2 border-t border-[var(--n0-border-primary)] bg-white px-3 text-left"
            >
              <span className="text-xs font-semibold text-[var(--n0-text-primary)]">
                Edited Files
              </span>
              <span className="ml-auto flex h-8 max-w-[58%] min-w-0 items-center gap-2 rounded-md border border-[var(--n0-border-primary)] px-3 text-right">
                <span className="min-w-0 flex-1 truncate text-[11px] font-monoCustom text-[var(--n0-text-primary)]">
                  {activePath ? getFileName(activePath) : "Select file"}
                </span>
                <ChevronDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[calc(100vw-24px)] max-h-72 overflow-y-auto rounded-lg border border-[var(--n0-border-primary)] bg-white p-1"
          >
            {selection.files.map((file) => {
              const displayPath = file.resolvedPath || file.path;
              return (
                <DropdownMenuItem
                  key={file.id}
                  onSelect={() => handleSelectFile(file)}
                  className="cursor-pointer rounded-md px-2 py-2 text-xs"
                >
                  <span className="truncate font-monoCustom">
                    {displayPath}
                  </span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
