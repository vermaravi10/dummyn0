import { create } from "zustand";
import { devtools, persist, createJSONStorage } from "zustand/middleware";

// File node in the filesystem tree
export interface FileNode {
  path: string;
  kind: "file" | "folder";
  children?: Map<string, FileNode>;
  content?: string;
  language?: string;
}

// Streaming file state for typing animation
interface StreamingFile {
  content: string;
  isComplete: boolean;
  startedAt: number;
}

interface CodeState {
  // Filesystem tree (root node)
  filesystem: FileNode | null;

  // UI state
  openTabs: string[];
  activeTab: string | null;
  expandedFolders: Set<string>;

  // Streaming state for typing effect
  streamingFiles: Map<string, StreamingFile>;

  // Sequential typing queue
  typingQueue: string[]; // Queue of file paths waiting to be typed
  currentlyTyping: string | null; // Path of file currently being typed

  // Actions
  handleFSCreate: (path: string, kind: "folder" | "file") => void;
  handleFSWrite: (
    path: string,
    content: string,
    language?: string,
    skipTyping?: boolean
  ) => void;
  handleFSDelete: (path: string) => void;
  openFile: (path: string) => void;
  openOnlyFile: (path: string) => void;
  closeTab: (path: string) => void;
  toggleFolder: (path: string) => void;
  clearFilesystem: () => void;
  clearStreamingState: () => void;
  getFilesystemSnapshot: () => Map<string, string>;
  getNode: (path: string) => FileNode | null;
  markStreamingComplete: (path: string) => void;

  /** Snapshot of last saved / last generated build — edits diff against this for Save. */
  editorSaveBaseline: Map<string, string> | null;
  establishEditorSaveBaseline: () => void;
  clearEditorSaveBaseline: () => void;
  restoreEditorSaveBaseline: () => boolean;
  hasDirtyVsBaseline: () => boolean;
  getDirtyFilesForSave: () => Array<{ path: string; content: string }>;
}

// Helper to split path into segments
function splitPath(path: string): string[] {
  return path?.split("/")?.filter((segment) => segment?.length > 0);
}

// Helper to get parent path
function getParentPath(path: string): string {
  const segments = splitPath(path);
  if (segments?.length === 0) return "";
  return segments?.slice(0, -1).join("/");
}

function inferContentKind(path: string, language?: string): "json" | "css" | "code" {
  const lowerPath = path.toLowerCase();
  const lowerLang = (language || "").toLowerCase();
  if (lowerLang === "json" || lowerPath.endsWith(".json")) return "json";
  if (lowerLang === "css" || lowerPath.endsWith(".css") || lowerPath.endsWith(".scss")) return "css";
  return "code";
}

