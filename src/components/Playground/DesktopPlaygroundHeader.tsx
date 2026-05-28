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
  Check,
  Code2,
  Database,
  ExternalLink,
  Eye,
  History,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  ShieldCheck,
  Monitor,
  Tablet,
  Smartphone,
  ArrowLeft,
  ChevronsUpDown,
  Undo2,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Project, type DeviceView } from "./types";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  type CSSProperties,
} from "react";
import { assetPath } from "@/lib/assetPath";
import type { UserProfile } from "@/components/Profile/types";
import { promptsHistoryApi } from "@/lib/api/prompts-history";
import { api } from "@/lib/api";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useProjectStore } from "@/stores/project.store";
import type { PromptHistorySnapshot as ApiPromptHistorySnapshot } from "@/lib/api/prompts-history";

import type {
  ChatTimelineItem as BuilderChatTimelineItem,
  PreviewEntry as BuilderPreviewEntry,
} from "@/lib/snapshot-builder";
import { replaySnapshot } from "@/lib/replay-service";
import { notify, notifyKey } from "@/lib/notify";
import { DesktopGitIntegration } from "./GitIntegrationUI";
import { DesktopShareProject } from "./ShareProjectUI";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { MobileProjectDrawer } from "./MobileProjectDrawer";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";
import {
  getVisualEditHistory,
  onVisualEditHistoryChange,
  resetVisualEditHistoryEntry,
  type VisualEditHistoryEntry,
} from "@/ast/visual-edit";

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
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

type HeaderToolId = "preview" | "code" | "visual" | "cloud" | "security";

const HEADER_TOOL_STORAGE_KEY = "n0-desktop-header-pinned-tools";
const DEFAULT_PINNED_HEADER_TOOLS: HeaderToolId[] = [
  "preview",
  "code",
  "visual",
  "cloud",
];

const HEADER_TOOLS: Array<{
  id: HeaderToolId;
  label: string;
  icon: typeof Eye;
}> = [
  { id: "preview", label: "Preview", icon: Eye },
  { id: "code", label: "Code", icon: Code2 },
  { id: "visual", label: "Visual Edits", icon: Pencil },
  { id: "cloud", label: "Cloud", icon: Database },
  { id: "security", label: "Security", icon: ShieldCheck },
];

const DEVICE_VIEW_CHIP_OPTIONS: Array<{
  id: DeviceView;
  label: string;
  icon: typeof Monitor;
}> = [
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "tablet", label: "Tablet", icon: Tablet },
  { id: "mobile", label: "Mobile", icon: Smartphone },
];

