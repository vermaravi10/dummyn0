/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import { TimelineBuildSelection, usePlaygroundStore } from "@/stores/playground-store";
import { DiffEditor, Editor } from "@monaco-editor/react";
import { ChevronDown, ChevronRight,ChevronsUpDown, Copy, Eye, FileText, MessageSquare, PanelRightClose } from "lucide-react";
import { useMemo, useState } from "react";

interface TimelineBuildProps {
  selection: TimelineBuildSelection;
  showHeader?: boolean;
}

function getLanguage(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  if (!ext) return "text";
  if (["ts", "tsx"].includes(ext)) return "typescript";
  if (["js", "jsx"].includes(ext)) return "javascript";
  if (ext === "json") return "json";
  if (["css", "scss"].includes(ext)) return "css";
  if (ext === "html") return "html";
  if (ext === "md") return "markdown";
  return "text";
}

function getFileName(path: string) {
  const normalized = path.replace(/\\/g, "/");
  return normalized.split("/").pop() || path;
}

export function TimelineBuild({ selection, showHeader = false }: TimelineBuildProps) {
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
    base: "vs", // light base
    inherit: true,
    rules: [],
    colors: {
      // 🧼 VERY LIGHT BACKGROUND
      "editor.background": "#f8fffb", // 👈 halka greenish white
      "editor.foreground": "#1B2A1E",

      // line numbers
      "editorLineNumber.foreground": "#9CA3AF",

      // 🟢 added (soft green)
      "diffEditor.insertedTextBackground": "#d1fae5",
      "diffEditor.insertedLineBackground": "#ecfdf5",

      // 🔴 removed (soft red)
      "diffEditor.removedTextBackground": "#fee2e2",
      "diffEditor.removedLineBackground": "#fef2f2",

      // ➕➖ gutter indicators
      "editorGutter.addedBackground": "#22c55e",
      "editorGutter.deletedBackground": "#ef4444",

      // selection
      "editor.selectionBackground": "#c7f9e9",
    },
  });

  monaco.editor.setTheme("fileGreenTheme");
};

const originalCode = `import { forwardRef, type HTMLAttributes } from 'react';

const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`rounded-xl border border-border bg-card text-card-foreground shadow-sm \${className}\`}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`flex flex-col space-y-1.5 p-6 \${className}\`}
      {...props}
    />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className = '', ...props }, ref) => (
    <h3
      ref={ref}
      className={\`font-semibold leading-none tracking-tight \${className}\`}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  ({ className = '', ...props }, ref) => (
    <p
      ref={ref}
      className={\`text-sm text-muted-foreground \${className}\`}
      {...props}
    />
  )
);
CardDescription.displayName = "CardDescription";

const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div ref={ref} className={\`p-6 pt-0 \${className}\`} {...props} />
  )
);
CardContent.displayName = "CardContent";

const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`flex items-center p-6 pt-0 \${className}\`}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };`;

const modifiedCode = `import { forwardRef, type HTMLAttributes } from 'react';

const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`rounded-2xl border border-border bg-card text-card-foreground shadow-lg \${className}\`}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`flex flex-col space-y-1.5 p-6 \${className}\`}
      {...props}
    />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className = '', ...props }, ref) => (
    <h3
      ref={ref}
      className={\`font-semibold leading-none tracking-tight \${className}\`}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  ({ className = '', ...props }, ref) => (
    <p
      ref={ref}
      className={\`text-sm text-muted-foreground \${className}\`}
      {...props}
    />
  )
);
CardDescription.displayName = "CardDescriptions";

const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div ref={ref} className={\`p-6 pt-0 \${className}\`} {...props} />
  )
);
CardContent.displayName = "CardContentflow";

const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={\`flex items-center p-6 pt-0 \${className}\`}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooters";

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };`;


const [oldCode, setOldCode] = useState(originalCode);
const [newCode, setNewCode] = useState(modifiedCode);

  return (
    <div className="p-3 md:p-4 space-y-3 sticky top-0">
      {showHeader ? (
        <div className="flex items-center justify-between rounded-xl border border-[var(--n0-border-primary)] bg-white px-3 py-2">
          <div className="text-sm font-semibold text-[var(--n0-text-primary)]">Timeline Build Preview</div>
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
                isActive && "ring-1 ring-[#B6CBDD]",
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
                className="w-full flex items-center gap-2 px-3 py-2 text-left bg-[#FAFCFF] hover:bg-[#F3F8FD]"
              >
                <FileText className="h-4 w-4 text-[#6A6E72] flex-shrink-0" />
                <span className="text-sm text-[#2A3643] truncate flex-1">
                  {displayPath}
                </span>
                <ChevronsUpDown className="h-4 w-4 text-[#6A6E72] flex-shrink-0" />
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
                        className="inline-flex items-center gap-1 rounded-full border border-[#D5DDE6] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#435260] hover:bg-[#EEF3F8]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View File
                      </button>
                      <button
                        type="button"
                        onClick={() => onMentionInChat(file)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D5DDE6] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#435260] hover:bg-[#EEF3F8]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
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
               <DiffEditor
                  height="300px"
                  theme="fileGreenTheme"
                  original={oldCode}
                  modified={newCode}
                  language="typescript"
                  onMount={handleTheme}
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    renderSideBySide: false,
                    renderIndicators: true,
                    ignoreTrimWhitespace: false,
                    fontSize: 13,
                    lineNumbers: "on",
                    wordWrap: "on",
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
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
