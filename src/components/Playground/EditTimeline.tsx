"use client";

import {
  selectCurrentEditTimelineInstance,
  usePlaygroundStore,
  EditTimelineEntry,
} from "@/stores/playground-store";
import { CheckCircle, CodeXml, Edit, FileText, Shield } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useCollapsibleFocus } from "./use-collapsible-focus";
import { useCodeStore } from "@/stores/code-store";
import { cn } from "@/lib/utils";

// Dynamic import Monaco to avoid SSR issues
const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-[120px] bg-[#1E1E1E]">
        <div className="text-[var(--n0-text-muted)] text-sm">
          Loading editor...
        </div>
      </div>
    ),
  },
);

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
    html: "html",
    sql: "sql",
    md: "markdown",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
  };
  return languageMap[ext] || "plaintext";
}

// Helper functions for timeline entries
function getIcon(type: string) {
  switch (type) {
    case "read":
      return <CodeXml className="w-4 h-4" />;
    case "start":
      return <CodeXml className="w-4 h-4" />;
    case "end":
      return <CodeXml className="w-4 h-4" />;
    case "security_check":
      return <Shield className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
}

function getLabel(entry: EditTimelineEntry) {
  switch (entry.type) {
    case "read":
      return "Read";
    case "start":
      return "Editing";
    case "end":
      return "Edited";
    case "security_check":
      return "Security Check";
    default:
      return entry.type;
  }
}

function getFileName(path: string) {
  return path.split("/").pop() || path;
}

function normalizePath(path: string) {
  return path.replace(/\\/g, "/").replace(/^\.?\//, "");
}

function countLines(content?: string) {
  if (typeof content !== "string" || content.length === 0) return 0;
  return content.split(/\r\n|\r|\n/).length;
}

function getTimelineMetaLabel(entry: EditTimelineEntry) {
  const apiLineCount =
    typeof entry.lineCount === "number" &&
    Number.isFinite(entry.lineCount) &&
    entry.lineCount > 0
      ? Math.max(0, Math.floor(entry.lineCount))
      : null;

  if (apiLineCount) {
    return `${apiLineCount} line${apiLineCount === 1 ? "" : "s"}`;
  }

  const inferredLineCount = countLines(entry.content || "");
  return `${inferredLineCount} line${inferredLineCount === 1 ? "" : "s"}`;
}

// Typing animation component for code using Monaco Editor
function TypingCode({
  content,
  filePath,
}: {
  content: string;
  filePath: string;
}) {
  // All hooks must be at the top before any early returns
  const [displayedContent, setDisplayedContent] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);
  const monacoPathRef = useRef<string | null>(null);

  useEffect(() => {
    setDisplayedContent(content);
  }, [content]);

  // Initialize monacoPath once using ref
  if (!monacoPathRef.current) {
    const uuid =
      typeof globalThis !== "undefined" &&
      globalThis.crypto &&
      typeof globalThis.crypto.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `fallback-${Math.random().toString(16).slice(2)}-${Date.now()}`;
    monacoPathRef.current = `edit-timeline://${uuid}`;
  }
  const monacoPath = monacoPathRef.current;

  // ðŸ”’ HARD GUARD â€” prevents Monaco crashes with Haiku
  // Early return AFTER hooks
  if (!filePath || typeof content !== "string") {
    return null;
  }

  const codeToDisplay = displayedContent || content;
  const renderedLineCount = Math.max(1, countLines(codeToDisplay));
  const visibleLineCount = Math.min(renderedLineCount, 4);
  const editorLineHeight = 18;
  const editorPaddingTop = 2;
  const editorPaddingBottom = 8;
  const verticalPadding = editorPaddingTop + editorPaddingBottom;
  const editorHeightPx = visibleLineCount * editorLineHeight + verticalPadding;

  return (
    <div
      className="  border border-[var(--n0-border-primary)] rounded-lg overflow-hidden relative px-3"
      style={{ pointerEvents: "none", userSelect: "none" }}
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={(e) => e.preventDefault()}
      onWheel={(e) => e.preventDefault()}
    >
      {/* Gradient blur overlay */}
      {codeToDisplay && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, rgba(255,255,255,0.15) 40%, rgba(255,255,255,0.5) 70%, rgba(255,255,255,0.85) 100%)",
            backdropFilter: "blur(0.5px)",
            WebkitBackdropFilter: "blur(0.5px)",
          }}
        />
      )}

      <Editor
        height={`${editorHeightPx}px`}
        language={getMonacoLanguage(filePath)}
        value={codeToDisplay}
        path={monacoPath}
        theme="vs"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        beforeMount={(monaco: any) => {
          monaco.editor.defineTheme("custom-light", {
            base: "vs",
            inherit: true,
            rules: [],
            colors: {
              "editor.background": "#FFFFFF",
              "editor.foreground": "#192028",
              "editorLineNumber.foreground": "#9CA3AF",
              "editorLineNumber.activeForeground": "#192028",
              "editor.selectionBackground": "#E3ECF5",
              "editor.lineHighlightBackground": "#F7F9FF",
              "editorCursor.foreground": "#192028",
            },
          });
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onMount={(editor: any, monaco: any) => {
          editorRef.current = editor;
          monaco.editor.setTheme("custom-light");

          editor.updateOptions({
            readOnly: true,
            domReadOnly: true,
          });

          const domNode = editor.getDomNode();
          if (domNode) {
            domNode.style.pointerEvents = "none";
            domNode.style.userSelect = "none";
            domNode.style.cursor = "default";

            const scrollables = domNode.querySelectorAll(
              ".monaco-scrollable-element",
            );
            scrollables.forEach((el: HTMLElement) => {
              el.style.overflow = "hidden";
              el.style.pointerEvents = "none";
            });
          }
        }}
        options={{
          readOnly: true,
          minimap: { enabled: false },
          fontSize: 13,
          lineHeight: editorLineHeight,
          lineNumbers: "off",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
          folding: false,
          lineDecorationsWidth: 0,
          renderLineHighlight: "none",
          scrollbar: {
            vertical: "hidden",
            horizontal: "hidden",
            verticalScrollbarSize: 0,
            horizontalScrollbarSize: 0,
            useShadows: false,
          },
          cursorBlinking: "solid",
          padding: { top: editorPaddingTop, bottom: editorPaddingBottom },
          domReadOnly: true,
          contextmenu: false,
          links: false,
          mouseWheelZoom: false,
          quickSuggestions: false,
          suggestOnTriggerCharacters: false,
          acceptSuggestionOnEnter: "off",
          tabCompletion: "off",
          wordBasedSuggestions: "off",
        }}
      />
    </div>
  );
}

