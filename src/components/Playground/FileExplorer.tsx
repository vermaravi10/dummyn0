"use client";

import { useState, useMemo, useEffect } from "react";
import { useCodeStore, FileNode } from "@/stores/code-store";
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  File,
  Search,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FileExplorerProps {
  className?: string;
}

// Highlight occurrences of the search query within a filename.
// Kept intentionally small: only wraps matched substrings in <mark>; falls
// back to plain text when no query is present so we don't churn the DOM.
function highlightMatch(text: string, query: string) {
  if (!query) return text;
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let idx = lower.indexOf(qLower, cursor);
  let key = 0;
  while (idx !== -1) {
    if (idx > cursor) {
      parts.push(text.slice(cursor, idx));
    }
    parts.push(
      <mark
        key={`m-${key++}`}
        className="rounded-[2px] bg-[#FFF3A3] text-inherit px-0"
      >
        {text.slice(idx, idx + q.length)}
      </mark>
    );
    cursor = idx + q.length;
    idx = lower.indexOf(qLower, cursor);
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return <>{parts}</>;
}

// Get icon for file based on extension
function getFileIcon(path: string) {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  if (["ts", "tsx", "js", "jsx"].includes(ext)) {
    return FileCode;
  }
  if (["md", "txt"].includes(ext)) {
    return FileText;
  }
  return File;
}

// Filter tree nodes by search query
function filterTree(node: FileNode | null, query: string): FileNode | null {
  if (!node) return null;
  if (!query) return node;

  const queryLower = query.toLowerCase();
  const matchesQuery = node.path.toLowerCase().includes(queryLower);

  // If it's a folder, check children
  if (node?.kind === "folder" && node?.children) {
    const filteredChildren = new Map<string, FileNode>();
    let hasMatchingChildren = false;

    for (const [name, child] of node?.children?.entries() || []) {
      const filteredChild = filterTree(child, query);
      if (filteredChild) {
        filteredChildren.set(name, filteredChild);
        hasMatchingChildren = true;
      }
    }

    // Include folder if it matches or has matching children
    if (matchesQuery || hasMatchingChildren) {
      return {
        ...node,
        children: filteredChildren,
      };
    }
  }

  // Include file if it matches
  if (node?.kind === "file" && matchesQuery) {
    return node;
  }

  return null;
}

interface TreeNodeProps {
  node: FileNode;
  level: number;
  searchQuery: string;
}

function TreeNode({ node, level, searchQuery }: TreeNodeProps) {
  const { expandedFolders, activeTab, toggleFolder } = useCodeStore();

  const isExpanded = expandedFolders?.has(node.path);
  const isActive = activeTab === node?.path;
  const isFolder = node?.kind === "folder";
  const hasChildren = node?.children && node?.children?.size > 0;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isFolder) {
      toggleFolder(node?.path || "");
    } else {
      window.dispatchEvent(
        new CustomEvent("n0:code-editor-unsaved-file-request", {
          detail: { path: node.path },
        }),
      );
      // On mobile, clicking a file should switch to editor tab
      // This will be handled by the parent component
    }
  };

  const indent = level * 16;

  if (isFolder) {
    const FolderIcon = isExpanded ? FolderOpen : Folder;
    const ChevronIcon = isExpanded ? ChevronDown : ChevronRight;

    return (
      <div>
        <div
          className={cn(
            "flex items-center mx-2 gap-1.5 rounded-xl px-2 py-1.5 cursor-pointer hover:bg-[#d7e5f980] text-sm transition-colors",
            isActive && "bg-[#264f78]"
          )}
          style={{ paddingLeft: `${8 + indent}px` }}
          onClick={handleClick}
        >
          <ChevronIcon className="w-3.5 h-3.5 text-[var(--n0-text-secondary)] flex-shrink-0" />
          <FolderIcon className="w-4 h-4 text-grey flex-shrink-0" />
          <span className="text-black truncate">
            {highlightMatch(
              node.path.split("/").pop() || node.path,
              searchQuery
            )}
          </span>
        </div>
        {/* CRITICAL: Only render children if folder is expanded */}
        {isExpanded && hasChildren ? (
          <div>
            {Array.from(node.children!.entries())
              .sort(([a], [b]) => {
                // Sort: folders first, then files, both alphabetically
                const aNode = node.children!.get(a)!;
                const bNode = node.children!.get(b)!;
                if (aNode.kind !== bNode.kind) {
                  return aNode.kind === "folder" ? -1 : 1;
                }
                return a.localeCompare(b);
              })
              .map(([name, child]) => (
                <TreeNode
                  key={child.path}
                  node={child}
                  level={level + 1}
                  searchQuery={searchQuery}
                />
              ))}
          </div>
        ) : null}
      </div>
    );
  }

  // File node
  const FileIcon = useMemo(() => getFileIcon(node.path), [node.path]);

  return (
    <div
      className={cn(
        "flex items-center mx-2 gap-1.5 rounded-xl px-2 py-1.5 cursor-pointer hover:bg-[#d7e5f980] text-sm transition-colors",
        isActive && "bg-[#d7e5f980]"
      )}
      style={{ paddingLeft: `${8 + indent}px` }}
      onClick={handleClick}
    >
      <div className="w-3.5 h-3.5 flex-shrink-0" /> {/* Spacer for alignment */}
      <FileIcon className="w-4 h-4 text-[var(--n0-text-secondary)] flex-shrink-0" />
      <span className="text-black truncate">
        {highlightMatch(
          node.path.split("/").pop() || node.path,
          searchQuery
        )}
      </span>
    </div>
  );
}

