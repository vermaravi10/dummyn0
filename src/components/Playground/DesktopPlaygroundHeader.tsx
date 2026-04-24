"use client";
import { useUserStore } from "@/stores/user.store";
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
  ChevronLeft,
  ChevronUp,
  Code2,
  Database,
  ExternalLink,
  Eye,
  History,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  Monitor,
  Tablet,
  Smartphone,
  ArrowLeft ,
  ChevronsUpDown 
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Project } from "./types";
import { useState, useEffect, useRef, useMemo } from "react";
import { assetPath } from "@/lib/assetPath";
import type { UserProfile } from "@/components/Profile/types";
import { promptsHistoryApi } from "@/lib/api/prompts-history";
import { api } from "@/lib/api";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useProjectStore } from "@/stores/project.store";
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
import { DesktopGitIntegration } from "./GitIntegrationUI";
import { DesktopShareProject } from "./ShareProjectUI";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { ProjectSideNavPanel } from "./ProjectSideNavPanel";

// Transform API format back to builder format for replay
function transformApiToBuilderSnapshot(
  apiSnapshot: ApiPromptHistorySnapshot["storage_data"],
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
  const isBuilderSnapshot =
    Array.isArray(apiSnapshot?.chat) &&
    apiSnapshot.chat.some(
      (item: any) =>
        item &&
        typeof item === "object" &&
        item.type === "message" &&
        "message" in item,
    );

  if (isBuilderSnapshot) {
    return {
      chat: (apiSnapshot?.chat as BuilderChatTimelineItem[]) ?? null,
      code:
        (apiSnapshot?.code as Array<{ path: string; content: string }>) ?? null,
      preview: (apiSnapshot?.preview as BuilderPreviewEntry[]) ?? null,
      metadata: {
        project_id: apiSnapshot?.metadata?.project_id ?? "",
        chat_id: apiSnapshot?.metadata?.chat_id ?? "",
        input_prompt: apiSnapshot?.metadata?.input_prompt ?? "",
      },
    };
  }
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
  onConnectGithub?: () => void;
  onSettingsClick?: () => void;

  onPublishClick?: () => void;
  onSignOut?: () => void | Promise<void>;
}

