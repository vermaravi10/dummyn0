"use client";

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { SettingsMenuItemId, settingsSidebarConfig } from "./menu-config";
import { WorkspaceDetails } from "@/components/Workspace/WorkspaceDetails";
import { Workspace } from "@/components/Workspace/types";
import { mergeWorkspaceDetails, toWorkspaceUiModel } from "@/components/Workspace/workspace-utils";
import { Separator } from "@/components/ui/separator";
import { useState, useEffect, useRef, useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { SettingsContent } from "./SettingsContent";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useUserStore } from "@/stores/user.store";
import { useProjectStore } from "@/stores/project.store";
import { api } from "@/lib/api";
import { notify, notifyKey } from "@/lib/notify";
import { appErrorMessage } from "@/lib/errors/app-error";
import type { WorkspaceSummary } from "@/lib/api/workspaces";

type DrawerView = "menu" | "workspace-details" | "people";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBackToProfile?: () => void;
  closeProfileDrawer?: () => void;
  initialSelectedItemId?: SettingsMenuItemId;
  allowProjectKnowledge?: boolean;
  hasProjectContext?: boolean;
  workspaceListMode?: "all" | "selected-only";
}

const formatWorkspaceLabel = (name?: string) => {
  const raw = (name ?? "").trim();
  if (!raw) return "";
  const possessiveWorkspaceMatch = raw.match(/^(.+?)'s Workspace$/i);
  if (possessiveWorkspaceMatch?.[1]) {
    const firstName = possessiveWorkspaceMatch[1].trim().split(/\s+/)[0];
    return firstName ? `${firstName}'s Workspace` : raw;
  }
  return raw;
};

export function SettingsDrawer({
  open,
  onOpenChange,
  onBackToProfile,
  closeProfileDrawer,
  initialSelectedItemId,
  allowProjectKnowledge = false,
  hasProjectContext = true,
   workspaceListMode = "all",

}: SettingsDrawerProps) {
  const pathname = usePathname();
  type NavDirection = "forward" | "back";
  const [currentView, setCurrentView] = useState<DrawerView>(
    initialSelectedItemId ? "people" : "menu"
  );
  const [selectedItemId, setSelectedItemId] = useState<
    SettingsMenuItemId | undefined
  >(initialSelectedItemId);
  const [selectedWorkspace, setSelectedWorkspace] = useState<
    Workspace | undefined
  >();
  const [isMobile, setIsMobile] = useState(false);
  const [failedWorkspaceAvatars, setFailedWorkspaceAvatars] = useState<
    Record<string, string>
  >({});
  const [isScrollActive, setIsScrollActive] = useState(false);
  const [navDirection, setNavDirection] = useState<NavDirection>("forward");
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInitializedOpenRef = useRef(false);
  const {
    workspaces,
    currentWorkspaceId,
    setWorkspaces,
    setCurrentWorkspaceId,
  } = useWorkspaceStore();
  const clearCurrentProjectId = useProjectStore(
    (state) => state.clearCurrentProjectId,
  );
  const userId = useUserStore((state) => state.userId);
  const workspaceList = useMemo(
    () => workspaces.map((workspace, index) => toWorkspaceUiModel(workspace, index, userId)),
    [workspaces, userId]
  );
  const isProjectRoute = pathname?.startsWith("/project/");
  const effectiveWorkspaceListMode =
    isProjectRoute ? "selected-only" : workspaceListMode;
  const selectedWorkspaceId = selectedWorkspace?.id ?? currentWorkspaceId ?? null;
  const visibleWorkspaceList =
    effectiveWorkspaceListMode === "selected-only"
      ? workspaceList?.filter((workspace) => workspace.id === selectedWorkspaceId) ?? []
      : workspaceList ?? [];
  const latestWorkspaceRequestIdRef = useRef(0);
  const router = useRouter();
  const mapLatestWorkspaces = (
    mapper: (entry: WorkspaceSummary) => WorkspaceSummary
  ) => {
    const latest = useWorkspaceStore.getState().workspaces;
    setWorkspaces(latest.map(mapper));
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      hasInitializedOpenRef.current = false;
      return;
    }
    if (hasInitializedOpenRef.current) return;
    hasInitializedOpenRef.current = true;

    if (initialSelectedItemId) {
      const nextSelection =
        !allowProjectKnowledge && initialSelectedItemId === "project-knowledge"
          ? "workspace-knowledge"
          : initialSelectedItemId;
      setSelectedItemId((prev) => (prev === nextSelection ? prev : nextSelection));
      setSelectedWorkspace((prev) => (prev === undefined ? prev : undefined));
      setCurrentView((prev) => (prev === "people" ? prev : "people"));
      return;
    }

    setSelectedItemId((prev) => (prev === undefined ? prev : undefined));
    setSelectedWorkspace((prev) => (prev === undefined ? prev : undefined));
    setCurrentView((prev) => (prev === "menu" ? prev : "menu"));
  }, [
    allowProjectKnowledge,
    currentWorkspaceId,
    initialSelectedItemId,
    open,
    workspaceList,
  ]);

  const handleItemClick = (itemId: SettingsMenuItemId) => {
    setNavDirection("forward");
    setSelectedItemId(itemId);
    setCurrentView("people");
  };

  const handleWorkspaceClick = async (workspace: Workspace) => {
    setNavDirection("forward");
    setSelectedWorkspace(workspace);
    clearCurrentProjectId();
    setCurrentWorkspaceId(workspace.id);
    setCurrentView("workspace-details");
    const requestId = ++latestWorkspaceRequestIdRef.current;
    const detailResult = await api.workspaces.getWorkspace(workspace.id);
    if (requestId !== latestWorkspaceRequestIdRef.current) return;
    if (!detailResult.ok) {
      notify.error(appErrorMessage(detailResult.error, { scope: "workspace" }));
      return;
    }
    setSelectedWorkspace((previous) => {
      if (!previous || previous.id !== workspace.id) return previous;
      return mergeWorkspaceDetails(previous, detailResult.data, userId);
    });
  };

  const handleBack = () => {
    setNavDirection("back");
    if (currentView === "workspace-details") {
      setCurrentView("menu");
      setSelectedWorkspace(undefined);
    } else if (currentView === "people") {
      setCurrentView("menu");
      setSelectedItemId(undefined);
    } else if (currentView === "menu" && isMobile && !hasProjectContext && onBackToProfile) {
      // In mobile view, when on menu, go back to ProfileDrawer
      onBackToProfile();
    }
  };

  const SUB_PAGE_TITLES: Record<string, string> = {
    "project-knowledge": "Project Knowledge",
    "privacy-security": "Privacy & Security",
    "workspace-knowledge": "Workspace Knowledge",
    "knowledge-base": "Knowledge Base",
  };

  const subPageTitle = selectedItemId
    ? SUB_PAGE_TITLES[selectedItemId]
    : undefined;
  const isSubPage = currentView === "people" && !!subPageTitle;

  const getTitle = () => {
    if (currentView === "workspace-details") {
      return "Workspace";
    }
    if (isSubPage) {
      return subPageTitle;
    }
    return "Settings";
  };

  const handleDrawerOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
  };

  const handleScroll = () => {
    setIsScrollActive(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrollActive(false);
    }, 500);
  };

  const renderContent = () => {
    if (currentView === "people" && selectedItemId) {
      return (
        <div
          key={`people:${selectedItemId}`}
          className={cn(
            "h-full pb-2 animate-in duration-200",
            navDirection === "forward"
              ? "slide-in-from-right-8"
              : "slide-in-from-left-8"
          )}
        >
          <SettingsContent
            selectedItemId={selectedItemId}
            selectedWorkspace={selectedWorkspace}
            onWorkspaceSelect={(workspace) => {
              setSelectedWorkspace(workspace);
              if (workspace) {
                setCurrentView("workspace-details");
              }
            }}
            onLeave={() => {
              setCurrentView("menu");
              setSelectedItemId(undefined);
              onOpenChange(false);
              closeProfileDrawer?.();
            }}
            allowProjectKnowledge={allowProjectKnowledge}
          />
        </div>
      );
    }

    if (currentView === "workspace-details" && selectedWorkspace) {
      return (
        <div
          key={`workspace-details:${selectedWorkspace.id}`}
          className={cn(
            "h-full overflow-y-auto px-4 pb-4 animate-in duration-200",
            navDirection === "forward"
              ? "slide-in-from-right-8"
              : "slide-in-from-left-8"
          )}
        >
          <WorkspaceDetails
            workspace={selectedWorkspace}
            onAvatarUpload={async (file) => {
              const savingWorkspaceId = selectedWorkspace.id;
              const previousAvatarUrl = selectedWorkspace.iconUrl ?? undefined;
              const optimisticAvatarUrl = URL.createObjectURL(file);
              const canRenderImageUrl = (url: string) =>
                new Promise<boolean>((resolve) => {
                  const image = new Image();
                  const timeout = window.setTimeout(() => resolve(false), 3000);
                  image.onload = () => {
                    clearTimeout(timeout);
                    resolve(true);
                  };
                  image.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                  };
                  image.src = url;
                });
              setSelectedWorkspace((previous) =>
                previous?.id === savingWorkspaceId
                  ? { ...previous, iconUrl: optimisticAvatarUrl }
                  : previous
              );
              mapLatestWorkspaces((entry) =>
                entry.id === savingWorkspaceId
                  ? {
                      ...entry,
                      avatarUrl: optimisticAvatarUrl,
                    }
                  : entry
              );
              const updateResult = await api.workspaces.updateWorkspace({
                id: savingWorkspaceId,
                avatar: file,
              });
              if (!updateResult.ok) {
                URL.revokeObjectURL(optimisticAvatarUrl);
                setSelectedWorkspace((previous) =>
                  previous?.id === savingWorkspaceId
                    ? { ...previous, iconUrl: previousAvatarUrl }
                    : previous
                );
                mapLatestWorkspaces((entry) =>
                  entry.id === savingWorkspaceId
                    ? {
                        ...entry,
                        avatarUrl: previousAvatarUrl,
                      }
                    : entry
                );
                notify.error(appErrorMessage(updateResult.error, { scope: "workspace" }));
                return false;
              }
              const merged = mergeWorkspaceDetails(
                selectedWorkspace,
                updateResult.data,
                userId
              );
              const backendAvatarUrl = (merged.iconUrl ?? "").trim();
              const shouldSwapToBackend =
                backendAvatarUrl.length > 0 &&
                backendAvatarUrl !== optimisticAvatarUrl &&
                (await canRenderImageUrl(backendAvatarUrl));
              const resolvedAvatarUrl = shouldSwapToBackend
                ? merged.iconUrl
                : optimisticAvatarUrl;
              setSelectedWorkspace((previous) =>
                previous?.id === savingWorkspaceId
                  ? { ...merged, iconUrl: resolvedAvatarUrl }
                  : previous
              );
              mapLatestWorkspaces((entry) =>
                entry.id === merged.id
                  ? {
                      ...entry,
                      avatarUrl: resolvedAvatarUrl ?? entry.avatarUrl,
                    }
                  : entry
              );
              if (shouldSwapToBackend) {
                URL.revokeObjectURL(optimisticAvatarUrl);
              }
              notify.success("Workspace thumbnail updated successfully");
              return true;
            }}
            onSave={async (data) => {
              const savingWorkspaceId = selectedWorkspace.id;
              const updateResult = await api.workspaces.updateWorkspace({
                id: savingWorkspaceId,
                name: data.name,
                description: data.description,
              });
              if (!updateResult.ok) {
                notify.error(appErrorMessage(updateResult.error, { scope: "workspace" }));
                return false;
              }

              const merged = mergeWorkspaceDetails(
                selectedWorkspace,
                updateResult.data,
                userId
              );
              setSelectedWorkspace((previous) =>
                previous?.id === savingWorkspaceId ? merged : previous
              );
              mapLatestWorkspaces((entry) =>
                entry.id === merged.id
                  ? {
                      ...entry,
                      name: merged.name,
                      description: merged.description ?? entry.description,
                      avatarUrl: merged.iconUrl ?? entry.avatarUrl,
                    }
                  : entry
              );
              notify.success("Workspace updated successfully");
              return true;
            }}
            onLeave={() => {
              router.push("/");
              closeProfileDrawer?.();
            }}
            onDelete={async () => {
              if (!selectedWorkspace) {
                return;
              }
              try {
                const deleteResult = await api.workspaces.deleteWorkspace(
                  selectedWorkspace.id
                );
                if (!deleteResult.ok) {
                  notify.error(
                    appErrorMessage(deleteResult.error, { scope: "workspace" })
                  );
                  setCurrentView("menu");
                  setSelectedWorkspace(undefined);
                  return;
                }
              } catch (error) {
                notify.error(appErrorMessage(error, { scope: "workspace" }));
                setCurrentView("menu");
                setSelectedWorkspace(undefined);
                return;
              }
              try {
                const refreshed = await api.workspaces.getUserWorkspaces();
                if (!refreshed.ok) {
                  notify.error(
                    appErrorMessage(refreshed.error, { scope: "workspace" })
                  );
                  return;
                }
                setWorkspaces(refreshed.data);
                notifyKey("workspace.delete.success");
              } catch (error) {
                notify.error(appErrorMessage(error, { scope: "workspace" }));
              } finally {
                setCurrentView("menu");
                setSelectedWorkspace(undefined);
              }
            }}
          />
        </div>
      );
    }

    // Menu view
    return (
      <div
        key="menu"
        className={cn(
          "px-[18px] pt-2 pb-6 space-y-[14px] min-h-[70vh] animate-in duration-200",
          navDirection === "forward"
            ? "slide-in-from-right-8"
            : "slide-in-from-left-8"
        )}
      >
        {/* PROJECTS Section */}
        {hasProjectContext &&
          settingsSidebarConfig
          ?.filter((section) => section.id === "projects")
          ?.map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                {section.title}
              </h3>
              <div className="space-y-1">
                {section.items?.map((item) => {
                  const isSelected = selectedItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() =>
                        handleItemClick(item.id as SettingsMenuItemId)
                      }
                      className={cn(
                        "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : "text-[var(--n0-text-secondary)]")} />
                      <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        {hasProjectContext && <Separator className="bg-[var(--n0-border-primary)]" />}

        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
            WORKSPACES
          </h3>
          <div className="space-y-1">
            {/* Dynamic Workspace Items */}
            {visibleWorkspaceList.map((workspace: any) => {
              const isSelected = currentWorkspaceId === workspace.id;
              const avatarUrl = workspace.iconUrl ?? "";
              const isAvatarFailed =
                Boolean(avatarUrl) &&
                failedWorkspaceAvatars[workspace.id] === avatarUrl;
              return (
                <button
                  key={workspace?.id}
                  onClick={() => handleWorkspaceClick(workspace)}
                  className={cn(
                    "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                    isSelected
                      ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                      : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]",
                  )}
                >
                  <div
                    className="relative h-6 w-6 rounded-full flex items-center justify-center text-white text-xs font-medium flex-shrink-0 overflow-hidden"
                    style={{ backgroundColor: workspace?.iconColor }}
                  >
                    {workspace?.icon}
                    {avatarUrl && !isAvatarFailed ? (
                      <img
                        key={`${workspace.id}:${avatarUrl}`}
                        src={avatarUrl}
                        alt={`${workspace.name} avatar`}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                        onError={() => {
                          setFailedWorkspaceAvatars((prev) => ({
                            ...prev,
                            [workspace.id]: avatarUrl,
                          }));
                        }}
                      />
                    ) : null}
                  </div>
                  <span
                    className="flex-1 min-w-0 whitespace-normal break-words text-sm font-medium"
                    style={{ maxWidth: "25ch" }}
                    title={workspace.name}
                  >
                    {formatWorkspaceLabel(workspace.name)}
                  </span>
                </button>
              );
            })}

            {/* Menu Items from Config */}
            {settingsSidebarConfig
              .find((section) => section.id === "workspaces")
              ?.items?.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() =>
                      handleItemClick(item?.id as SettingsMenuItemId)
                    }
                    className={cn(
                      "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                      isSelected
                        ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                        : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]",
                    )}
                  >
                    <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : "text-[var(--n0-text-secondary)]")} />
                    <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item?.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <Separator className="bg-[var(--n0-border-primary)]" />

        {/* ACCOUNT Section */}
        {settingsSidebarConfig
          ?.filter((section) => section?.id === "account")
          ?.map((section) => (
            <div key={section?.id} className="space-y-2">
              <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                {section?.title}
              </h3>
              <div className="space-y-1">
                {section?.items?.map((item) => {
                  const isSelected = selectedItemId === item?.id;
                  return (
                    <button
                      key={item?.id}
                      onClick={() =>
                        handleItemClick(item?.id as SettingsMenuItemId)
                      }
                      className={cn(
                        "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : "text-[var(--n0-text-secondary)]")} />
                      <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item?.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[var(--n0-border-primary)]" />

        {/* KNOWLEDGE BASE Section */}
        {settingsSidebarConfig
          ?.filter((section) => section?.id === "knowledge-base")
          ?.map((section) => (
            <div key={section?.id} className="space-y-2">
              <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                {section?.title}
              </h3>
              <div className="space-y-1">
                {section?.items?.map((item) => {
                  if (item.id === "project-knowledge" && !allowProjectKnowledge) {
                    return null;
                  }
                  const isSelected = selectedItemId === item?.id;
                  return (
                    <button
                      key={item?.id}
                      onClick={() =>
                        handleItemClick(item?.id as SettingsMenuItemId)
                      }
                      className={cn(
                        "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : "text-[var(--n0-text-secondary)]")} />
                      <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item?.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    );
  };

  return (
    <Drawer open={open} onOpenChange={handleDrawerOpenChange}>
      <DrawerContent className="h-[80vh] max-h-[80vh] bg-[var(--n0-white)] rounded-t-[24px] [&_.fixed.bottom-0]:border-0 [&_.fixed.bottom-0_button]:rounded-full">
        <DrawerHeader className="border-b border-[var(--n0-border-primary)] pb-3">
          <div className="relative flex min-h-8 items-center">
            {(currentView !== "menu" || (isMobile && onBackToProfile)) ? (
              <button
                onClick={handleBack}
                className="inline-flex items-center gap-1 rounded-lg px-1 py-1 text-sm text-[var(--n0-text-primary)]"
                aria-label="Go back"
              >
                <ArrowLeft className="h-4 w-4 text-[var(--n0-text-primary)]" />
                {getTitle() !== "Settings" && <span>Settings</span>}
              </button>
            ) : (
              <div className="w-[72px]" />
            )}

            <DrawerTitle className="absolute left-1/2 -translate-x-1/2 truncate text-lg font-semibold text-[var(--n0-text-primary)]">
              {getTitle()}
            </DrawerTitle>
          </div>
        </DrawerHeader>

        <div
          onScroll={handleScroll}
          className={cn(
            "settings-scrollbar overflow-y-auto flex-1 pt-2",
            isScrollActive && "is-scrolling"
          )}
        >
          {renderContent()}
        </div>
      </DrawerContent>
    </Drawer>
  );
}



