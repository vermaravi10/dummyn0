"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SettingsSidebar } from "./SettingsSidebar";
import { SettingsContent } from "./SettingsContent";
import { SettingsMenuItemId } from "./menu-config";
import { Workspace } from "@/components/Workspace/types";
import { useState } from "react";
import { X } from "lucide-react";
import { DialogTitle } from "@radix-ui/react-dialog";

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
    SettingsMenuItemId | "workspace"
  >();
  const [selectedWorkspace, setSelectedWorkspace] = useState<
    Workspace | undefined
  >();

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

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && initialSelectedItemId) {
      setSelectedItemId(initialSelectedItemId);
      setSelectedWorkspace(undefined);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1100] "
        showCloseButton={false}
        className="max-w-2xl lg:max-w-6xl w-full z-[1101] h-[60vh] lg:h-[80vh] p-0 rounded-lg bg-white border border-[#E3ECF5] shadow-2xl overflow-hidden flex flex-col"
      >
        <DialogTitle className="absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0">
          Settings
        </DialogTitle>
        {/* Close button only, no title */}
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={() => onOpenChange(false)}
            className="p-2 hover:bg-[#F4F6F9] rounded-lg transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5 text-[#192028]" />
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <SettingsSidebar
            selectedItemId={selectedItemId}
            selectedWorkspace={selectedWorkspace}
            onItemSelect={handleItemSelect}
            onWorkspaceSelect={handleWorkspaceSelect}
          />
          <div className="flex-1 overflow-hidden">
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