interface EditTimelineProps {
  instanceId?: string; // Optional: render specific instance instead of current
  instanceEntries?: Array<{
    id: string;
    type: "read" | "start" | "end" | "security_check";
    path: string;
    timestamp: number;
    duration_ms?: number;
    status?: "passed" | "failed";
    content?: string;
    oldContent?: string;
    lineCount?: number;
    fromFeed?: boolean;
  }>; // Optional: entries for this instance
}

export function EditTimeline({
  instanceId,
  instanceEntries,
}: EditTimelineProps = {}) {
  const initialIsEditTimelineOpen = usePlaygroundStore(
    (state) => state.isEditTimelineOpen,
  );
  const currentInstance = usePlaygroundStore(selectCurrentEditTimelineInstance);
  const [isEditTimelineOpen, setIsEditTimelineOpen] = useState(
    initialIsEditTimelineOpen,
  );
  const toggleEditTimeline = useCallback(() => {
    setIsEditTimelineOpen((open) => !open);
  }, []);

  // If instance data is provided, use it exclusively; otherwise use current store state
  // Deep copy to ensure isolation
  const entries = instanceEntries
    ? instanceEntries.map((e) => ({ ...e })) // Deep copy for isolation
    : currentInstance?.entries?.map((e) => ({ ...e })) || [];
  const visibleEntries = entries.filter(
    (entry) => normalizePath(entry.path || "").trim().length > 0,
  );
  const containerRef = useCollapsibleFocus(isEditTimelineOpen);

  useEffect(() => {
    const styleId = "typing-animations-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        @keyframes fadeInOut {
          0% { opacity: 0.3; }
          100% { opacity: 0.6; }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  if (visibleEntries.length === 0) return null;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="mb-2 bg-white rounded-xl border border-[var(--n0-border-primary)] focus:outline-none"
    >
      <button
        onClick={toggleEditTimeline}
        className={cn(
          "w-full flex items-center justify-between p-2  border-[var(--n0-border-primary)]",
          isEditTimelineOpen && "border-b border-[var(--n0-border-primary)]",
        )}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-[var(--n0-text-primary)]">
            {visibleEntries.length} Edits Made
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold !text-[#476FB5]">
            {isEditTimelineOpen ? "Hide" : "Show"}
          </span>
          {/* {isEditTimelineOpen ? (
            <ChevronUp className="w-4 h-4 text-[var(--n0-text-secondary)]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--n0-text-secondary)]" />
          )} */}
        </div>
      </button>

      {isEditTimelineOpen && (
        <EditTimelineContent editTimeline={visibleEntries} />
      )}
    </div>
  );
}

function EditTimelineContent({
  editTimeline,
}: {
  editTimeline: EditTimelineEntry[];
}) {
  const { getFilesystemSnapshot } = useCodeStore();
  const { openTimelineBuildPreview } = usePlaygroundStore();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const snapshotByPath = useMemo(() => {
    const byPath = new Map<string, string>();
    getFilesystemSnapshot().forEach((content, path) => {
      byPath.set(normalizePath(path), content);
    });
    return byPath;
  }, [getFilesystemSnapshot, editTimeline]);

  const resolveSnapshotFile = useCallback(
    (path: string) => {
      const normalized = normalizePath(path || "");
      if (!normalized) return null;

      const directContent = snapshotByPath.get(normalized);
      if (directContent !== undefined) {
        return { path: normalized, content: directContent };
      }

      const suffix = `/${normalized}`;
      const suffixMatches = Array.from(snapshotByPath.entries()).filter(
        ([candidatePath]) => candidatePath.endsWith(suffix),
      );
      if (suffixMatches.length === 1) {
        const [matchedPath, content] = suffixMatches[0];
        return { path: matchedPath, content };
      }

      const fileName = getFileName(normalized);
      const fileNameMatches = Array.from(snapshotByPath.entries()).filter(
        ([candidatePath]) => getFileName(candidatePath) === fileName,
      );
      if (fileNameMatches.length === 1) {
        const [matchedPath, content] = fileNameMatches[0];
        return { path: matchedPath, content };
      }

      return null;
    },
    [snapshotByPath],
  );

  const buildPreviewFiles = () => {
    return editTimeline
      .filter((entry) => entry.type === "start" || entry.type === "end")
      .map((entry, index) => {
        const normalized = normalizePath(entry.path || "");
        const snapshotFile = resolveSnapshotFile(entry.path || "");
        const matchedContent = entry.content || snapshotFile?.content || "";
        const resolvedPath =
          snapshotFile?.path || normalized || entry.path || "";
        return {
          id: `${entry.id}_${index}`,
          entryId: entry.id,
          path: entry.path || resolvedPath,
          resolvedPath,
          content: matchedContent,
          oldContent: entry.oldContent,
          lineCount:
            typeof entry.lineCount === "number" && entry.lineCount > 0
              ? entry.lineCount
              : countLines(matchedContent),
        };
      })
      .filter((file) => file.resolvedPath);
  };

  const openBuildPreview = (entry: EditTimelineEntry) => {
    const files = buildPreviewFiles();
    if (files.length === 0) return;
    const normalized = normalizePath(entry.path || "");
    const snapshotFile = resolveSnapshotFile(entry.path || "");
    const activeFileId =
      files.find((file) => file.resolvedPath === normalized)?.id ||
      files.find((file) => file.resolvedPath === snapshotFile?.path)?.id ||
      files.find((file) => file.path === entry.path)?.id ||
      files[0]?.id ||
      null;

    openTimelineBuildPreview({
      activeFileId,
      expandedFileIds: activeFileId ? [activeFileId] : [],
      files,
    });
  };

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollContainerRef.current?.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [editTimeline]);

  return (
    <div ref={scrollContainerRef} className="p-2 max-h-[300px] overflow-y-auto">
      {editTimeline.map((entry, index) => {
        const isEditing = entry.type === "start";
        const renderContent =
          typeof entry.content === "string" ? entry.content : "";
        const normalizedPath = normalizePath(entry.path || "");
        const fallbackContent =
          resolveSnapshotFile(normalizedPath)?.content || "";
        const previewContent = renderContent || fallbackContent;
        const hasRenderableContent = previewContent.trim().length > 0;
        const isFirstEntry = index === 0;
        const isLastEntry = index === editTimeline.length - 1;
        const timelineDotClassName = cn(
          "relative z-10 block h-3 w-3 rounded-full border",
          isLastEntry
            ? "border-[#6F9BEF] bg-[#6F9BEF]"
            : isFirstEntry
              ? "border-[#334155] bg-[#334155]"
              : "border-[#E1E8F0] bg-white",
        );
        const metaLabel = getTimelineMetaLabel(entry);

        return (
          <div
            key={entry.id}
            className="grid grid-cols-[14px_minmax(0,1fr)] gap-3"
          >
            <div className="relative flex justify-center">
              {!isLastEntry && (
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-[23px] bottom-[-10px] -translate-x-1/2 border-l border-dashed border-[#D8E1EC]"
                />
              )}
              <span aria-hidden="true" className="absolute top-[12px]">
                <span className={timelineDotClassName} />
              </span>
            </div>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => openBuildPreview(entry)}
                className="w-full flex items-center gap-2 text-sm text-[var(--n0-text-secondary)] rounded-md py-2"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center text-[var(--n0-text-primary)]">
                  {getIcon(entry.type)}
                </span>
                <span className="shrink-0 font-medium text-[var(--n0-text-primary)]">
                  {getLabel(entry)}
                </span>
                <span className="min-w-0 truncate font-medium px-2 py-[2px] rounded-md text-xs font-geist font-[400] border border-gray-200 text-[var(--n0-text-primary)] hover:border-[#192028] transition-all duration-200">
                  {getFileName(entry.path)}
                </span>
                <span className="ml-auto shrink-0 font-medium text-xs text-[var(--n0-text-muted)]">
                  {metaLabel}
                </span>
              </button>

              {isEditing && hasRenderableContent && (
                <TypingCode
                  content={previewContent}
                  filePath={entry.path || ""}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
