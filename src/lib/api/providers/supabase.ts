import type { ApiLayer } from "@/lib/api/contracts";
import { authApi } from "@/lib/api/auth";
import { projectApi } from "@/lib/api/projects";
import { projectHistoryApi } from "@/lib/api/project-history";
import { workspaceApi } from "@/lib/api/workspaces";

export const supabaseApi: ApiLayer = {
  auth: authApi,
  projects: projectApi,
  projectHistory: projectHistoryApi,
  workspaces: workspaceApi,
};
