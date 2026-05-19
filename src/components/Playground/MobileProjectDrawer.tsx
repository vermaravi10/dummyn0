"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Book,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Check,
  Download,
  FileText,
  Globe,
  HelpCircle,
  Home,
  LayoutGrid,
  Plus,
  Settings,
  Star,
  User,
  Users,
  X,
} from "lucide-react";

import { api } from "@/lib/api";
import { assetPath } from "@/lib/assetPath";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspace.store";

interface MobileProjectDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Optional id of the project the user is currently viewing. When the user
   * lands on the drawer from `/project/[id]`, this lets us highlight the
   * active entry in the "Recents" list.
   */
  currentProjectId?: string;
  currentProjectName?: string | null;
  onSettingsClick?: () => void;
  mode?: "mobile" | "desktop";
  recentProjects?: WorkspaceProject[];
  isLoadingRecentProjects?: boolean;
  onSelectRecentProject?: (project: WorkspaceProject) => void;
  workspaceName?: string | null;
  workspaceInitial?: string;
  workspaceAvatarUrl?: string | null;
  showWorkspaceSwitcher?: boolean;
  allowHomeNavigation?: boolean;
  onGoHome?: () => void;
}

type WorkspaceProject = {
  id: string;
  name: string | null;
  created_at: string;
  chat_id: string | null;
};

// Only the items with a defined `href` are actionable; the rest are rendered
// as visible-but-disabled placeholders so the nav preserves its visual
// hierarchy without misleading the user into a route that doesn't exist yet.
const PRIMARY_ITEMS: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
}> = [
  { id: "home", label: "Home", icon: Home, href: "/" },
  { id: "new-task", label: "New Task", icon: Plus, href: "/" },
  { id: "marketplace", label: "Market Place", icon: Globe },
];

const PROJECT_FILTERS: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
}> = [
  { id: "all", label: "All Projects", icon: LayoutGrid, href: "/" },
  { id: "favourites", label: "Favourites", icon: Star },
  { id: "created", label: "Created by Me", icon: User },
  { id: "shared", label: "Shared with Me", icon: Users },
];

