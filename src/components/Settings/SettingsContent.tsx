"use client";

import { SettingsMenuItemId } from "./menu-config";
import { WorkspaceDetails } from "@/components/Workspace/WorkspaceDetails";
import { Workspace } from "@/components/Workspace/types";
import { useRouter } from "next/navigation";
import { PeopleDetails } from "../People/PeopleDetail";
import { AccountDetails } from "../Account/AccountDetails";
import { IntegrationsDetails } from "../Integrations/IntegrationsDetails";
import { api } from "@/lib/api";
import { notify, notifyKey } from "@/lib/notify";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { PrivacySecurityDetails } from "./PrivacySecurity/PrivacySecurityDetails";
import { KnowledgeBaseDetails } from "./KnowledgeBase";
import { DomainsDetails } from "./Domains/DomainsDetails";
import { appErrorMessage } from "@/lib/errors/app-error";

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
  const { setWorkspaces } = useWorkspaceStore();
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
            api.workspaces
              .deleteWorkspace(selectedWorkspace.id)
              .then(async (deleteResult) => {
                if (!deleteResult.ok) {
                  throw deleteResult.error;
                }
                const refreshed = await api.workspaces.getUserWorkspaces();
                if (!refreshed.ok) {
                  throw refreshed.error;
                }
                setWorkspaces(refreshed.data);
                notifyKey("workspace.delete.success");
                onWorkspaceSelect?.(undefined);
              })
              .catch((error) => {
                notify.error(appErrorMessage(error, { scope: "workspace" }));
                // .finally(() => {
                onWorkspaceSelect?.(undefined);
              });
          }}
        />
      </div>
    );
  }

  if (selectedItemId === "people") {
    // return (
    //   <div className="flex h-full flex-col  justify-center items-center p-5">
    //     <h2 className="text-lg  font-semibold text-[var(--n0-text-primary)] mb-4">People</h2>
    //     <p className="text-sm text-[var(--n0-text-secondary)]">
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
      <div className="p-5 h-full overflow-hidden">
        <AccountDetails />
      </div>
    );
  }

  if (selectedItemId === "integrations") {
    return <IntegrationsDetails />;
  }

  if (selectedItemId === "privacy-security") {
    return (
      <div className="p-5 h-full overflow-hidden">
        <PrivacySecurityDetails />
      </div>
    );
  }

  if (selectedItemId === "knowledge-base") {
    return (
      <div className="p-5 h-full overflow-hidden">
        <KnowledgeBaseDetails />
      </div>
    );
  }

  if (selectedItemId === "domains") {
    return <DomainsDetails />;
  }

  if (
    selectedItemId === "project-settings" ||
    selectedItemId === "connectors" ||
    selectedItemId === "website-info"
  ) {
    return (
      <div className="flex h-full flex-col justify-center items-center p-5">
        <h2 className="text-lg font-semibold text-[var(--n0-text-primary)] mb-4">
          {selectedItemId
            .split("-")
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(" ")}
        </h2>
        <p className="text-sm text-[var(--n0-text-secondary)]">Section coming soon...</p>
      </div>
    );
  }

  if (selectedItemId === "labs") {
    return (
      <div className="flex h-full flex-col  justify-center items-center p-5">
        <h2 className="text-lg font-semibold text-[var(--n0-text-primary)] mb-4">Labs</h2>
        <p className="text-sm text-[var(--n0-text-secondary)]">Labs coming soon...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full  justify-center items-center p-5">
      <p className=" text-sm text-[var(--n0-text-secondary)]">
        Select a menu item to get started
      </p>
    </div>
  );
}

