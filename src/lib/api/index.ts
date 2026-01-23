import type { ApiLayer } from "./contracts";
import { supabaseApi } from "./providers/supabase";

// Swap this to a backend provider later without touching the UI layers.
const api: ApiLayer = supabaseApi;

export { api };
export type { ApiLayer, AuthApi, ProjectApi, ProjectHistoryApi } from "./contracts";
