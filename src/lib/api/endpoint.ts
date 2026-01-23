const rawSupabaseBaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!rawSupabaseBaseUrl) {
  throw new Error("Environment variable NEXT_PUBLIC_SUPABASE_URL is not set");
}
export const SUPABASE_BASE_URL = rawSupabaseBaseUrl;
const authBase = `${SUPABASE_BASE_URL}/auth/v1`;
const restBase = `${SUPABASE_BASE_URL}/rest/v1`;
const storageBase = `${SUPABASE_BASE_URL}/storage/v1`;

export const AUTH_ENDPOINTS = {
  base: authBase,
  signup: `${authBase}/signup`,
  login: `${authBase}/token?grant_type=password`,
  refresh: `${authBase}/token?grant_type=refresh_token`,
  token: `${authBase}/token`,
  logout: `${authBase}/logout`,
  user: `${authBase}/user`,
  authorize: `${authBase}/authorize`,
};

export const REST_ENDPOINTS = {
  base: restBase,
  table: (table: string) => `${restBase}/${table}`,
  tables: {
    profile: "profile",
    workspaces: "workspaces",
    workspaceMembers: "workspace_members",
    projects: "projects",
    // projectPrompts: "project_prompts",
    projectVersions: "project_versions",
    projectChats: "project_chats",
    chatMessages: "chat_messages",
    promptsHistory: "prompts_history",
  },
};

export const STORAGE_ENDPOINTS = {
  base: storageBase,
  object: (bucket: string, path: string) =>
    `${storageBase}/object/${bucket}/${path}`,
  list: (bucket: string) => `${storageBase}/object/list/${bucket}`,
};

export const SUPABASE_TABLES = REST_ENDPOINTS.tables;
