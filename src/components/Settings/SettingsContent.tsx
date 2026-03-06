"use client";

import { SettingsMenuItemId } from "./menu-config";
import { WorkspaceDetails } from "@/components/Workspace/WorkspaceDetails";
import { Workspace } from "@/components/Workspace/types";
import { useRouter } from "next/navigation";
import { PeopleDetails } from "../People/PeopleDetail";
import { AccountDetails } from "../Account/AccountDetails";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { Button } from "../ui/button";
import { ChevronDown, CircleHelp, ExternalLink, GitBranch } from "lucide-react";
import { useState } from "react";
import { GithubAuthMock } from "../Integrations/GithubAuthMock";
import { LinkWorkspaceGithubDialog } from "../Integrations/LinkWorkspaceGithubDialog";
import { GithubInstallAuthMock } from "../Integrations/GithubInstallAuthMock";
import { SyncWorkspaceGithubDialog } from "../Integrations/SyncWorkspaceGithubDialog";
import { ConfirmTwoWaySyncDialog } from "../Integrations/ConfirmTwoWaySyncDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { useIntegrationStore } from "@/stores/integration.store";
import { GithubIcon } from "../ui/icons/GithubIcon";
import { PrivacySecurityDetails } from "./PrivacySecurity/PrivacySecurityDetails";
import { KnowledgeBaseDetails } from "./KnowledgeBase";
import { DomainsDetails } from "./Domains/DomainsDetails";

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
  const {
    githubConnected,
    protocol,
    branch,
    repoUrl,
    connectedAccount,
    setBranch,
    disconnectGithubSync,
    enableGithubSync,
  } = useIntegrationStore();
  const [showGithubAuthMock, setShowGithubAuthMock] = useState(false);
  const [showLinkWorkspaceDialog, setShowLinkWorkspaceDialog] = useState(false);
  const [showGithubInstallMock, setShowGithubInstallMock] = useState(false);
  const [showSyncWorkspaceDialog, setShowSyncWorkspaceDialog] = useState(false);
  const [showConfirmSyncDialog, setShowConfirmSyncDialog] = useState(false);
  const [branchSearch, setBranchSearch] = useState("");
  const branches = ["Main", "branchgit1", "branchgit11", "branchgit12"];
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
              .then(async () => {
                const refreshed = await api.workspaces.getUserWorkspaces();
                setWorkspaces(refreshed);
                notify.success("Workspace deleted successfully", {
                  variant: "solid",
                });
                onWorkspaceSelect?.(undefined);
              })
              .catch((error) => {
                const message =
                  error instanceof Error
                    ? error.message
                    : "Failed to delete workspace";
                notify.error(message);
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
      <div className="p-5 h-full overflow-hidden">
        <AccountDetails />
      </div>
    );
  }

  if (selectedItemId === "integrations") {
    return (
      <div className="p-5 h-full overflow-hidden relative">
        <div className="mx-auto w-full max-w-5xl h-full">
          <h2
            className={
              githubConnected
                ? "text-[30px] md:text-[18px] leading-none font-semibold text-[#192028]"
                : "text-[15px] font-semibold text-[#192028]"
            }
          >
            {githubConnected ? "Sync to Github" : "Integrations"}
          </h2>
          {!githubConnected ? (
            <div className="mt-8 flex items-start justify-between gap-4 pb-6 px-4">
              <div>
                <p className="text-[18px] md:text-[16px] font-semibold text-[#192028]">
                  Connect Account
                </p>
                <p className="text-[12px] text-[#6A6E72]">
                  Link your N0 Workspace to your GitHub Organization.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                className="h-9 rounded-full px-3"
                onClick={() => setShowGithubAuthMock(true)}
              >
                <GithubIcon size={18} theme="light" />
                Connect GitHub
              </Button>
            </div>
          ) : (
            <div className="mt-5 px-2 md:px-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[#192028]">
                      Github
                    </p>
                  </div>
                  <p className="mt-1 text-[12px] text-[#6A6E72]">
                    Sync your project 2-way with GitHub to collaborate at
                    source.
                  </p>
                </div>
                <button
                  type="button"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-[#6A6E72]"
                >
                  <CircleHelp className="h-3.5 w-3.5" />
                  Docs
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-[#E6EEF7] p-3 md:p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[#192028]">
                      Project
                    </p>
                    <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[#16A34A]">
                      Connected
                    </span>
                  </div>
                </div>
                <div className="mt-1 flex flex-col gap-2 md:mt-0 md:flex-row md:items-center md:justify-between">
                  <p className="mt-1 text-xs text-[#6A6E72]">
                    Others can take your project and create something new from
                    it.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-8 rounded-full px-3 text-xs"
                    >
                      View on GitHub
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="delete"
                      size="sm"
                      className="h-8 rounded-full px-3 text-xs"
                      onClick={disconnectGithubSync}
                    >
                      Disconnect
                    </Button>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-[minmax(260px,1fr)_minmax(280px,430px)]">
                  <div>
                    <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[#192028]">
                      Repository Connection
                    </p>
                    <p className="mt-1 text-xs text-[#6A6E72]">
                      Configure the GitHub repository URL and protocol used for
                      sync.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="h-10 min-w-[78px] rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#192028] flex items-center justify-between"
                    >
                      {protocol}
                      <ChevronDown className="h-4 w-4 text-[#6A6E72]" />
                    </button>
                    <Input
                      readOnly
                      value={repoUrl}
                      className="h-10 rounded-lg border-[#E5E7EB] bg-white text-xs md:text-xs text-[#7d848d]"
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-[minmax(260px,1fr)_180px]">
                  <div>
                    <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[#192028]">
                      Branch
                    </p>
                    <p className="mt-1 text-xs text-[#6A6E72]">
                      Choose the GitHub branch your want to work on inside
                      N0.app
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#192028] flex items-center justify-between"
                      >
                        <span className="inline-flex items-center gap-2">
                          <GitBranch className="h-3.5 w-3.5 text-[#6A6E72]" />
                          {branch}
                        </span>
                        <ChevronDown className="h-4 w-4 text-[#6A6E72]" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      sideOffset={6}
                      className="z-[1300] w-[230px] rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                    >
                      <Input
                        value={branchSearch}
                        onChange={(e) => setBranchSearch(e.target.value)}
                        placeholder="Search branch"
                        className="h-8 text-xs"
                      />
                      <div className="mt-2 space-y-1">
                        {branches
                          .filter((item) =>
                            item
                              .toLowerCase()
                              .includes(branchSearch.toLowerCase()),
                          )
                          .map((item) => (
                            <DropdownMenuItem
                              key={item}
                              onSelect={() => setBranch(item)}
                              className="text-sm text-[#192028]"
                            >
                              <span className="inline-flex items-center gap-2">
                                <GitBranch className="h-3.5 w-3.5 text-[#6A6E72]" />
                                {item}
                              </span>
                            </DropdownMenuItem>
                          ))}
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#F3F6FF] p-4">
                <div className="flex items-center gap-2">
                  <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[#192028]">
                    Connected Account
                  </p>
                  <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[#16A34A]">
                    Connected
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6A6E72]">
                  Add your GitHub account to manage connected organisations.
                </p>
                <div className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-[#192028]">
                  <GithubIcon size={16} theme="dark" />
                  {connectedAccount}
                </div>
              </div>
            </div>
          )}
        </div>

        <GithubAuthMock
          open={showGithubAuthMock}
          onOpenChange={setShowGithubAuthMock}
          zIndexClassName="z-[1200]"
          onAuthorize={() => setShowLinkWorkspaceDialog(true)}
        />
        <LinkWorkspaceGithubDialog
          open={showLinkWorkspaceDialog}
          onOpenChange={setShowLinkWorkspaceDialog}
          zIndexClassName="z-[1210]"
          onAddOrganizations={() => {
            setShowLinkWorkspaceDialog(false);
            setShowGithubInstallMock(true);
          }}
        />
        <GithubInstallAuthMock
          open={showGithubInstallMock}
          onOpenChange={setShowGithubInstallMock}
          onInstallAuthorize={() => setShowSyncWorkspaceDialog(true)}
          zIndexClassName="z-[1220]"
        />
        <SyncWorkspaceGithubDialog
          open={showSyncWorkspaceDialog}
          onOpenChange={setShowSyncWorkspaceDialog}
          onConnect={() => {
            setShowSyncWorkspaceDialog(false);
            setShowConfirmSyncDialog(true);
          }}
          zIndexClassName="z-[1230]"
        />
        <ConfirmTwoWaySyncDialog
          open={showConfirmSyncDialog}
          onOpenChange={setShowConfirmSyncDialog}
          onEnableSync={enableGithubSync}
          zIndexClassName="z-[1240]"
        />
      </div>
    );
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
        <h2 className="text-lg font-semibold text-[#192028] mb-4">
          {selectedItemId
            .split("-")
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(" ")}
        </h2>
        <p className="text-sm text-[#6A6E72]">Section coming soon...</p>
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
