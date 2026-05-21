"use client";

import { useRef, useEffect, useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useCodeStore } from "@/stores/code-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { X, FileCode, Loader2, FileText, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { postCodeSaveBuild } from "@/lib/api/code-save-build";
import { validateDirtyFilesWithMonaco } from "@/lib/monaco-validate";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";


import {
  createVisualEditSession,
  getSelectedNodeId,
  initializeVisualEdit,
} from "@/ast/visual-edit";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import { stripN0IdsFromCode } from "@/ast/strip-n0-ids";
import { runReconciliationAfterEdit } from "@/ast-engine/reconciliation/reconciliationAdapter";
import { notify } from "@/lib/notify";
import { publishPreviewFromFilesystem } from "@/lib/preview-publish";
import { useOutsidePointerDown } from "@/hooks/useOutsidePointerDown";

// Shared Monaco light theme — VS Code Light+ inspired so TSX/JSX/CSS/JSON
// render with the expected keyword / string / type color separation instead of
// a flat near-black palette.
const N0_MONACO_LIGHT_THEME = {
  base: "vs" as const,
  inherit: true,
  rules: [
    { token: "", foreground: "1F2328" },
    { token: "comment", foreground: "6A737D", fontStyle: "italic" },
    { token: "comment.doc", foreground: "6A737D", fontStyle: "italic" },
    // Keywords / control flow
    { token: "keyword", foreground: "AF00DB" },
    { token: "keyword.operator", foreground: "1F2328" },
    { token: "keyword.control", foreground: "AF00DB" },
    { token: "keyword.flow", foreground: "AF00DB" },
    // Values / literals
    { token: "string", foreground: "A31515" },
    { token: "string.escape", foreground: "EE0000" },
    { token: "string.quoted", foreground: "A31515" },
    { token: "string.template", foreground: "A31515" },
    { token: "number", foreground: "098658" },
    { token: "constant", foreground: "0070C1" },
    { token: "constant.numeric", foreground: "098658" },
    { token: "constant.language", foreground: "0000FF" },
    { token: "regexp", foreground: "811F3F" },
    // Identifiers
    { token: "identifier", foreground: "001080" },
    { token: "variable", foreground: "001080" },
    { token: "variable.predefined", foreground: "4864AA" },
    { token: "variable.parameter", foreground: "001080" },
    { token: "type", foreground: "267F99" },
    { token: "type.identifier", foreground: "267F99" },
    { token: "class", foreground: "267F99" },
    { token: "interface", foreground: "267F99" },
    { token: "enum", foreground: "267F99" },
    { token: "namespace", foreground: "267F99" },
    { token: "function", foreground: "795E26" },
    { token: "entity.name.function", foreground: "795E26" },
    // Operators / delimiters
    { token: "operator", foreground: "1F2328" },
    { token: "delimiter", foreground: "1F2328" },
    { token: "delimiter.bracket", foreground: "1F2328" },
    { token: "delimiter.parenthesis", foreground: "1F2328" },
    // HTML / JSX / XML
    { token: "tag", foreground: "800000" },
    { token: "tag.id", foreground: "267F99" },
    { token: "metatag", foreground: "800000" },
    { token: "attribute.name", foreground: "E50000" },
    { token: "attribute.value", foreground: "0451A5" },
    { token: "attribute.value.number", foreground: "098658" },
    // CSS
    { token: "attribute.name.css", foreground: "E50000" },
    { token: "attribute.value.css", foreground: "0451A5" },
    { token: "string.css", foreground: "A31515" },
    { token: "keyword.css", foreground: "AF00DB" },
    // JSON
    { token: "string.key.json", foreground: "0451A5" },
    { token: "string.value.json", foreground: "A31515" },
  ],
  colors: {
    "editor.background": "#FFFFFF",
    "editor.foreground": "#1F2328",
    "editorLineNumber.foreground": "#9CA3AF",
    "editorLineNumber.activeForeground": "#1F2328",
    "editor.selectionBackground": "#ADD6FF",
    "editor.selectionHighlightBackground": "#E3ECF580",
    "editor.inactiveSelectionBackground": "#E5EBF1",
    "editor.lineHighlightBackground": "#F7F9FF",
    "editorCursor.foreground": "#1F2328",
    "editorWhitespace.foreground": "#E3ECF5",
    "editorIndentGuide.background": "#E3ECF5",
    "editorIndentGuide.activeBackground": "#C0CAD6",
    "editorBracketMatch.background": "#E3ECF5",
    "editorBracketMatch.border": "#9CA3AF",
    "editor.findMatchBackground": "#FFE4A0",
    "editor.findMatchHighlightBackground": "#FFE4A080",
    "editorWidget.background": "#FFFFFF",
    "editorWidget.border": "#E3ECF5",
    "editorHoverWidget.background": "#FFFFFF",
    "editorHoverWidget.border": "#E3ECF5",
    "editorGutter.background": "#FFFFFF",
  },
};

