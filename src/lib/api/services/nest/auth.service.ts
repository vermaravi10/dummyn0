import { ApiError } from "@/lib/api/client";
import type { AuthResponse, Session } from "@/lib/api/auth";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import type { HttpClient } from "@/lib/api/client/http-client";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { unwrapData } from "@/lib/api/services/nest/common";
import { useUserStore } from "@/stores/user.store";

type SessionEnvelope = { session: Session };

let authListenerInitialized = false;

const initAuthListener = () => {
  if (authListenerInitialized || typeof window === "undefined") return;
  authListenerInitialized = true;
};

const normalizeSession = (input: unknown): Session => {
  const value = (input ?? {}) as Record<string, unknown>;
  const userContainer =
    (value.user as Record<string, unknown> | undefined) ??
    (value.me as Record<string, unknown> | undefined) ??
    (value.account as Record<string, unknown> | undefined) ??
    null;
  const profileRaw =
    (value.profile as Record<string, unknown> | undefined) ?? userContainer ??
    null;
  const profile =
    profileRaw && typeof profileRaw === "object"
      ? {
        id: String(profileRaw.id ?? value.userId ?? value.user_id ?? value.id ?? ""),
        full_name:
          (profileRaw.full_name as string | undefined | null) ??
          (profileRaw.fullName as string | undefined | null) ??
          (profileRaw.displayName as string | undefined | null) ??
          (profileRaw.name as string | undefined | null) ??
          null,
        email:
          (profileRaw.email as string | undefined | null) ??
          (value.email as string | undefined | null) ??
          null,
        platform_preferences:
          (profileRaw.platform_preferences as string[] | undefined | null) ??
          (profileRaw.platformPreferences as string[] | undefined | null) ??
          null,
        project_type:
          (profileRaw.project_type as string | undefined | null) ??
          (profileRaw.projectType as string | undefined | null) ??
          null,
      }
      : null;

  const userId =
    (value.userId as string | undefined) ??
    (value.user_id as string | undefined) ??
    (value.id as string | undefined) ??
    (userContainer?.id as string | undefined) ??
    (profile?.id ?? undefined);

  if (!userId) {
    throw new ApiError(400, NEST_API_ERROR_MESSAGES.missingUserIdentifier, {
      message: NEST_API_ERROR_MESSAGES.missingUserIdentifier,
      code: NEST_API_ERROR_CODES.missingUserId,
    });
  }

  const tokens = (value.tokens as Record<string, unknown> | undefined) ?? undefined;

  return {
    userId,
    email:
      (value.email as string | undefined | null) ??
      (userContainer?.email as string | undefined | null) ??
      (profile?.email ?? null) ??
      null,
    accessToken:
      (value.accessToken as string | undefined | null) ??
      (value.access_token as string | undefined | null) ??
      (tokens?.accessToken as string | undefined | null) ??
      (tokens?.access_token as string | undefined | null) ??
      null,
    refreshToken:
      (value.refreshToken as string | undefined | null) ??
      (value.refresh_token as string | undefined | null) ??
      (tokens?.refreshToken as string | undefined | null) ??
      (tokens?.refresh_token as string | undefined | null) ??
      null,
    profile,
    workspaceName:
      (value.workspaceName as string | undefined | null) ??
      (value.workspace_name as string | undefined | null) ??
      null,
  };
};

const persistSession = (session: Session | null, tokenType: "email" | "oauth" = "email") => {
  const { setUser } = useUserStore.getState();
  if (!session?.userId) {
    clearStoredSession();
    return;
  }

  if (session.accessToken) {
    sessionBoundary.auth.login({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken ?? null,
      tokenType,
      emit: false,
    });
  } else {
    sessionBoundary.auth.logout({ emit: false });
  }

  setUser({
    userId: session.userId,
    email: session.email ?? null,
    name: session.profile?.full_name ?? null,
    workspaceName: session.workspaceName ?? null,
  });
  sessionBoundary.events.emitAuthChanged();
};

