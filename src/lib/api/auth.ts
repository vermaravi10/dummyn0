import { ApiError } from "./client";
import { ApiResult } from "./types";
import {
  WORKSPACE_MEMBER_ROLES,
  WORKSPACE_MEMBER_STATUSES,
} from "@/lib/constants/api-constants";
import {
  AUTH_ENDPOINTS,
  REST_ENDPOINTS,
  SUPABASE_TABLES,
} from "@/lib/api/endpoint";
import {
  buildSupabaseAuthHeaders,
  clearStoredTokens,
  getStoredTokens,
  getValidAccessToken,
  storeTokens,
  supabaseAnonKey,
} from "@/lib/api/supabase-session";
import { useUserStore } from "@/stores/user.store";
import { sessionBoundary } from "@/lib/auth/session-boundary";

export type Profile = {
  id: string;
  full_name?: string | null;
  email?: string | null;
  platform_preferences?: string[] | null;
  project_type?: string | null;
  is_email_verified?: boolean | null;
};

export type Session = {
  userId: string;
  email: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  profile?: Profile | null;
  workspaceName?: string | null;
};
export type AuthResponse = ApiResult<{ session: Session }>;

let authListenerInitialized = false;

const initAuthListener = () => {
  if (authListenerInitialized || typeof window === "undefined") return;
  authListenerInitialized = true;
};

type SupabaseUser = {
  id: string;
  email: string | null;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  identities?: unknown[] | null;
};

type SupabaseSession = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  token_type?: string;
  user?: SupabaseUser;
};

const persistSupabaseSession = (
  session: SupabaseSession | null,
  payload?: Session | null,
) => {
  if (typeof window === "undefined") return;
  const { setUser } = useUserStore.getState();
  if (!session || !session.user) {
    if (payload?.userId) {
      setUser({
        userId: payload.userId,
        email: payload.email ?? null,
        name: payload.profile?.full_name ?? null,
        workspaceName: payload.workspaceName ?? null,
      });
      sessionBoundary.events.emitAuthChanged();
      return;
    }
    clearStoredSession();
    return;
  }

  const user = session.user;
  const fullName =
    payload?.profile?.full_name ||
    (user.user_metadata as any)?.full_name ||
    (user.user_metadata as any)?.name ||
    "";
  const email = user.email ?? payload?.email ?? "";
  const userId = user.id;
  const provider = (user.app_metadata as any)?.provider;
  const tokenType = provider && provider !== "email" ? "oauth" : "email";

  storeTokens(session);
  setUser({
    userId,
    email: email || null,
    name: fullName || null,
  });
  sessionBoundary.storage.setItem(
    sessionBoundary.storage.keys.tokenType,
    tokenType,
  );
  if (payload?.workspaceName) {
    setUser({ workspaceName: payload.workspaceName });
  }
  sessionBoundary.events.emitAuthChanged();
};

const clearStoredSession = () => {
  if (typeof window === "undefined") return;
  clearStoredTokens();
  useUserStore.getState().clearUser();
  sessionBoundary.storage.removeItem(sessionBoundary.storage.keys.tokenType);
  sessionBoundary.storage.removeItem(sessionBoundary.storage.keys.tokenExpiry);
  sessionBoundary.events.emitAuthChanged();
};

