"use client";

import { useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { appErrorMessage } from "@/lib/errors/app-error";
import { useProjectStore } from "@/stores/project.store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { KnowledgeContent } from "./KnowledgeContent";
import {
  KNOWLEDGE_MAX_WORDS,
  PROJECT_KNOWLEDGE_GUIDE_ITEMS,
  PROJECT_KNOWLEDGE_INTRO,
  PROJECT_KNOWLEDGE_TOOLTIP,
  PROJECT_KNOWLEDGE_TITLE,
  WORKSPACE_KNOWLEDGE_GUIDE_ITEMS,
  WORKSPACE_KNOWLEDGE_INTRO,
  WORKSPACE_KNOWLEDGE_TOOLTIP,
  WORKSPACE_KNOWLEDGE_TITLE,
} from "./knowledge-base-config";

const toError = (error: unknown, scope: "workspace" | "project") =>
  new Error(appErrorMessage(error, { scope }));
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const toUuidOrNull = (value?: string | null) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
};

export function KnowledgeBaseDetails({
  mode = "auto",
}: {
  mode?: "auto" | "workspace" | "project";
}) {
  const pathname = usePathname();
  const workspaceId = useWorkspaceStore((state) => state.currentWorkspaceId);
  const projectIdFromStore = useProjectStore((state) => state.currentProjectId);
  const projectIdFromPlayground = usePlaygroundStore((state) => state.projectId);
  const isProjectRoute = pathname?.startsWith("/project/");
  const routeProjectId = useMemo(() => {
    if (!isProjectRoute || !pathname) return null;
    const segments = pathname.split("/").filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? null;
    return toUuidOrNull(lastSegment);
  }, [isProjectRoute, pathname]);
  const resolvedProjectId = useMemo(
    () =>
      toUuidOrNull(projectIdFromPlayground) ??
      toUuidOrNull(routeProjectId) ??
      toUuidOrNull(projectIdFromStore),
    [projectIdFromPlayground, routeProjectId, projectIdFromStore]
  );
  const activeProjectId =
    mode === "project"
      ? resolvedProjectId
      : mode === "workspace"
      ? null
      : isProjectRoute
      ? resolvedProjectId
      : null;

  const isProjectKnowledge = Boolean(
    (mode === "project" || mode === "auto") &&
      activeProjectId &&
      workspaceId
  );

  const title = isProjectKnowledge
    ? PROJECT_KNOWLEDGE_TITLE
    : WORKSPACE_KNOWLEDGE_TITLE;
  const intro = isProjectKnowledge
    ? PROJECT_KNOWLEDGE_INTRO
    : WORKSPACE_KNOWLEDGE_INTRO;
  const inputTooltip = isProjectKnowledge
    ? PROJECT_KNOWLEDGE_TOOLTIP
    : WORKSPACE_KNOWLEDGE_TOOLTIP;
  const entityId = isProjectKnowledge ? activeProjectId : workspaceId;

  const loadKnowledge = useCallback(
    async (selectedEntityId: string) => {
      if (isProjectKnowledge) {
        if (!workspaceId) {
          throw new Error("Workspace is not selected");
        }
        const result = await api.projects.getProjectKnowledge(
          selectedEntityId,
          workspaceId
        );
        if (!result.ok) {
          throw toError(result.error, "project");
        }
        return result.data.content ?? "";
      }

      const result = await api.workspaces.getWorkspaceKnowledge(selectedEntityId);
      if (!result.ok) {
        throw toError(result.error, "workspace");
      }
      return result.data.content ?? "";
    },
    [isProjectKnowledge, workspaceId]
  );

  const updateKnowledge = useCallback(
    async (selectedEntityId: string, content: string) => {
      if (isProjectKnowledge) {
        if (!workspaceId) {
          throw new Error("Workspace is not selected");
        }
        const result = await api.projects.updateProjectKnowledge(
          selectedEntityId,
          workspaceId,
          content
        );
        if (!result.ok) {
          throw toError(result.error, "project");
        }
        return result.data.content ?? "";
      }

      const result = await api.workspaces.updateWorkspaceKnowledge(
        selectedEntityId,
        content
      );
      if (!result.ok) {
        throw toError(result.error, "workspace");
      }
      return result.data.content ?? "";
    },
    [isProjectKnowledge, workspaceId]
  );

  const guideItems = useMemo(
    () =>
      isProjectKnowledge
        ? PROJECT_KNOWLEDGE_GUIDE_ITEMS
        : WORKSPACE_KNOWLEDGE_GUIDE_ITEMS,
    [isProjectKnowledge]
  );

  return (
   <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-white pb-4 md:bg-transparent md:pb-6 focus:outline-none focus:ring-0 focus-within:outline-none focus-within:ring-0">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-full flex-col md:max-w-5xl">
        <KnowledgeContent
          title={title}
          intro={intro}
          inputTooltip={inputTooltip}
          entityId={entityId}
          maxWords={KNOWLEDGE_MAX_WORDS}
          guideItems={guideItems}
          loadKnowledge={loadKnowledge}
          updateKnowledge={updateKnowledge}
        />
      </div>
    </div>
  );
}
