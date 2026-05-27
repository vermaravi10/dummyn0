"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notifyKey } from "@/lib/notify";
import { ArrowLeft, ExternalLink, Link2 } from "lucide-react";
import { GithubAuthMock } from "../Integrations/GithubAuthMock";
import { LinkWorkspaceGithubDialog } from "../Integrations/LinkWorkspaceGithubDialog";
import { GithubInstallAuthMock } from "../Integrations/GithubInstallAuthMock";
import { SyncWorkspaceGithubDialog } from "../Integrations/SyncWorkspaceGithubDialog";
import { ConfirmTwoWaySyncDialog } from "../Integrations/ConfirmTwoWaySyncDialog";
import { useIntegrationStore } from "@/stores/integration.store";
import { GithubIcon } from "../ui/icons/GithubIcon";

interface DesktopGitIntegrationProps {
  onConnect?: () => void;
}

export function DesktopGitIntegration({
  onConnect,
}: DesktopGitIntegrationProps) {
  const { githubConnected, connectedAccount } = useIntegrationStore();
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)] transition-colors"
          aria-label="Open Git integration"
        >
          <GithubIcon size={16} theme="dark" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="z-[1300] w-[300px] rounded-2xl border border-[var(--n0-border-primary)] bg-white p-3 shadow-[0_18px_48px_rgba(15,23,42,0.14)]"
      >
        {!githubConnected ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-md font-semibold text-[var(--n0-text-primary)]">
                Enable Git Integration
              </p>
              <p className="text-sm leading-[1.4] text-[var(--n0-text-secondary)]">
                Authorize Github to setup two-way sync and collaborate easily
                with safe backups.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="h-9 w-full rounded-full"
              onClick={() => {
                notifyKey("playground.preview.retry.inProgress");
              }}
            >
              <GithubIcon size={16} theme="light" />
              Connect GitHub
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[18px] leading-none font-semibold text-[var(--n0-text-primary)]">
                Github
              </p>
              <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[var(--n0-text-success)]">
                Connected
              </span>
            </div>
            <div className="rounded-xl border border-[var(--n0-border-secondary)] bg-white overflow-hidden">
              <button
                type="button"
                className="w-full h-11 px-3 flex items-center justify-between text-left bg-[var(--n0-bg-soft)]"
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--n0-text-primary)]">
                  <GithubIcon size={16} theme="dark" />
                  {connectedAccount}
                </span>
                <ExternalLink className="h-4 w-4 text-[var(--n0-text-secondary)]" />
              </button>
              <div className="border-t border-[var(--n0-border-secondary)]" />
              <button
                type="button"
                className="w-full h-11 px-3 flex items-center justify-between text-left"
              >
                <span className="text-sm text-[var(--n0-text-primary)]">
                  View in VS Code
                </span>
                <ExternalLink className="h-4 w-4 text-[var(--n0-text-secondary)]" />
              </button>
            </div>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                className="h-8 rounded-full px-3 text-xs"
                onClick={() => {
                  setOpen(false);
                  if (onConnect) onConnect();
                  else notifyKey("integration.open.configure.success");
                }}
              >
                Configure
              </Button>
            </div>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface MobileGitIntegrationProps {
  onConfigure?: () => void;
  onSyncEnabled?: () => void;
}