// Dynamic import Monaco to avoid SSR issues
const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full bg-white">
        <div className="flex flex-col items-center gap-3 text-[var(--n0-text-primary)]">
          <div className="w-6 h-6 border-2 border-[var(--n0-border-primary)] border-t-[var(--n0-text-primary)] rounded-full animate-spin" />
          <span className="text-sm">Loading editor...</span>
        </div>
      </div>
    ),
  },
);

interface CodeEditorProps {
  className?: string;
  isMobile?: boolean;
}

// Get Monaco language from file extension or language prop
function getMonacoLanguage(path: string, language?: string): string {
  if (language) {
    // Map common language names to Monaco language IDs
    const languageMap: Record<string, string> = {
      typescript: "typescript",
      javascript: "javascript",
      tsx: "typescript",
      jsx: "javascript",
      json: "json",
      css: "css",
      scss: "scss",
      less: "less",
      html: "html",
      markdown: "markdown",
      yaml: "yaml",
      xml: "xml",
      python: "python",
      java: "java",
      cpp: "cpp",
      c: "c",
      rust: "rust",
      go: "go",
    };
    return languageMap[language.toLowerCase()] || language.toLowerCase();
  }

  // Fallback to extension
  const ext = path.split(".").pop()?.toLowerCase() || "";
  const extMap: Record<string, string> = {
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
    py: "python",
    java: "java",
    cpp: "cpp",
    c: "c",
    rs: "rust",
    go: "go",
  };
  return extMap[ext] || "plaintext";
}

// Tab component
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
        "flex items-center gap-1.5 px-3 py-2 text-sm cursor-pointer border-r border-[var(--n0-border-primary)] transition-colors",
        "hover:bg-[var(--n0-bg-soft)]",
        isActive ? "bg-[#E3ECF5]" : "bg-white"
      )}
      onClick={onSelect}
    >
      {isStreaming ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--n0-text-primary)]" />
      ) : (
        <FileCode className="w-3.5 h-3.5 text-[var(--n0-text-secondary)]" />
      )}
      <span className="truncate max-w-[200px]">{fileName}</span>
      {isStreaming && (
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--n0-text-primary)] animate-pulse" />
      )}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="ml-1 p-0.5 rounded hover:bg-[#E3ECF5] opacity-60 hover:opacity-100 transition-opacity"
      >
        <X className="w-3 h-3 text-[var(--n0-text-secondary)]" />
      </button>
    </div>
  );
}

// Real-time typing effect hook
function useTypingEffect(
  targetContent: string,
  isStreaming: boolean,
  enabled: boolean,
): string {
  const [displayedContent, setDisplayedContent] = useState("");
  const animationRef = useRef<number | null>(null);
  const lastContentRef = useRef("");

  useEffect(() => {
    // Clear any in-flight timeout when effect runs (starting new animation or stopping)
    if (animationRef.current !== null) {
      clearTimeout(animationRef.current);
      animationRef.current = null;
    }

    if (!enabled || !isStreaming) {
      // If not streaming or disabled, show full content immediately
      setDisplayedContent(targetContent);
      lastContentRef.current = targetContent;
      return;
    }
    // If content changed, animate the difference
    if (targetContent !== displayedContent) {
      const previousContent = displayedContent;
      const newContent = targetContent;

      // DISCARD / RESET / FILE REPLACEMENT
      if (
        newContent.length < previousContent.length ||
        !newContent.startsWith(previousContent)
      ) {
        setDisplayedContent(newContent);
        lastContentRef.current = newContent;
        return;
      }

      // If new content is longer, animate the new part
      if (newContent.length > previousContent.length) {
        let currentIndex = previousContent.length;

        const animate = () => {
          if (currentIndex < newContent.length) {
            // Prefer line-wise reveal for IDE-like feel.
            const remaining = newContent.slice(currentIndex);
            let chunkSize = 2;
            const newlineIndex = remaining.indexOf("\n");
            if (newlineIndex >= 0 && newlineIndex <= 80) {
              chunkSize = newlineIndex + 1;
            } else if (remaining.length > 160) {
              chunkSize = 6;
            }
            const endIndex = Math.min(
              currentIndex + chunkSize,
              newContent.length,
            );
            setDisplayedContent(newContent.slice(0, endIndex));
            currentIndex = endIndex;

            // Schedule next chunk
            animationRef.current = window.setTimeout(animate, 18);
          } else {
            setDisplayedContent(newContent);
            lastContentRef.current = newContent;
            animationRef.current = null;
          }
        };

        // Start animation
        animate();
      } else {
        // Content was replaced, show immediately
        setDisplayedContent(newContent);
        lastContentRef.current = newContent;
      }
    }
  }, [targetContent, isStreaming, enabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        clearTimeout(animationRef.current);
      }
    };
  }, []);

  return displayedContent;
}

