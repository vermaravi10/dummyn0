"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SettingsSidebar } from "./SettingsSidebar";
import { SettingsContent } from "./SettingsContent";
import { SettingsMenuItemId } from "./menu-config";
import { Workspace } from "@/components/Workspace/types";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { DialogTitle } from "@radix-ui/react-dialog";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { appErrorMessage } from "@/lib/errors/app-error";
import { useUserStore } from "@/stores/user.store";
import { mergeWorkspaceDetails } from "@/components/Workspace/workspace-utils";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSelectedItemId?: SettingsMenuItemId;
}

export function SettingsModal({
  open,
  onOpenChange,
  initialSelectedItemId,
}: SettingsModalProps) {
  const [selectedItemId, setSelectedItemId] = useState<
    SettingsMenuItemId | "workspace" | undefined
  >(initialSelectedItemId);
  const [selectedWorkspace, setSelectedWorkspace] = useState<
    Workspace | undefined
  >();
  const userId = useUserStore((state) => state.userId);
  const latestWorkspaceRequestIdRef = useRef(0);

  const handleItemSelect = (itemId: SettingsMenuItemId) => {
    setSelectedItemId(itemId);
    setSelectedWorkspace(undefined);
  };

  const handleWorkspaceSelect = (workspace: Workspace | undefined) => {
    setSelectedWorkspace(workspace);
    if (workspace) {
      setSelectedItemId("workspace");
    } else {
      setSelectedItemId(undefined);
    }
  };

  const handleWorkspaceSidebarSelect = async (
    workspace: Workspace | undefined
  ) => {
    setSelectedWorkspace(workspace);
    if (workspace) {
      setSelectedItemId("workspace");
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
    } else {
      setSelectedItemId(undefined);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1100] "
        showCloseButton={false}
        className="max-w-2xl lg:max-w-6xl w-full z-[1101] h-[60vh] lg:h-[80vh] p-0 rounded-lg bg-white border border-[var(--n0-border-primary)] shadow-2xl overflow-hidden flex flex-col"
      >
        <DialogTitle className="absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0">
          Settings
        </DialogTitle>
        {/* Close button only, no title */}
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={() => onOpenChange(false)}
            className="p-2 hover:bg-[var(--n0-bg-hover)] rounded-lg transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5 text-[var(--n0-text-primary)]" />
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <SettingsSidebar
            selectedItemId={selectedItemId}
            selectedWorkspace={selectedWorkspace}
            onItemSelect={handleItemSelect}
            onWorkspaceSelect={handleWorkspaceSidebarSelect}
          />
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:thin] [scrollbar-color:#D8E0EA_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D8E0EA] [&::-webkit-scrollbar-thumb:hover]:bg-[#C8D3E0]">
            <SettingsContent
              selectedItemId={selectedItemId}
              selectedWorkspace={selectedWorkspace}
              onWorkspaceSelect={handleWorkspaceSelect}
              onLeave={() => onOpenChange(false)}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