const DEVICE_CHIP_GLASS_STYLE: CSSProperties = {
  background: "var(--button-Glassbg-low-opacity, rgba(255, 255, 255, 0.60))",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
};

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
    setDeviceView,
    isVisualEditEnabled,
    setVisualEditEnabled,
    projectId: generatedProjectId,
    previewMode,
    timelineBuildSelection,
    closeTimelineBuildPreview,
    openTimelineBuildPreview,
    setMobileView,
  } = usePlaygroundStore();
  const {
    filesystem,
    openOnlyFile,
    editorSaveBaseline,
    getFilesystemSnapshot,
    hasDirtyVsBaseline,
  } = useCodeStore();
  const { previewUrl, rawPreviewUrl, status, buildPreview } = usePreviewStore();
  const webContainerFallbackEnabled = isWebContainerFallbackEnabled();
  const [userInitials, setUserInitials] = useState<string>("U");
  const isFetchingRef = useRef(false);
  const [pinnedHeaderTools, setPinnedHeaderTools] = useState<HeaderToolId[]>(
    DEFAULT_PINNED_HEADER_TOOLS,
  );
  const [hasLoadedPinnedTools, setHasLoadedPinnedTools] = useState(false);
  const [visualEditHistory, setVisualEditHistory] = useState<
    VisualEditHistoryEntry[]
  >([]);
  const [activeHeaderTool, setActiveHeaderTool] =
    useState<HeaderToolId>("preview");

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

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(HEADER_TOOL_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as HeaderToolId[];
        const valid = parsed.filter((id) =>
          HEADER_TOOLS.some((tool) => tool.id === id),
        );
        if (valid.length > 0) {
          setPinnedHeaderTools(valid);
        }
      }
    } catch {
      setPinnedHeaderTools(DEFAULT_PINNED_HEADER_TOOLS);
    } finally {
      setHasLoadedPinnedTools(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedPinnedTools) return;
    window.localStorage.setItem(
      HEADER_TOOL_STORAGE_KEY,
      JSON.stringify(pinnedHeaderTools),
    );
  }, [hasLoadedPinnedTools, pinnedHeaderTools]);

  useEffect(() => {
    setVisualEditHistory(getVisualEditHistory());
    return onVisualEditHistoryChange(setVisualEditHistory);
  }, []);

  useEffect(() => {
    // Visual edit runtime is intentionally disabled for now.
    if (isVisualEditEnabled) {
      setVisualEditEnabled(false);
    }
  }, [isVisualEditEnabled, setVisualEditEnabled]);

  useEffect(() => {
    setActiveHeaderTool(desktopContentView);
  }, [desktopContentView]);

  // Workspace + sibling projects (shown in the header's project dropdown)
  const router = useRouter();
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const workspaceHasHydrated = useWorkspaceStore((state) => state.hasHydrated);
  const currentProjectName = useProjectStore(
    (state) => state.currentProjectName,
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
    {
      id: string;
      name: string | null;
      created_at: string;
      chat_id: string | null;
      slug?: string | null;
    }[]
  >([]);
  const [isLoadingWorkspaceProjects, setIsLoadingWorkspaceProjects] =
    useState(false);
  const activeProjectId = useMemo(() => {
    if (generatedProjectId && !isEphemeralSeedProject(generatedProjectId)) {
      return generatedProjectId;
    }
    return project?.id ?? "";
  }, [generatedProjectId, project?.id]);

  const loadWorkspaceProjects = useCallback(async () => {
    if (!workspaceHasHydrated) return;
    if (!currentWorkspaceId) {
      setWorkspaceProjects([]);
      return;
    }
    setIsLoadingWorkspaceProjects(true);
    try {
      const result =
        await api.projectHistory.getUserProjects(currentWorkspaceId);
      if (result.ok) {
        setWorkspaceProjects(result.data);
      } else {
        // Treat "no projects yet" (404) as an empty list; swallow other
        // errors silently — the header dropdown is a convenience surface
        // and shouldn't spam toasts while the main page is already loaded.
        setWorkspaceProjects([]);
      }
    } catch {
      setWorkspaceProjects([]);
    } finally {
      setIsLoadingWorkspaceProjects(false);
    }
  }, [workspaceHasHydrated, currentWorkspaceId]);

  useEffect(() => {
    void loadWorkspaceProjects();
  }, [loadWorkspaceProjects, activeProjectId]);

  const handleWorkspaceProjectSelect = async (
    projectId: string,
    chatId?: string | null,
  ) => {
    if (!projectId || projectId === activeProjectId) return;
    setIsProjectNavOpen(false);
    let resolvedChatId = chatId ?? null;
    if (!resolvedChatId) {
      try {
        const chatIdResult = await api.projects.getProjectChatId(projectId);
        if (chatIdResult.ok && chatIdResult.data) {
          resolvedChatId = chatIdResult.data;
        }
      } catch {
        resolvedChatId = null;
      }
    }
    const query = resolvedChatId
      ? `?chat_id=${encodeURIComponent(resolvedChatId)}`
      : "";
    const targetPath = `/project/${projectId}${query}`;
    if (typeof window !== "undefined") {
      window.location.assign(targetPath);
      return;
    }
    router.push(targetPath);
  };

  useEffect(() => {
    setIsProjectNavOpen(false);
  }, [project?.id]);

  // List rendered inside the project dropdown. The current project is
  // guaranteed to appear even when the workspace fetch is still loading,
  // fails, or doesn't include it yet (e.g. freshly-created ephemeral
  // `prj_*` projects the backend hasn't persisted to the listing yet).
  const displayedWorkspaceProjects = useMemo(() => {
    const list = [...workspaceProjects];
    if (
      activeProjectId &&
      !list.some((entry) => entry.id === activeProjectId)
    ) {
      list.unshift({
        id: activeProjectId,
        name: project.name ?? null,
        created_at: new Date(project.createdAt || Date.now()).toISOString(),
        chat_id: null,
        slug: null,
      });
    }
    const streamResolvedName = currentProjectName?.trim();
    if (!streamResolvedName || !activeProjectId) {
      return list;
    }
    return list.map((entry) =>
      entry.id === activeProjectId
        ? { ...entry, name: streamResolvedName }
        : entry,
    );
  }, [
    workspaceProjects,
    activeProjectId,
    project?.name,
    project?.createdAt,
    currentProjectName,
  ]);

  const recentWorkspaceProjects = useMemo(() => {
    return [...displayedWorkspaceProjects]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      .slice(0, 6);
  }, [displayedWorkspaceProjects]);

  // Resolve the project title from the same source used in the dropdown list so
  // the trigger label updates as soon as backend project_name arrives.
  const displayedProjectName = useMemo(() => {
    const streamResolvedName = currentProjectName?.trim();
    if (streamResolvedName && streamResolvedName.length > 0) {
      return streamResolvedName;
    }
    const activeEntry = displayedWorkspaceProjects.find(
      (entry) => entry.id === activeProjectId,
    );
    const resolved = activeEntry?.name?.trim();
    return resolved && resolved.length > 0 ? resolved : activeProjectId;
  }, [currentProjectName, displayedWorkspaceProjects, activeProjectId]);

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
        if (!name?.trim() && !email?.trim() && !userId) return;
        useUserStore.getState().setUser({
          ...(userId ? { userId } : {}),
          ...(email?.trim() ? { email: email.trim() } : {}),
          ...(name?.trim() ? { name: name.trim() } : {}),
        });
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
  const isPreviewReady = Boolean(previewUrl && status === "ready");
  const previewOpenUrl = rawPreviewUrl || previewUrl;
  const hasDeployedUrl = Boolean(previewOpenUrl);
  const previousDeployedUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const previousValue = previousDeployedUrlRef.current;
    const hasFreshDeployedUrl =
      Boolean(previewOpenUrl) && previewOpenUrl !== previousValue;
    if (hasFreshDeployedUrl) {
      void loadWorkspaceProjects();
    }
    previousDeployedUrlRef.current = previewOpenUrl ?? null;
  }, [previewOpenUrl, loadWorkspaceProjects]);
  const currentProjectSlug = useMemo(() => {
    const normalizeProjectId = (value?: string | null) =>
      (value ?? "").replace(/^prj_/i, "");
    const candidateProjectIds = new Set(
      [activeProjectId, generatedProjectId, project?.id]
        .map((id) => id ?? "")
        .filter(Boolean)
        .flatMap((id) => [id, normalizeProjectId(id)]),
    );
    return (
      displayedWorkspaceProjects.find(
        (entry) =>
          candidateProjectIds.has(entry.id) ||
          candidateProjectIds.has(normalizeProjectId(entry.id)),
      )?.slug ??
      (
        project as {
          slug?: string | null;
          projectSlug?: string | null;
          project_slug?: string | null;
        }
      )?.slug ??
      (
        project as {
          slug?: string | null;
          projectSlug?: string | null;
          project_slug?: string | null;
        }
      )?.projectSlug ??
      (
        project as {
          slug?: string | null;
          projectSlug?: string | null;
          project_slug?: string | null;
        }
      )?.project_slug ??
      null
    );
  }, [activeProjectId, generatedProjectId, project, displayedWorkspaceProjects]);
  const previewPathLabel = useMemo(() => {
    if (!previewOpenUrl) return "/";
    try {
      const base =
        typeof window === "undefined"
          ? "http://localhost"
          : window.location.origin;
      const parsed = new URL(previewOpenUrl, base);
      const pathAndQuery = `${parsed.pathname || "/"}${parsed.search || ""}`;
      const normalizedSlug = currentProjectSlug?.trim();
      const host = normalizedSlug
        ? `preview-alpha-${normalizedSlug}.n0.dev`
        : parsed.host;
      return `${host}${pathAndQuery}`;
    } catch {
      return "/";
    }
  }, [previewOpenUrl, currentProjectSlug]);
  const hasCodeChanges = useMemo(
    () => hasDirtyVsBaseline(),
    [filesystem, editorSaveBaseline, hasDirtyVsBaseline],
  );
  const latestVisualEditEntry = useMemo(
    () =>
      [...visualEditHistory]
        .reverse()
        .find((entry) => entry.action === "apply" && !entry.revertedAt) ?? null,
    [visualEditHistory],
  );
  const hasVisualEditChanges = Boolean(latestVisualEditEntry);
  const showPreviewControls =
    activeHeaderTool !== "cloud" &&
    activeHeaderTool !== "security" &&
    desktopContentView === "preview" &&
    isPreviewReady;
  const showCloudLabel = activeHeaderTool === "cloud";
  const showSecurityLabel = activeHeaderTool === "security";
  const showRevisionActions =
    (desktopContentView === "code" && hasCodeChanges) ||
    (desktopContentView === "preview" && hasVisualEditChanges);
  const visibleHeaderTools = HEADER_TOOLS.filter((tool) =>
    pinnedHeaderTools.includes(tool.id),
  );

  // Check if filesystem has at least one file/folder node
  const isFilesystemEmpty =
    !filesystem || !filesystem.children || filesystem.children.size === 0;
  const activeTimelineBuildFile = useMemo(() => {
    if (!timelineBuildSelection) return null;
    return (
      timelineBuildSelection.files.find(
        (file) => file.id === timelineBuildSelection.activeFileId,
      ) ||
      timelineBuildSelection.files[0] ||
      null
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

  const handleHeaderToolSelect = (toolId: HeaderToolId) => {
    if (toolId === "visual" || toolId === "cloud" || toolId === "security") {
      notifyKey("playground.preview.retry.inProgress");
      return;
    }

    const targetView =
      toolId === "code" ? "code" : toolId === "preview" ? "preview" : null;

    if (
      targetView &&
      desktopContentView === "code" &&
      targetView !== "code" &&
      hasDirtyVsBaseline()
    ) {
      window.dispatchEvent(
        new CustomEvent("n0:code-editor-unsaved-view-request", {
          detail: { view: targetView },
        }),
      );
      return;
    }

    setActiveHeaderTool(toolId);
    if (toolId === "preview") {
      setDesktopContentView("preview");
      return;
    }
    if (toolId === "code") {
      if (!isFilesystemEmpty) {
        setDesktopContentView("code");
      }
    }
  };

  const togglePinnedHeaderTool = (toolId: HeaderToolId) => {
    setPinnedHeaderTools((current) => {
      if (current.includes(toolId)) {
        return current.length === 1
          ? current
          : current.filter((id) => id !== toolId);
      }
      return HEADER_TOOLS.filter(
        (tool) => current.includes(tool.id) || tool.id === toolId,
      ).map((tool) => tool.id);
    });
  };

  const openPreviewInNewTab = () => {
    if (!previewOpenUrl) return;
    const normalizedLabel = previewPathLabel.trim();
    const hostOnly = normalizedLabel
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .trim();
    if (!hostOnly) return;
    window.open(`https://${hostOnly}`, "_blank", "noopener,noreferrer");
  };

  const dispatchCodeEditorCommand = (command: "undo" | "redo" | "save") => {
    window.dispatchEvent(
      new CustomEvent("n0:code-editor-command", {
        detail: { command },
      }),
    );
  };

  const handleUndo = () => {
    if (desktopContentView === "code") {
      dispatchCodeEditorCommand("undo");
      return;
    }
    if (latestVisualEditEntry) {
      resetVisualEditHistoryEntry(latestVisualEditEntry.id);
    }
  };

  const handleRedo = () => {
    if (desktopContentView === "code") {
      dispatchCodeEditorCommand("redo");
    }
  };

  const handleSaveFromHeader = () => {
    if (desktopContentView === "code") {
      dispatchCodeEditorCommand("save");
    }
  };

  // Keep "code" locked in navbar unless filesystem exists.
  // If persisted state lands on code without files, force preview.
  useEffect(() => {
    if (isFilesystemEmpty && desktopContentView === "code") {
      setDesktopContentView("preview");
    }
  }, [isFilesystemEmpty, desktopContentView, setDesktopContentView]);

  return (
    <header
      className="h-14 flex-shrink-0 px-4 grid grid-cols-[380px_1fr_auto] items-center gap-4 border]"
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
        {/* Logo -> opens project side drawer */}
        <button
          type="button"
          className="flex items-center flex-shrink-0 rounded-md p-1 transition-colors hover:bg-[var(--n0-bg-hover)]"
          aria-label="Open project navigation"
          aria-expanded={isProjectNavOpen}
          aria-controls="project-side-nav-panel"
          onClick={() => setIsProjectNavOpen((prev) => !prev)}
        >
          <Image
            src={assetPath("/assets/YottaLogo.svg")}
            width={40}
            height={26}
            alt="N0 Logo"
            className="h-6 w-auto"
          />
        </button>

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

        {/* Project dropdown -> recent projects list (mobile-style) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[var(--n0-text-primary)] transition-colors hover:bg-[var(--n0-bg-hover)]"
            >
              <span className="truncate block">{displayedProjectName}</span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={6}
            className="w-72 max-h-80 overflow-y-auto rounded-lg border border-[var(--n0-border-primary)] bg-white p-1.5 shadow-[0_12px_32px_rgba(32,46,60,0.14)]"
          >
            {recentWorkspaceProjects.length === 0 ? (
              <DropdownMenuItem
                disabled
                className="text-sm text-[var(--n0-text-secondary)] focus:bg-transparent"
              >
                {isLoadingWorkspaceProjects
                  ? "Loading projects…"
                  : "No recent projects yet."}
              </DropdownMenuItem>
            ) : (
              <>
                {recentWorkspaceProjects.map((workspaceProject) => {
                  const isActive = workspaceProject.id === project?.id;
                  const label =
                    workspaceProject.name?.trim() || workspaceProject.id;
                  return (
                    <DropdownMenuItem
                      key={workspaceProject.id}
                      onSelect={() =>
                        handleWorkspaceProjectSelect(
                          workspaceProject.id,
                          workspaceProject.chat_id,
                        )
                      }
                      className={cn(
                        "cursor-pointer rounded-md px-2 py-2 text-sm text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)] focus:bg-[var(--n0-bg-hover)]",
                        isActive && "bg-[var(--n0-bg-hover)] font-medium",
                      )}
                    >
                      <span className="flex w-full items-center gap-2">
                        <span className="flex-1 truncate">{label}</span>
                        {isActive ? (
                          <Check className="h-3.5 w-3.5 flex-shrink-0 text-[var(--n0-text-secondary)]" />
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
        </DropdownMenu>
        <MobileProjectDrawer
          open={isProjectNavOpen}
          mode="desktop"
          workspaceName={currentWorkspace?.name ?? null}
          workspaceInitial={workspaceInitial}
          workspaceAvatarUrl={currentWorkspace?.avatarUrl ?? null}
          showWorkspaceSwitcher={false}
          recentProjects={recentWorkspaceProjects}
          isLoadingRecentProjects={isLoadingWorkspaceProjects}
          currentProjectId={activeProjectId}
          currentProjectName={project?.name ?? null}
          onOpenChange={setIsProjectNavOpen}
          allowHomeNavigation
          onSettingsClick={onSettingsClick}
          onSelectRecentProject={(workspaceProject) =>
            handleWorkspaceProjectSelect(
              workspaceProject.id,
              workspaceProject.chat_id,
            )
          }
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

      {/* Center Section - View Toggle + context controls */}
      <div className="relative flex items-center gap-2 justify-start">
        {previewMode === "timelineBuild" ? (
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={closeTimelineBuildPreview}
              className="h-7 px-3 inline-flex items-center gap-1 rounded-full border border-[var(--n0-border-primary)]  text-sm font-medium text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to preview
            </button>
          </div>
        ) : (
          <>
            {visibleHeaderTools.length > 0 ? (
              <div
                data-header-view-tools="true"
                className="flex items-center h-9 ml-6 rounded-full p-1 gap-0.5 border border-[#D6E1EE] shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                style={{
                  background:
                    "var(--button-Glassbg-low-opacity, rgba(255, 255, 255, 0.60))",
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                }}
              >
                {visibleHeaderTools.map((tool) => {
                  const ToolIcon = tool.icon;
                  const isSelected = activeHeaderTool === tool.id;
                  const isDisabled = tool.id === "code" && isFilesystemEmpty;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleHeaderToolSelect(tool.id)}
                      disabled={isDisabled}
                      title={
                        isDisabled
                          ? "Restricted: No code files available"
                          : tool.label
                      }
                      aria-label={tool.label}
                      className={cn(
                        "flex items-center justify-center w-7 h-7 rounded-full transition-all relative",
                        isSelected
                          ? "bg-[#0E1C29] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(16,24,40,0.25)]"
                          : "text-[var(--n0-text-secondary)] hover:bg-white/60 hover:text-[var(--n0-text-primary)]",
                        isDisabled &&
                          "opacity-50 cursor-not-allowed hover:bg-transparent hover:text-[var(--n0-text-secondary)]",
                      )}
                    >
                      <ToolIcon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            ) : null}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="Add sections"
                  aria-label="Add sections"
                  className="flex items-center justify-center w-9 h-9 text-[var(--n0-text-primary)] transition-all"
                  style={{
                    background:
                      "var(--button-Glassbg-low-opacity, rgba(255, 255, 255, 0.60))",
                    backdropFilter: "blur(12px)",
                    WebkitBackdropFilter: "blur(12px)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                alignOffset={-8}
                sideOffset={-28}
                className="w-[236px] rounded-[12px] border border-[#E8E9EA] bg-white p-1.5 shadow-[0_10px_18px_-2px_rgba(16,25,40,0.07)]"
              >
                <div className="space-y-1">
                  {HEADER_TOOLS?.map((tool) => {
                    const ToolIcon = tool.icon;
                    const isPinned = pinnedHeaderTools.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          togglePinnedHeaderTool(tool.id);
                        }}
                        className="flex h-9 w-full items-center justify-between rounded-[8px] px-2.5 text-left text-[#192028] transition-colors hover:bg-[var(--n0-bg-hover)]"
                      >
                        <span className="flex items-center gap-2 text-[13px] font-normal leading-5">
                          <ToolIcon className="h-4 w-4 stroke-[1.9]" />
                          {tool.label}
                        </span>
                        <Pin
                          className={cn(
                            "h-4 w-4 stroke-[1.9]",
                            isPinned
                              ? "fill-[#192028] text-[#192028]"
                              : "rotate-45 text-[#192028]",
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {showPreviewControls ? (
              <div className="ml-10 flex items-center gap-2">
                <div
                  className="flex h-9 items-center gap-1 rounded-[28px] border px-2"
                  style={{
                    background:
                      "linear-gradient(90deg, rgba(240, 240, 255, 0.60) 0%, rgba(242, 242, 250, 0.36) 100%)",
                    boxShadow:
                      "inset 0 4px 4px 0 #FFF, 0 4.879px 29.276px 0 rgba(255, 255, 255, 0.24)",
                  }}
                >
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
                    <DropdownMenuContent
                      align="start"
                      sideOffset={6}
                      className="w-24"
                    >
                      <DropdownMenuItem>
                        <span>Home</span>
                      </DropdownMenuItem>
                      {/* <DropdownMenuItem>
                        <span>Dashboard</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <span>Settings</span>
                      </DropdownMenuItem> */}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Vertical Separator */}
                  <div className="h-5 w-px bg-[#E3ECF5]" />

                  {/* Refresh Button */}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!webContainerFallbackEnabled) {
                        console.info(
                          "[DesktopPlaygroundHeader] WebContainer fallback disabled; rebuild is unavailable",
                        );
                        return;
                      }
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

                      console.log(
                        "[DesktopPlaygroundHeader] Rebuilding preview...",
                      );
                      // Force rebuild by passing retryCount > 0 to bypass the "already ready" check
                      await buildPreview(snapshot, 1);
                    }}
                    disabled={
                      !webContainerFallbackEnabled ||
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
                        !webContainerFallbackEnabled ||
                        !filesystem
                        ? "text-[var(--n0-text-muted)] cursor-not-allowed opacity-50"
                        : "text-[var(--n0-text-secondary)] hover:bg-white/50 hover:text-[var(--n0-text-primary)]",
                    )}
                    title={
                      !webContainerFallbackEnabled
                        ? "WebContainer fallback is disabled"
                        : !filesystem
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
                    <span className="truncate">{previewPathLabel}</span>
                    <button
                      type="button"
                      onClick={openPreviewInNewTab}
                      className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-[var(--n0-text-secondary)] transition-colors hover:text-[var(--n0-text-primary)]"
                      aria-label="Open preview in new tab"
                      title="Open preview in new tab"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Device view chip — mirrors header view tools visual style */}
                <div
                  role="group"
                  aria-label="Device preview size"
                  className="flex h-9 items-center gap-0.5 rounded-full border border-[#D6E1EE] px-1 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                  style={DEVICE_CHIP_GLASS_STYLE}
                >
                  {DEVICE_VIEW_CHIP_OPTIONS.map(({ id, label, icon: Icon }) => {
                    const isSelected = deviceView === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDeviceView(id)}
                        aria-label={`${label} view`}
                        aria-pressed={isSelected}
                        title={label}
                        className={cn(
                          "relative flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200",
                          isSelected
                            ? "bg-[#0E1C29] text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(16,24,40,0.25)]"
                            : "text-[var(--n0-text-secondary)] hover:bg-white/45 hover:text-[var(--n0-text-primary)]",
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : showCloudLabel || showSecurityLabel ? (
              <div className="absolute left-[56%] -translate-x-1/2 text-sm font-semibold text-[var(--n0-text-primary)]">
                {showCloudLabel ? "Cloud Management" : "Security"}
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Right Section */}
      {previewMode === "timelineBuild" ? (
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
            className="h-7 w-9 inline-flex items-center justify-center    rounded-2xl border border-[var(--n0-border-primary)] text-[var(--n0-text-primary)]"
            title={
              areAllTimelineFilesExpanded ? "Hide all files" : "Show all files"
            }
            aria-label={
              areAllTimelineFilesExpanded ? "Hide all files" : "Show all files"
            }
          >
            {/* {areAllTimelineFilesExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronsUpDown  className="w-4 h-4" />
                )} */}
            <ChevronsUpDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const filePath =
                activeTimelineBuildFile?.resolvedPath ||
                activeTimelineBuildFile?.path;
              if (!filePath) return;
              // closeTimelineBuildPreview();
              // openOnlyFile(filePath);
              // setDesktopContentView("code");
              // setMobileView("code");
            }}
            className="h-7 px-3 inline-flex items-center gap-1 text-sm rounded-2xl border border-[var(--n0-border-primary)] transition-colors"
          >
            <Code2 className="w-4 h-4" />
            Code Diff.
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 justify-self-end">
          {showRevisionActions ? (
            <>
              <button
                type="button"
                data-unsaved-ignore="true"
                onClick={handleUndo}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[var(--n0-text-primary)] shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors hover:bg-[var(--n0-bg-hover)]"
                aria-label="Undo"
                title="Undo"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-unsaved-ignore="true"
                onClick={handleRedo}
                disabled={desktopContentView !== "code"}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full bg-white text-[var(--n0-text-primary)] shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors hover:bg-[var(--n0-bg-hover)]",
                  desktopContentView !== "code" &&
                    "cursor-not-allowed opacity-50 hover:bg-white",
                )}
                aria-label="Redo"
                title={
                  desktopContentView === "code"
                    ? "Redo"
                    : "Redo is not available for visual edits yet"
                }
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-unsaved-ignore="true"
                onClick={handleSaveFromHeader}
                disabled={desktopContentView !== "code"}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors",
                  desktopContentView === "code"
                    ? "bg-white text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                    : "cursor-not-allowed bg-white text-[var(--n0-text-muted)] opacity-50",
                )}
                aria-label="Save changes"
                title={
                  desktopContentView === "code"
                    ? "Save changes"
                    : "Save visual edits from the visual editor panel"
                }
              >
                <Save className="h-4 w-4" />
                Save
              </button>
            </>
          ) : (
            <>
              <DesktopShareProject />

              <DesktopGitIntegration onConnect={onConnectGithub} />

              {/* Publish Button */}
              <Button
                variant="primary"
                size="lg"
                className="h-8 px-4"
                onClick={onPublishClick}
                disabled={!hasDeployedUrl}
                title={
                  hasDeployedUrl
                    ? "Publish"
                    : "Publish is enabled once a deployed URL is available"
                }
              >
                Publish
              </Button>

              {/* Static (non-interactive) profile avatar.
               * Clicking should do nothing while the user is inside the project
               * route — no ProfileDropdown, no ProfileDrawer. Rendered as a plain
               * div so there's no button semantics or hover affordance. */}
              {/* <div
              aria-label={userProfile?.name ?? "Profile"}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#435260] text-sm font-medium text-white select-none"
            >
              {userProfile?.initials || "U"}
            </div> */}
            </>
          )}
        </div>
      )}
    </header>
  );
}
