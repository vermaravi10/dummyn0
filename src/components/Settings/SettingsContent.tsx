"use client";

import { SettingsMenuItemId } from "./menu-config";
import { WorkspaceDetails } from "@/components/Workspace/WorkspaceDetails";
import { Workspace } from "@/components/Workspace/types";
import { useRouter } from "next/navigation";
import { PeopleDetails } from "../People/PeopleDetail";

interface SettingsContentProps {
  selectedItemId?: SettingsMenuItemId | "workspace";
  selectedWorkspace?: Workspace;
  onWorkspaceSelect?: (workspace: Workspace | undefined) => void;
  onLeave?: () => void;
}

export function SettingsContent({
  selectedItemId,
  selectedWorkspace,
  onWorkspaceSelect,
  onLeave,
}: SettingsContentProps) {
  const router = useRouter();
  // Show workspace details when a workspace is selected
  if (selectedItemId === "workspace" && selectedWorkspace) {
    return (
      <div className="p-5 scrollbar-hide">
        <WorkspaceDetails
          workspace={selectedWorkspace}
          onSave={(data) => {
            console.log("Save workspace:", data);
          }}
          onLeave={() => {
            router.push("/");
            onLeave?.();
          }}
          onDelete={() => {
            console.log("Delete workspace");
            onWorkspaceSelect?.(undefined);
          }}
        />
      </div>
    );
  }

  if (selectedItemId === "people") {
    // return (
    //   <div className="flex h-full flex-col  justify-center items-center p-5">
    //     <h2 className="text-lg  font-semibold text-[#192028] mb-4">People</h2>
    //     <p className="text-sm text-[#6A6E72]">
    //       People management coming soon...
    //     </p>
    //   </div>
    // );
    return (
      <div className="p-5 h-full overflow-hidden">
        <PeopleDetails />
      </div>
    );
  }

  if (selectedItemId === "account") {
    return (
      <div className="flex h-full flex-col  justify-center items-center p-5">
        <h2 className="text-lg font-semibold text-[#192028] mb-4">Account</h2>
        <p className="text-sm text-[#6A6E72]">
          Account settings coming soon...
        </p>
      </div>
    );
  }

  if (selectedItemId === "labs") {
    return (
      <div className="flex h-full flex-col  justify-center items-center p-5">
        <h2 className="text-lg font-semibold text-[#192028] mb-4">Labs</h2>
        <p className="text-sm text-[#6A6E72]">Labs coming soon...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full  justify-center items-center p-5">
      <p className=" text-sm text-[#6A6E72]">
        Select a menu item to get started
      </p>
    </div>
  );
}