function decodeEscapedCodePayload(raw: string): string {
  let normalized = raw.replace(/\r\n/g, "\n");

  // Some payloads arrive as a JSON-encoded string literal of file content.
  const trimmed = normalized.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") {
        normalized = parsed;
      }
    } catch {
      // Fall back to heuristic decoding below.
    }
  }

  const hasEscapedSignals =
    /\\n|\\t|\\"|\\\//.test(normalized) &&
    (/className=\\\"|path=\\\"|import\s+.+from\s+\\\"|\\{\\\"name\\\":/.test(
      normalized
    ) ||
      (normalized.match(/\\"/g) || []).length >= 3);

  if (hasEscapedSignals) {
    normalized = normalized
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\\//g, "/");
  }

  return normalized;
}

function prettyPrintJson(content: string): string {
  try {
    const parsed = JSON.parse(content);
    return `${JSON.stringify(parsed, null, 2)}\n`;
  } catch {
    return content;
  }
}

function prettyPrintCss(content: string): string {
  let output = "";
  let indent = 0;
  let i = 0;
  let inString: '"' | "'" | null = null;

  const indentText = () => "  ".repeat(Math.max(0, indent));

  while (i < content.length) {
    const ch = content[i];

    if (inString) {
      output += ch;
      if (ch === "\\" && i + 1 < content.length) {
        output += content[i + 1];
        i += 2;
        continue;
      }
      if (ch === inString) inString = null;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = ch;
      output += ch;
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      const prev = output[output.length - 1];
      if (
        prev &&
        !/\s/.test(prev) &&
        prev !== "{" &&
        prev !== ";" &&
        prev !== "}"
      ) {
        output += " ";
      }
      i += 1;
      continue;
    }

    if (ch === "{") {
      output = `${output.trimEnd()} {\n`;
      indent += 1;
      output += indentText();
      i += 1;
      continue;
    }

    if (ch === ";") {
      output += ";\n";
      output += indentText();
      i += 1;
      continue;
    }

    if (ch === "}") {
      output = output.trimEnd();
      indent = Math.max(0, indent - 1);
      output += `\n${indentText()}}\n`;
      if (i + 1 < content.length) output += indentText();
      i += 1;
      continue;
    }

    output += ch;
    i += 1;
  }

  return output.trimEnd() + "\n";
}

function normalizeIncomingFileContent(
  path: string,
  content: string,
  language?: string
): string {
  if (!content) return "";
  const decoded = decodeEscapedCodePayload(content);
  const kind = inferContentKind(path, language);

  if (kind === "json") return prettyPrintJson(decoded);
  if (kind === "css") return prettyPrintCss(decoded);
  return decoded;
}

// Common entry points that should auto-open
const AUTO_OPEN_PATTERNS = [
  /^src\/(main|index|App)\.(tsx?|jsx?)$/i,
  /^index\.(html|tsx?|jsx?)$/i,
  /^src\/App\.(tsx?|jsx?)$/i,
];

function shouldAutoOpen(path: string): boolean {
  return AUTO_OPEN_PATTERNS?.some((pattern) => pattern?.test(path));
}

function collectAllFileContents(root: FileNode | null): Map<string, string> {
  const snapshot = new Map<string, string>();

  function traverse(node: FileNode) {
    if (node.kind === "file" && node.content !== undefined) {
      snapshot.set(node.path, node.content);
    }
    if (node.children) {
      if (node.children instanceof Map) {
        for (const child of node.children.values()) {
          traverse(child);
        }
      } else if (typeof node.children === "object") {
        const childrenObj = node.children as Record<string, FileNode>;
        for (const child of Object.values(childrenObj)) {
          traverse(child);
        }
      }
    }
  }

  if (root) traverse(root);
  return snapshot;
}

function buildFilesystemFromContents(contents: Map<string, string>): FileNode {
  const root: FileNode = {
    path: "",
    kind: "folder",
    children: new Map(),
  };

  for (const [path, content] of contents.entries()) {
    const segments = splitPath(path);
    if (segments.length === 0) continue;

    let current = root;
    segments.forEach((segment, index) => {
      if (!current.children) {
        current.children = new Map();
      }

      const isFile = index === segments.length - 1;
      const nodePath = segments.slice(0, index + 1).join("/");
      const existing = current.children.get(segment);

      if (isFile) {
        current.children.set(segment, {
          path: nodePath,
          kind: "file",
          content,
        });
        return;
      }

      if (!existing || existing.kind !== "folder") {
        const nextFolder: FileNode = {
          path: nodePath,
          kind: "folder",
          children: new Map(),
        };
        current.children.set(segment, nextFolder);
        current = nextFolder;
        return;
      }

      current = existing;
    });
  }

  return root;
}

function mapToJSON(map: Map<string, string> | null): Record<string, string> | null {
  if (!map) return null;
  return Object.fromEntries(map.entries());
}

function mapFromJSON(value: unknown): Map<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return new Map(entries);
}