export function DesktopPlaygroundHeader({
  project,
  onConnectGithub,
  onSettingsClick,
  onPublishClick,
}: DesktopPlaygroundHeaderProps) {
  const {
    desktopContentView,
    setDesktopContentView,
    isChatSidebarOpen,
    toggleChatSidebar,
    deviceView,
    toggleDeviceView,
    isVisualEditEnabled,
    toggleVisualEditEnabled,
    projectId: generatedProjectId,
    previewMode,
    timelineBuildSelection,
    closeTimelineBuildPreview,
    setMobileView,
    openTimelineBuildPreview,
  } = usePlaygroundStore();
  const { filesystem, getFilesystemSnapshot, openOnlyFile } = useCodeStore();
  const { previewUrl, status, buildPreview } = usePreviewStore();
  const [userInitials, setUserInitials] = useState<string>("U");
  const isFetchingRef = useRef(false);

  // Use store state for prompts, subscribe to changes
  const promptHistory = usePlaygroundStore((state) => state.promptHistory);
  const setPromptHistory = usePlaygroundStore(
    (state) => state.setPromptHistory,
  );
  const [isLoadingPrompts, setIsLoadingPrompts] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [isProjectNavOpen, setIsProjectNavOpen] = useState(false);

  const { name: userName, email: userEmail } = useUserStore();

  const hasFetchedRef = useRef(false);
  const isEphemeralSeedProject = (id?: string | null) =>
    typeof id === "string" && id.startsWith("prj_");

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

  // Update initials when store data changes
  useEffect(() => {
    const name = userName || "";
    const email = userEmail || "";
    if (name || email) {
      const initials = calculateInitials(name, email);
      setUserInitials(initials);
    }
  }, [userName, userEmail]);

  const userProfile = useMemo<UserProfile | undefined>(() => {
    const name = userName || userEmail || "User";
    return {
      name,
      email: userEmail || "",
      initials: userInitials,
      workspaceName: null,
    };
  }, [userName, userEmail, userInitials]);

  // Workspace + sibling projects (shown in the header's project dropdown)
  const router = useRouter();
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const workspaceHasHydrated = useWorkspaceStore((state) => state.hasHydrated);
  const setCurrentProjectId = useProjectStore(
    (state) => state.setCurrentProjectId,
  );

  const currentWorkspace = useMemo(
    () =>
      workspaces.find((workspace) => workspace.id === currentWorkspaceId) ??
      null,
    [workspaces, currentWorkspaceId],
  );

  // First letter of the current workspace name (capitalised). Falls back to
  // "W" so the avatar is never empty before the workspace store hydrates.
  const workspaceInitial = useMemo(() => {
    const source = currentWorkspace?.name?.trim();
    if (!source) return "W";
    return source.charAt(0).toUpperCase();
  }, [currentWorkspace?.name]);

  const [workspaceProjects, setWorkspaceProjects] = useState<
    { id: string; name: string | null; created_at: string }[]
  >([]);
  const [isLoadingWorkspaceProjects, setIsLoadingWorkspaceProjects] =
    useState(false);

  useEffect(() => {
    if (!workspaceHasHydrated) return;
    if (!currentWorkspaceId) {
      setWorkspaceProjects([]);
      return;
    }
    let isActive = true;
    const loadWorkspaceProjects = async () => {
      setIsLoadingWorkspaceProjects(true);
      try {
        const result =
          await api.projectHistory.getUserProjects(currentWorkspaceId);
        if (!isActive) return;
        if (result.ok) {
          setWorkspaceProjects(result.data);
        } else {
          // Treat "no projects yet" (404) as an empty list; swallow other
          // errors silently — the header dropdown is a convenience surface
          // and shouldn't spam toasts while the main page is already loaded.
          setWorkspaceProjects([]);
        }
      } catch {
        if (isActive) setWorkspaceProjects([]);
      } finally {
        if (isActive) setIsLoadingWorkspaceProjects(false);
      }
    };
    loadWorkspaceProjects();
    return () => {
      isActive = false;
    };
  }, [workspaceHasHydrated, currentWorkspaceId]);

  const handleWorkspaceProjectSelect = (projectId: string) => {
    if (!projectId || projectId === activeProjectId) return;
    setIsProjectNavOpen(false);
    setCurrentProjectId(projectId);
    router.push(`/project/${projectId}`);
  };

  const activeProjectId = useMemo(() => {
    if (generatedProjectId && !isEphemeralSeedProject(generatedProjectId)) {
      return generatedProjectId;
    }
    return project?.id ?? "";
  }, [generatedProjectId, project?.id]);
  useEffect(() => {
    setIsProjectNavOpen(false);
  }, [project?.id]);

  // List rendered inside the project dropdown. The current project is
  // guaranteed to appear even when the workspace fetch is still loading,
  // fails, or doesn't include it yet (e.g. freshly-created ephemeral
  // `prj_*` projects the backend hasn't persisted to the listing yet).
  const displayedWorkspaceProjects = useMemo(() => {
    const list = [...workspaceProjects];
    if (activeProjectId && !list.some((entry) => entry.id === activeProjectId)) {
      list.unshift({
        id: activeProjectId,
        name: project.name ?? null,
        created_at: new Date(project.createdAt || Date.now()).toISOString(),
      });
    }
    return list;
  }, [workspaceProjects, activeProjectId, project?.name, project?.createdAt]);

  // Resolve the human-readable project name for the header trigger. The
  // `project` prop is seeded from the URL id (see `createProjectFromId`), so
  // its `.name` can be a synthetic "Project <id>" string. Prefer the real name
  // from the workspace list when we have it, and fall back to the raw id so
  // we never render a fake "Project xyz..." label.
  const displayedProjectName = activeProjectId;
  const recentWorkspaceProjects = useMemo(() => {
    return [...displayedWorkspaceProjects]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      .slice(0, 6);
  }, [displayedWorkspaceProjects]);

  // Fetch user data on mount if store is empty (only once)
  useEffect(() => {
    // Only fetch once on mount if we haven't fetched yet and store is empty
    if (hasFetchedRef.current) return;
    if (userName || userEmail) {
      hasFetchedRef.current = true;
      return;
    }

    const fetchUserData = async () => {
      // Prevent concurrent fetches
      if (isFetchingRef.current) return;
      if (hasFetchedRef.current) return;

      isFetchingRef.current = true;
      hasFetchedRef.current = true;

      try {
        const token = sessionBoundary.auth.getAccessToken();
        if (!token) return;
        const [, payloadPart] = token.split(".");
        if (!payloadPart) return;
        const payload = JSON.parse(
          atob(payloadPart.replace(/-/g, "+").replace(/_/g, "/")),
        ) as Record<string, unknown>;
        const email =
          (payload.email as string | undefined) ??
          (payload.user_metadata as { email?: string } | undefined)?.email ??
          null;
        const name =
          (
            payload.user_metadata as
              | { full_name?: string; name?: string }
              | undefined
          )?.full_name ??
          (
            payload.user_metadata as
              | { full_name?: string; name?: string }
              | undefined
          )?.name ??
          (payload.full_name as string | undefined) ??
          (payload.name as string | undefined) ??
          null;
        const userId =
          (payload.sub as string | undefined) ??
          (payload.user_id as string | undefined) ??
          null;
        if (name || email || userId) {
          useUserStore.getState().setUser({
            name: name ?? null,
            email,
            userId,
          });
        }
      } catch (error) {
        console.warn("Failed to decode access token:", error);
      } finally {
        isFetchingRef.current = false;
      }
    };

    fetchUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Fetch project prompts on mount and when project changes
  useEffect(() => {
    const loadPrompts = async () => {
      if (!project?.id) return;
      if (isEphemeralSeedProject(project.id)) {
        setPromptHistory([]);
        return;
      }
      setIsLoadingPrompts(true);
      try {
        const projectPrompts = await promptsHistoryApi.getProjectPrompts(
          project.id,
        );
        setPromptHistory(projectPrompts || []);
      } catch (error) {
        console.error(
          "[DesktopPlaygroundHeader] Failed to load prompts:",
          error,
        );
        // Don't show error to user, just log it
      } finally {
        setIsLoadingPrompts(false);
      }
    };

    loadPrompts();
  }, [project?.id, setPromptHistory]);

  // Handle history item selection
  const handleHistorySelect = async (historyId: string) => {
    // console.log('History Select')
    if (isReplaying) return;

    setIsReplaying(true);
    try {
      const apiSnapshot = promptHistory.find((item) => item.id === historyId);
      // console.log(apiSnapshot, 'API Snapshot');
      if (apiSnapshot?.storage_data) {
        // Transform API format to builder format for replay
        const builderSnapshot = transformApiToBuilderSnapshot(
          apiSnapshot.storage_data,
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

  // Check if filesystem has at least one file/folder node
  const isFilesystemEmpty =
    !filesystem || !filesystem.children || filesystem.children.size === 0;
  const activeTimelineBuildFile = useMemo(() => {
    if (!timelineBuildSelection) return null;
    return (
      timelineBuildSelection.files.find(
        (file) => file.id === timelineBuildSelection.activeFileId,
      ) || timelineBuildSelection.files[0] || null
    );
  }, [timelineBuildSelection]);
  const areAllTimelineFilesExpanded = useMemo(() => {
    if (!timelineBuildSelection || timelineBuildSelection.files.length === 0) {
      return false;
    }
    return timelineBuildSelection.files.every((file) =>
      timelineBuildSelection.expandedFileIds.includes(file.id),
    );
  }, [timelineBuildSelection]);

  // Keep "code" locked in navbar unless filesystem exists.
  // If persisted state lands on code without files, force preview.
  useEffect(() => {
    if (isFilesystemEmpty && desktopContentView === "code") {
      setDesktopContentView("preview");
    }
  }, [isFilesystemEmpty, desktopContentView, setDesktopContentView]);

  return (
    <header
      className="h-14 flex-shrink-0 px-4 grid grid-cols-[380px_1fr_auto] items-center gap-4 border border-[var(--Buttons-lg-buttonGlass-border,#c6d0d8)]"
      style={{
        background:
          "var(--button-Glassbg-low-opacity, rgba(255, 255, 255, 0.60))",
        boxShadow:
          "0 4px 18px rgba(157, 172, 191, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.72)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
      }}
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

        {/* Workspace Avatar — shows the first letter of the current
         * workspace's name (e.g. "Y" for "Yotta"). Static / non-interactive. */}
        <div
          aria-label={
            currentWorkspace?.name
              ? `Workspace: ${currentWorkspace.name}`
              : "Workspace"
          }
          title={currentWorkspace?.name ?? undefined}
          className="w-6 h-6 rounded-md bg-[#D4A574] flex items-center justify-center text-white text-xs font-medium flex-shrink-0 select-none"
        >
          {workspaceInitial}
        </div>

        {/* Project Dropdown — lists every project in the current workspace
         * so the user can jump between sibling projects from the header. */}
        {/* <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-sm font-medium text-[var(--n0-text-primary)] min-w-0 flex-1 max-w-full"
            >
              <span className="truncate block" title={displayedProjectName}>
                {displayedProjectName}
              </span>
              <ChevronDown className="w-4 h-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={6}
            className="w-72 max-h-80 overflow-y-auto rounded-lg border border-[var(--n0-border-primary)] bg-white p-1.5 shadow-[0_12px_32px_rgba(32,46,60,0.14)]"
          >
            <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--n0-text-secondary)]">
              {currentWorkspace?.name
                ? `${currentWorkspace.name} · Projects`
                : "Projects"}
            </div>
            {displayedWorkspaceProjects.length === 0 ? (
              <DropdownMenuItem
                disabled
                className="text-sm text-[var(--n0-text-secondary)] focus:bg-transparent"
              >
                {isLoadingWorkspaceProjects
                  ? "Loading projects…"
                  : "No projects in this workspace"}
              </DropdownMenuItem>
            ) : (
              <>
                {displayedWorkspaceProjects.map((workspaceProject) => {
                  const isActive = workspaceProject.id === activeProjectId;
                  const label = workspaceProject.name?.trim();
                  return (
                    <DropdownMenuItem
                      key={workspaceProject.id}
                      onSelect={() =>
                        handleWorkspaceProjectSelect(workspaceProject.id)
                      }
                      className={cn(
                        "cursor-pointer rounded-md px-2 py-2 text-sm text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)] focus:bg-[var(--n0-bg-hover)]",
                        isActive && "bg-[var(--n0-bg-hover)] font-medium",
                      )}
                    >
                      <span className="flex w-full items-center gap-2 min-w-0">
                        <span className="flex min-w-0 flex-col flex-1">
                          {label ? (
                            <span className="truncate">{label}</span>
                          ) : null}
                          <span className="truncate text-[11px] text-[var(--n0-text-secondary)]">
                            {workspaceProject.id}
                          </span>
                        </span>
                        {isActive ? (
                          <span className="text-[10px] uppercase tracking-wide text-[var(--n0-text-secondary)]">
                            Current
                          </span>
                        ) : null}
                      </span>
                    </DropdownMenuItem>
                  );
                })}
                {isLoadingWorkspaceProjects ? (
                  <DropdownMenuItem
                    disabled
                    className="text-xs text-[var(--n0-text-secondary)] focus:bg-transparent"
                  >
                    Loading more…
                  </DropdownMenuItem>
                ) : null}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu> */}

        {/* Project Trigger -> custom fixed side nav panel */}
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[var(--n0-text-primary)] transition-colors hover:bg-[var(--n0-bg-hover)] min-w-0 flex-1 max-w-full"
          aria-expanded={isProjectNavOpen}
          aria-controls="project-side-nav-panel"
          onClick={() => setIsProjectNavOpen((prev) => !prev)}
        >
          <span className="truncate block">{project.name}</span>
          <ChevronDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
        </button>
        <ProjectSideNavPanel
          open={isProjectNavOpen}
          workspaceName={currentWorkspace?.name ?? null}
          workspaceInitial={workspaceInitial}
          recentProjects={recentWorkspaceProjects}
          isLoadingProjects={isLoadingWorkspaceProjects}
          activeProjectId={activeProjectId}
          onOpenChange={setIsProjectNavOpen}
          onSelectProject={handleWorkspaceProjectSelect}
          onGoHome={() => {
            setIsProjectNavOpen(false);
            router.push("/");
          }}
          onOpenProjectKnowledge={() => onSettingsClick?.()}
        />
        {/* History Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)] transition-colors flex-shrink-0"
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
                <span className="text-sm text-[var(--n0-text-secondary)]">
                  Loading history...
                </span>
              </DropdownMenuItem>
            ) : promptHistory.length === 0 ? (
              <DropdownMenuItem disabled>
                <span className="text-sm text-[var(--n0-text-secondary)]">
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
                    onClick={() => handleHistorySelect(prompt.id)}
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
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)] transition-colors flex-shrink-0"
          aria-label={isChatSidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <PanelLeft
            className={cn("w-4 h-4", isChatSidebarOpen && "rotate-180")}
          />
        </button>
      </div>

      {/* Center Section - View Toggle + Page Selection */}
      <div className="flex items-center gap-2 justify-start">
        {previewMode === "timelineBuild" ? (
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={closeTimelineBuildPreview}
              className="h-7 px-3 inline-flex items-center gap-1 rounded-full border border-[var(--n0-border-primary)]  bg-[var(--n0-bg-hover)] text-sm text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
            >
              <ArrowLeft  className="w-4 h-4" />
              Back to preview
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!timelineBuildSelection) return;
                  const expandedFileIds = areAllTimelineFilesExpanded
                    ? []
                    : timelineBuildSelection.files.map((file) => file.id);
                  openTimelineBuildPreview({
                    ...timelineBuildSelection,
                    expandedFileIds,
                    activeFileId:
                      timelineBuildSelection.activeFileId ||
                      timelineBuildSelection.files[0]?.id ||
                      null,
                  });
                }}
                className="h-7 w-9 inline-flex items-center justify-center   rounded-2xl bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                title={areAllTimelineFilesExpanded ? "Hide all files" : "Show all files"}
                aria-label={areAllTimelineFilesExpanded ? "Hide all files" : "Show all files"}
              >
                {/* {areAllTimelineFilesExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronsUpDown  className="w-4 h-4" />
                )} */}
                <ChevronsUpDown  className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const filePath =
                    activeTimelineBuildFile?.resolvedPath ||
                    activeTimelineBuildFile?.path;
                  if (!filePath) return;
                  closeTimelineBuildPreview();
                  openOnlyFile(filePath);
                  setDesktopContentView("code");
                  setMobileView("code");
                }}
                className="h-7 px-3 inline-flex items-center gap-1 bg-[var(--n0-bg-hover)] text-sm text-[var(--n0-text-primary)] rounded-2xl"
              >
                <Code2 className="w-4 h-4" />
                Code Diff.
              </button>
            </div>
          </div>
        ) : (
        <>
        {/* Preview/Code/Visual-Edit/DB Glass Pill */}
        <div
          className="flex items-center h-9 ml-6 rounded-full p-1 gap-0.5 border border-[#D6E1EE] shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          style={{
            background:
              "linear-gradient(90deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.65) 100%)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          <button
            type="button"
            onClick={() => setDesktopContentView("preview")}
            title="Preview"
            aria-label="Preview"
            className={cn(
              "flex items-center justify-center w-7 h-7 rounded-full transition-all",
              desktopContentView === "preview"
                ? "bg-[#0E1C29] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(16,24,40,0.25)]"
                : "text-[var(--n0-text-secondary)] hover:bg-white/60 hover:text-[var(--n0-text-primary)]",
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
            aria-label="Code"
            className={cn(
              "flex items-center justify-center w-7 h-7 rounded-full transition-all relative",
              desktopContentView === "code"
                ? "bg-[#0E1C29] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(16,24,40,0.25)]"
                : "text-[var(--n0-text-secondary)] hover:bg-white/60 hover:text-[var(--n0-text-primary)]",
              isFilesystemEmpty &&
                "opacity-50 cursor-not-allowed hover:bg-transparent hover:text-[var(--n0-text-secondary)]",
            )}
          >
            <Code2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleVisualEditEnabled}
            title={isVisualEditEnabled ? "Disable visual edit" : "Visual edit"}
            aria-label="Visual edit"
            className={cn(
              "flex items-center justify-center w-7 h-7 rounded-full transition-all",
              isVisualEditEnabled
                ? "bg-[#0E1C29] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(16,24,40,0.25)]"
                : "text-[var(--n0-text-secondary)] hover:bg-white/60 hover:text-[var(--n0-text-primary)]",
            )}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Data"
            aria-label="Data"
            className="flex items-center justify-center w-7 h-7 rounded-full text-[var(--n0-text-secondary)] hover:bg-white/60 hover:text-[var(--n0-text-primary)] transition-all"
          >
            <Database className="w-4 h-4" />
          </button>
        </div>

        {/* Add Button - separate glass circle next to the pill */}
        <button
          type="button"
          title="Add"
          aria-label="Add"
          className="flex items-center justify-center w-9 h-9   text-[var(--n0-text-primary)] transition-all"
          style={{
            background:
              "linear-gradient(90deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.65) 100%)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          <Plus className="w-4 h-4" />
        </button>

        {/* Page Selection Group */}
        <div className="flex items-center gap-1 ml-10 bg-[var(--n0-bg-hover)]  rounded-lg px-2 py-1">
          {/* Page Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 px-2 py-1 rounded-md text-sm font-medium text-[var(--n0-text-primary)] hover:bg-white/50 transition-colors"
              >
                <span>Home</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--n0-text-secondary)]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={6} className="w-48">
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
                  "[DesktopPlaygroundHeader] No filesystem available for rebuild",
                );
                return;
              }

              const snapshot = getFilesystemSnapshot();
              if (!snapshot || snapshot.size === 0) {
                console.warn(
                  "[DesktopPlaygroundHeader] No files in filesystem for rebuild",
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
                ? "text-[var(--n0-text-muted)] cursor-not-allowed opacity-50"
                : "text-[var(--n0-text-secondary)] hover:bg-white/50 hover:text-[var(--n0-text-primary)]",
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
                  "animate-spin",
              )}
            />
          </button>

          {/* URL Path */}
          <div className="flex items-center justify-between gap-1.5 text-sm min-w-[80px] w-32 md:w-40 lg:w-48 text-[var(--n0-text-secondary)] px-2">
            <span className="truncate">/home</span>
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)] transition-colors cursor-pointer" />
          </div>

          {/* Device View Toggle (Desktop/Tablet/Mobile) */}
          <div className="flex items-center border-l border-[var(--n0-border-primary)] pl-2 ml-1">
            <button
              type="button"
              onClick={toggleDeviceView}
              disabled={!isPreviewReady}
              className={cn(
                "w-7 h-7 flex items-center justify-center rounded-md transition-colors relative",
                isPreviewReady
                  ? "text-[var(--n0-text-primary)] hover:bg-white/50 cursor-pointer"
                  : "text-[var(--n0-text-muted)] cursor-not-allowed opacity-50",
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
                <Monitor className="w-4 h-4 text-[var(--n0-text-strong)]" />
              )}
              {deviceView === "tablet" && (
                <Tablet className="w-4 h-4 text-[var(--n0-text-strong)]" />
              )}
              {deviceView === "mobile" && (
                <Smartphone className="w-4 h-4 text-[var(--n0-text-strong)]" />
              )}
              {/* Active indicator */}
              {isPreviewReady && (
                <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#435260]" />
              )}
            </button>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-2 justify-self-end">
        <DesktopShareProject />

        <DesktopGitIntegration onConnect={onConnectGithub} />

        {/* Publish Button */}
        <Button
          variant="primary"
          size="sm"
          className="h-8 px-4"
          onClick={onPublishClick}
        >
          Publish
        </Button>

        {/* Static (non-interactive) profile avatar.
         * Clicking should do nothing while the user is inside the project
         * route — no ProfileDropdown, no ProfileDrawer. Rendered as a plain
         * div so there's no button semantics or hover affordance. */}
        <div
          aria-label={userProfile?.name ?? "Profile"}
          className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#435260] text-sm font-medium text-white select-none"
        >
          {userProfile?.initials || "U"}
        </div>
      </div>
    </header>
  );
}
