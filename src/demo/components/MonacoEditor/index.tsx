/**
 * Monaco Editor Component - Code editor with streaming animation
 *
 * Features:
 * - Monaco Editor with syntax highlighting
 * - Real-time streaming animation for code generation
 * - Multiple file models (one per file)
 * - File switching via tabs or file tree
 * - Streaming cursor and auto-scroll
 */

"use client";

import { useRef, useEffect, useCallback, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { useDemoStore } from "../../store/demo-store";
import { FileTree } from "./FileTree";
import { X, FileCode, Loader2, Check, Sparkles } from "lucide-react";

// Dynamic import Monaco to avoid SSR issues
const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full bg-[#0f0f10]">
        <div className="flex flex-col items-center gap-3 text-[#e6e6e6]">
          <div className="w-6 h-6 border-2 border-[#2a2a2a] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Loading editor...</span>
        </div>
      </div>
    ),
  }
);

interface DemoMonacoEditorProps {
  className?: string;
  showFileTree?: boolean;
}

// Get Monaco language from file extension
function getMonacoLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  const languageMap: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    json: "json",
    css: "css",
    scss: "scss",
    less: "less",
    html: "html",
    md: "markdown",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
    svg: "xml",
  };
  return languageMap[ext] || "plaintext";
}

// Tab component for open files
interface FileTabProps {
  path: string;
  isActive: boolean;
  isStreaming: boolean;
  onSelect: () => void;
  onClose: () => void;
}

function FileTab({
  path,
  isActive,
  isStreaming,
  onSelect,
  onClose,
}: FileTabProps) {
  const fileName = path.split("/").pop() || path;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-3 py-2 text-sm cursor-pointer border-r border-[#2a2a2a] transition-colors",
        "hover:bg-[#151517]",
        isActive
          ? "bg-[#0f0f10] text-[#e6e6e6] border-t-2 border-t-[#0078D4]"
          : "bg-[#151517] text-[#e6e6e6]"
      )}
      onClick={onSelect}
    >
      {isStreaming ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0078D4]" />
      ) : (
        <FileCode className="w-3.5 h-3.5" />
      )}
      <span className="truncate max-w-[120px]">{fileName}</span>
      {isStreaming && (
        <span className="w-1.5 h-1.5 rounded-full bg-[#0078D4] animate-pulse" />
      )}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="ml-1 p-0.5 rounded hover:bg-[#2a2a2a] opacity-60 hover:opacity-100"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

// Streaming indicator component
function StreamingIndicator({
  filePath,
  lineCount,
}: {
  filePath: string;
  lineCount: number;
}) {
  return (
    <div className="absolute top-2 right-2 z-10 flex items-center gap-2 px-3 py-1.5 bg-[#0078D4]/20 border border-[#0078D4]/40 rounded-full text-xs text-[#0078D4]">
      <Loader2 className="w-3 h-3 animate-spin" />
      <span>Writing</span>
      <span className="text-[#0078D4]/70">|</span>
      <span>{lineCount} lines</span>
    </div>
  );
}

