"use client";

import { useEffect, useMemo, useState } from "react";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { Button } from "../ui/button";
import { ChevronDown, Plus, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
interface SyncWorkspaceGithubDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnect?: () => void;
  zIndexClassName?: string;
}
const MOCK_ORG_OPTIONS = ["Option Name", "Kylon_Test_Repo", "kirsh_gitHub_Test"];
export function SyncWorkspaceGithubDialog({
  open,
  onOpenChange,
  onConnect,
  zIndexClassName = "z-[1430]",
}: SyncWorkspaceGithubDialogProps) {
  const { workspaces, currentWorkspaceId } = useWorkspaceStore();
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState("Tony_gitHub");
  const workspaceOptions = useMemo(() => {
    if (workspaces.length === 0) return ["Allen's Workspace"];
    return workspaces.map((w) => w.name);
  }, [workspaces]);
  const workspaceName = useMemo(() => {
    const current = workspaces.find((w) => w.id === currentWorkspaceId);
    return current?.name || workspaces[0]?.name || "Allen's Workspace";
  }, [currentWorkspaceId, workspaces]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>(workspaceName);
  useEffect(() => {
    // If there is no current selection or it is no longer a valid option,
    // sync the selected workspace with the derived workspaceName.
    if (!selectedWorkspace || !workspaceOptions.includes(selectedWorkspace)) {
      setSelectedWorkspace(workspaceName);
    }
  }, [workspaceName, workspaceOptions, selectedWorkspace]);

  const selectedWorkspaceInitial = selectedWorkspace.trim().charAt(0).toUpperCase();
  const orgInitial = selectedOrg.trim().charAt(0).toUpperCase();

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} bg-black/55 flex items-center justify-center p-4`}
    >
      <div className="w-full max-w-[390px] rounded-3xl border border-[var(--n0-border-primary)] bg-white shadow-2xl">
        <div className="flex items-start justify-between px-4 pt-4">
          <div>
            <p className="text-[16px] leading-[1.2] font-semibold text-[var(--n0-text-primary)]">
              Sync workspace to GitHub
            </p>
            <p className="mt-1.5 text-[12px] leading-[1.3] text-[var(--n0-text-secondary)]">
              This allows your Workspace to sync automatically with Github.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close sync workspace dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-4">
          <div className="rounded-xl bg-[var(--n0-bg-tint)] px-3 py-3 space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[var(--n0-text-primary)]">Sync N0 Workspace</p>
              <DropdownMenu
                open={workspaceMenuOpen}
                onOpenChange={setWorkspaceMenuOpen}
              >
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="w-full h-10 rounded-xl border border-[var(--n0-border-secondary)] bg-white px-3 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25384C] text-[11px] font-semibold text-white">
                        {selectedWorkspaceInitial}
                      </span>
                      <span className="text-sm text-[var(--n0-text-primary)]">{selectedWorkspace}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--n0-text-secondary)] transition-transform ${workspaceMenuOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={6}
                  className="z-[1450] w-[315px] rounded-xl border border-[#D9E2EC] bg-white p-2 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                >
                  {workspaceOptions.map((option) => (
                    <DropdownMenuItem
                      key={option}
                      onSelect={() => setSelectedWorkspace(option)}
                      className="h-10 rounded-lg px-2 text-left"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#25384C] text-[10px] font-semibold text-white">
                          {option.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-sm text-[var(--n0-text-primary)]">{option}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[var(--n0-text-primary)]">To Github Organisation</p>
              <DropdownMenu open={orgMenuOpen} onOpenChange={setOrgMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="w-full h-10 rounded-xl border border-[var(--n0-border-secondary)] bg-white px-3 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25384C] text-[11px] font-semibold text-white">
                        {orgInitial}
                      </span>
                      <span className="text-sm text-[var(--n0-text-primary)]">{selectedOrg}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--n0-text-secondary)] transition-transform ${orgMenuOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={6}
                  className="z-[1450] w-[315px] rounded-xl border border-[#D9E2EC] bg-white p-2 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                >
                  {MOCK_ORG_OPTIONS.map((option) => (
                    <DropdownMenuItem
                      key={option}
                      onSelect={() => setSelectedOrg(option)}
                      className="h-10 rounded-lg px-2 text-left"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded bg-[#E7ECF7] text-[10px] font-semibold text-[var(--n0-text-strong)]">
                          {option.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-sm text-[var(--n0-text-primary)]">{option}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem
                    onSelect={() => {
                      const addedName = "New_GitHub_Workspace";
                      setSelectedOrg(addedName);
                    }}
                    className="mt-1 h-10 rounded-lg px-2 text-left border-t border-[#EEF2F7]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Plus className="h-4 w-4 text-[var(--n0-text-strong)]" />
                      <span className="text-sm text-[var(--n0-text-primary)]">Add GitHub Workspace</span>
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="mt-3">
            <Button
              variant="primary"
              className="h-10 w-full rounded-full text-sm"
              onClick={onConnect}
            >
              Connect
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