export function CodeEditor({ className, isMobile = false }: CodeEditorProps) {
  const {
    openTabs,
    activeTab,
    closeTab,
    getNode,
    handleFSWrite,
    streamingFiles,
    markStreamingComplete,
    currentlyTyping,

    filesystem,
    editorSaveBaseline,
    hasDirtyVsBaseline,
    getDirtyFilesForSave,
    establishEditorSaveBaseline,
  } = useCodeStore();
  const { isStreaming: isGlobalStreaming, projectId } = usePlaygroundStore();
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const [saveValidationErrors, setSaveValidationErrors] = useState<string[]>(
    [],
  );
  const [isSavingBuild, setIsSavingBuild] = useState(false);
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false);
  const [hasLocalUnsavedEdit, setHasLocalUnsavedEdit] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    | { type: "tab-close"; path: string }
    | { type: "tab-select"; path: string }
    | { type: "desktop-view"; view: "preview" | "code" }
    | { type: "browser-refresh" }
    | null
  >(null);

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const readOnlyNotifyTsRef = useRef(0);
  const suppressBeforeUnloadRef = useRef(false);

  // TODO: Wire this to membership/plan entitlement when paid editor access is enabled.
  const canEditFiles = true;

  const notifyReadOnlyLocked = useCallback(() => {
    const now = Date.now();
    if (now - readOnlyNotifyTsRef.current < 1200) return;
    readOnlyNotifyTsRef.current = now;
    notify.warning("Read-only mode: upgrade membership to edit files.");
  }, []);

  // Get active file node
  const activeFileNode = useMemo(() => {
    if (!activeTab) return null;
    return getNode(activeTab);
  }, [activeTab, getNode]);

  // Get streaming state for active file
  const streamingState = useMemo(() => {
    if (!activeTab) return null;
    return streamingFiles.get(activeTab) || null;
  }, [activeTab, streamingFiles]);

  // Only stream if this file is currently being typed
  const isStreaming =
    activeTab === currentlyTyping && streamingState
      ? !streamingState.isComplete
      : false;
  const isEditorReadOnly = isStreaming || isSavingBuild || !canEditFiles;

  // Get content - prioritize streaming content
  // If file is currently typing, always use streaming content (even if empty initially)
  const fileContent = useMemo(() => {
    if (!activeFileNode) return "";
    // If this file is currently typing, always use streaming content
    if (activeTab === currentlyTyping) {
      if (streamingState) {
        return streamingState.content;
      }
      // If currently typing but no streaming state yet, start with empty
      return "";
    }
    // For non-typing files, use filesystem content
    return activeFileNode.content || "";
  }, [activeFileNode, streamingState, activeTab, currentlyTyping]);

  useEffect(() => {
    if (!activeTab || !activeFileNode?.content) return;
    const ext = activeTab.split(".").pop()?.toLowerCase();
    const shouldParse =
      ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
    if (!shouldParse) return;
    try {
      const { ast } = runAstPipeline(activeFileNode.content);
      const session = createVisualEditSession({
        currentCode: activeFileNode.content,
        currentAST: ast,
        currentFilePath: activeTab,
        selectedNodeId: getSelectedNodeId(),
      });
      initializeVisualEdit({
        session,
        handlers: {
          setAST: () => undefined,
          setCode: () => undefined,
          updateEditor: (filePath, code) => {
            const targetNode = getNode(filePath);
            handleFSWrite(filePath, code, targetNode?.language, true);
          },
          updatePreview: () => undefined,
        },
      });
    } catch (error) {
      console.warn("[visual-edit] Failed to parse active file:", error);
    }
  }, [
    activeTab,
    activeFileNode?.content,
    activeFileNode?.language,
    handleFSWrite,
    getNode,
  ]);

  // Use typing effect for streaming files
  const displayedContent = useTypingEffect(
    fileContent,
    isStreaming,
    isStreaming && activeTab !== null,
  );

  // Get language for Monaco
  const language = useMemo(() => {
    if (!activeTab) return "plaintext";
    const node = getNode(activeTab);
    return getMonacoLanguage(activeTab, node?.language);
  }, [activeTab, getNode]);

  // Handle editor mount
  const handleEditorMount = useCallback((editor: any, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Configure TypeScript compiler options for JSX/React support
    if (monaco?.languages?.typescript) {
      // Configure TypeScript defaults - this applies to .ts and .tsx files
      monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ES2020,
        allowNonTsExtensions: true,
        moduleResolution:
          monaco.languages.typescript.ModuleResolutionKind.NodeJs,
        module: monaco.languages.typescript.ModuleKind.ESNext,
        noEmit: true,
        esModuleInterop: true,
        jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
        reactNamespace: "React",
        allowJs: true,
        typeRoots: ["node_modules/@types"],
        lib: ["ES2020", "DOM", "DOM.Iterable"],
        skipLibCheck: true,
        allowSyntheticDefaultImports: true,
        resolveJsonModule: true,
        strict: false, // Set to false to allow more flexibility for generated code
      });

      // Configure JavaScript defaults - this applies to .js and .jsx files
      monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ES2020,
        allowNonTsExtensions: true,
        moduleResolution:
          monaco.languages.typescript.ModuleResolutionKind.NodeJs,
        module: monaco.languages.typescript.ModuleKind.ESNext,
        noEmit: true,
        esModuleInterop: true,
        jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
        allowJs: true,
        lib: ["ES2020", "DOM", "DOM.Iterable"],
        skipLibCheck: true,
        allowSyntheticDefaultImports: true,
        resolveJsonModule: true,
        checkJs: false, // JavaScript files should NOT allow TypeScript features
      });

      // Set diagnostics options - disable semantic validation for generated code
      // This prevents errors for code that doesn't have proper imports/type definitions
      monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
        noSemanticValidation: true, // Disable semantic validation to avoid false errors
        noSyntaxValidation: false, // Keep syntax validation
        noSuggestionDiagnostics: true, // Disable suggestion diagnostics
      });

      monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
        noSemanticValidation: true, // Disable semantic validation
        noSyntaxValidation: false, // Keep syntax validation
        noSuggestionDiagnostics: true, // Disable suggestion diagnostics
      });

      // IMPORTANT: Set file associations to ensure .tsx files use TypeScript language service
      // This ensures Monaco knows .tsx files are TypeScript, not JavaScript
      monaco.languages.typescript.typescriptDefaults.setEagerModelSync(true);
      monaco.languages.typescript.javascriptDefaults.setEagerModelSync(true);
    }

    // Apply custom light theme - VS Code Light+ inspired palette so
    // generated files (TSX/JSX/CSS/JSON) have readable syntax coloring.
    if (monaco?.editor) {
      monaco.editor.defineTheme("custom-light", N0_MONACO_LIGHT_THEME);
      monaco.editor.setTheme("custom-light");
    }
  }, []);

  // Auto-scroll to bottom when streaming
  useEffect(() => {
    if (isStreaming && editorRef.current && displayedContent) {
      const timeoutId = setTimeout(() => {
        try {
          const editor = editorRef.current;
          if (editor && editor.getModel) {
            const model = editor.getModel();
            if (model) {
              const lineCount = model.getLineCount();
              editor.revealLine(lineCount);
            }
          }
        } catch (error) {
          // Ignore errors during streaming
        }
      }, 50);

      return () => clearTimeout(timeoutId);
    }
  }, [displayedContent, isStreaming]);

  // Mark streaming as complete when content stops changing and animation finishes
  useEffect(() => {
    if (
      activeTab &&
      activeTab === currentlyTyping &&
      streamingState &&
      !streamingState.isComplete
    ) {
      // Check if content has stabilized and animation has caught up
      const timeoutId = setTimeout(() => {
        const currentState = streamingFiles.get(activeTab);
        if (currentState) {
          // Check if displayed content matches target content (animation finished)
          const targetContent = currentState.content;
          if (
            displayedContent.length >= targetContent.length &&
            targetContent.length > 0
          ) {
            markStreamingComplete(activeTab);
          }
        }
      }, 800); // Wait for animation to complete

      return () => clearTimeout(timeoutId);
    }
  }, [
    activeTab,
    currentlyTyping,
    streamingState,
    displayedContent,
    streamingFiles,
    markStreamingComplete,
  ]);

  const hasDirty = useMemo(
    () => hasDirtyVsBaseline(),
    [filesystem, editorSaveBaseline, hasDirtyVsBaseline],
  );
  const hasUnsavedChanges = hasDirty;

  const discardUnsavedChanges = useCallback((showNotification: boolean) => {
    const didRestore = useCodeStore.getState().restoreEditorSaveBaseline();
    if (!didRestore) return;

    const node = activeTab ? useCodeStore.getState().getNode(activeTab) : null;
    const model = editorRef.current?.getModel();
    if (model && node?.kind === "file") {
      model.setValue(node.content ?? "");
    }

    setSaveValidationErrors([]);
    setHasLocalUnsavedEdit(false);
    setUnsavedDialogOpen(false);
    setPendingAction(null);

    if (showNotification) {
      notify.success("Changes discarded");
    }
  }, [activeTab]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (suppressBeforeUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const discardAfterPageHide = () => {
      if (useCodeStore.getState().hasDirtyVsBaseline()) {
        useCodeStore.getState().restoreEditorSaveBaseline();
      }
    };

    window.addEventListener("beforeunload", warnBeforeUnload);
    window.addEventListener("pagehide", discardAfterPageHide);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      window.removeEventListener("pagehide", discardAfterPageHide);
    };
  }, [hasUnsavedChanges]);

  useEffect(() => {
    return () => {
      if (useCodeStore.getState().hasDirtyVsBaseline()) {
        useCodeStore.getState().restoreEditorSaveBaseline();
      }
    };
  }, []);

