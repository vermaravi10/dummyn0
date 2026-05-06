/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import {
  TimelineBuildSelection,
  usePlaygroundStore,
} from "@/stores/playground-store";
import { DiffEditor, Editor } from "@monaco-editor/react";
import {
  ChevronsUpDown,
  Copy,
  Eye,
  FileText,
  MessageCircleCode,
  MessageSquare,
  PanelRightClose,
} from "lucide-react";
import { useMemo } from "react";

interface TimelineBuildProps {
  selection: TimelineBuildSelection;
  showHeader?: boolean;
}

// function getLanguage(path: string) {
//   const ext = path.split(".").pop()?.toLowerCase();
//   if (!ext) return "text";
//   if (["ts", "tsx"].includes(ext)) return "typescript";
//   if (["js", "jsx"].includes(ext)) return "javascript";
//   if (ext === "json") return "json";
//   if (["css", "scss"].includes(ext)) return "css";
//   if (ext === "html") return "html";
//   if (ext === "md") return "markdown";
//   return "text";
// }

function getFileName(path: string) {
  const normalized = path.replace(/\\/g, "/");
  return normalized.split("/").pop() || path;
}

export function TimelineBuild({
  selection,
  showHeader = false,
}: TimelineBuildProps) {
  const {
    setTimelineBuildActiveFile,
    toggleTimelineBuildFile,
    closeTimelineBuildPreview,
    addMentionedFile,
    setDesktopContentView,
    setMobileView,
    toggleChatSidebar,
    isChatSidebarOpen,
  } = usePlaygroundStore();
  const { openOnlyFile } = useCodeStore();

  const activeFile = useMemo(() => {
    return (
      selection.files.find((file) => file.id === selection.activeFileId) ||
      selection.files[0] ||
      null
    );
  }, [selection.activeFileId, selection.files]);

  console.log("TimelineBuild render", { selection, activeFile });

  const onOpenInEditor = (file: (typeof selection.files)[number]) => {
    const filePath = file.resolvedPath || file.path;
    if (!filePath) return;
    closeTimelineBuildPreview();
    openOnlyFile(filePath);
    setDesktopContentView("code");
    setMobileView("code");
  };

  const onMentionInChat = (file: (typeof selection.files)[number]) => {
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

    setMobileView("chat");
    window.dispatchEvent(new CustomEvent("playground:focus-chat-input"));
  };

  const onCopyCode = async (file: (typeof selection.files)[number]) => {
    if (!file.content) return;
    try {
      await navigator.clipboard.writeText(file.content);
    } catch {
      // noop
    }
  };

  const handleTheme = (editor: any, monaco: any) => {
    monaco.editor.defineTheme("fileGreenTheme", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#D0F0DA",
        // "editor.foreground": "#1B2A1E",
        // "editorLineNumber.foreground": "#9CA3AF",

        "diffEditor.insertedTextBackground": "#D0F0DA",
        "diffEditor.insertedLineBackground": "#D0F0DA",

        "diffEditor.removedTextBackground": "#fee2e2",
        "diffEditor.removedLineBackground": "#fee2e2",
        
        // "editorGutter.addedBackground": "#22c55e",
        // "editorGutter.deletedBackground": "#ef4444",
        "editor.selectionBackground": "##D0F0DA",

        "editorGutter.background": "#f5f1eb",
        "editor.lineHighlightBackground": "#dad8d8",

        "editorLineNumber.foreground": "#6B7280",
        "editorLineNumber.activeForeground": "#24292E",
      },
    });
    

    monaco.editor.setTheme("fileGreenTheme");
  };
  

  // const [oldCode, setOldCode] = useState(originalCode);
  // const [newCode, setNewCode] = useState(modifiedCode);

  return (
    <div className="p-3 md:p-4 space-y-3 sticky top-0">
      {showHeader ? (
        <div className="flex items-center justify-between rounded-xl border border-[var(--n0-border-primary)] bg-white px-3 py-2">
          <div className="text-sm font-semibold text-[var(--n0-text-primary)]">
            Timeline Build Preview
          </div>
          <button
            type="button"
            onClick={closeTimelineBuildPreview}
            className="inline-flex items-center gap-1 text-xs text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
          >
            <PanelRightClose className="h-4 w-4" />
            Back to live preview
          </button>
        </div>
      ) : null}

      <div className="space-y-2">
        {selection.files.map((file) => {
          const isExpanded = selection.expandedFileIds.includes(file.id);
          const isActive = activeFile?.id === file.id;
          const displayPath = file.resolvedPath || file.path;

          return (
            <article
              key={file.id}
              className={cn(
                "rounded-lg border border-[var(--n0-border-primary)] overflow-hidden bg-white",
                isExpanded && "ring-1 ring-[#B6CBDD]",
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (isExpanded) {
                    toggleTimelineBuildFile(file.id);
                    return;
                  }
                  setTimelineBuildActiveFile(file.id);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left"
              >
                <FileText className="h-4 w-4 text-[var(--n0-text-secondary)] flex-shrink-0" />
                <span
                  className={`text-sm text-[var(--n0-text-primary)] truncate flex-1 font-normal transition-all font-monoCustom duration-200 ${
                    isExpanded ? "text-[var(--n0-text-primary)] font-medium" : ""
                  }`}
                >
                  {displayPath}
                </span>
                <ChevronsUpDown className="h-4 w-4 text-[var(--n0-text-secondary)] flex-shrink-0" />
                {/* {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-[#6A6E72] flex-shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-[#6A6E72] flex-shrink-0" />
                )} */}
              </button>

              {isExpanded ? (
                <div className="border-t border-[var(--n0-border-primary)]">
                  <div className="flex items-center justify-between px-3 py-2 bg-white">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInEditor(file)}
                        className="inline-flex items-center gap-1 font-medium rounded-full border border-[var(--n0-border-primary)] px-2.5 py-1 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View File
                      </button>
                      <button
                        type="button"
                        onClick={() => onMentionInChat(file)}
                        className="inline-flex items-center gap-1 font-medium rounded-full border border-[var(--n0-border-primary)] px-2.5 py-1 text-xs"
                      >
                        <MessageCircleCode className="h-3.5 w-3.5" />
                        Mention In Chat
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCopyCode(file)}
                      className="inline-flex items-center gap-1 rounded-full"
                      title="Copy Code"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="border-t border-[var(--n0-border-primary)]">
                  {/* <DiffEditor
                      height="250px"
                      theme="fileGreenTheme"
                      modified={file.content?.trimStart() || "// No content available"}
                      original={""}
                      language="typescript"
                      onMount={handleTheme}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        fontSize: 14,
                        renderLineHighlight: "gutter",
                        renderSideBySide: false,
                        renderIndicators: false,
                        renderOverviewRuler: false,

                        glyphMargin: false,
                        folding: false,
                        
                        lineNumbers: "on",
                        lineNumbersMinChars: 2,

                        wordWrap: "on",
                        scrollBeyondLastLine: false,

                        ignoreTrimWhitespace: false,

                        hideUnchangedRegions: {
                          enabled: true,
                          contextLineCount: 0,
                        },
                        scrollbar: {
                          alwaysConsumeMouseWheel: false,
                        },
                        
                      }}
                    /> */}
                    <Editor
                      height="300px"
                      theme="fileGreenTheme"
                      defaultLanguage="typescript"
                      value={file.content || "// No content available"}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        fontSize: 14,
                        lineNumbers: "on",
                        lineNumbersMinChars: 3,
                        lineDecorationsWidth: 0,
                        renderLineHighlight: "gutter", 
                        wordWrap: "on",
                        scrollBeyondLastLine: false,
                        scrollbar: {
                          alwaysConsumeMouseWheel: false,
                        },
                      }}
                      onMount={handleTheme}
                    />
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