// File creation progress chips
function FileChips() {
  const {
    fileCreationOrder,
    files,
    streamingFile,
    activeFilePath,
    setActiveFilePath,
  } = useDemoStore();

  if (fileCreationOrder.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 px-3 py-2 bg-[#151517] border-b border-[#2a2a2a] max-h-[80px] overflow-y-auto">
      {fileCreationOrder.map((path) => {
        const isStreaming =
          streamingFile?.path === path && !streamingFile.isComplete;
        const isComplete = files.has(path) && !isStreaming;
        const fileName = path.split("/").pop() || path;
        const isActive = activeFilePath === path;

        return (
          <button
            key={path}
            onClick={() => setActiveFilePath(path)}
            className={cn(
              "flex items-center gap-1 px-2 py-1 text-xs rounded transition-all",
              isActive
                ? "bg-[#0078D4] text-white"
                : isStreaming
                ? "bg-[#0078D4]/20 text-[#0078D4] border border-[#0078D4]/40"
                : "bg-[#111214] text-[#e6e6e6] hover:bg-[#151517]"
            )}
          >
            {isStreaming ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : isComplete ? (
              <Check className="w-3 h-3 text-[#4EC9B0]" />
            ) : (
              <FileCode className="w-3 h-3" />
            )}
            <span className="max-w-[80px] truncate">{fileName}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DemoMonacoEditor({
  className,
  showFileTree = true,
}: DemoMonacoEditorProps) {
  const {
    files,
    activeFilePath,
    setActiveFilePath,
    phase,
    streamingFile,
    fileCreationOrder,
    updateFile,
  } = useDemoStore();

  const editorRef = useRef<unknown>(null);
  const monacoRef = useRef<unknown>(null);

  // Determine if currently streaming
  const isCurrentlyStreaming =
    streamingFile &&
    streamingFile.path === activeFilePath &&
    !streamingFile.isComplete;

  // Get content - prioritize streaming file content for the active file
  const activeFileContent = useMemo(() => {
    if (isCurrentlyStreaming && streamingFile) {
      return streamingFile.content;
    }
    if (activeFilePath && files.has(activeFilePath)) {
      return files.get(activeFilePath)?.content || "";
    }
    return "";
  }, [activeFilePath, files, isCurrentlyStreaming, streamingFile]);

  // Handle editor mount
  const handleEditorMount = useCallback((editor: unknown, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Apply custom theme
    if (monaco?.editor) {
      monaco.editor.setTheme("custom-dark");
    }
  }, []);

  // Auto-scroll to bottom when streaming (debounced for performance)
  useEffect(() => {
    if (isCurrentlyStreaming && editorRef.current) {
      const timeoutId = setTimeout(() => {
        const editor = editorRef.current as {
          revealLine: (line: number) => void;
          getModel: () => { getLineCount: () => number } | null;
        };
        const model = editor.getModel?.();
        if (model) {
          const lineCount = model.getLineCount();
          editor.revealLine?.(lineCount);
        }
      }, 50); // Debounce scroll updates

      return () => clearTimeout(timeoutId);
    }
  }, [activeFileContent, isCurrentlyStreaming]);

  // Get list of open tabs (show all files in creation order)
  const openTabs = useMemo(() => {
    if (fileCreationOrder.length > 0) {
      return fileCreationOrder;
    }
    return activeFilePath ? [activeFilePath] : [];
  }, [fileCreationOrder, activeFilePath]);

  // Handle tab close
  const handleTabClose = useCallback(
    (path: string) => {
      if (path === activeFilePath) {
        const fileKeys = Array.from(files.keys());
        const remainingFiles = fileKeys.filter((p) => p !== path);
        setActiveFilePath(remainingFiles.length > 0 ? remainingFiles[0] : null);
      }
    },
    [activeFilePath, files, setActiveFilePath]
  );

  // Auto-select first file when files change and no active file
  useEffect(() => {
    if (!activeFilePath && files.size > 0) {
      // Prefer App.tsx or main entry files
      const preferredFiles = ["src/App.tsx", "src/main.tsx", "src/index.tsx"];
      for (const preferred of preferredFiles) {
        if (files.has(preferred)) {
          setActiveFilePath(preferred);
          return;
        }
      }
      // Fall back to first file
      setActiveFilePath(Array.from(files.keys())[0]);
    }
  }, [files, activeFilePath, setActiveFilePath]);

  // Auto-select streaming file when it starts
  useEffect(() => {
    if (streamingFile && !streamingFile.isComplete) {
      setActiveFilePath(streamingFile.path);
    }
  }, [streamingFile?.path, streamingFile?.isComplete, setActiveFilePath]);

  // Calculate line count
  const lineCount = activeFileContent.split("\n").length;

  // Show loading state during generation with no files
  if (phase === "generating" && files.size === 0 && !streamingFile) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-full bg-[#0f0f10]",
          className
        )}
      >
        <div className="flex flex-col items-center gap-3 text-[#e6e6e6]">
          <div className="relative">
            <div className="w-12 h-12 border-2 border-[#0078D4] border-t-transparent rounded-full animate-spin" />
            <Sparkles className="w-5 h-5 text-[#0078D4] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <span className="text-sm">Generating code...</span>
          <span className="text-xs text-[#e6e6e6] opacity-70">
            Files will appear here as they&apos;re created
          </span>
        </div>
      </div>
    );
  }

  // Show empty state
  if (files.size === 0 && !streamingFile) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-full bg-[#0f0f10]",
          className
        )}
      >
        <div className="flex flex-col items-center gap-3 text-[#e6e6e6] text-center px-4">
          <FileCode className="w-12 h-12 opacity-40" />
          <div>
            <p className="text-sm font-medium">No files yet</p>
            <p className="text-xs mt-1">
              Enter a prompt to generate a React application
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex h-full bg-[#0f0f10]", className)}>
      {/* File Tree Sidebar */}
      {showFileTree && (
        <div className="w-[200px] flex-shrink-0 border-r border-[#2a2a2a] bg-[#151517] overflow-hidden flex flex-col">
          <FileTree />
        </div>
      )}

      {/* Editor Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* File chips (mobile/no-tree view) */}
        {!showFileTree && fileCreationOrder.length > 0 && <FileChips />}

        {/* Tabs */}
        <div className="flex bg-[#151517] border-b border-[#2a2a2a] overflow-x-auto">
          {openTabs.slice(0, 5).map((path) => (
            <FileTab
              key={path}
              path={path}
              isActive={path === activeFilePath}
              isStreaming={
                streamingFile?.path === path && !streamingFile.isComplete
              }
              onSelect={() => setActiveFilePath(path)}
              onClose={() => handleTabClose(path)}
            />
          ))}
          {openTabs.length > 5 && (
            <div className="flex items-center px-2 text-xs text-[#e6e6e6] opacity-70">
              +{openTabs.length - 5} more
            </div>
          )}
        </div>

        {/* Editor */}
        <div className="flex-1 min-h-0 relative">
          {activeFilePath ? (
            <Editor
              key={activeFilePath} // Force re-mount only when file changes, not content
              height="100%"
              language={getMonacoLanguage(activeFilePath)}
              value={activeFileContent}
              theme="vs-dark"
              beforeMount={(monaco) => {
                // Customize the vs-dark theme to match POC's lighter background
                monaco.editor.defineTheme("custom-dark", {
                  base: "vs-dark",
                  inherit: true,
                  rules: [],
                  colors: {
                    "editor.background": "#0f0f10",
                    "editor.foreground": "#e6e6e6",
                    "editorLineNumber.foreground": "#6a6e72",
                    "editorLineNumber.activeForeground": "#e6e6e6",
                    "editor.selectionBackground": "#264f78",
                    "editor.lineHighlightBackground": "#151517",
                    "editorCursor.foreground": "#0078D4",
                    "editorWhitespace.foreground": "#2a2a2a",
                    "editorIndentGuide.background": "#2a2a2a",
                    "editorIndentGuide.activeBackground": "#2a2a2a",
                  },
                });
              }}
              onMount={handleEditorMount}
              onChange={(value) => {
                // Allow editing - update file content when user edits
                if (activeFilePath && value !== undefined) {
                  updateFile(activeFilePath, value);
                }
              }}
              options={{
                readOnly: false, // Enable editing
                minimap: { enabled: false },
                fontSize: 14,
                lineNumbers: "on",
                scrollBeyondLastLine: false,
                automaticLayout: true,
                wordWrap: "on",
                folding: true,
                lineDecorationsWidth: 0,
                lineNumbersMinChars: 3,
                renderLineHighlight: "line",
                scrollbar: {
                  verticalScrollbarSize: 10,
                  horizontalScrollbarSize: 10,
                },
                cursorBlinking: isCurrentlyStreaming ? "smooth" : "blink",
                cursorStyle: "line",
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-[#e6e6e6] opacity-70">
              Select a file to view
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DemoMonacoEditor;
