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
import { useState, useEffect, useRef } from "react";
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

type DrawerView = "menu" | "workspace-details" | "people";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBackToProfile?: () => void;
  closeProfileDrawer?: () => void;
  initialSelectedItemId?: SettingsMenuItemId;
  allowProjectKnowledge?: boolean;
  workspaceListMode?: "all" | "selected-only";
}

export function SettingsDrawer({
  open,
  onOpenChange,
  onBackToProfile,
  closeProfileDrawer,
  initialSelectedItemId,
  allowProjectKnowledge = false,
  workspaceListMode = "all",
}: SettingsDrawerProps) {
  const pathname = usePathname();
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
  const workspaceList = workspaces?.map((workspace, index) =>
    toWorkspaceUiModel(workspace, index, userId)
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

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (!open) return;
    const defaultWorkspace =
      workspaceList?.find((workspace) => workspace.id === currentWorkspaceId) ??
      workspaceList?.[0];

    if (!initialSelectedItemId && defaultWorkspace) {
      setSelectedWorkspace(defaultWorkspace);
      setSelectedItemId(undefined);
      setCurrentView("workspace-details");
      return;
    }

    const nextSelection =
      !allowProjectKnowledge && initialSelectedItemId === "project-knowledge"
        ? "workspace-knowledge"
        : initialSelectedItemId;
    setSelectedItemId(nextSelection);
    setSelectedWorkspace(undefined);
    setCurrentView(nextSelection ? "people" : "menu");
  }, [
    allowProjectKnowledge,
    currentWorkspaceId,
    initialSelectedItemId,
    open,
    workspaceList,
  ]);

  const handleItemClick = (itemId: SettingsMenuItemId) => {
    setSelectedItemId(itemId);
    setCurrentView("people");
  };

  const handleWorkspaceClick = async (workspace: Workspace) => {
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
    if (currentView === "workspace-details") {
      setCurrentView("menu");
      setSelectedWorkspace(undefined);
    } else if (currentView === "people") {
      setCurrentView("menu");
      setSelectedItemId(undefined);
    } else if (currentView === "menu" && isMobile && onBackToProfile) {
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

  const renderContent = () => {
    if (currentView === "people" && selectedItemId) {
      return (
        <div className="h-full pb-2">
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
        <div className="h-full overflow-y-auto px-4 pb-4">
          <WorkspaceDetails
            workspace={selectedWorkspace}
            onSave={async (data) => {
              const savingWorkspaceId = selectedWorkspace.id;
              const updateResult = await api.workspaces.updateWorkspace({
                id: savingWorkspaceId,
                name: data.name,
                description: data.description,
                avatar: data.avatarFile,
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
              setWorkspaces(
                workspaces.map((entry) =>
                  entry.id === merged.id
                    ? {
                        ...entry,
                        name: merged.name,
                        description: merged.description ?? entry.description,
                        avatarUrl: merged.iconUrl ?? entry.avatarUrl,
                      }
                    : entry
                )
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
      <div className="px-4 pb-4 space-y-6 min-h-[70vh]">
        {/* PROJECTS Section */}
        {settingsSidebarConfig
          ?.filter((section) => section.id === "projects")
          ?.map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[#E5E7EB]" />

        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                      : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                  )}
                >
                  <div
                    className="relative h-6 w-6 rounded-md flex items-center justify-center text-white text-xs font-medium flex-shrink-0 overflow-hidden"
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
                    {workspace.name}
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
                      "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                      isSelected
                        ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                        : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    <span className="text-sm font-medium">{item?.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* ACCOUNT Section */}
        {settingsSidebarConfig
          ?.filter((section) => section?.id === "account")
          ?.map((section) => (
            <div key={section?.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="text-sm font-medium">{item?.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[#E5E7EB]" />

        {/* KNOWLEDGE BASE Section */}
        {settingsSidebarConfig
          ?.filter((section) => section?.id === "knowledge-base")
          ?.map((section) => (
            <div key={section?.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]",
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="text-sm font-medium">{item?.label}</span>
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
      <DrawerContent className="h-[88vh] max-h-[88vh] bg-white rounded-t-[24px] [&_.fixed.bottom-0]:border-0 [&_.fixed.bottom-0_button]:rounded-full">
        <DrawerHeader className="border-b border-[#E7EDF5] pb-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {(currentView !== "menu" || (isMobile && onBackToProfile)) && (
              <button
                onClick={handleBack}
                className="p-2 hover:bg-[var(--n0-bg-hover)] rounded-lg transition-colors -ml-2 flex-shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 text-[var(--n0-text-primary)]" />
              </button>
            )}
            <div className="flex min-w-0 items-center gap-2">
              {isSubPage ? (
                <>
                  <span className="shrink-0 text-sm text-[var(--n0-text-secondary)]">
                    Settings
                  </span>
                  <DrawerTitle className="truncate text-lg font-semibold text-[var(--n0-text-primary)]">
                    {subPageTitle}
                  </DrawerTitle>
                </>
              ) : (
                <DrawerTitle className="text-lg font-semibold text-[var(--n0-text-primary)]">
                  {getTitle()}
                </DrawerTitle>
              )}
            </div>
          </div>
        </DrawerHeader>

        <div className="overflow-y-auto flex-1 pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
          {renderContent()}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