export function MobileProjectDrawer({
  open,
  onOpenChange,
  currentProjectId,
  currentProjectName,
  onSettingsClick,
  mode = "mobile",
  recentProjects,
  isLoadingRecentProjects,
  onSelectRecentProject,
  workspaceName,
  workspaceInitial,
  workspaceAvatarUrl,
  showWorkspaceSwitcher = mode === "mobile",
  allowHomeNavigation = mode === "mobile",
  onGoHome,
}: MobileProjectDrawerProps) {
  const router = useRouter();

  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const workspaceHasHydrated = useWorkspaceStore((state) => state.hasHydrated);
  const setCurrentWorkspaceId = useWorkspaceStore(
    (state) => state.setCurrentWorkspaceId,
  );

  const currentWorkspace = useMemo(
    () =>
      workspaces.find((workspace) => workspace.id === currentWorkspaceId) ??
      null,
    [workspaces, currentWorkspaceId],
  );

  const [projects, setProjects] = useState<WorkspaceProject[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [recentsExpanded, setRecentsExpanded] = useState(true);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [workspaceSwitcherOpen, setWorkspaceSwitcherOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch recent projects whenever the drawer is open or the workspace
  // changes. We skip the fetch entirely while the drawer is closed so we
  // don't hit the API on every project render.
  useEffect(() => {
    if (recentProjects) return;
    if (!open) return;
    if (!workspaceHasHydrated) return;
    if (!currentWorkspaceId) {
      setProjects([]);
      return;
    }
    let isActive = true;
    const load = async () => {
      setIsLoadingProjects(true);
      try {
        const result =
          await api.projectHistory.getUserProjects(currentWorkspaceId);
        if (!isActive) return;
        if (result.ok) {
          setProjects(result.data);
        } else {
          setProjects([]);
        }
      } catch {
        if (isActive) setProjects([]);
      } finally {
        if (isActive) setIsLoadingProjects(false);
      }
    };
    load();
    return () => {
      isActive = false;
    };
  }, [open, workspaceHasHydrated, currentWorkspaceId, recentProjects]);

  // Body scroll lock while open (mobile navigation drawer pattern).
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Esc to close.
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onOpenChange]);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  const handleNavigate = useCallback(
    (href: string) => {
      close();
      if (href === "/") {
        onGoHome?.();
        router.replace(href);
        return;
      }
      router.push(href);
    },
    [close, onGoHome, router],
  );

  const handleWorkspaceSelect = useCallback(
    (workspaceId: string) => {
      setWorkspaceSwitcherOpen(false);
      if (!workspaceId || workspaceId === currentWorkspaceId) return;
      setCurrentWorkspaceId(workspaceId);
      close();
      router.replace("/");
    },
    [close, currentWorkspaceId, router, setCurrentWorkspaceId],
  );

  const resolvedWorkspaceName = workspaceName ?? currentWorkspace?.name ?? null;
  const resolvedWorkspaceAvatarUrl =
    workspaceAvatarUrl ?? currentWorkspace?.avatarUrl ?? null;
  const resolvedWorkspaceInitial = useMemo(() => {
    if (workspaceInitial && workspaceInitial.trim().length > 0) {
      return workspaceInitial.trim().charAt(0).toUpperCase();
    }
    const source = resolvedWorkspaceName?.trim();
    if (!source) return "W";
    return source.charAt(0).toUpperCase();
  }, [workspaceInitial, resolvedWorkspaceName]);

  const resolvedProjects = recentProjects ?? projects;
  const resolvedLoading = isLoadingRecentProjects ?? isLoadingProjects;
  const displayedProjects = useMemo(() => {
    const list = [...resolvedProjects];
    if (
      currentProjectId &&
      !list.some((entry) => entry.id === currentProjectId)
    ) {
      list.unshift({
        id: currentProjectId,
        name: currentProjectName ?? null,
        created_at: new Date().toISOString(),
        chat_id: null,
      });
    }
    return list;
  }, [resolvedProjects, currentProjectId, currentProjectName]);

  if (!mounted) return null;

  const drawerContent = (
    <div
      className={cn(
        "fixed inset-0",
        mode === "mobile" ? "z-[60]" : "z-[2147483646]",
        mode === "mobile" ? "md:hidden" : "",
        open ? "pointer-events-auto" : "pointer-events-none",
      )}
      aria-hidden={!open}
    >
      {/* Overlay */}
      <button
        type="button"
        aria-label="Close menu"
        onClick={close}
        className={cn(
          mode === "mobile" ? "absolute inset-0 bg-black/40" : "absolute inset-0 bg-black/10",
          "transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0",
        )}
        tabIndex={open ? 0 : -1}
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Project navigation"
        className={cn(
          "absolute left-0 top-0 bg-white flex flex-col",
          mode === "mobile"
            ? "h-full w-[82%] max-w-[340px] shadow-[0_16px_40px_rgba(32,46,60,0.18)] transform transition-transform duration-250 ease-out"
            : "h-screen w-[260px] border-r border-[#D6DEE8] shadow-[0_18px_45px_rgba(16,24,40,0.16)] transition-all duration-300 ease-out",
          open
            ? mode === "mobile"
              ? "translate-x-0"
              : "translate-y-0 opacity-100"
            : mode === "mobile"
              ? "-translate-x-full"
              : "-translate-y-5 opacity-0",
        )}
      >
        {/* Header: Logo + close */}
        <div
          className={cn(
            "flex items-center justify-between",
            mode === "mobile"
              ? "px-4 pt-4 pb-3"
              : "border-b border-[#E7EDF5] px-3 py-2.5",
          )}
        >
          <Link
            href="/"
            onClick={close}
            replace
            className="flex items-center"
            aria-label="Go to home"
          >
            <Image
              src={assetPath("/assets/YottaLogo.svg")}
              alt="N0"
              width={40}
              height={26}
              className="h-6 w-auto"
              loading="eager"
            />
          </Link>
          {mode === "mobile" ? (
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Scrollable body */}
        <div
          className={cn(
            "flex-1 overflow-y-auto",
            mode === "mobile"
              ? "px-2 pb-3"
              : "px-2 py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D4DCE8] [&::-webkit-scrollbar-track]:bg-transparent",
          )}
        >
          {/* Primary navigation.
           * Items without an `href` render with the same styling as the
           * routable ones but have no click handler, so they look present
           * without navigating anywhere until they're wired up. */}
          <nav className="flex flex-col gap-0.5 px-2">
            {PRIMARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === "home";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={
                    allowHomeNavigation && item.href
                      ? () => handleNavigate(item.href!)
                      : undefined
                  }
                  className={cn(
                    "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-[var(--n0-text-primary)] transition-colors",
                    isActive
                      ? "bg-[#F2F5FB] font-medium"
                      : "hover:bg-[var(--n0-bg-hover)]",
                  )}
                >
                  <Icon className="h-4 w-4 text-[var(--n0-text-primary)]" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Projects filters */}
          <div className="mt-5 px-2">
            <div className="flex items-center justify-between px-3">
              <button
                type="button"
                onClick={() => setProjectsExpanded((v) => !v)}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--n0-text-secondary)]"
              >
                Projects
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    projectsExpanded ? "rotate-0" : "-rotate-90",
                  )}
                />
              </button>
              <button
                type="button"
                aria-label="New project"
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {projectsExpanded && (
              <nav className="mt-1 flex flex-col gap-0.5">
                {PROJECT_FILTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={
                        allowHomeNavigation && item.href
                          ? () => handleNavigate(item.href!)
                          : undefined
                      }
                      className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-[var(--n0-text-primary)] transition-colors hover:bg-[var(--n0-bg-hover)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--n0-text-primary)]" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Recents */}
          <div className="mt-5 px-2">
            <button
              type="button"
              onClick={() => setRecentsExpanded((v) => !v)}
              className="flex items-center gap-1.5 px-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--n0-text-secondary)]"
            >
              Recents
              <ChevronRight
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  recentsExpanded ? "rotate-90" : "rotate-0",
                )}
              />
            </button>

            {recentsExpanded && (
              <div className="mt-1 flex flex-col gap-0.5">
                {!workspaceHasHydrated || resolvedLoading ? (
                  <div className="px-3 py-2 text-xs text-[var(--n0-text-secondary)]">
                    Loading projects…
                  </div>
                ) : displayedProjects.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-[var(--n0-text-secondary)]">
                    No recent projects yet.
                  </div>
                ) : (
                  displayedProjects.map((project) => {
                    const isActive = project.id === currentProjectId;
                    const label = project.name?.trim() || "Untitled project";
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => {
                          if (isActive) return;
                          if (onSelectRecentProject) {
                            close();
                            onSelectRecentProject(project);
                            return;
                          }
                          close();
                          const query = project.chat_id
                            ? `?chat_id=${encodeURIComponent(project.chat_id)}`
                            : "";
                          const targetPath = `/project/${project.id}${query}`;
                          if (typeof window !== "undefined") {
                            window.location.assign(targetPath);
                            return;
                          }
                          router.push(targetPath);
                        }}
                        className={cn(
                          "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-[var(--n0-text-primary)] transition-colors",
                          isActive
                            ? "bg-[#F2F5FB] font-medium"
                            : "hover:bg-[var(--n0-bg-hover)]",
                        )}
                        title={label}
                      >
                        <FileText className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                        <span className="flex-1 truncate text-left">
                          {label}
                        </span>
                        {isActive ? (
                          <Check className="h-3.5 w-3.5 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Workspace switcher + footer actions.
         * Shares the same white surface as the drawer body (no top divider)
         * so the footer reads as part of the same sheet. */}
        <div className="bg-white px-3 py-3">
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                showWorkspaceSwitcher && setWorkspaceSwitcherOpen((v) => !v)
              }
              className="flex w-full items-center gap-3 rounded-lg border border-[var(--n0-border-primary)] bg-white px-3 py-2 text-sm text-[var(--n0-text-primary)] shadow-[0_1px_2px_rgba(32,46,60,0.04)] hover:bg-[var(--n0-bg-hover)]"
              aria-haspopup="listbox"
              aria-expanded={showWorkspaceSwitcher ? workspaceSwitcherOpen : false}
            >
              {resolvedWorkspaceAvatarUrl ? (
                <img
                  src={resolvedWorkspaceAvatarUrl}
                  alt={`${resolvedWorkspaceName ?? "Workspace"} avatar`}
                  className="h-7 w-7 flex-shrink-0 rounded-md object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-[#F28C20] text-xs font-semibold text-white">
                  {resolvedWorkspaceInitial}
                </div>
              )}
              <span className="flex-1 truncate text-left">
                {resolvedWorkspaceName || "Select workspace"}
              </span>
              {showWorkspaceSwitcher ? (
                <ChevronsUpDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
              ) : null}
            </button>

            {showWorkspaceSwitcher && workspaceSwitcherOpen && workspaces.length > 0 && (
              <div
                role="listbox"
                className="absolute bottom-[calc(100%+6px)] left-0 right-0 max-h-56 overflow-y-auto rounded-lg border border-[var(--n0-border-primary)] bg-white p-1 shadow-[0_12px_32px_rgba(32,46,60,0.14)]"
              >
                {workspaces.map((workspace) => {
                  const isActive = workspace.id === currentWorkspaceId;
                  const label = workspace.name?.trim() || "Untitled workspace";
                  return (
                    <button
                      key={workspace.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleWorkspaceSelect(workspace.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                        isActive && "bg-[var(--n0-bg-hover)] font-medium",
                      )}
                    >
                      <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-[#F2F7FF] text-xs font-medium text-[var(--n0-text-subtle)]">
                        {label.charAt(0).toUpperCase()}
                      </div>
                      <span className="flex-1 truncate text-left">{label}</span>
                      {isActive ? (
                        <Check className="h-3.5 w-3.5 text-[var(--n0-text-secondary)]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <FooterIconButton
                ariaLabel="Settings"
                icon={Settings}
                onClick={() => {
                  close();
                  onSettingsClick?.();
                }}
              />
              <FooterIconButton ariaLabel="Help" icon={HelpCircle} />
              <FooterIconButton ariaLabel="Downloads" icon={Download} />
            </div>
            <FooterIconButton ariaLabel="Documentation" icon={Book} />
          </div>
        </div>
      </aside>
    </div>
  );

  return createPortal(drawerContent, document.body);
}

function FooterIconButton({
  icon: Icon,
  ariaLabel,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  ariaLabel: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)]"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