const executePendingAction = useCallback(
  (action: typeof pendingAction) => {
    if (!action) return;
    if (action.type === "tab-close") {
      closeTab(action.path);
      return;
    }
    if (action.type === "tab-select") {
      useCodeStore.getState().openFile(action.path);
      return;
    }
    if (action.type === "desktop-view") {
      usePlaygroundStore.getState().setDesktopContentView(action.view);
      return;
    }
    if (action.type === "browser-refresh") {
      suppressBeforeUnloadRef.current = true;
      window.location.reload();
    }
  },
  [closeTab],
);

const requestUnsavedAction = useCallback(
  (action: NonNullable<typeof pendingAction>) => {
    if (!hasUnsavedChanges) {
      executePendingAction(action);
      return;
    }
    setPendingAction(action);
    setUnsavedDialogOpen(true);
  },
  [hasUnsavedChanges, executePendingAction],
);

  const handleOutsidePointerDown = useCallback(
    (event: PointerEvent) => {
      if (unsavedDialogOpen) return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const clickableTarget = target.closest(
        'button, a, [role="button"], [tabindex]:not([tabindex="-1"])',
      );
      const hasPointerCursor =
        clickableTarget &&
        window.getComputedStyle(clickableTarget).cursor === "pointer";

      if (!clickableTarget && !hasPointerCursor) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setPendingAction(null);
      setUnsavedDialogOpen(true);
    },
    [unsavedDialogOpen],
  );

  useOutsidePointerDown({
    enabled: hasUnsavedChanges,
    ignoreSelector: `
      [data-unsaved-ignore="true"],
      [data-editor-tabs="true"],
      [data-file-explorer="true"],
      [data-editor-sidebar="true"],
      [data-header-view-tools="true"]
    `,
    ref: editorContainerRef,
    onOutsidePointerDown: handleOutsidePointerDown,
  });

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleRefreshShortcut = (event: KeyboardEvent) => {
      const isRefreshShortcut =
        event.key === "F5" ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "r");

      if (!isRefreshShortcut) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingAction({ type: "browser-refresh" });
      setUnsavedDialogOpen(true);
    };

    window.addEventListener("keydown", handleRefreshShortcut, true);
    return () => {
      window.removeEventListener("keydown", handleRefreshShortcut, true);
    };
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const handleUnsavedViewRequest = (event: Event) => {
      const view = (event as CustomEvent<{ view?: "preview" | "code" }>).detail
        ?.view;
      if (view !== "preview" && view !== "code") return;
      requestUnsavedAction({ type: "desktop-view", view });
    };

    window.addEventListener(
      "n0:code-editor-unsaved-view-request",
      handleUnsavedViewRequest,
    );
    return () =>
      window.removeEventListener(
        "n0:code-editor-unsaved-view-request",
        handleUnsavedViewRequest,
      );
  }, [requestUnsavedAction]);

  useEffect(() => {
    const handleUnsavedFileRequest = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path;
      if (!path || path === activeTab) return;
      requestUnsavedAction({ type: "tab-select", path });
    };

    window.addEventListener(
      "n0:code-editor-unsaved-file-request",
      handleUnsavedFileRequest,
    );
    return () =>
      window.removeEventListener(
        "n0:code-editor-unsaved-file-request",
        handleUnsavedFileRequest,
      );
  }, [activeTab, requestUnsavedAction]);

  // Handle tab close
