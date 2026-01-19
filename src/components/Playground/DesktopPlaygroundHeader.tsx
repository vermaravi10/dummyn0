"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import {
  ChevronDown,
  Code2,
  ExternalLink,
  Eye,
  History,
  PanelLeft,
  RefreshCw,
  Share2,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Project } from "./types";
import { useState, useEffect, useRef } from "react";
import { auth } from "@/lib/auth/auth-service";
import { assetPath } from "@/lib/assetPath";
import { promptsHistoryApi } from "@/lib/api/prompts-history";
import type { PromptHistorySnapshot as ApiPromptHistorySnapshot } from "@/lib/api/prompts-history";
import type {
  ChatTimelineItem as ApiChatTimelineItem,
  PreviewEntry as ApiPreviewEntry,
} from "@/lib/api/prompts-history-types";
import type {
  ChatTimelineItem as BuilderChatTimelineItem,
  PreviewEntry as BuilderPreviewEntry,
} from "@/lib/snapshot-builder";
import { ChatMessage } from "@/components/Playground/types";
import { EditTimelineEntry, SuggestionEntry } from "@/stores/playground-store";
import { ProgressStep } from "@/components/Playground/sse-types";
import { replaySnapshot } from "@/lib/replay-service";
import { notify } from "@/lib/notify";

// Transform API format back to builder format for replay
function transformApiToBuilderSnapshot(
  apiSnapshot: ApiPromptHistorySnapshot["storage_data"]
): {
  chat: BuilderChatTimelineItem[] | null;
  code: Array<{ path: string; content: string }> | null;
  preview: BuilderPreviewEntry[] | null;
  metadata: {
    project_id: string;
    chat_id: string;
    input_prompt: string;
  };
} {
  // Transform chat items
  const chat: BuilderChatTimelineItem[] = [];
  if (apiSnapshot?.chat) {
    for (const item of apiSnapshot.chat) {
      if (item.type === "message") {
        // Use events from API if available, otherwise reconstruct from content
        const events =
          item.events && item.events.length > 0
            ? item.events.map((event) => ({
                type: event.type as
                  | "thinking"
                  | "text"
                  | "code"
                  | "file_create"
                  | "file_update"
                  | "preview_ready"
                  | "error"
                  | "complete",
                content: event.content,
                timestamp: event.timestamp,
                metadata: event.metadata,
              }))
            : [
                {
                  type: "text" as const,
                  content: item.content,
                  timestamp: item.created_at
                    ? new Date(item.created_at).getTime()
                    : Date.now(),
                },
              ];
        chat.push({
          type: "message",
          id: item.id,
          timestamp: item.created_at
            ? new Date(item.created_at).getTime()
            : Date.now(),
          message: {
            id: item.id,
            role: item.role,
            content: item.content,
            events,
            timestamp: item.created_at
              ? new Date(item.created_at).getTime()
              : Date.now(),
          },
        });
      } else if (item.type === "progress") {
        // Progress items now include full steps array
        if (item.steps && item.steps.length > 0) {
          chat.push({
            type: "progress",
            id: item.id,
            timestamp: item.created_at
              ? new Date(item.created_at).getTime()
              : Date.now(),
            steps: item.steps.map((step) => ({
              id: step.id,
              label: step.label,
              status: step.status,
            })),
            mode: item.mode || "inline",
          });
        }
      } else if (item.type === "edit_timeline") {
        // Edit timeline items now include full entries array
        if (item.entries && item.entries.length > 0) {
          chat.push({
            type: "editTimeline",
            id: item.id,
            timestamp: item.created_at
              ? new Date(item.created_at).getTime()
              : Date.now(),
            entries: item.entries.map((entry) => ({
              id: entry.id,
              type: entry.type,
              path: entry.path,
              timestamp: entry.timestamp,
              duration_ms: entry.duration_ms,
              status: entry.status,
              content: entry.content,
            })),
          });
        }
      } else if (item.type === "suggestion") {
        chat.push({
          type: "suggestion",
          id: item.id,
          timestamp: item.created_at
            ? new Date(item.created_at).getTime()
            : Date.now(),
          suggestion: {
            id: item.id,
            label: item.title,
            options: item.description?.split(", ") || [],
            timestamp: item.created_at
              ? new Date(item.created_at).getTime()
              : Date.now(),
          },
        });
      } else if (item.type === "error") {
        chat.push({
          type: "error",
          id: item.id,
          timestamp: item.created_at
            ? new Date(item.created_at).getTime()
            : Date.now(),
          message: item.message,
          scope: "runtime", // Default scope
        });
      }
    }
  }

  return {
    chat: chat.length > 0 ? chat : null,
    code: apiSnapshot?.code || null,
    preview: apiSnapshot?.preview
      ? apiSnapshot.preview.map((p) => ({ url: p.url }))
      : null,
    metadata: apiSnapshot?.metadata || {
      project_id: "",
      chat_id: "",
      input_prompt: "",
    },
  };
}

