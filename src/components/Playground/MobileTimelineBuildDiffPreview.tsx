"use client";

import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FileText,
  MessageCircleCode,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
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

const drawerHeightClass = "h-[min(96dvh,760px)]";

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

export function MobileTimelineBuildDiffPreview({
  selection,
  title = "Code Diff.",
}: MobileTimelineBuildDiffPreviewProps) {
  const {
    addMentionedFile,
    closeTimelineBuildPreview,
    isChatSidebarOpen,
    setMobileView,
    setTimelineBuildActiveFile,
    toggleChatSidebar,
  } = usePlaygroundStore();
  const { openOnlyFile } = useCodeStore();
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const activeFile = useMemo(() => {
    return (
      selection.files.find((file) => file.id === selection.activeFileId) ||
      selection.files[0] ||
      null
    );
  }, [selection.activeFileId, selection.files]);

  const activePath = activeFile?.resolvedPath || activeFile?.path || "";
  const activeLanguage = getLanguage(activePath);

  const handleSelectFile = (file: TimelineBuildFile) => {
    setTimelineBuildActiveFile(file.id);
    setIsPreviewOpen(true);
  };

  const handleOpenFile = (file: TimelineBuildFile) => {
    handleSelectFile(file);
  };

  const handleOpenInEditor = (file: TimelineBuildFile) => {
    const filePath = file.resolvedPath || file.path;
    if (!filePath) return;

    closeTimelineBuildPreview();
    openOnlyFile(filePath);
    setMobileView("code");
  };

  const OLD_CODE = `
function add(a, b) {
  return a + b;
}

function greet(name) {
  return "Hello " + name;
}
`;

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
    <Drawer
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeTimelineBuildPreview();
      }}
    >
      <DrawerContent
        className={cn(
          "rounded-t-[18px] border border-[var(--n0-border-primary)] bg-white p-0 shadow-[0_-12px_36px_rgba(32,46,60,0.18)]",
          drawerHeightClass,
        )}
      >
        <DrawerTitle className="sr-only">Code Diff</DrawerTitle>
        <DrawerDescription className="sr-only">
          Mobile preview for edited files.
        </DrawerDescription>

        {isPreviewOpen && activeFile ? (
          <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
            <div className="flex h-14 flex-shrink-0 items-center border-b border-[var(--n0-border-primary)] px-3">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                aria-label="Back to changed files"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1 px-2 text-center text-sm font-semibold text-[var(--n0-text-primary)]">
                <span className="block truncate">{title}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeFile)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)]"
                aria-label="Copy code"
                title="Copy code"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col px-3 pt-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="mb-2 flex h-11 w-full items-center gap-2 rounded-lg border border-[var(--n0-border-primary)] bg-white px-3 text-left text-xs text-[var(--n0-text-primary)]"
                  >
                    <FileCode2 className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                    <span className="min-w-0 flex-1 truncate font-monoCustom">
                      {activePath}
                    </span>
                    <ChevronDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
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

              <div className="mb-2 grid flex-shrink-0 grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenInEditor(activeFile)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--n0-border-primary)] bg-white px-2 text-xs font-medium text-[var(--n0-text-primary)]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View File
                </button>
                <button
                  type="button"
                  onClick={() => handleMentionInChat(activeFile)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--n0-border-primary)] bg-white px-2 text-xs font-medium text-[var(--n0-text-primary)]"
                >
                  <MessageCircleCode className="h-3.5 w-3.5" />
                  Mention in Chat
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-hidden border border-[var(--n0-border-primary)]">
                <DiffPreview
                  key={activeFile.id}
                  oldContent={activeFile.oldContent ?? ""}
                  newContent={activeFile.content}
                  language={activeLanguage}
                  height="100%"
                />
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="-mx-3 mt-0 flex h-12 flex-shrink-0 items-center gap-2 border-t border-[var(--n0-border-primary)] bg-white px-3 text-left"
                  >
                    <span className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      Edited Files
                    </span>
                    <span className="ml-auto flex h-9 max-w-[58%] min-w-0 items-center gap-2 rounded-lg border border-[var(--n0-border-primary)] px-3 text-right">
                      <span className="min-w-0 flex-1 truncate text-[11px] font-monoCustom text-[var(--n0-text-primary)]">
                        {getFileName(activePath)}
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
        ) : (
          <div className="flex h-full min-h-0 flex-1 flex-col px-4 pb-4">
            <div className="flex h-14 flex-shrink-0 items-center border-b border-[var(--n0-border-primary)]">
              <button
                type="button"
                onClick={closeTimelineBuildPreview}
                className="flex items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-[#425466]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <div className="flex-1 text-center text-base font-semibold text-[var(--n0-text-primary)]">
                Code Diff.
              </div>
              <div className="w-12" aria-hidden="true" />
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-lg border-[var(--n0-border-primary)] bg-white">
              {selection.files.map((file) => {
                const displayPath = file.resolvedPath || file.path;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => handleOpenFile(file)}
                    className="flex h-[52px] w-full items-center gap-2 border-b border-[var(--n0-border-primary)] px-3 text-left last:border-b-0"
                  >
                    <FileCode2 className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                    <span className="min-w-0 flex-1 truncate font-monoCustom text-sm text-[var(--n0-text-primary)]">
                      {getFileName(displayPath)}
                    </span>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