const clearStoredSession = () => {
  sessionBoundary.auth.logout({ emit: false });
  useUserStore.getState().clearUser();
  sessionBoundary.events.emitAuthChanged();
};

export const createNestAuthService = (http: HttpClient) => ({
  async login(email: string, password: string): Promise<AuthResponse> {
    initAuthListener();
    const payload = await http.post<AuthResponse | { data: SessionEnvelope } | Record<string, unknown>>(
      NEST_ENDPOINTS.auth.login,
      { email, password }
    );
    const data = unwrapData(payload);
    const session =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    persistSession(session, "email");
    return { data: { session } } satisfies AuthResponse;
  },

  async signup(email: string, password: string, name: string = 'xyz'): Promise<AuthResponse> {
    initAuthListener();
    const payload = await http.post<AuthResponse | { data: SessionEnvelope } | Record<string, unknown>>(
      NEST_ENDPOINTS.auth.signup,
      {
        email,
        password,
        displayName: name,
        timezone: "Asia/Kolkata",
        locale: "en-IN"
      }
    );
    const data = unwrapData(payload);
    const session =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    persistSession(session, "email");
    return { data: { session } } satisfies AuthResponse;
  },

  async oauthLogin(provider: "google" | "github", redirectTo?: string) {
    initAuthListener();
    const endpoint =
      provider === "google" ? NEST_ENDPOINTS.auth.oauthGoogle : NEST_ENDPOINTS.auth.oauthGithub;
    const payload = await http.get<{ data?: { url: string }; url?: string }>(
      endpoint,
      {
        query: {
          redirectTo,
        },
      }
    );
    const data = unwrapData(payload);
    const url = (data as { url?: string }).url;
    return { data: { url: url ?? "" } };
  },

  async logout() {
    initAuthListener();
    clearStoredSession();
    const { clearPlaygroundStores } = await import("@/lib/store-cleanup");
    clearPlaygroundStores();
    return { data: null };
  },

  async getSession(): Promise<AuthResponse> {
    initAuthListener();
    const payload = await http.get<AuthResponse | { data: SessionEnvelope } | Record<string, unknown>>(
      NEST_ENDPOINTS.auth.session
    );
    const data = unwrapData(payload);
    const session =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    const tokenType =
      sessionBoundary.auth.getTokenType()?.toLowerCase() === "oauth" ? "oauth" : "email";
    persistSession(session, tokenType);
    return { data: { session } } satisfies AuthResponse;
  },

  async checkProfileGate(userId?: string) {
    initAuthListener();
    const payload = await http.get<AuthResponse | { data: SessionEnvelope } | Record<string, unknown>>(
      NEST_ENDPOINTS.auth.session
    );
    const data = unwrapData(payload);
    const session =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    const profile = session.profile ?? null;
    const resolvedUserId = userId ?? session.userId ?? null;
    if (!resolvedUserId || !profile) {
      return { status: "missing" as const, profile: null };
    }
    const hasDisplayName = Boolean(profile.full_name && profile.full_name.trim().length > 0);
    return {
      status: hasDisplayName ? ("complete" as const) : ("incomplete" as const),
      profile,
    };
  },

  async initializeUser(
    userId: string,
    fullName?: string,
    email?: string,
    platformPreferences?: string[],
    projectType?: string | null
  ) {
    if (!userId) {
      throw new ApiError(400, NEST_API_ERROR_MESSAGES.missingUserId, {
        code: NEST_API_ERROR_CODES.missingUserId,
      });
    }
    await http.patch(NEST_ENDPOINTS.auth.updateUser(userId), {
      displayName: fullName,
      email,
      platformPreferences,
      projectType,
    });
    const data = {
      initialized: true,
      profile: fullName
        ? {
          id: userId,
          full_name: fullName,
          email: email ?? null,
          platform_preferences: platformPreferences ?? null,
          project_type: projectType ?? null,
        }
        : undefined,
      workspaceName: fullName
        ? `${fullName.trim().split(" ")?.[0] ?? fullName}'s Workspace`
        : null,
    };
    return { data };
  },
});