interface DesktopPlaygroundHeaderProps {
  project: Project;
}

export function DesktopPlaygroundHeader({
  project,
}: DesktopPlaygroundHeaderProps) {
  const {
    desktopContentView,
    setDesktopContentView,
    isChatSidebarOpen,
    toggleChatSidebar,
    deviceView,
    toggleDeviceView,
  } = usePlaygroundStore();
  const { filesystem, getFilesystemSnapshot } = useCodeStore();
  const { previewUrl, status, buildPreview } = usePreviewStore();
  const [userInitials, setUserInitials] = useState<string>("U");
  const isFetchingRef = useRef(false);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Use store state for prompts, subscribe to changes
  const promptHistory = usePlaygroundStore((state) => state.promptHistory);
  const setPromptHistory = usePlaygroundStore(
    (state) => state.setPromptHistory
  );
  const [isLoadingPrompts, setIsLoadingPrompts] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);

  // Helper function to calculate initials from name/email
  const calculateInitials = (name: string, email: string): string => {
    const displayName = name || email || "User";
    return (
      displayName
        .split(" ")
        .map((p: string) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "U"
    );
  };

  // Fetch user data and calculate initials
  useEffect(() => {
    const fetchUserData = async (skipApiCall = false) => {
      // Prevent concurrent fetches
      if (isFetchingRef.current) return;

      // If skipping API call, just use localStorage
      if (skipApiCall) {
        const name = localStorage.getItem("n0_user_name") || "";
        const email = localStorage.getItem("n0_user_email") || "";
        const initials = calculateInitials(name, email);
        setUserInitials(initials);
        return;
      }

      isFetchingRef.current = true;

      try {
        const sessionRes = await auth.getSession();
        const fullName = sessionRes.data?.session?.profile?.full_name || "";

        if (fullName) {
          const initials = calculateInitials(fullName, "");
          setUserInitials(initials);
        } else {
          // Fallback to localStorage if session doesn't have name
          const name = localStorage.getItem("n0_user_name") || "";
          const email = localStorage.getItem("n0_user_email") || "";
          const initials = calculateInitials(name, email);
          setUserInitials(initials);
        }
      } catch (error) {
        // Fallback to localStorage on error
        const name = localStorage.getItem("n0_user_name") || "";
        const email = localStorage.getItem("n0_user_email") || "";
        const initials = calculateInitials(name, email);
        setUserInitials(initials);
      } finally {
        isFetchingRef.current = false;
      }
    };

    // Initial fetch on mount
    fetchUserData();

    // Listen for auth changes with debouncing
    const handleAuthChanged = () => {
      // Clear any pending debounce
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      // Debounce to prevent rapid re-fetches
      debounceTimeoutRef.current = setTimeout(() => {
        // For event-triggered updates, prefer localStorage first to avoid API calls
        // Only fetch from API if we're not already fetching
        if (!isFetchingRef.current) {
          // Try localStorage first (faster, no API call)
          const name = localStorage.getItem("n0_user_name") || "";
          const email = localStorage.getItem("n0_user_email") || "";

          // If we have data in localStorage, use it without API call
          if (name || email) {
            const initials = calculateInitials(name, email);
            setUserInitials(initials);
          } else {
            // Only fetch from API if localStorage is empty
            fetchUserData();
          }
        }
      }, 150); // 150ms debounce
    };

    window.addEventListener("storage", handleAuthChanged);
    window.addEventListener(
      "n0-auth-changed",
      handleAuthChanged as EventListener
    );

    return () => {
      // Cleanup
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      window.removeEventListener("storage", handleAuthChanged);
      window.removeEventListener(
        "n0-auth-changed",
        handleAuthChanged as EventListener
      );
    };
  }, []);

  // Fetch project prompts on mount and when project changes
  useEffect(() => {
    const loadPrompts = async () => {
      if (!project?.id) return;
      setIsLoadingPrompts(true);
      try {
        const projectPrompts = await promptsHistoryApi.getProjectPrompts(
          project.id
        );
        setPromptHistory(projectPrompts || []);
      } catch (error) {
        console.error(
          "[DesktopPlaygroundHeader] Failed to load prompts:",
          error
        );
        // Don't show error to user, just log it
      } finally {
        setIsLoadingPrompts(false);
      }
    };

    loadPrompts();
  }, [project?.id, setPromptHistory]);

  // Handle history item selection
  const handleHistorySelect = async (promptId: string) => {
    if (isReplaying) return;

    setIsReplaying(true);
    try {
      const apiSnapshot = await promptsHistoryApi.getPromptHistoryByPromptId(
        promptId
      );
      if (apiSnapshot?.storage_data) {
        // Transform API format to builder format for replay
        const builderSnapshot = transformApiToBuilderSnapshot(
          apiSnapshot.storage_data
        );
        await replaySnapshot(builderSnapshot);
        notify.success("History restored");
      } else {
        notify.error("Failed to load history snapshot");
      }
    } catch (error) {
      notify.error("Failed to restore history");
    } finally {
      setIsReplaying(false);
    }
  };

  // Device toggle is only active when preview is ready
  const isPreviewReady = previewUrl && status === "ready";

  // Check if filesystem is empty
  const isFilesystemEmpty =
    !filesystem || (filesystem.children && filesystem.children.size === 0);

  return (
    <header
      className="h-14 flex-shrink-0 border-b border-[#E3ECF5] px-4 grid grid-cols-[380px_1fr_auto] items-center gap-4"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      {/* Left Section - Matches chat panel width (380px) */}
      <div className="flex items-center gap-2 justify-self-start w-[380px] min-w-[380px]">
        {/* Logo */}
        <Link href="/" className="flex items-center flex-shrink-0">
          <Image
            src={assetPath("/assets/YottaLogo.svg")}
            width={40}
            height={26}
            alt="N0 Logo"
            className="h-6 w-auto"
          />
        </Link>

        {/* Slash Separator */}
        <span className="text-[#E3ECF5] text-lg font-light select-none flex-shrink-0">
          /
        </span>

        {/* User Avatar */}
        <div className="w-6 h-6 rounded-md bg-[#D4A574] flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
          J
        </div>

        {/* Slash Separator */}
        <span className="text-[#E3ECF5] text-lg font-light select-none flex-shrink-0">
          /
        </span>

        {/* Project Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors text-sm font-medium text-[#192028] min-w-0 flex-1 max-w-full"
            >
              <span className="truncate block">{project.name}</span>
              <ChevronDown className="w-4 h-4 flex-shrink-0 text-[#6A6E72]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem>
              <span className="truncate">{project.name}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* History Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors flex-shrink-0"
              disabled={isLoadingPrompts || isReplaying}
            >
              <History className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-64 max-h-96 overflow-y-auto"
          >
            {isLoadingPrompts ? (
              <DropdownMenuItem disabled>
                <span className="text-sm text-[#6A6E72]">
                  Loading history...
                </span>
              </DropdownMenuItem>
            ) : promptHistory.length === 0 ? (
              <DropdownMenuItem disabled>
                <span className="text-sm text-[#6A6E72]">
                  No history available
                </span>
              </DropdownMenuItem>
            ) : (
              promptHistory?.map((prompt) => {
                const displayText =
                  prompt.storage_data?.metadata?.input_prompt ||
                  `Prompt ${new Date(prompt.created_at).toLocaleDateString()}`;
                const truncatedText =
                  displayText.length > 50
                    ? `${displayText.substring(0, 50)}...`
                    : displayText;

                return (
                  <DropdownMenuItem
                    key={prompt?.id}
                    onClick={() => handleHistorySelect(prompt.prompt_id)}
                    disabled={isReplaying}
                    className="cursor-pointer"
                  >
                    <span className="text-sm truncate">{truncatedText}</span>
                  </DropdownMenuItem>
                );
              })
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Panel Toggle */}
        <button
          type="button"
          onClick={toggleChatSidebar}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors flex-shrink-0"
          aria-label={isChatSidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <PanelLeft
            className={cn("w-4 h-4", isChatSidebarOpen && "rotate-180")}
          />
        </button>
      </div>

      {/* Center Section - View Toggle + Page Selection */}
      <div className="flex items-center gap-3 justify-start">
        {/* Preview/Code Switch Toggle */}
        <div className="flex items-center h-9 bg-[#F4F6F9] ml-6 rounded-lg p-1">
          <button
            type="button"
            onClick={() => setDesktopContentView("preview")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
              desktopContentView === "preview"
                ? "bg-white shadow-sm text-[#192028]"
                : "text-[#6A6E72] hover:text-[#192028]"
            )}
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => !isFilesystemEmpty && setDesktopContentView("code")}
            disabled={isFilesystemEmpty}
            title={
              isFilesystemEmpty ? "Restricted: No code files available" : "Code"
            }
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all relative",
              desktopContentView === "code"
                ? "bg-white shadow-sm text-[#192028]"
                : "text-[#6A6E72] hover:text-[#192028]",
              isFilesystemEmpty &&
                "opacity-50 cursor-not-allowed hover:text-[#6A6E72]"
            )}
          >
            <Code2 className="w-4 h-4" />
          </button>
        </div>

        {/* Page Selection Group */}
        <div className="flex items-center gap-1 ml-10 bg-[#F4F6F9]  rounded-lg px-2 py-1">
          {/* Page Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 px-2 py-1 rounded-md text-sm font-medium text-[#192028] hover:bg-white/50 transition-colors"
              >
                <span>Home</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6A6E72]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem>
                <span>Home</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <span>Dashboard</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <span>Settings</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Vertical Separator */}
          <div className="h-5 w-px bg-[#E3ECF5]" />

          {/* Refresh Button */}
          <button
            type="button"
            onClick={async () => {
              if (!filesystem) {
                console.warn(
                  "[DesktopPlaygroundHeader] No filesystem available for rebuild"
                );
                return;
              }

              const snapshot = getFilesystemSnapshot();
              if (!snapshot || snapshot.size === 0) {
                console.warn(
                  "[DesktopPlaygroundHeader] No files in filesystem for rebuild"
                );
                return;
              }

              console.log("[DesktopPlaygroundHeader] Rebuilding preview...");
              // Force rebuild by passing retryCount > 0 to bypass the "already ready" check
              await buildPreview(snapshot, 1);
            }}
            disabled={
              status === "booting" ||
              status === "installing" ||
              status === "starting" ||
              !filesystem
            }
            className={cn(
              "w-7 h-7 flex items-center justify-center rounded-md transition-colors",
              status === "booting" ||
                status === "installing" ||
                status === "starting" ||
                !filesystem
                ? "text-[#9CA3AF] cursor-not-allowed opacity-50"
                : "text-[#6A6E72] hover:bg-white/50 hover:text-[#192028]"
            )}
            title={
              !filesystem
                ? "No filesystem available"
                : status === "booting" ||
                  status === "installing" ||
                  status === "starting"
                ? "Rebuilding preview..."
                : "Rebuild preview (restart webcontainer and regenerate)"
            }
          >
            <RefreshCw
              className={cn(
                "w-4 h-4",
                (status === "booting" ||
                  status === "installing" ||
                  status === "starting") &&
                  "animate-spin"
              )}
            />
          </button>

          {/* URL Path */}
          <div className="flex items-center justify-between gap-1.5 text-sm min-w-[80px] w-32 md:w-40 lg:w-48 text-[#6A6E72] px-2">
            <span className="truncate">/home</span>
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-[#6A6E72] hover:text-[#192028] transition-colors cursor-pointer" />
          </div>

          {/* Device View Toggle (Desktop/Tablet/Mobile) */}
          <div className="flex items-center border-l border-[#E3ECF5] pl-2 ml-1">
            <button
              type="button"
              onClick={toggleDeviceView}
              disabled={!isPreviewReady}
              className={cn(
                "w-7 h-7 flex items-center justify-center rounded-md transition-colors relative",
                isPreviewReady
                  ? "text-[#192028] hover:bg-white/50 cursor-pointer"
                  : "text-[#9CA3AF] cursor-not-allowed opacity-50"
              )}
              title={
                isPreviewReady
                  ? `Current: ${deviceView}. Click to switch to ${
                      deviceView === "desktop"
                        ? "tablet"
                        : deviceView === "tablet"
                        ? "mobile"
                        : "desktop"
                    } view`
                  : "Preview not ready"
              }
            >
              {deviceView === "desktop" && (
                <Monitor className="w-4 h-4 text-[#435260]" />
              )}
              {deviceView === "tablet" && (
                <Tablet className="w-4 h-4 text-[#435260]" />
              )}
              {deviceView === "mobile" && (
                <Smartphone className="w-4 h-4 text-[#435260]" />
              )}
              {/* Active indicator */}
              {isPreviewReady && (
                <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#435260]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-2 justify-self-end">
        {/* Share Button */}
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-[#6A6E72] hover:text-[#192028]"
        >
          <Share2 className="w-4 h-4" />
        </Button>

        {/* Publish Button */}
        <Button variant="primary" size="sm" className="h-8 px-4">
          Publish
        </Button>

        {/* Profile Menu */}
        <div className="w-8 h-8 rounded-[8px] bg-[#435260] flex items-center justify-center text-white text-sm font-medium">
          {userInitials}
        </div>
      </div>
    </header>
  );
}