export function FileExplorer({ className }: FileExplorerProps) {
  const { filesystem, expandedFolders, toggleFolder } = useCodeStore();
  const [searchQuery, setSearchQuery] = useState("");

  // Auto-expand root on mount if filesystem exists
  useEffect(() => {
    // Consolidated auto-expand logic: call toggleFolder("") once
    if (filesystem && expandedFolders.size === 0) {
      toggleFolder("");
    }
  }, [filesystem, expandedFolders, toggleFolder]);

  // Filter tree based on search
  const filteredTree = useMemo(() => {
    if (!filesystem) return null;
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return filesystem;
    function filterNode(node: any, name: any) {
      if (!node) return null;
      if (node.kind === "file") {
        return name && name.toLowerCase().includes(q) ? node : null;
      }
      const children = new Map();
      for (const [childName, childNode] of node.children?.entries() || []) {
        const filteredChild = filterNode(childNode, childName);
        if (filteredChild) children.set(childName, filteredChild);
      }
      if (children.size > 0) {
        return { ...node, children };
      }
      if (name && name.toLowerCase().includes(q)) {
        return node;
      }
      return null;
    }
    return filterNode(filesystem, "");
  }, [filesystem, searchQuery]);

  if (!filesystem) {
    return (
      <div
        data-file-explorer="true"
        data-editor-sidebar="true"
        className={cn(
          "w-[280px] bg-[var(--n0-bg-soft-2)] border-r border-[var(--n0-border-primary)] flex flex-col h-full",
          "max-w-full",
          className
        )}
      >
        <div className="p-3  border-[#2a2a2a]">
          <div className="text-xs text-[var(--n0-text-secondary)] font-medium">EXPLORER</div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-sm text-[var(--n0-text-secondary)] text-center px-4">
            No files yet
            <br />
            <span className="text-xs">Files will appear here</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
       data-file-explorer="true"
       data-editor-sidebar="true"
      className={cn(
        "w-[280px] bg-white border-r border-[var(--n0-border-primary)] flex flex-col h-full",
        "max-w-full",
        className
      )}
    >
      {/* Header */}
      <div className="p-3  border-[var(--n0-border-primary)]">
        {/* <div className="text-xs text-[var(--n0-text-secondary)] font-medium mb-2">EXPLORER</div> */}

        {/* Search bar */}
        <div className="relative  ">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--n0-text-secondary)] " />
          <input
            type="text"
            placeholder="Search by file name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-2 py-1.5 text-xs bg-white border  border-[var(--n0-border-primary)] rounded-xl placeholder-[#6a6e72] focus:outline-none focus:border-[#0078D4]"
          />
        </div>
      </div>

      {/* File tree */}
      <div className="flex-1 overflow-y-auto">
        {filteredTree ? (
          <div className="py-1">
            {filteredTree?.children && filteredTree?.children?.size > 0 ? (
              <>
                {Array.from(
                  filteredTree.children.entries() as [string, FileNode][]
                )
                  .sort(([a], [b]) => {
                    const aNode = filteredTree.children!.get(a)!;
                    const bNode = filteredTree.children!.get(b)!;
                    if (aNode.kind !== bNode.kind) {
                      return aNode.kind === "folder" ? -1 : 1;
                    }
                    return a.localeCompare(b);
                  })
                  .map(([name, child]) => (
                    <TreeNode
                      key={child.path}
                      node={child}
                      level={0}
                      searchQuery={searchQuery}
                    />
                  ))}
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-sm text-[var(--n0-text-secondary)] text-center px-4">
                  {searchQuery ? "No files match your search" : "No files yet"}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-sm text-[var(--n0-text-secondary)] text-center px-4">
              No files match your search
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

