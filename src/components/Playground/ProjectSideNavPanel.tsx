"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  ChevronRight,
  ChevronsUpDown,
  FileText,
  Folder,
  Globe,
  Home,
  LayoutGrid,
  MessageSquare,
  Plus,
  PlusCircle,
  Settings,
  Star,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { assetPath } from "@/lib/assetPath";

type SidebarProject = {
  id: string;
  name: string | null;
  created_at: string;
};

interface ProjectSideNavPanelProps {
  open: boolean;
  workspaceName?: string | null;
  workspaceInitial: string;
  recentProjects: SidebarProject[];
  isLoadingProjects: boolean;
  activeProjectId?: string;
  onOpenChange: (open: boolean) => void;
  onSelectProject: (projectId: string) => void;
  onGoHome: () => void;
  onOpenProjectKnowledge: () => void;
}

export function ProjectSideNavPanel({
  open,
  workspaceName,
  workspaceInitial,
  recentProjects,
  isLoadingProjects,
  activeProjectId,
  onOpenChange,
  onSelectProject,
  onGoHome,
  onOpenProjectKnowledge,
}: ProjectSideNavPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    };

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      onOpenChange(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onOpenChange]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[2147483646] transition-opacity duration-200",
        open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      )}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-black/10" />

      <aside
        id="project-side-nav-panel"
        ref={panelRef}
        className={cn(
          "fixed left-0 top-0 z-[2147483647] h-screen w-[260px] border-r border-[#D6DEE8] bg-white shadow-[0_18px_45px_rgba(16,24,40,0.16)]",
          "transition-all duration-300 ease-out",
          open ? "translate-y-0 opacity-100" : "-translate-y-5 opacity-0"
        )}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[#E7EDF5] px-3 py-2.5">
            <Image
              src={assetPath("/assets/YottaLogo.svg")}
              width={32}
              height={20}
              alt="N0"
              className="h-5 w-auto"
            />
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D4DCE8] [&::-webkit-scrollbar-track]:bg-transparent">
            <div className="mb-1 px-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6A6E72]">
                {(workspaceName
                  ? `${workspaceName} - Projects`
                  : "Workspace - Projects"
                ).toUpperCase()}
              </p>
            </div>
            <nav className="space-y-1">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[#192028] transition-colors hover:bg-[#F4F7FB]"
                onClick={onGoHome}
              >
                <Home className="h-4 w-4 text-[#6A6E72]" />
                <span>Home</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[#192028] transition-colors hover:bg-[#F4F7FB]"
              >
                <PlusCircle className="h-4 w-4 text-[#6A6E72]" />
                <span>New Task</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[#192028] transition-colors hover:bg-[#F4F7FB]"
              >
                <Globe className="h-4 w-4 text-[#6A6E72]" />
                <span>Market Place</span>
              </button>
            </nav>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between px-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#6A6E72]">
                <span>Projects</span>
                <Plus className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-[#192028] transition-colors hover:bg-[#F4F7FB]"
                >
                  <LayoutGrid className="h-4 w-4 text-[#6A6E72]" />
                  <span>All Projects</span>
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-[#192028] transition-colors hover:bg-[#F4F7FB]"
                >
                  <Star className="h-4 w-4 text-[#6A6E72]" />
                  <span>Favourites</span>
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-[#192028] transition-colors hover:bg-[#F4F7FB]"
                >
                  <User className="h-4 w-4 text-[#6A6E72]" />
                  <span>Created by Me</span>
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-[#192028] transition-colors hover:bg-[#F4F7FB]"
                >
                  <Users className="h-4 w-4 text-[#6A6E72]" />
                  <span>Shared with Me</span>
                </button>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between px-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#6A6E72]">
                <span>Recents</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-1">
                {recentProjects.length === 0 ? (
                  <div className="px-2.5 py-2 text-xs text-[#7F858B]">
                    {isLoadingProjects ? "Loading projects..." : "No recent projects"}
                  </div>
                ) : (
                  recentProjects.map((workspaceProject) => {
                    const isActive = workspaceProject.id === activeProjectId;
                    const label =
                      workspaceProject.name?.trim() || "Untitled project";
                    return (
                      <button
                        key={workspaceProject.id}
                        type="button"
                        onClick={() => onSelectProject(workspaceProject.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-[#192028] transition-colors hover:bg-[#F4F7FB]",
                          isActive && "bg-[#EEF3FA] font-medium"
                        )}
                      >
                        <FileText className="h-4 w-4 text-[#6A6E72]" />
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {isActive ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A6E72]">
                            Current
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-[#E7EDF5] px-2.5 py-2">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg border border-[#E1E8F0] bg-white px-2 py-1.5 text-left hover:bg-[#F8FAFC]"
            >
              <div className="flex h-5 w-5 items-center justify-center rounded bg-[#F59E0B] text-[11px] font-semibold text-white">
                {workspaceInitial}
              </div>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#192028]">
                {workspaceName ?? "Workspace"}
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 text-[#6A6E72]" />
            </button>

            <div className="mt-2 flex items-center justify-between px-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6A6E72] transition-colors hover:bg-[#F4F7FB] hover:text-[#192028]"
                  aria-label="Open project knowledge settings"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenProjectKnowledge();
                  }}
                >
                  <Settings className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6A6E72] transition-colors hover:bg-[#F4F7FB] hover:text-[#192028]"
                  aria-label="Workspace messages"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6A6E72] transition-colors hover:bg-[#F4F7FB] hover:text-[#192028]"
                  aria-label="Workspace files"
                >
                  <Folder className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6A6E72] transition-colors hover:bg-[#F4F7FB] hover:text-[#192028]"
                aria-label="Workspace projects"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>,
    document.body
  );
}
