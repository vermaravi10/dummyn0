"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Menu, Rocket } from "lucide-react";
import { Project } from "./types";
import { MobileGitIntegration } from "./GitIntegrationUI";
import { MobileProjectDrawer } from "./MobileProjectDrawer";
import { MobileShareProject } from "./ShareProjectUI";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useProjectStore } from "@/stores/project.store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

interface MobilePlaygroundHeaderProps {
  project: Project;
  onConfigureGithub?: () => void;
  onSyncEnabledGithub?: () => void;
  onSettingsClick?: () => void;

  onPublishClick?: () => void;
  onSignOut?: () => void | Promise<void>;
}

export function MobilePlaygroundHeader({
  project,
  onConfigureGithub,
  onSyncEnabledGithub,
  onSettingsClick,
  onPublishClick,
}: MobilePlaygroundHeaderProps) {
  // Burger drawer open state. Kept local to the header so nothing else
  // re-renders when it toggles. Closes automatically after navigation from
  // within the drawer (see MobileProjectDrawer).
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const generatedProjectId = usePlaygroundStore((state) => state.projectId);
  const previewOpenUrl = usePreviewStore(
    (state) => state.rawPreviewUrl || state.previewUrl,
  );
  const hasDeployedUrl = Boolean(previewOpenUrl);
  const isEphemeralSeedProject = (id?: string | null) =>
    typeof id === "string" && id.startsWith("prj_");

  // Workspace + sibling projects powering the project dropdown. Kept in sync
  // with DesktopPlaygroundHeader so mobile users see the same list/styling.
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

  const [workspaceProjects, setWorkspaceProjects] = useState<
    { id: string; name: string | null; created_at: string; chat_id: string | null }[]
  >([]);
  const [isLoadingWorkspaceProjects, setIsLoadingWorkspaceProjects] =
    useState(false);
  const projectSelectionSeqRef = useRef(0);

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

  const handleWorkspaceProjectSelect = async (
    projectId: string,
    chatId?: string | null,
  ) => {
    if (!projectId || projectId === activeProjectId) return;
    const selectionSeq = ++projectSelectionSeqRef.current;
    let resolvedChatId = chatId ?? null;
    if (!resolvedChatId) {
      try {
        const chatIdResult = await api.projects.getProjectChatId(projectId);
        if (selectionSeq !== projectSelectionSeqRef.current) return;
        if (chatIdResult.ok && chatIdResult.data) {
          resolvedChatId = chatIdResult.data;
        }
      } catch {
        if (selectionSeq !== projectSelectionSeqRef.current) return;
        resolvedChatId = null;
      }
    }
    if (selectionSeq !== projectSelectionSeqRef.current) return;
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

  const activeProjectId = useMemo(() => {
    if (generatedProjectId && !isEphemeralSeedProject(generatedProjectId)) {
      return generatedProjectId;
    }
    return project?.id ?? "";
  }, [generatedProjectId, project?.id]);

  // Guarantee the currently-open project shows up even when the list hasn't
  // loaded yet or the backend hasn't persisted it to the workspace listing.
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

  // Resolve the human-readable project name. `project.name` may be a synthetic
  // "Project <id>" string from the URL-only fallback, so prefer the real name
  // from the workspace list, then fall back to the raw id — never an id-shaped
  // placeholder.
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

  return (
    <header className="playground-mobile-header h-14 flex-shrink-0 border-b border-[var(--n0-border-primary)] px-4 flex items-center justify-between">
      <div
        className="playground-mobile-header__progressive-blur"
        aria-hidden="true"
      >
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="gradient-overlay" />
      </div>

      {/* Left - Burger icon opens the mobile project drawer. */}
      <button
        type="button"
        onClick={() => setIsDrawerOpen(true)}
        aria-label="Open menu"
        aria-expanded={isDrawerOpen}
        className="relative z-[1] flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--n0-text-primary)] transition-colors hover:bg-[var(--n0-bg-hover)]"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Center - Project Name */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="relative z-[1] flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-sm font-medium text-[var(--n0-text-primary)] max-w-[240px]"
          >
            <span className="truncate" title={displayedProjectName}>
              {displayedProjectName}
            </span>
            <ChevronDown className="w-4 h-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="center"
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
      </DropdownMenu>

      {/* Right - Actions */}
      <div className="relative z-[1] flex items-center gap-2">
        <MobileShareProject />
        {/* <button
          type="button"
          className="w-8 h-8 flex items-center justify-center text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)] transition-colors"
        >
          <Share2 className="w-5 h-5" />
        </button> */}
        <button
          type="button"
          onClick={onPublishClick}
          disabled={!hasDeployedUrl}
          title={
            hasDeployedUrl
              ? "Open publish flow"
              : "Publish is enabled once a deployed URL is available"
          }
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-white bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)]",
            !hasDeployedUrl && "opacity-50 cursor-not-allowed",
          )}
          aria-label="Open publish flow"
        >
          <Rocket className="w-4 h-4" />
        </button>
        <MobileGitIntegration
          onConfigure={onConfigureGithub}
          onSyncEnabled={onSyncEnabledGithub}
        />
      </div>

      <MobileProjectDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        currentProjectId={activeProjectId}
        currentProjectName={project?.name ?? null}
        showWorkspaceSwitcher={false}
        onSettingsClick={onSettingsClick}
        recentProjects={displayedWorkspaceProjects}
        isLoadingRecentProjects={isLoadingWorkspaceProjects}
        onSelectRecentProject={(workspaceProject) =>
          handleWorkspaceProjectSelect(
            workspaceProject.id,
            workspaceProject.chat_id,
          )
        }
      />
    </header>
  );
}
