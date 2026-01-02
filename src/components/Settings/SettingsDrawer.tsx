"use client";

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { SettingsMenuItemId, settingsSidebarConfig } from "./menu-config";
import { WorkspaceDetails } from "@/components/Workspace/WorkspaceDetails";
import { mockWorkspaces } from "@/components/Workspace/mock-data";
import { Workspace } from "@/components/Workspace/types";
import { Separator } from "@/components/ui/separator";
import { useState, useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { SettingsContent } from "./SettingsContent";

type DrawerView = "menu" | "workspace-details" | "people";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBackToProfile?: () => void;
  closeProfileDrawer?: () => void;
}

export function SettingsDrawer({
  open,
  onOpenChange,
  onBackToProfile,
  closeProfileDrawer,
}: SettingsDrawerProps) {
  const [currentView, setCurrentView] = useState<DrawerView>("menu");
  const [selectedItemId, setSelectedItemId] = useState<
    SettingsMenuItemId | undefined
  >();
  const [selectedWorkspace, setSelectedWorkspace] = useState<
    Workspace | undefined
  >();
  const [isMobile, setIsMobile] = useState(false);
  const workspaces = mockWorkspaces;
  const router = useRouter();

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleItemClick = (itemId: SettingsMenuItemId) => {
    setSelectedItemId(itemId);
    setCurrentView("people");
  };

  const handleWorkspaceClick = (workspace: Workspace) => {
    setSelectedWorkspace(workspace);
    setCurrentView("workspace-details");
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

  const getTitle = () => {
    if (currentView === "workspace-details") {
      return "Workspace";
    }
    if (currentView === "people" && selectedItemId) {
      return "Settings";
    }
    return "Settings";
  };

  const renderContent = () => {
    if (currentView === "people" && selectedItemId) {
      return (
        <div className="pb-4 max-h-[70vh] min-h-[70vh] overflow-y-auto">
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
          />
        </div>
      );
    }

    if (currentView === "workspace-details" && selectedWorkspace) {
      return (
        <div className="px-4 pb-4 max-h-[70vh] min-h-[70vh]">
          <WorkspaceDetails
            workspace={selectedWorkspace}
            onSave={(data) => {
              console.log("Save workspace:", data);
            }}
            onLeave={() => {
              router.push("/");
              closeProfileDrawer?.();
            }}
            onDelete={() => {
              console.log("Delete workspace");
              setCurrentView("menu");
              setSelectedWorkspace(undefined);
            }}
          />
        </div>
      );
    }

    // Menu view
    return (
      <div className="px-4 pb-4 space-y-6 min-h-[70vh]">
        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[#6A6E72] uppercase px-2">
            WORKSPACES
          </h3>
          <div className="space-y-1">
            {/* Dynamic Workspace Items */}
            {workspaces?.map((workspace) => {
              const isSelected =
                currentView === "workspace-details" &&
                selectedWorkspace?.id === workspace?.id;
              return (
                <button
                  key={workspace?.id}
                  onClick={() => handleWorkspaceClick(workspace)}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                    isSelected
                      ? "bg-[#F4F6F9] text-[#192028]"
                      : "text-[#192028] hover:bg-[#F4F6F9]"
                  )}
                >
                  <div
                    className="w-4 h-4 rounded flex items-center justify-center text-white text-[10px] font-medium flex-shrink-0"
                    style={{ backgroundColor: workspace?.iconColor }}
                  >
                    {workspace?.icon}
                  </div>
                  <span className="text-sm font-medium">{workspace.name}</span>
                </button>
              );
            })}

            {/* Menu Items from Config */}
            {settingsSidebarConfig
              .find((section) => section.id === "workspaces")
              ?.items.map((item) => {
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
                        ? "bg-[#F4F6F9] text-[#192028]"
                        : "text-[#192028] hover:bg-[#F4F6F9]"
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
              <h3 className="text-xs font-semibold text-[#6A6E72] uppercase px-2">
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
                          ? "bg-[#F4F6F9] text-[#192028]"
                          : "text-[#192028] hover:bg-[#F4F6F9]"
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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[90vh] bg-white rounded-t-2xl">
        <DrawerHeader className="pb-4">
          <div className="flex items-center gap-3">
            {(currentView !== "menu" || (isMobile && onBackToProfile)) && (
              <button
                onClick={handleBack}
                className="p-2 hover:bg-[#F4F6F9] rounded-lg transition-colors -ml-2"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 text-[#192028]" />
              </button>
            )}
            <DrawerTitle className="text-lg font-semibold text-[#192028]">
              {getTitle()}
            </DrawerTitle>
          </div>
        </DrawerHeader>

        <div className="overflow-y-auto flex-1">{renderContent()}</div>
      </DrawerContent>
    </Drawer>
  );
}