const handleTabClose = useCallback(
  (path: string) => {
    requestUnsavedAction({ type: "tab-close", path });
  },
  [requestUnsavedAction],
);

const handleTabSelect = useCallback(
  (path: string) => {
    if (path === activeTab) return;
    requestUnsavedAction({ type: "tab-select", path });
  },
  [activeTab, requestUnsavedAction],
);

  const handleSaveBuild = useCallback(async (): Promise<boolean> => {
    if (!projectId || isSavingBuild || isGlobalStreaming) return false;
    if (!currentWorkspaceId) {
      notify.error("Workspace id is required to save changes.");
      return false;
    }
    const dirty = getDirtyFilesForSave();
    if (dirty.length === 0) {
      setSaveValidationErrors([]);
      setHasLocalUnsavedEdit(false);
      establishEditorSaveBaseline();
      return true;
    }
    const monaco = monacoRef.current;
    if (!monaco) {
      notify.error("Editor is not ready.");
      return false;
    }

    setSaveValidationErrors([]);
    setIsSavingBuild(true);
    try {
      const validationErrors = await validateDirtyFilesWithMonaco(
        monaco,
        dirty,
      );
      if (validationErrors.length > 0) {
        setSaveValidationErrors(validationErrors.map((e) => e.message));
        notify.error("Fix syntax errors before saving.");
        return false;
      }

      const { url } = await postCodeSaveBuild({
        project_id: projectId,
        workspace_id: currentWorkspaceId,
        files: dirty,
        commit_message: "Project runner build preview sync",
      });
      usePlaygroundStore.getState().setPreviewUrl(url);
      usePlaygroundStore.getState().setDesktopContentView("preview");
      usePlaygroundStore.getState().setMobileView("preview");
      usePreviewStore.getState().setPreviewForProject(projectId, url, url);
      usePreviewStore.getState().setStatus("ready");
      usePreviewStore.getState().setError(null);
      useCodeStore.getState().establishEditorSaveBaseline();
      setHasLocalUnsavedEdit(false);
      setSaveValidationErrors([]);
      notify.success("Preview updated.");
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      notify.error(msg);
      return false;
    } finally {
      setIsSavingBuild(false);
    }
  }, [
    projectId,
    currentWorkspaceId,
    isSavingBuild,
    isGlobalStreaming,
    getDirtyFilesForSave,
    establishEditorSaveBaseline,
  ]);

 const handleUnsavedDiscard = useCallback(() => {
  const action = pendingAction;
  discardUnsavedChanges(true);
  executePendingAction(action);
}, [pendingAction, discardUnsavedChanges, executePendingAction]);

  const handleUnsavedSave = useCallback(async () => {
  const action = pendingAction;
  const didSave = await handleSaveBuild();

  setUnsavedDialogOpen(false);
  setPendingAction(null);
  if (!didSave) return;

  executePendingAction(action);
}, [pendingAction, handleSaveBuild, executePendingAction]);
  useEffect(() => {
    const handleHeaderCommand = (event: Event) => {
      const command = (event as CustomEvent<{ command?: string }>).detail
        ?.command;
      if (command === "save") {
        void handleSaveBuild();
        return;
      }

      const editor = editorRef.current;
      if (!editor || (command !== "undo" && command !== "redo")) return;
      editor.trigger("desktop-header", command, null);
    };

    window.addEventListener("n0:code-editor-command", handleHeaderCommand);
    return () =>
      window.removeEventListener("n0:code-editor-command", handleHeaderCommand);
  }, [handleSaveBuild]);

  const handleManualSave = useCallback(async () => {
    if (!activeTab || !activeFileNode || !editorRef.current?.getValue) return;
    try {
      setIsSaving(true);
      const content = String(editorRef.current.getValue());
      const { ast } = runAstPipeline(content);

      const reconciliation = await runReconciliationAfterEdit("manual", [
        {
          filePath: activeTab,
          content,
          ast,
        },
      ]);

      const reconciledFile = reconciliation.updatedFiles.find(
        (file) => file.filePath === activeTab,
      );
      const finalCode = reconciledFile?.code ?? content;
      const sanitizedCode = stripN0IdsFromCode(activeTab, finalCode);

      handleFSWrite(activeTab, sanitizedCode, activeFileNode.language, true);
      await publishPreviewFromFilesystem({ commitMessage: "Manual Save" });

      if (reconciliation.report.errors.length > 0) {
        notify.error("Saved with reconciliation warnings");
      } else {
        notify.success("File saved and preview updated");
      }
    } catch (error) {
      notify.error("Failed to save file");
      console.error("[editor] manual save failed", error);
    } finally {
      setIsSaving(false);
    }
  }, [activeTab, activeFileNode, handleFSWrite]);

  return (
    <div
      ref={editorContainerRef}
      className={cn(
        "flex flex-col min-w-0",
        isMobile ? "h-full" : "flex-1",
      )}
    >
      {/* Tabs - Hidden on mobile */}
      {!isMobile &&
        (() => {
          // During streaming: only show the currently typing file
          // When not streaming: show all open tabs (user-opened files)
          const tabsToShow =
            isGlobalStreaming && currentlyTyping
              ? [currentlyTyping]
              : openTabs || [];

          return tabsToShow.length > 0 ? (
            <div  data-editor-tabs="true" className="flex bg-white border-b border-[var(--n0-border-primary)] overflow-x-auto">
              {tabsToShow.map((path) => {
                // Only show streaming indicator for currently typing file
                const tabStreaming =
                  path === currentlyTyping &&
                  streamingFiles.get(path)?.isComplete === false;
                return (
                  <FileTab
                    key={path}
                    path={path}
                    isActive={path === activeTab}
                    isStreaming={tabStreaming}
                    onSelect={() => handleTabSelect(path)}
                    onClose={() => handleTabClose(path)}
                  />
                );
              })}
            </div>
          ) : null;
        })()}

      {/* Editor */}
      <div
        className={cn(
          "relative flex flex-col bg-white",
          isMobile ? "h-full flex-1" : "flex-1 min-h-0",
        )}
      >
        {activeTab && activeFileNode ? (
          <>
            {/* File Path Header Bar */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-white">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[var(--n0-text-primary)] flex-shrink-0" />
                <span className="text-sm text-black font-mono truncate">
                  {activeTab}
                </span>
              </div>
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleSaveBuild}
                  data-unsaved-ignore="true"
                  disabled={
                    isSavingBuild ||
                    isGlobalStreaming ||
                    isStreaming ||
                    !projectId
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 shrink-0 rounded-full border border-[var(--n0-text-primary)] bg-[var(--n0-text-primary)] px-3 py-1 text-xs font-medium text-white",
                    "hover:bg-[#2d3748] disabled:opacity-50 disabled:pointer-events-none",
                  )}
                >
                  {isSavingBuild ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save
                </button>
              )}
            </div>
            {saveValidationErrors.length > 0 && (
              <div className="px-3 py-2 border-b bg-[#FEF2F2] text-xs text-[#B91C1C] max-h-28 overflow-y-auto">
                {saveValidationErrors.map((line, i) => (
                  <div key={i} className="font-mono leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            )}
            <div className="flex-1 min-h-0 bg-white">
              <Editor
                key={`${activeTab}-${language}`} // Force re-mount when file or language changes
                height="100%"
                language={language}
                value={displayedContent}
                theme="custom-light"
                path={activeTab} // Explicitly set path to help Monaco detect language correctly
                beforeMount={(monaco) => {
                  // Register file extensions with Monaco to ensure correct language detection
                  if (monaco?.languages) {
                    // Register .tsx extension as TypeScript
                    monaco.languages.register({ id: "typescript" });
                    monaco.languages.register({ id: "javascript" });

                    // Set file associations to ensure .tsx files are treated as TypeScript
                    if (monaco.languages.typescript) {
                      // This ensures Monaco knows .tsx files should use TypeScript language service
                      monaco.languages.typescript.typescriptDefaults.setEagerModelSync(
                        true,
                      );
                      monaco.languages.typescript.javascriptDefaults.setEagerModelSync(
                        true,
                      );
                    }
                  }

                  // Configure TypeScript compiler options for JSX/React support
                  if (monaco?.languages?.typescript) {
                    // Configure TypeScript defaults - this applies to .ts and .tsx files
                    monaco.languages.typescript.typescriptDefaults.setCompilerOptions(
                      {
                        target: monaco.languages.typescript.ScriptTarget.ES2020,
                        allowNonTsExtensions: true,
                        moduleResolution:
                          monaco.languages.typescript.ModuleResolutionKind
                            .NodeJs,
                        module: monaco.languages.typescript.ModuleKind.ESNext,
                        noEmit: true,
                        esModuleInterop: true,
                        jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
                        reactNamespace: "React",
                        allowJs: true,
                        typeRoots: ["node_modules/@types"],
                        lib: ["ES2020", "DOM", "DOM.Iterable"],
                        skipLibCheck: true,
                        allowSyntheticDefaultImports: true,
                        resolveJsonModule: true,
                        strict: false, // Set to false to allow more flexibility for generated code
                      },
                    );

                    // Configure JavaScript defaults - this applies to .js and .jsx files
                    monaco.languages.typescript.javascriptDefaults.setCompilerOptions(
                      {
                        target: monaco.languages.typescript.ScriptTarget.ES2020,
                        allowNonTsExtensions: true,
                        moduleResolution:
                          monaco.languages.typescript.ModuleResolutionKind
                            .NodeJs,
                        module: monaco.languages.typescript.ModuleKind.ESNext,
                        noEmit: true,
                        esModuleInterop: true,
                        jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
                        allowJs: true,
                        lib: ["ES2020", "DOM", "DOM.Iterable"],
                        skipLibCheck: true,
                        allowSyntheticDefaultImports: true,
                        resolveJsonModule: true,
                        checkJs: false, // JavaScript files should NOT allow TypeScript features
                      },
                    );

                    // Set diagnostics options - disable semantic validation for generated code
                    // This prevents errors for code that doesn't have proper imports/type definitions
                    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions(
                      {
                        noSemanticValidation: true, // Disable semantic validation to avoid false errors
                        noSyntaxValidation: false, // Keep syntax validation
                        noSuggestionDiagnostics: true, // Disable suggestion diagnostics
                      },
                    );

                    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions(
                      {
                        noSemanticValidation: true, // Disable semantic validation
                        noSyntaxValidation: false, // Keep syntax validation
                        noSuggestionDiagnostics: true, // Disable suggestion diagnostics
                      },
                    );

                    // IMPORTANT: Set file associations to ensure .tsx files use TypeScript language service
                    // This ensures Monaco knows .tsx files are TypeScript, not JavaScript
                    monaco.languages.typescript.typescriptDefaults.setEagerModelSync(
                      true,
                    );
                    monaco.languages.typescript.javascriptDefaults.setEagerModelSync(
                      true,
                    );
                  }

                  // Define light theme before mount - VS Light+ inspired palette.
                  monaco.editor.defineTheme(
                    "custom-light",
                    N0_MONACO_LIGHT_THEME,
                  );
                }}
                onMount={(editor, monaco) => {
                  handleEditorMount(editor, monaco);

                  // CRITICAL: Force correct language detection for .tsx and .ts files
                  // This must happen immediately to prevent "Non-null assertions" errors
                  const model = editor.getModel();
                  if (model && activeTab) {
                    const isTypeScriptFile =
                      activeTab.endsWith(".tsx") || activeTab.endsWith(".ts");
                    const isJavaScriptFile =
                      activeTab.endsWith(".jsx") || activeTab.endsWith(".js");
                    const currentLanguage = model.getLanguageId();

                    // Force TypeScript language for .tsx and .ts files
                    if (isTypeScriptFile) {
                      if (currentLanguage !== "typescript") {
                        // Immediately set the correct language
                        monaco.editor.setModelLanguage(model, "typescript");
                      }
                      // Double-check: ensure the model URI has correct extension
                      // Monaco uses URI path for language detection
                      const uri = model.uri || null;
                      if (uri) {
                        const uriPath = uri.path || uri.toString();
                        // If URI doesn't end with .tsx or .ts, recreate model with correct URI
                        if (
                          !uriPath.endsWith(".tsx") &&
                          !uriPath.endsWith(".ts")
                        ) {
                          const content = model.getValue();
                          // Create new URI with correct extension
                          const newUri = monaco.Uri.parse(
                            `file:///${activeTab.replace(/^\/+/, "")}`,
                          );
                          // Dispose old model and create new one with correct language
                          model.dispose();
                          const newModel = monaco.editor.createModel(
                            content,
                            "typescript",
                            newUri,
                          );
                          editor.setModel(newModel);
                        }
                      }
                    } else if (
                      isJavaScriptFile &&
                      currentLanguage !== "javascript"
                    ) {
                      // Ensure .js and .jsx files use JavaScript language service
                      monaco.editor.setModelLanguage(model, "javascript");
                    }
                  }

                  // Show lock feedback when users try to interact with a read-only editor.
                  const disposeFns: Array<{ dispose: () => void }> = [];
                  disposeFns.push(
                    editor.onMouseDown(() => {
                      if (!canEditFiles) {
                        notifyReadOnlyLocked();
                      }
                    }),
                  );
                  disposeFns.push(
                    editor.onKeyDown((event: any) => {
                      if (!canEditFiles && !event.ctrlKey && !event.metaKey) {
                        notifyReadOnlyLocked();
                      }
                    }),
                  );
                  if (typeof editor.onDidAttemptReadOnlyEdit === "function") {
                    disposeFns.push(
                      editor.onDidAttemptReadOnlyEdit(() => {
                        if (!canEditFiles) {
                          notifyReadOnlyLocked();
                        }
                      }),
                    );
                  }
                  editor.onDidDispose(() => {
                    disposeFns.forEach((entry) => entry.dispose());
                  });
                }}
                onChange={(value) => {
                  if (!activeTab || isEditorReadOnly) return;
                  const node = getNode(activeTab);
                  const next = value ?? "";
                  if (next === (node?.content ?? "")) return;
                  setHasLocalUnsavedEdit(true);
                  handleFSWrite(activeTab, next, node?.language, true);
                }}
                options={{
                  readOnly: isEditorReadOnly,
                  readOnlyMessage: { value: "" },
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
                  cursorBlinking: isEditorReadOnly ? "smooth" : "blink",
                  cursorStyle: "line",
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-[var(--n0-text-primary)] opacity-70 bg-[var(--n0-bg-soft-2)]">
            <div className="text-center">
              <FileCode className="w-12 h-12 mx-auto mb-4 opacity-40 text-[var(--n0-text-muted)]" />
              <p className="text-sm text-[var(--n0-text-primary)]">No file selected</p>
              <p className="text-xs mt-2 text-[var(--n0-text-muted)]">
                Select a file from the explorer to view its contents
              </p>
            </div>
          </div>
        )}
      </div>
      <Dialog
        open={unsavedDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setUnsavedDialogOpen(false);
            setPendingAction(null);
          }
        }}
      >
        <DialogContent
          data-unsaved-ignore="true"
          showCloseButton
          className="w-[400px] max-w-[400px] !rounded-3xl bg-white p-6 shadow-[0_10px_18px_-2px_rgba(16,25,40,0.07)] flex flex-col justify-center items-end gap-5"
        >
          <DialogTitle className="w-full text-left text-[18px] leading-tight font-semibold text-[var(--n0-text-primary)]">
            Sure! You want to go back?
          </DialogTitle>
          <p className="w-full text-left text-[14px] text-[#656A6F]">
            If you want to exit the code editor, You&apos;ll be losing your
            unsaved changes.
          </p>
          <div className="w-full flex items-center gap-3">
            <button
              type="button"
              data-unsaved-ignore="true"
              onClick={handleUnsavedDiscard}
              disabled={isSavingBuild}
              className="h-8 flex-1 rounded-full border border-[var(--n0-border-secondary)] bg-white px-5 text-sm font-medium text-[#1F2937] outline-none ring-0 hover:bg-[#F9FAFB] focus:border-[var(--n0-border-secondary)] focus:outline-none focus:ring-0 focus-visible:border-[var(--n0-border-secondary)] focus-visible:outline-none focus-visible:ring-0 active:border-[var(--n0-border-secondary)]"
            >
              Discard Changes
            </button>
            <button
              type="button"
              data-unsaved-ignore="true"
              onClick={handleUnsavedSave}
              disabled={isSavingBuild}
              className="h-8 flex-1 rounded-full bg-[var(--n0-text-primary)] px-5 text-sm font-medium text-white hover:bg-[#2D3748] disabled:opacity-60"
            >
              {isSavingBuild ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