export function MobileGitIntegration({
  onConfigure,
  onSyncEnabled,
}: MobileGitIntegrationProps) {
  const { githubConnected, connectedAccount, enableGithubSync } =
    useIntegrationStore();
  const [open, setOpen] = useState(false);
  const [connectedMenuOpen, setConnectedMenuOpen] = useState(false);
  const [showGithubAuthMock, setShowGithubAuthMock] = useState(false);
  const [showLinkWorkspaceDialog, setShowLinkWorkspaceDialog] = useState(false);
  const [showGithubInstallMock, setShowGithubInstallMock] = useState(false);
  const [showSyncWorkspaceDialog, setShowSyncWorkspaceDialog] = useState(false);
  const [showConfirmSyncDialog, setShowConfirmSyncDialog] = useState(false);

  if (githubConnected) {
    return (
      <DropdownMenu
        open={connectedMenuOpen}
        onOpenChange={setConnectedMenuOpen}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] shadow-[inset_0_3px_3px_rgba(32,46,60,0.70)]"
            aria-label="Open Git integration"
          >
            <Link2 className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="z-[1300] w-[250px] rounded-2xl border border-[var(--n0-border-primary)] bg-white p-3"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[20px] leading-none font-semibold text-[var(--n0-text-primary)]">
                Github
              </p>
              <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-[10px] font-medium text-[var(--n0-text-success)]">
                Connected
              </span>
            </div>
            <div className="rounded-xl border border-[var(--n0-border-secondary)] overflow-hidden">
              <button
                type="button"
                className="w-full h-10 px-3 flex items-center justify-between text-left bg-[var(--n0-bg-soft)]"
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--n0-text-primary)]">
                  <GithubIcon size={16} theme="dark" />
                  {connectedAccount}
                </span>
                <ExternalLink className="h-4 w-4 text-[var(--n0-text-secondary)]" />
              </button>
              <div className="border-t border-[var(--n0-border-secondary)]" />
              <button
                type="button"
                className="w-full h-10 px-3 flex items-center justify-between text-left"
              >
                <span className="text-sm text-[var(--n0-text-primary)]">
                  View in VS Code
                </span>
                <ExternalLink className="h-4 w-4 text-[var(--n0-text-secondary)]" />
              </button>
            </div>
            <Button
              variant="primary"
              className="h-9 w-full rounded-full text-xs"
              onClick={() => {
                setConnectedMenuOpen(false);
                onConfigure?.();
              }}
            >
              Configure
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] shadow-[inset_0_3px_3px_rgba(32,46,60,0.70)]"
        aria-label="Open Git integration"
      >
        <Link2 className="w-4 h-4" />
      </button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="rounded-t-3xl border border-[var(--n0-border-primary)] bg-white p-0">
          <DrawerHeader className="px-4 pb-3">
            <div className="flex items-center gap-3 border-b border-[var(--n0-border-tertiary)] pb-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[var(--n0-text-primary)]"
                aria-label="Back to settings"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="text-sm text-[var(--n0-text-primary)]">
                Settings
              </span>
              <DrawerTitle className="text-xl font-semibold text-[var(--n0-text-primary)]">
                Github Connect
              </DrawerTitle>
            </div>
            <DrawerDescription className="sr-only">
              Enable GitHub integration for two-way sync.
            </DrawerDescription>
          </DrawerHeader>

          <div className="space-y-3 px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
            <div className="space-y-1">
              <p className="text-lg font-semibold text-[var(--n0-text-primary)]">
                Enable Git Integration
              </p>
              <p className="text-sm leading-[1.4] text-[var(--n0-text-secondary)]">
                Authorize Github to setup two-way sync and collaborate easily
                with safe backups.
              </p>
            </div>

            <Button
              variant="primary"
              className="h-10 w-full rounded-full"
              onClick={() => {
                notifyKey("playground.preview.retry.inProgress");
              }}
            >
              <GithubIcon size={16} theme="light" />
              Connect GitHub
            </Button>
          </div>
        </DrawerContent>
      </Drawer>

      <GithubAuthMock
        open={showGithubAuthMock}
        onOpenChange={setShowGithubAuthMock}
        onAuthorize={() => {
          setShowLinkWorkspaceDialog(true);
          notifyKey("integration.authorization.success");
        }}
      />
      <LinkWorkspaceGithubDialog
        open={showLinkWorkspaceDialog}
        onOpenChange={setShowLinkWorkspaceDialog}
        onAddOrganizations={() => {
          setShowLinkWorkspaceDialog(false);
          setShowGithubInstallMock(true);
        }}
      />
      <GithubInstallAuthMock
        open={showGithubInstallMock}
        onOpenChange={setShowGithubInstallMock}
        onInstallAuthorize={() => setShowSyncWorkspaceDialog(true)}
      />
      <SyncWorkspaceGithubDialog
        open={showSyncWorkspaceDialog}
        onOpenChange={setShowSyncWorkspaceDialog}
        onConnect={() => {
          setShowSyncWorkspaceDialog(false);
          setShowConfirmSyncDialog(true);
        }}
      />
      <ConfirmTwoWaySyncDialog
        open={showConfirmSyncDialog}
        onOpenChange={setShowConfirmSyncDialog}
        onEnableSync={() => {
          enableGithubSync();
          onSyncEnabled?.();
        }}
      />
    </>
  );
}