export const useCodeStore = create<CodeState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        filesystem: null,
        openTabs: [],
        activeTab: null,
        expandedFolders: new Set<string>(),
        streamingFiles: new Map<string, StreamingFile>(),
        typingQueue: [],
        currentlyTyping: null,
        editorSaveBaseline: null,

        establishEditorSaveBaseline: () => {
          const root = get().filesystem;
          set({ editorSaveBaseline: collectAllFileContents(root) });
        },

        clearEditorSaveBaseline: () => set({ editorSaveBaseline: null }),

        restoreEditorSaveBaseline: () => {
          const baseline = get().editorSaveBaseline;
          if (!baseline) return false;

          set((state) => {
            const openTabs = state.openTabs.filter((path) =>
              baseline.has(path),
            );
            const activeTab = state.activeTab && baseline.has(state.activeTab)
              ? state.activeTab
              : openTabs[0] ?? null;

            return {
              filesystem: buildFilesystemFromContents(baseline),
              openTabs,
              activeTab,
              streamingFiles: new Map(),
              typingQueue: [],
              currentlyTyping: null,
            };
          });

          return true;
        },

        hasDirtyVsBaseline: () => {
          const state = get();
          const baseline = state.editorSaveBaseline;
          if (!baseline) return false;
          const current = collectAllFileContents(state.filesystem);
          for (const [path, content] of current) {
            if (baseline.get(path) !== content) return true;
          }
          for (const path of baseline.keys()) {
            if (!current.has(path)) return true;
          }
          return false;
        },

        getDirtyFilesForSave: () => {
          const state = get();
          const baseline = state.editorSaveBaseline;
          if (!baseline) return [];
          const current = collectAllFileContents(state.filesystem);
          const files: Array<{ path: string; content: string }> = [];
          for (const [path, content] of current) {
            if (baseline.get(path) !== content) {
              files.push({ path, content });
            }
          }
          return files;
        },

        // Create a node in the filesystem tree
        handleFSCreate: (path: string, kind: "folder" | "file") => {
          set((state) => {
            const segments = splitPath(path);
            if (segments?.length === 0) return state;

            // Create root if it doesn't exist
            let root = state.filesystem;
            if (!root) {
              root = {
                path: "",
                kind: "folder",
                children: new Map(),
              };
            }

            // Create new tree structure to ensure React detects changes
            function createNodeInTree(
              node: FileNode,
              pathSegments: string[],
              index: number,
              targetKind: "folder" | "file"
            ): FileNode {
              if (index >= pathSegments?.length) {
                return node;
              }

              const segment = pathSegments[index];
              const isLast = index === pathSegments?.length - 1;
              const segmentPath = pathSegments?.slice(0, index + 1).join("/");

              // Create new node with new children Map
              const newNode: FileNode = {
                ...node,
                children: node?.children ? new Map(node?.children) : new Map(),
              };

              if (newNode?.children!.has(segment)) {
                const child = newNode.children!.get(segment)!;
                if (isLast) {
                  let updatedChild: FileNode = { ...child, kind: targetKind };
                  if (targetKind === "file") {
                    if (child.kind !== "file") {
                      delete (updatedChild as any).content;
                      delete (updatedChild as any).language;
                    }
                    delete (updatedChild as any).children;
                  } else {
                    updatedChild.children = child.children
                      ? new Map(child.children)
                      : new Map();
                    delete (updatedChild as any).content;
                    delete (updatedChild as any).language;
                  }
                  newNode.children!.set(segment, updatedChild);
                } else {
                  newNode?.children!.set(
                    segment,
                    createNodeInTree(child, pathSegments, index + 1, targetKind)
                  );
                }
              } else {
                newNode?.children!.set(segment, {
                  path: segmentPath,
                  kind: isLast ? targetKind : "folder",
                  children:
                    isLast && targetKind === "file" ? undefined : new Map(),
                });
              }

              return newNode;
            }

            // Update tree with new Map instances
            root = createNodeInTree(root, segments, 0, kind);

            // Auto-expand parent folders
            const parentPath = getParentPath(path);
            if (parentPath) {
              const newExpanded = new Set(state.expandedFolders);
              newExpanded.add(parentPath);
              return {
                filesystem: root,
                expandedFolders: newExpanded,
              };
            }

            return { filesystem: root };
          });
        },

        // Write file content (incremental updates supported)
        handleFSWrite: (
          path: string,
          content: string,
          language?: string,
          skipTyping?: boolean
        ) => {
          const normalizedContent = normalizeIncomingFileContent(
            path,
            content,
            language
          );
          set((state) => {
            // Ensure file exists in tree
            const segments = splitPath(path);
            if (segments?.length === 0) return state;

            let root = state.filesystem;
            if (!root) {
              root = {
                path: "",
                kind: "folder",
                children: new Map(),
              };
            }

            // Create new tree structure to ensure React detects changes
            // This function creates new Map instances along the path
            function updateTreeWithFile(
              node: FileNode,
              pathSegments: string[],
              index: number,
              targetContent: string,
              targetLanguage?: string
            ): FileNode {
              if (index >= pathSegments.length) {
                // Reached the target file - update it
                return {
                  ...node,
                  kind: "file",
                  content: targetContent,
                  language: targetLanguage,
                };
              }

              const segment = pathSegments[index];
              const isLast = index === pathSegments?.length - 1;
              const segmentPath = pathSegments?.slice(0, index + 1).join("/");

              // Create new node with new children Map
              const newNode: FileNode = {
                ...node,
                children: node.children ? new Map(node.children) : new Map(),
              };

              if (newNode?.children!.has(segment)) {
                // Node exists - recurse deeper
                const child = newNode.children!.get(segment)!;
                newNode?.children!.set(
                  segment,
                  updateTreeWithFile(
                    child,
                    pathSegments,
                    index + 1,
                    targetContent,
                    targetLanguage
                  )
                );
              } else {
                // Create new node
                newNode?.children!.set(segment, {
                  path: segmentPath,
                  kind: isLast ? "file" : "folder",
                  children: isLast ? undefined : new Map(),
                  content: isLast ? targetContent : undefined,
                  language: isLast ? targetLanguage : undefined,
                });
              }

              return newNode;
            }

            // Update tree with new Map instances
            root = updateTreeWithFile(
              root,
              segments,
              0,
              normalizedContent,
              language
            );

            // If skipTyping is true (e.g., loading from history), skip all typing animation logic
            if (skipTyping) {
              const streamingFiles = new Map(state.streamingFiles);
              // Mark as complete immediately (no typing animation)
              streamingFiles?.set(path, {
                content: normalizedContent,
                isComplete: true,
                startedAt: Date.now(),
              });

              let openTabs = [...state.openTabs];
              let activeTab = state.activeTab;

              // Auto-open file if it matches auto-open pattern
              if (!openTabs?.includes(path) && shouldAutoOpen(path)) {
                openTabs.push(path);
                activeTab = path;
              }

              // Auto-expand parent folders
              const parentPath = getParentPath(path);
              const expandedFolders = new Set(state.expandedFolders);
              if (parentPath) {
                expandedFolders.add(parentPath);
              }
              // Also expand root if it's a top-level file
              if (segments?.length === 1) {
                expandedFolders.add("");
              }

              return {
                filesystem: root,
                streamingFiles,
                openTabs,
                activeTab,
                expandedFolders,
              };
            }

            // Normal streaming/typing logic (for live streams)
            // Update streaming state
            const streamingFiles = new Map(state.streamingFiles);
            const existing = streamingFiles.get(path);
            const isNewFile = !existing;
            const now = Date.now();

            // Sequential typing queue logic
            const typingQueue = [...state.typingQueue];
            let currentlyTyping = state.currentlyTyping;
            let openTabs = [...state.openTabs];
            let activeTab = state.activeTab;
            const hasSameContent = existing?.content === normalizedContent;

            // Avoid replaying typing animation for identical payloads.
            if (
              existing &&
              hasSameContent &&
              existing.isComplete &&
              currentlyTyping !== path &&
              !typingQueue.includes(path)
            ) {
              const parentPath = getParentPath(path);
              const expandedFolders = new Set(state.expandedFolders);
              if (parentPath) {
                expandedFolders.add(parentPath);
              }
              if (segments?.length === 1) {
                expandedFolders.add("");
              }
              return {
                filesystem: root,
                streamingFiles,
                openTabs,
                activeTab,
                expandedFolders,
                typingQueue,
                currentlyTyping,
              };
            }

            // If no file is currently typing, start this one
            if (!currentlyTyping && isNewFile) {
              currentlyTyping = path;
              // Start with empty content - useTypingEffect will animate it
              streamingFiles?.set(path, {
                content: "", // Start empty for typing effect
                isComplete: false,
                startedAt: now,
              });

              // Auto-open and activate this file
              // During streaming (auto mode): replace tab with currently typing file
              // Check if we're starting streaming (this is the first file) or continuing
              const isStreamingMode =
                typingQueue.length > 0 || streamingFiles.size > 0;

              if (isStreamingMode) {
                // Auto mode: replace tab with currently typing file
                openTabs = [path];
              } else {
                // Manual mode: add to tabs if not already there
                if (!openTabs?.includes(path)) {
                  openTabs?.push(path);
                }
              }
              activeTab = path;

              // Update to full content after a small delay to trigger typing animation
              setTimeout(() => {
                const store = get();
                if (store?.currentlyTyping === path) {
                  const node = store.getNode(path);
                  const fullContent = node?.content || normalizedContent;
                  if (fullContent) {
                    store?.streamingFiles?.set(path, {
                      content: fullContent, // Set full content - useTypingEffect will animate from empty
                      isComplete: false,
                      startedAt:
                        store?.streamingFiles?.get(path)?.startedAt || now,
                    });
                    // Trigger state update
                    set((state) => ({
                      streamingFiles: new Map(state?.streamingFiles),
                    }));
                  }
                }
              }, 100);
            } else if (currentlyTyping === path) {
              // File is currently typing - update streaming content
              // useTypingEffect will animate the difference
              if (!hasSameContent) {
                streamingFiles?.set(path, {
                  content: normalizedContent, // Update to new content (typing effect will animate the difference)
                  isComplete: false,
                  startedAt: existing?.startedAt || now,
                });
              }
            } else {
              // Another file is typing - queue this one
              if (isNewFile && !typingQueue?.includes(path)) {
                typingQueue?.push(path);
              }
              // Update streaming files with full content (will be typed when it's this file's turn)
              // Keep completed state if payload content did not change.
              if (!hasSameContent || !existing?.isComplete) {
                streamingFiles?.set(path, {
                  content: normalizedContent,
                  isComplete: false,
                  startedAt: existing?.startedAt || now,
                });
              }
            }

            // Auto-open file if it matches auto-open pattern (but don't switch if another is typing)
            if (
              !openTabs?.includes(path) &&
              shouldAutoOpen(path) &&
              !currentlyTyping
            ) {
              openTabs?.push(path);
              if (!currentlyTyping) {
                activeTab = path;
              }
            }

            // Auto-expand parent folders (always, even for queued files)
            const parentPath = getParentPath(path);
            const expandedFolders = new Set(state.expandedFolders);
            if (parentPath) {
              expandedFolders.add(parentPath);
            }
            // Also expand root if it's a top-level file
            if (segments?.length === 1) {
              expandedFolders.add("");
            }

            // IMPORTANT: Always return filesystem root so files appear immediately in tree
            // Even queued files should be visible in the explorer
            return {
              filesystem: root, // Always return updated tree
              streamingFiles,
              openTabs,
              activeTab,
              expandedFolders,
              typingQueue,
              currentlyTyping,
            };
          });
        },

        // Delete a node from the filesystem
        handleFSDelete: (path: string) => {
          set((state) => {
            if (!state.filesystem) return state;

            const segments = splitPath(path);
            if (segments?.length === 0) return state;

            // Traverse to parent
            let current = state?.filesystem;
            for (let i = 0; i < segments?.length - 1; i++) {
              const segment = segments[i];
              if (!current?.children?.has(segment)) {
                return state; // Path doesn't exist
              }
              current = current.children.get(segment)!;
            }

            // Remove the node
            const segmentToRemove = segments[segments?.length - 1];
            if (current?.children?.has(segmentToRemove)) {
              current?.children?.delete(segmentToRemove);
            }

            // Remove from tabs if open
            const openTabs = state?.openTabs?.filter((tab) => tab !== path);
            let activeTab = state?.activeTab;
            if (activeTab === path) {
              activeTab =
                openTabs.length > 0 ? openTabs[openTabs.length - 1] : null;
            }

            // Remove from streaming files
            const streamingFiles = new Map(state.streamingFiles);
            streamingFiles.delete(path);

            return {
              filesystem: { ...state.filesystem },
              openTabs,
              activeTab,
              streamingFiles,
            };
          });
        },

        // Open a file (add to tabs and set as active)
        openFile: (path: string) => {
          set((state) => {
            if (state?.openTabs?.includes(path)) {
              return { activeTab: path };
            }

            // Auto-expand parent folders
            const parentPath = getParentPath(path);
            const expandedFolders = new Set(state.expandedFolders);
            if (parentPath) {
              expandedFolders?.add(parentPath);
            }

            return {
              openTabs: [...state.openTabs, path],
              activeTab: path,
              expandedFolders,
            };
          });
        },

        // Keep only one tab open and focus it
        openOnlyFile: (path: string) => {
          set((state) => {
            const parentPath = getParentPath(path);
            const expandedFolders = new Set(state.expandedFolders);
            if (parentPath) {
              expandedFolders.add(parentPath);
            }
            return {
              openTabs: [path],
              activeTab: path,
              expandedFolders,
            };
          });
        },

        // Close a tab
        closeTab: (path: string) => {
          set((state) => {
            const openTabs = state?.openTabs?.filter((tab) => tab !== path);
            let activeTab = state?.activeTab;

            if (activeTab === path) {
              // Switch to another tab
              const index = state?.openTabs?.indexOf(path);
              if (index > 0) {
                activeTab = state?.openTabs?.[index - 1];
              } else if (openTabs.length > 0) {
                activeTab = openTabs?.[0];
              } else {
                activeTab = null;
              }
            }

            return { openTabs: openTabs || [], activeTab: activeTab || null };
          });
        },

        // Toggle folder expand/collapse
        toggleFolder: (path: string) => {
          set((state) => {
            const expandedFolders = new Set(state?.expandedFolders);
            const wasExpanded = expandedFolders?.has(path);

            if (wasExpanded) {
              expandedFolders?.delete(path);
              console.log(`❌ Collapsed folder: ${path}`);
            } else {
              expandedFolders?.add(path);
              console.log(`✅ Expanded folder: ${path}`);
            }

            console.log(
              `📋 Updated expandedFolders:`,
              Array.from(expandedFolders)
            );

            return { expandedFolders };
          });
        },

        // Clear all filesystem state
        clearFilesystem: () => {
          set({
            filesystem: null,
            openTabs: [],
            activeTab: null,
            expandedFolders: new Set(),
            streamingFiles: new Map(),
            typingQueue: [],
            currentlyTyping: null,
            editorSaveBaseline: null,
          });
        },

        // Clear streaming state only (keep filesystem intact)
        // Used when starting a new stream to ensure files from history don't interfere
        clearStreamingState: () => {
          set({
            streamingFiles: new Map(),
            typingQueue: [],
            currentlyTyping: null,
          });
        },

        // Get a node by path
        getNode: (path: string): FileNode | null => {
          const state = get();
          if (!state?.filesystem) return null;

          const segments = splitPath(path);
          if (segments?.length === 0) return state?.filesystem;

          let current: FileNode | undefined = state.filesystem;
          for (const segment of segments) {
            if (!current?.children?.has(segment)) {
              return null;
            }
            current = current?.children?.get(segment);
            if (!current) {
              return null;
            }
          }

          return current || null;
        },

        // Mark streaming as complete and move to next file in queue
        markStreamingComplete: (path: string) => {
          set((state) => {
            const streamingFiles = new Map(state.streamingFiles);
            const existing = streamingFiles.get(path);
            if (existing) {
              streamingFiles.set(path, {
                ...existing,
                isComplete: true,
              });
            }

            // If this was the currently typing file, move to next in queue
            let currentlyTyping = state.currentlyTyping;
            let typingQueue = [...state.typingQueue];
            let openTabs = [...state.openTabs];
            let activeTab = state.activeTab;
            const expandedFolders = new Set(state.expandedFolders);

            if (currentlyTyping === path) {
              // Move to next file in queue
              if (typingQueue.length > 0) {
                const nextPath = typingQueue.shift()!;
                currentlyTyping = nextPath;

                // Get full content from filesystem (it was written while queued)
                const nextNode = get().getNode(nextPath);
                const fullContent = nextNode?.content || "";

                // Reset streaming to empty to trigger typing animation
                streamingFiles.set(nextPath, {
                  content: "", // Start empty for typing effect
                  isComplete: false,
                  startedAt: Date.now(),
                });

                // During streaming (auto mode): replace tab with currently typing file
                // When streaming moves to next file, replace the tab instead of adding
                // This ensures only the currently editing file is shown during streaming
                const hasMoreFilesToStream = typingQueue.length > 0;

                if (hasMoreFilesToStream || currentlyTyping) {
                  // Auto mode: replace tab with currently typing file
                  openTabs = [nextPath];
                } else {
                  // Manual mode: add to tabs if not already there
                  if (!openTabs.includes(nextPath)) {
                    openTabs.push(nextPath);
                  }
                }
                activeTab = nextPath;

                // Auto-expand parent folders
                const parentPath = getParentPath(nextPath);
                if (parentPath) {
                  expandedFolders.add(parentPath);
                }

                // Update to full content after a small delay to trigger typing animation
                setTimeout(() => {
                  const store = get();
                  if (store.currentlyTyping === nextPath && fullContent) {
                    store.streamingFiles.set(nextPath, {
                      content: fullContent, // Set full content - useTypingEffect will animate from empty
                      isComplete: false,
                      startedAt:
                        store.streamingFiles.get(nextPath)?.startedAt ||
                        Date.now(),
                    });
                    // Trigger state update
                    set((state) => ({
                      streamingFiles: new Map(state.streamingFiles),
                    }));
                  }
                }, 100);
              } else {
                currentlyTyping = null;
              }
            } else {
              // Remove from queue if it was queued
              typingQueue = typingQueue.filter((p) => p !== path);
            }

            return {
              streamingFiles,
              typingQueue,
              currentlyTyping,
              openTabs,
              activeTab,
              expandedFolders,
            };
          });
        },

        // Get filesystem snapshot for WebContainer compatibility
        getFilesystemSnapshot: (): Map<string, string> => {
          return collectAllFileContents(get().filesystem);
        },
      }),
      {
        name: "n0-code-v1",
        storage: createJSONStorage(() => sessionStorage),
        partialize: (state) => {
          // Convert filesystem Map structure to plain object for JSON serialization
          function filesystemToJSON(node: FileNode | null): any {
            if (!node) return null;

            const json: any = {
              path: node.path,
              kind: node.kind,
            };

            if (node.content !== undefined) {
              json.content = node.content;
            }

            if (node.language !== undefined) {
              json.language = node.language;
            }

            if (node.children && node.children instanceof Map) {
              // Convert Map to plain object
              json.children = {};
              for (const [key, child] of node.children.entries()) {
                json.children[key] = filesystemToJSON(child);
              }
            }

            return json;
          }

          // Only persist filesystem and UI state, exclude streaming state
          return {
            filesystem: filesystemToJSON(state.filesystem),
            openTabs: state.openTabs,
            activeTab: state.activeTab,
            expandedFolders: Array.from(state.expandedFolders), // Convert Set to Array for JSON
            editorSaveBaseline: mapToJSON(state.editorSaveBaseline),
          };
        },
        // Handle rehydration - restore Set from Array, convert children objects to Maps, and clear streaming state
        onRehydrateStorage: () => (state) => {
          if (state) {
            // Convert expandedFolders array back to Set
            if (Array.isArray(state.expandedFolders)) {
              state.expandedFolders = new Set(state.expandedFolders);
            } else {
              state.expandedFolders = new Set();
            }

            // Recursively convert children objects back to Maps
            function convertChildrenToMaps(
              node: FileNode | null
            ): FileNode | null {
              if (!node) return null;

              const convertedNode: FileNode = { ...node };

              if (node.children) {
                if (node.children instanceof Map) {
                  // Already a Map, but recursively convert children
                  const newChildren = new Map<string, FileNode>();
                  for (const [key, child] of node.children.entries()) {
                    const convertedChild = convertChildrenToMaps(child);
                    if (convertedChild) {
                      newChildren.set(key, convertedChild);
                    }
                  }
                  convertedNode.children = newChildren;
                } else if (
                  typeof node.children === "object" &&
                  !Array.isArray(node.children)
                ) {
                  // Plain object from JSON - convert to Map
                  const childrenObj = node.children as Record<string, FileNode>;
                  const newChildren = new Map<string, FileNode>();
                  for (const [key, child] of Object.entries(childrenObj)) {
                    const convertedChild = convertChildrenToMaps(child);
                    if (convertedChild) {
                      newChildren.set(key, convertedChild);
                    }
                  }
                  convertedNode.children = newChildren;
                }
              }

              return convertedNode;
            }

            // Convert filesystem tree
            if (state.filesystem) {
              console.log(
                "[CodeStore] Rehydrating filesystem, converting children to Maps"
              );
              state.filesystem = convertChildrenToMaps(state.filesystem);
              console.log("[CodeStore] Filesystem rehydrated successfully", {
                hasFilesystem: !!state.filesystem,
                path: state.filesystem?.path,
                kind: state.filesystem?.kind,
                hasChildren: !!state.filesystem?.children,
                childrenCount: state.filesystem?.children?.size || 0,
              });
            } else {
              console.log("[CodeStore] No filesystem to rehydrate");
            }

            // Clear streaming state on rehydration to prevent typing animation
            state.streamingFiles = new Map();
            state.typingQueue = [];
            state.currentlyTyping = null;

            state.editorSaveBaseline =
              mapFromJSON(state.editorSaveBaseline) ??
              (state.filesystem ? collectAllFileContents(state.filesystem) : null);
          }
        },
      }
    ),
    { name: "code-store" }
  )
);