const toApiError = (
  status: number,
  message: string,
  payload?: unknown,
): never => {
  throw new ApiError(status, message, payload);
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const restFetch = async <T>(
  url: string,
  opts: {
    method: string;
    body?: unknown;
    headers?: Record<string, string>;
    token?: string;
  },
) => {
  const token = opts.token ?? (await getValidAccessToken());
  const res = await fetch(url, {
    method: opts.method,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...opts.headers,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const payload = await safeJson(res);
  if (!res.ok) {
    toApiError(
      res.status,
      (payload as any)?.message ?? "Request failed",
      payload,
    );
  }
  return payload as T;
};

const getProfileRow = async (userId: string, token: string) => {
  const rows = await restFetch<Profile[]>(
    `${REST_ENDPOINTS.table(SUPABASE_TABLES.profile)}?select=id,full_name,email,platform_preferences,project_type&id=eq.${userId}&limit=1`,
    { method: "GET", token },
  );
  return rows[0] ?? null;
};

const authFetch = async <T>(
  url: string,
  body?: Record<string, unknown>,
  headers?: Record<string, string>,
) => {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await safeJson(res);
  if (!res.ok) {
    toApiError(
      res.status,
      (payload as any)?.message ?? "Auth request failed",
      payload,
    );
  }
  return payload as T;
};

const publicRestFetch = async <T>(url: string) => {
  const res = await fetch(url, {
    method: "GET",
    headers: {
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
  });
  const payload = await safeJson(res);
  if (!res.ok) {
    return { ok: false, payload } as const;
  }
  return { ok: true, payload: payload as T } as const;
};

const checkProfileExistsByEmail = async (email: string) => {
  if (!email) return false;
  const url = `${REST_ENDPOINTS.table(SUPABASE_TABLES.profile)}?select=id&email=eq.${encodeURIComponent(
    email,
  )}&limit=1`;
  const res = await publicRestFetch<{ id: string }[] | null>(url);
  if (!res.ok) {
    return false;
  }
  const rows = res.payload;
  return Array.isArray(rows) && rows.length > 0;
};

const buildSessionPayload = async (
  session: SupabaseSession | null,
  user: SupabaseUser | null,
): Promise<Session> => {
  const userId = user?.id ?? session?.user?.id ?? null;
  const email = user?.email ?? session?.user?.email ?? null;
  const resolvedUserId =
    userId ??
    toApiError(400, "Missing user identifier", {
      message: "Missing user identifier",
      code: "missing_user_id",
    });

  let profile: Profile | null = null;
  const accessToken = session?.access_token ?? null;

  if (accessToken) {
    const data = await restFetch<Profile[]>(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.profile,
      )}?select=*&id=eq.${resolvedUserId}`,
      { method: "GET", token: accessToken },
    );
    profile = data[0] ?? null;
  }

  const metadata = (user?.user_metadata ??
    session?.user?.user_metadata ??
    {}) as Record<string, unknown>;
  const fullName =
    profile?.full_name ||
    (metadata.full_name as string) ||
    (metadata.name as string) ||
    null;
  const workspaceName = fullName
    ? `${fullName.split(" ")?.[0] ?? fullName}'s Workspace`
    : null;

  return {
    userId: resolvedUserId,
    email,
    accessToken: accessToken,
    refreshToken: session?.refresh_token ?? null,
    profile:
      profile ??
      (resolvedUserId
        ? {
            id: resolvedUserId,
            full_name: fullName ?? undefined,
            email: email ?? undefined,
          }
        : null),
    workspaceName,
  };
};

export const authApi = {
  async login(email: string, password: string) {
    initAuthListener();
    const data = await authFetch<SupabaseSession & { user?: SupabaseUser }>(
      AUTH_ENDPOINTS.login,
      {
        email,
        password,
      },
    );

    if (!data.user) {
      toApiError(401, "Invalid credentials", {
        message: "Invalid credentials",
        code: "invalid_credentials",
      });
    }

    const sessionPayload = await buildSessionPayload(data, data.user ?? null);
    persistSupabaseSession(data, sessionPayload);
    return { data: { session: sessionPayload } } satisfies AuthResponse;
  },

  async signup(email: string, password: string, name?: string) {
    initAuthListener();
    const exists = await checkProfileExistsByEmail(email);
    if (exists) {
      toApiError(409, "Account already exists. Please log in.", {
        message: "Account already exists. Please log in.",
        code: "user_exists",
      });
    }
    const emailRedirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/email-verification`
        : undefined;
    const signupUrl = AUTH_ENDPOINTS.signup;
    const res = await fetch(signupUrl, {
      method: "POST",
      headers: {
        apikey: supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        data: name ? { full_name: name } : undefined,
        options: emailRedirectTo ? { emailRedirectTo } : undefined,
        email_redirect_to: emailRedirectTo,
        redirect_to: emailRedirectTo,
      }),
    });
    const raw = (await safeJson(res)) as
      | (SupabaseSession & { user?: SupabaseUser; session?: SupabaseSession })
      | SupabaseUser
      | null;
    const user =
      raw && "user" in raw && raw.user
        ? raw.user
        : raw && "id" in raw
          ? raw
          : null;
    const session =
      raw && "session" in raw && raw.session
        ? raw.session
        : raw && "access_token" in raw
          ? (raw as SupabaseSession)
          : null;

    const identities = user?.identities ?? (raw as any)?.identities ?? null;
    if (
      res.ok &&
      user &&
      Array.isArray(identities) &&
      identities.length === 0
    ) {
      toApiError(409, "Account already exists. Please log in.", {
        message: "Account already exists. Please log in.",
        code: "user_exists",
      });
    }

    if (!res.ok || !user) {
      const message = (raw as any)?.message ?? "Signup failed";
      const lower = String(message).toLowerCase();
      if (lower.includes("already") || lower.includes("exists")) {
        toApiError(409, message, { message, code: "user_exists" });
      }
      toApiError(res.status || 400, message, {
        message,
        code: "signup_failed",
      });
    }

    const sessionPayload = await buildSessionPayload(session, user);
    if (session?.access_token && user) {
      persistSupabaseSession({ ...session, user }, sessionPayload);
    } else {
      persistSupabaseSession(null, sessionPayload);
    }
    return { data: { session: sessionPayload } } satisfies AuthResponse;
  },

  async oauthLogin(provider: "google" | "github", redirectTo?: string) {
    initAuthListener();
    const baseUrl = AUTH_ENDPOINTS.authorize;
    const params = new URLSearchParams({ provider });
    if (redirectTo) {
      params.set("redirect_to", redirectTo);
    }
    return { data: { url: `${baseUrl}?${params.toString()}` } };
  },

  async logout() {
    initAuthListener();
    const { refreshToken } = getStoredTokens();
    const headers = await buildSupabaseAuthHeaders();
    const res = await fetch(AUTH_ENDPOINTS.logout, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: refreshToken
        ? JSON.stringify({ refresh_token: refreshToken })
        : undefined,
    });
    if (!res.ok) {
      const payload = await safeJson(res);
      toApiError(
        res.status,
        (payload as any)?.message ?? "Logout failed",
        payload,
      );
    }
    clearStoredSession();

    // Clear playground stores on logout
    const { clearPlaygroundStores } = await import("@/lib/store-cleanup");
    clearPlaygroundStores();

    return { data: null };
  },

  async getSession() {
    initAuthListener();
    const headers = await buildSupabaseAuthHeaders();
    const res = await fetch(AUTH_ENDPOINTS.user, { headers });
    const payload = (await safeJson(res)) as SupabaseUser | null;
    if (!res.ok) {
      toApiError(
        res.status,
        (payload as any)?.message ?? "Session fetch failed",
        payload,
      );
    }
    const token = await getValidAccessToken();
    const sessionPayload = await buildSessionPayload(
      { access_token: token },
      payload ?? null,
    );
    persistSupabaseSession({ access_token: token }, sessionPayload);
    return { data: { session: sessionPayload } } satisfies AuthResponse;
  },

  async checkProfileGate(
    userId?: string,
  ): Promise<{
    status: "missing" | "incomplete" | "complete";
    profile: Profile | null;
  }> {
    initAuthListener();
    const token = await getValidAccessToken();
    let resolvedUserId = userId;
    if (!resolvedUserId) {
      const headers = await buildSupabaseAuthHeaders();
      const res = await fetch(AUTH_ENDPOINTS.user, { headers });
      const payload: any = (await safeJson(res)) as SupabaseUser | null;
      if (!res.ok || !payload?.id) {
        toApiError(
          res.status,
          (payload as any)?.message ?? "Session fetch failed",
          payload,
        );
      }
      resolvedUserId = payload.id;
    }

    if (!resolvedUserId) {
      toApiError(400, "Missing user identifier", {
        message: "Missing user identifier",
      });
    }

    const profile = await getProfileRow(resolvedUserId || "", token);
    if (!profile) {
      return { status: "missing", profile: null };
    }

    const platformPreferences = profile.platform_preferences ?? [];
    const isComplete =
      Array.isArray(platformPreferences) && platformPreferences.length > 0;
    return { status: isComplete ? "complete" : "incomplete", profile };
  },

  async initializeUser(
    userIdInput: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null,
  ) {
    initAuthListener();
    let authToken: string;
    try {
      authToken = await getValidAccessToken();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        toApiError(401, "Please verify your email before continuing.", {
          message: "Please verify your email before continuing.",
          code: "email_not_confirmed",
        });
      }
      throw err;
    }
    let userId = userIdInput;

    if (!userId) {
      const headers = await buildSupabaseAuthHeaders();
      const res = await fetch(AUTH_ENDPOINTS.user, { headers });
      const payload: any = (await safeJson(res)) as SupabaseUser | null;
      if (!res.ok || !payload?.id) {
        toApiError(400, "Missing userId", {
          message: "Missing userId",
          code: "missing_user_id",
        });
      }
      userId = payload.id;
      if (typeof window !== "undefined") {
        useUserStore.getState().setUser({
          userId,
          email: payload.email ?? null,
        });
      }
    }

    const profilePayload: Record<string, unknown> = { id: userId };
    if (fullName !== undefined) profilePayload.full_name = fullName;
    if (email !== undefined) profilePayload.email = email;
    if (Array.isArray(platformPreferences)) {
      profilePayload.platform_preferences = platformPreferences;
    }
    if (projectType !== undefined) profilePayload.project_type = projectType;
    profilePayload.updated_at = new Date().toISOString();

    await restFetch(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.profile)}?on_conflict=id`,
      {
        method: "POST",
        token: authToken,
        headers: { Prefer: "resolution=merge-duplicates" },
        body: profilePayload,
      },
    );

    const firstName = fullName?.trim()?.split(" ")?.[0];
    const workspaceName = firstName
      ? `${firstName}'s Workspace`
      : "My Workspace";
    const workspaceRows = await restFetch<any[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaces)}?select=*`,
      {
        method: "POST",
        token: authToken,
        headers: { Prefer: "return=representation" },
        body: {
          name: workspaceName,
          owner_id: userId,
        },
      },
    );
    const workspace = workspaceRows[0];

    if (!workspace) {
      toApiError(500, "Failed to create workspace", {
        message: "Failed to create workspace",
        code: "workspace_failed",
      });
    }

    await restFetch(REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers), {
      method: "POST",
      token: authToken,
      body: {
        workspace_id: (workspace as any).id,
        user_id: userId,
        role: WORKSPACE_MEMBER_ROLES.owner,
        status: WORKSPACE_MEMBER_STATUSES.active,
      },
    });

    const profileRows = await restFetch<Profile[]>(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.profile,
      )}?select=*&id=eq.${userId}`,
      { method: "GET", token: authToken },
    );

    const profileRow = profileRows[0] ?? null;

    return {
      data: {
        initialized: true,
        workspaceName,
        profile: profileRow,
      },
    };
  },
};
