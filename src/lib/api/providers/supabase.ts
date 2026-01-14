import type { ApiLayer } from "@/lib/api/contracts";
import { authApi } from "@/lib/api/auth";
import { projectApi } from "@/lib/api/projects";

export const supabaseApi: ApiLayer = {
  auth: authApi,
  projects: projectApi,
};
