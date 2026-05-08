"use client";

import { ManageCookiesButton } from "@/components/cookies/ManageCookiesButton";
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
import { useCookieStore } from "@/stores/useCookieStore";
import { useUserStore } from "@/stores/user.store";
import { mergeWorkspaceDetails } from "@/components/Workspace/workspace-utils";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import type { WorkspaceSummary } from "@/lib/api/workspaces";

interface SettingsContentProps {
  selectedItemId?: SettingsMenuItemId | "workspace";
  selectedWorkspace?: Workspace;
  onWorkspaceSelect?: (workspace: Workspace | undefined) => void;
  onLeave?: () => void;
  allowProjectKnowledge?: boolean;
}

export function SettingsContent({
  selectedItemId,
  selectedWorkspace,
  onWorkspaceSelect,
  onLeave,
  allowProjectKnowledge = false,
}: SettingsContentProps) {
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    setIsScrolling(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 500);
  };

  const scrollClass = cn("settings-scrollbar", isScrolling && "is-scrolling");

  const router = useRouter();
  const { setWorkspaces } = useWorkspaceStore();
  const userId = useUserStore((state) => state.userId);
  const consent = useCookieStore((state) => state.consent);

  const enabledPreferences = [
    consent.essential && "Essential",
    consent.analytics && "Analytics",
    consent.advertising && "Advertising",
    consent.personalization && "Personalization",
  ].filter(Boolean) as string[];
  const mapLatestWorkspaces = (
    mapper: (entry: WorkspaceSummary) => WorkspaceSummary
  ) => {
    const latest = useWorkspaceStore.getState().workspaces;
    setWorkspaces(latest.map(mapper));
  };
  // Show workspace details when a workspace is selected
  if (selectedItemId === "workspace" && selectedWorkspace) {
    return (
      <div className="settings-content-scrollbar h-full overflow-y-auto px-5 pt-5 pb-0">
        <WorkspaceDetails
          workspace={selectedWorkspace}
          onAvatarUpload={async (file) => {
            const previousAvatarUrl = selectedWorkspace.iconUrl ?? undefined;
            const optimisticAvatarUrl = URL.createObjectURL(file);
            const canRenderImageUrl = (url: string) =>
              new Promise<boolean>((resolve) => {
                const image = new Image();
                const timeout = window.setTimeout(() => resolve(false), 3000);
                image.onload = () => {
                  clearTimeout(timeout);
                  resolve(true);
                };
                image.onerror = () => {
                  clearTimeout(timeout);
                  resolve(false);
                };
                image.src = url;
              });
            mapLatestWorkspaces((entry) =>
              entry.id === selectedWorkspace.id
                ? {
                    ...entry,
                    avatarUrl: optimisticAvatarUrl,
                  }
                : entry
            );
            onWorkspaceSelect?.({
              ...selectedWorkspace,
              iconUrl: optimisticAvatarUrl,
            });
            const updateResult = await api.workspaces.updateWorkspace({
              id: selectedWorkspace.id,
              avatar: file,
            });
            if (!updateResult.ok) {
              URL.revokeObjectURL(optimisticAvatarUrl);
              mapLatestWorkspaces((entry) =>
                entry.id === selectedWorkspace.id
                  ? {
                      ...entry,
                      avatarUrl: previousAvatarUrl,
                    }
                  : entry
              );
              onWorkspaceSelect?.({
                ...selectedWorkspace,
                iconUrl: previousAvatarUrl,
              });
              notify.error(appErrorMessage(updateResult.error, { scope: "workspace" }));
              return false;
            }
            const merged = mergeWorkspaceDetails(
              selectedWorkspace,
              updateResult.data,
              userId
            );
            const backendAvatarUrl = (merged.iconUrl ?? "").trim();
            const shouldSwapToBackend =
              backendAvatarUrl.length > 0 &&
              backendAvatarUrl !== optimisticAvatarUrl &&
              (await canRenderImageUrl(backendAvatarUrl));
            const resolvedAvatarUrl = shouldSwapToBackend
              ? merged.iconUrl
              : optimisticAvatarUrl;
            mapLatestWorkspaces((entry) =>
              entry.id === merged.id
                ? {
                    ...entry,
                    avatarUrl: resolvedAvatarUrl ?? entry.avatarUrl,
                  }
                : entry
            );
            onWorkspaceSelect?.({
              ...merged,
              iconUrl: resolvedAvatarUrl,
            });
            if (shouldSwapToBackend) {
              URL.revokeObjectURL(optimisticAvatarUrl);
            }
            notify.success("Workspace thumbnail updated successfully");
            return true;
          }}
          onSave={async (data) => {
            const updateResult = await api.workspaces.updateWorkspace({
              id: selectedWorkspace.id,
              name: data.name,
              description: data.description,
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
            mapLatestWorkspaces((entry) =>
              entry.id === merged.id
                ? {
                    ...entry,
                    name: merged.name,
                    description: merged.description ?? entry.description,
                    avatarUrl: merged.iconUrl ?? entry.avatarUrl,
                  }
                : entry
            );
            onWorkspaceSelect?.(merged);
            notify.success("Workspace updated successfully");
            return true;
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
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <PeopleDetails />
      </div>
    );
  }

  if (selectedItemId === "account") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <AccountDetails />
      </div>
    );
  }

  if (selectedItemId === "integrations") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <IntegrationsDetails />
      </div>
    );
  }

  if (selectedItemId === "privacy-security") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <PrivacySecurityDetails />
      </div>
    );
  }

  if (selectedItemId === "project-knowledge") {
    if (!allowProjectKnowledge) {
      return (
        <div className="settings-scrollbar h-full overflow-y-auto p-5">
          <KnowledgeBaseDetails mode="workspace" />
        </div>
      );
    }
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <KnowledgeBaseDetails mode="project" />
      </div>
    );
  }

  if (selectedItemId === "workspace-knowledge") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <KnowledgeBaseDetails mode="workspace" />
      </div>
    );
  }

  if (selectedItemId === "knowledge-base") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "h-full overflow-y-auto p-5")}>
        <KnowledgeBaseDetails mode={allowProjectKnowledge ? "project" : "workspace"} />
      </div>
    );
  }

  if (selectedItemId === "domains") {
    return (
      <div className="settings-scrollbar h-full overflow-y-auto p-5">
        <DomainsDetails />
      </div>
    );
  }

  if (
    selectedItemId === "project-settings" ||
    selectedItemId === "connectors" ||
    selectedItemId === "website-info"
  ) {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "flex h-full flex-col items-center justify-center overflow-y-auto p-5")}>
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
      <div onScroll={handleScroll} className={cn(scrollClass, "flex h-full flex-col items-center justify-center overflow-y-auto p-5")}>
        <h2 className="text-lg font-semibold text-[var(--n0-text-primary)] mb-4">Labs</h2>
        <p className="text-sm text-[var(--n0-text-secondary)]">Labs coming soon...</p>
      </div>
    );
  }

  if (selectedItemId === "cookies") {
    return (
      <div onScroll={handleScroll} className={cn(scrollClass, "flex h-full flex-col overflow-y-auto bg-[#FBFCFE] p-6")}>
        <div className="max-w-[560px] space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[#192028]">
              Cookie preferences
            </h2>
            <p className="text-sm leading-6 text-[#6A6E72]">
              Review or update your consent choices at any time. Changes are
              applied immediately so analytics, advertising, and personalization
              scripts follow your latest preferences.
            </p>
          </div>

          <div className="rounded-[20px] border border-[#E3ECF5] bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-[#192028]">
                Active categories:
              </span>
              {enabledPreferences.map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#24437C]"
                >
                  {item}
                </span>
              ))}
            </div>

            <p className="mt-4 text-sm leading-6 text-[#6A6E72]">
              Essential cookies stay enabled for core functionality. Optional
              categories can be updated from the preferences modal whenever you
              need.
            </p>

            <ManageCookiesButton
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] px-5 text-sm font-medium text-white shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)] transition-transform hover:scale-[1.01]"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div onScroll={handleScroll} className={cn(scrollClass, "flex h-full items-center justify-center overflow-y-auto p-5")}>
      <p className=" text-sm text-[var(--n0-text-secondary)]">
        Select a menu item to get started
      </p>
    </div>
  );
}


