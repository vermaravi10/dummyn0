"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import {
  ChevronDown,
  CircleHelp,
  ExternalLink,
  GitBranch,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { useIntegrationStore } from "@/stores/integration.store";
import { GithubIcon } from "../ui/icons/GithubIcon";
import { GithubAuthMock } from "./GithubAuthMock";
import { LinkWorkspaceGithubDialog } from "./LinkWorkspaceGithubDialog";
import { GithubInstallAuthMock } from "./GithubInstallAuthMock";
import { SyncWorkspaceGithubDialog } from "./SyncWorkspaceGithubDialog";
import { ConfirmTwoWaySyncDialog } from "./ConfirmTwoWaySyncDialog";

export function IntegrationsDetails() {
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

  return (
    <div className="p-5 h-full overflow-hidden relative">
      <div className="mx-auto w-full max-w-5xl h-full">
        <h2
          className={
            githubConnected
              ? "text-[30px] md:text-[18px] leading-none font-semibold text-[var(--n0-text-primary)]"
              : "text-[15px] font-semibold text-[var(--n0-text-primary)]"
          }
        >
          {githubConnected ? "Sync to Github" : "Integrations"}
        </h2>
        {!githubConnected ? (
          <div className="mt-8 flex items-start justify-between gap-4 pb-6 px-4">
            <div>
              <p className="text-[18px] md:text-[16px] font-semibold text-[var(--n0-text-primary)]">
                Connect Account
              </p>
              <p className="text-[12px] text-[var(--n0-text-secondary)]">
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
                  <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[var(--n0-text-primary)]">
                    Github
                  </p>
                </div>
                <p className="mt-1 text-[12px] text-[var(--n0-text-secondary)]">
                  Sync your project 2-way with GitHub to collaborate at source.
                </p>
              </div>
              <button
                type="button"
                className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--n0-text-secondary)]"
              >
                <CircleHelp className="h-3.5 w-3.5" />
                Docs
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-[var(--n0-border-tertiary)] p-3 md:p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[var(--n0-text-primary)]">
                    Project
                  </p>
                  <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[var(--n0-text-success)]">
                    Connected
                  </span>
                </div>
              </div>
              <div className="mt-1 flex flex-col gap-2 md:mt-0 md:flex-row md:items-center md:justify-between">
                <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                  Others can take your project and create something new from it.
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
                  <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[var(--n0-text-primary)]">
                    Generation Complete Sound
                  </p>
                  <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                    Makes a cool sound when the generation is done!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="h-10 min-w-[78px] rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 text-sm text-[var(--n0-text-primary)] flex items-center justify-between"
                  >
                    {protocol}
                    <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                  </button>
                  <Input
                    readOnly
                    value={repoUrl}
                    className="h-10 rounded-lg border-[var(--n0-border-secondary)] bg-white text-xs md:text-xs text-[#7d848d]"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-[minmax(260px,1fr)_180px]">
                <div>
                  <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[var(--n0-text-primary)]">
                    Branch
                  </p>
                  <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                    Choose the GitHub branch your want to work on inside N0.app
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="h-10 rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 text-sm text-[var(--n0-text-primary)] flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-2">
                        <GitBranch className="h-3.5 w-3.5 text-[var(--n0-text-secondary)]" />
                        {branch}
                      </span>
                      <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={6}
                    className="z-[1300] w-[230px] rounded-xl border border-[var(--n0-border-secondary)] bg-white p-2 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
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
                          item.toLowerCase().includes(branchSearch.toLowerCase())
                        )
                        .map((item) => (
                          <DropdownMenuItem
                            key={item}
                            onSelect={() => setBranch(item)}
                            className="text-sm text-[var(--n0-text-primary)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <GitBranch className="h-3.5 w-3.5 text-[var(--n0-text-secondary)]" />
                              {item}
                            </span>
                          </DropdownMenuItem>
                        ))}
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[var(--n0-bg-tint)] p-4">
              <div className="flex items-center gap-2">
                <p className="text-[14px] md:text-[14px] leading-none font-semibold text-[var(--n0-text-primary)]">
                  Connected Account
                </p>
                <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[var(--n0-text-success)]">
                  Connected
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                Add your GitHub account to manage connected organisations.
              </p>
              <div className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-[var(--n0-text-primary)]">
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

