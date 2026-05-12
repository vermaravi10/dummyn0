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
import { createReadDedupe } from "@/lib/api/services/nest/read-dedupe";
import { useUserStore } from "@/stores/user.store";

type SessionEnvelope = { session: Session };
type OnboardingSessionStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "skipped";
type OnboardingSession = {
  status: OnboardingSessionStatus;
  answers: Record<string, unknown>;
  currentQuestionKey: string | null;
};
type OnboardingFlow = {
  key: string;
  questions: Array<{ key: string } & Record<string, unknown>>;
};
type OnboardingCurrentResponse = {
  data: {
    flow: OnboardingFlow;
    session: OnboardingSession;
  };
};

let authListenerInitialized = false;

const LOGOUT_REVOKE_FAILURE_EVENT = "n0-auth-logout-revoke-failed";
const sessionReadDedupe = createReadDedupe<AuthResponse>(1200);
const onboardingReadDedupe = createReadDedupe<OnboardingCurrentResponse>(1200);

const initAuthListener = () => {
  if (authListenerInitialized || typeof window === "undefined") return;
  authListenerInitialized = true;
};

const emitLogoutRevokeFailure = (error: unknown) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(LOGOUT_REVOKE_FAILURE_EVENT, {
      detail: {
        scope: "auth.logout",
        action: "revoke_failed",
        error:
          error instanceof Error
            ? { name: error.name, message: error.message }
            : { message: String(error) },
      },
    }),
  );
};

const clearAuthReadCache = () => {
  sessionReadDedupe.clear();
  onboardingReadDedupe.clear();
};

const encodeBase64 = (value: string): string => {
  if (typeof globalThis.btoa === "function") {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return globalThis.btoa(binary);
  }
  return Buffer.from(value, "utf-8").toString("base64");
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const extractTokens = (
  payload: unknown,
): { accessToken: string | null; refreshToken: string | null } => {
  if (!isRecord(payload)) {
    return { accessToken: null, refreshToken: null };
  }

  const data = isRecord(payload.data) ? payload.data : payload;
  const tokenBucket = isRecord(data.tokens) ? data.tokens : data;

  const accessToken =
    (typeof tokenBucket.accessToken === "string" && tokenBucket.accessToken) ||
    (typeof tokenBucket.access_token === "string" &&
      tokenBucket.access_token) ||
    null;
  const refreshToken =
    (typeof tokenBucket.refreshToken === "string" &&
      tokenBucket.refreshToken) ||
    (typeof tokenBucket.refresh_token === "string" &&
      tokenBucket.refresh_token) ||
    null;

  return { accessToken, refreshToken };
};

const normalizeSession = (input: unknown): Session => {
  const value = (input ?? {}) as Record<string, unknown>;
  const userContainer =
    (value.user as Record<string, unknown> | undefined) ??
    (value.me as Record<string, unknown> | undefined) ??
    (value.account as Record<string, unknown> | undefined) ??
    null;
  const profileRaw =
    (value.profile as Record<string, unknown> | undefined) ??
    userContainer ??
    null;
  const userMetadata = isRecord(userContainer?.user_metadata)
    ? userContainer.user_metadata
    : null;
  const profileMetadata = isRecord(profileRaw?.user_metadata)
    ? profileRaw.user_metadata
    : null;
  const resolvedEmailVerified =
    typeof profileRaw?.is_email_verified === "boolean"
      ? (profileRaw.is_email_verified as boolean)
      : typeof profileRaw?.isEmailVerified === "boolean"
        ? (profileRaw.isEmailVerified as boolean)
        : typeof profileRaw?.email_verified === "boolean"
          ? (profileRaw.email_verified as boolean)
          : typeof profileRaw?.emailVerified === "boolean"
            ? (profileRaw.emailVerified as boolean)
            : typeof value.is_email_verified === "boolean"
              ? (value.is_email_verified as boolean)
              : typeof value.isEmailVerified === "boolean"
                ? (value.isEmailVerified as boolean)
                : typeof value.email_verified === "boolean"
                  ? (value.email_verified as boolean)
                  : typeof value.emailVerified === "boolean"
                    ? (value.emailVerified as boolean)
                    : typeof profileMetadata?.email_verified === "boolean"
                      ? (profileMetadata.email_verified as boolean)
                      : typeof profileMetadata?.emailVerified === "boolean"
                        ? (profileMetadata.emailVerified as boolean)
                        : typeof userMetadata?.email_verified === "boolean"
                          ? (userMetadata.email_verified as boolean)
                          : typeof userMetadata?.emailVerified === "boolean"
                            ? (userMetadata.emailVerified as boolean)
                            : null;
  const profile =
    profileRaw && typeof profileRaw === "object"
      ? {
          id: String(
            profileRaw.id ?? value.userId ?? value.user_id ?? value.id ?? "",
          ),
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
          is_email_verified: resolvedEmailVerified,
        }
      : null;

  const userId =
    (value.userId as string | undefined) ??
    (value.user_id as string | undefined) ??
    (value.id as string | undefined) ??
    (userContainer?.id as string | undefined) ??
    profile?.id ??
    undefined;

  if (!userId) {
    throw new ApiError(400, NEST_API_ERROR_MESSAGES.missingUserIdentifier, {
      message: NEST_API_ERROR_MESSAGES.missingUserIdentifier,
      code: NEST_API_ERROR_CODES.missingUserId,
    });
  }

  const tokens =
    (value.tokens as Record<string, unknown> | undefined) ?? undefined;

  return {
    userId,
    email:
      (value.email as string | undefined | null) ??
      (userContainer?.email as string | undefined | null) ??
      profile?.email ??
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

const persistSession = (
  session: Session | null,
  tokenType: "email" | "oauth" = "email",
) => {
  const prevState = useUserStore.getState();
  const { setUser } = prevState;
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
    // /api/auth/me may not return tokens. Keep existing local tokens intact.
    const existingAccessToken = sessionBoundary.auth.getAccessToken();
    if (existingAccessToken) {
      const existingRefreshToken = sessionBoundary.storage.getItem(
        sessionBoundary.storage.keys.refreshToken,
      );
      sessionBoundary.auth.login({
        accessToken: existingAccessToken,
        refreshToken: existingRefreshToken,
        tokenType,
        emit: false,
      });
    }
  }

  const incomingEmail =
    typeof session.email === "string" ? session.email.trim() : "";
  const incomingName =
    typeof session.profile?.full_name === "string"
      ? session.profile.full_name.trim()
      : "";
  const incomingWorkspace =
    typeof session.workspaceName === "string"
      ? session.workspaceName.trim()
      : "";

  // Session responses from /auth/session often omit profile.full_name while
  // still being valid — never clear a previously hydrated display name.
  const mergedEmail = incomingEmail || prevState.email || null;
  const mergedName = incomingName || prevState.name || null;
  const mergedWorkspaceName =
    incomingWorkspace || prevState.workspaceName || null;

  setUser({
    userId: session.userId,
    email: mergedEmail,
    name: mergedName,
    workspaceName: mergedWorkspaceName,
  });
  sessionBoundary.events.emitAuthChanged();
};

const clearStoredSession = () => {
  clearAuthReadCache();
  sessionBoundary.auth.logout({ emit: false });
  useUserStore.getState().clearUser();
  sessionBoundary.events.emitAuthChanged();
};

const getAuthHeader = () => {
  const accessToken = sessionBoundary.auth.getAccessToken();
  if (!accessToken) {
    throw new ApiError(401, "Missing access token", {
      code: NEST_API_ERROR_CODES.unauthorized,
    });
  }
  return { Authorization: `Bearer ${accessToken}` };
};

const parseOnboardingSession = (value: unknown): OnboardingSession => {
  const raw = isRecord(value) ? value : {};
  const statusCandidate = raw.status;
  const status: OnboardingSessionStatus =
    statusCandidate === "not_started" ||
    statusCandidate === "in_progress" ||
    statusCandidate === "completed" ||
    statusCandidate === "skipped"
      ? statusCandidate
      : "not_started";

  return {
    status,
    answers: isRecord(raw.answers)
      ? (raw.answers as Record<string, unknown>)
      : {},
    currentQuestionKey:
      typeof raw.currentQuestionKey === "string"
        ? raw.currentQuestionKey
        : typeof raw.current_question_key === "string"
          ? raw.current_question_key
          : null,
  };
};

const parseOnboardingFlow = (
  value: unknown,
  questionsInput?: unknown,
): OnboardingFlow => {
  const raw = isRecord(value) ? value : {};
  const rawQuestions = Array.isArray(questionsInput)
    ? questionsInput
    : Array.isArray(raw.questions)
      ? raw.questions
      : [];
  const questions = rawQuestions.filter(isRecord).map((question) => {
    const key =
      typeof question.key === "string"
        ? question.key
        : typeof question.questionKey === "string"
          ? question.questionKey
          : "";
    return { ...question, key };
  });

  return {
    key:
      typeof raw.key === "string"
        ? raw.key
        : typeof raw.code === "string"
          ? raw.code
          : typeof raw.flowKey === "string"
            ? raw.flowKey
            : "default",
    questions,
  };
};

export const createNestAuthService = (http: HttpClient) => ({
  async getOnboardingCurrent() {
    return onboardingReadDedupe.run("auth:onboarding-current", async () => {
      const payload = await http.get<{ data?: Record<string, unknown> }>(
        NEST_ENDPOINTS.auth.onboardingCurrent,
        {
          headers: getAuthHeader(),
        },
      );
      const data = unwrapData(payload) as Record<string, unknown>;
      return {
        data: {
          flow: parseOnboardingFlow(data.flow, data.questions),
          session: parseOnboardingSession(data.session),
        },
      } as OnboardingCurrentResponse;
    });
  },

  async saveOnboardingCurrent(input: {
    answers: Record<string, unknown>;
    currentQuestionKey?: string;
  }) {
    const payload = await http.post<{ data?: Record<string, unknown> }>(
      NEST_ENDPOINTS.auth.onboardingSave,
      {
        answers: input.answers,
        currentQuestionKey: input.currentQuestionKey,
      },
      {
        headers: getAuthHeader(),
      },
    );
    const data = unwrapData(payload) as Record<string, unknown>;
    return {
      data: {
        saved: true,
        session: parseOnboardingSession(data.session),
      },
    };
  },

  async completeOnboardingCurrent(input: { answers: Record<string, unknown> }) {
    const payload = await http.post<{ data?: Record<string, unknown> }>(
      NEST_ENDPOINTS.auth.onboardingComplete,
      {
        answers: input.answers,
      },
      {
        headers: getAuthHeader(),
      },
    );
    const data = unwrapData(payload) as Record<string, unknown>;
    const userRaw = (data.user as Record<string, unknown> | undefined) ?? {};
    const user = isRecord(userRaw)
      ? {
          id: typeof userRaw.id === "string" ? userRaw.id : "",
          email: typeof userRaw.email === "string" ? userRaw.email : null,
          displayName:
            typeof userRaw.displayName === "string"
              ? userRaw.displayName
              : typeof userRaw.name === "string"
                ? userRaw.name
                : null,
        }
      : undefined;

    return {
      data: {
        completed: true,
        session: {
          ...parseOnboardingSession(data.session),
          status: "completed" as const,
        },
        user,
      },
    };
  },

  async skipOnboardingCurrent() {
    const payload = await http.post<{ data?: Record<string, unknown> }>(
      NEST_ENDPOINTS.auth.onboardingSkip,
      {},
      {
        headers: getAuthHeader(),
      },
    );
    const data = unwrapData(payload) as Record<string, unknown>;
    return {
      data: {
        skipped: true,
        session: {
          ...parseOnboardingSession(data.session),
          status: "skipped" as const,
        },
      },
    };
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    initAuthListener();
    clearAuthReadCache();
    const encodedPassword = encodeBase64(password);
    const payload = await http.post<
      AuthResponse | { data: SessionEnvelope } | Record<string, unknown>
    >(NEST_ENDPOINTS.auth.login, { email, password: encodedPassword });
    const data = unwrapData(payload);
    const sessionCandidate =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    const tokens = extractTokens(payload);
    const session: Session = {
      ...sessionCandidate,
      accessToken: sessionCandidate.accessToken ?? tokens.accessToken,
      refreshToken: sessionCandidate.refreshToken ?? tokens.refreshToken,
    };
    persistSession(session, "email");
    sessionBoundary.auth.markEmailVerifiedForUser(session.userId);
    return { data: { session } } satisfies AuthResponse;
  },

  async signup(
    email: string,
    password: string,
    name?: string,
  ): Promise<AuthResponse> {
    initAuthListener();
    clearAuthReadCache();
    const encodedPassword = encodeBase64(password);
    const payload = await http.post<
      AuthResponse | { data: SessionEnvelope } | Record<string, unknown>
    >(NEST_ENDPOINTS.auth.signup, {
      email,
      password: encodedPassword,
      displayName: name,
      timezone: "Asia/Kolkata",
      locale: "en-IN",
    });
    const data = unwrapData(payload);
    const sessionCandidate =
      data && typeof data === "object" && "session" in data
        ? normalizeSession((data as SessionEnvelope).session)
        : normalizeSession(data);
    const tokens = extractTokens(payload);
    const session: Session = {
      ...sessionCandidate,
      accessToken: sessionCandidate.accessToken ?? tokens.accessToken,
      refreshToken: sessionCandidate.refreshToken ?? tokens.refreshToken,
    };
    persistSession(session, "email");
    return { data: { session } } satisfies AuthResponse;
  },

  async oauthLogin(provider: "google" | "github", redirectTo?: string) {
    initAuthListener();
    const endpoint =
      provider === "google"
        ? NEST_ENDPOINTS.auth.oauthGoogle
        : NEST_ENDPOINTS.auth.oauthGithub;
    const payload = await http.get<{ data?: { url: string }; url?: string }>(
      endpoint,
      {
        query: {
          redirectTo,
        },
      },
    );
    const data = unwrapData(payload);
    const url = (data as { url?: string }).url;
    return { data: { url: url ?? "" } };
  },

  async oauthExchange(code: string): Promise<AuthResponse> {
    initAuthListener();
    clearAuthReadCache();
    const payload = await http.post<
      AuthResponse | { data: SessionEnvelope } | Record<string, unknown>
    >(NEST_ENDPOINTS.auth.oauthExchange, { code });
    const data = unwrapData(payload) as Record<string, unknown>;

    const user = (data.user as Record<string, unknown> | undefined) ?? {};
    const payloadRecord = payload as Record<string, unknown>;
    const payloadTokens = isRecord(payloadRecord.tokens)
      ? payloadRecord.tokens
      : undefined;
    const tokens: Record<string, unknown> =
      (data.tokens as Record<string, unknown> | undefined) ??
      payloadTokens ??
      {};

    const session: Session = normalizeSession({
      userId:
        user.id ?? user.userId ?? user.user_id ?? data.userId ?? data.user_id,
      email: user.email ?? data.email ?? null,
      profile: {
        id:
          user.id ??
          user.userId ??
          user.user_id ??
          data.userId ??
          data.user_id ??
          "",
        full_name:
          user.full_name ??
          user.fullName ??
          user.displayName ??
          user.name ??
          null,
        email: user.email ?? data.email ?? null,
        is_email_verified: true,
      },
      tokens: {
        accessToken:
          tokens.accessToken ?? tokens.access_token ?? data.accessToken ?? null,
        refreshToken:
          tokens.refreshToken ??
          tokens.refresh_token ??
          data.refreshToken ??
          null,
      },
      workspaceName: data.workspaceName ?? data.workspace_name ?? null,
    });

    persistSession(session, "oauth");
    // OAuth providers (Google/GitHub) return already-verified identities.
    // Persist local verified marker so route guards don't force email verification.
    sessionBoundary.auth.markEmailVerifiedForUser(session.userId);
    return { data: { session } } satisfies AuthResponse;
  },

  async forgotPassword(email: string) {
    initAuthListener();
    await http.post(NEST_ENDPOINTS.auth.forgotPassword, { email });
    return { data: null as null };
  },

  async checkResetPasswordLink(token: string) {
    initAuthListener();
    await http.get(
      `${NEST_ENDPOINTS.auth.resetPassword}/confirm?token=${encodeURIComponent(token)}`,
    );
    return { data: null as null };
  },

  async resetPassword(token: string, newPassword: string) {
    initAuthListener();
    const encodedNewPassword = encodeBase64(newPassword);
    await http.post(NEST_ENDPOINTS.auth.resetPassword, {
      token,
      newPassword: encodedNewPassword,
    });
    return { data: null as null };
  },

  async logout() {
    initAuthListener();
    clearAuthReadCache();
    const accessToken = sessionBoundary.auth.getAccessToken();
    const refreshToken = sessionBoundary.storage.getItem(
      sessionBoundary.storage.keys.refreshToken,
    );

    if (accessToken && refreshToken) {
      try {
        await http.post(NEST_ENDPOINTS.auth.logout, { refreshToken });
      } catch (error) {
        console.error(
          "[Auth] logout revoke failed, clearing local session",
          error,
        );
        emitLogoutRevokeFailure(error);
      }
    }

    clearStoredSession();
    const { clearPlaygroundStores } = await import("@/lib/store-cleanup");
    clearPlaygroundStores();
    return { data: null };
  },

  async getSession(): Promise<AuthResponse> {
    initAuthListener();
    return sessionReadDedupe.run("auth:session", async () => {
      const payload = await http.get<
        AuthResponse | { data: SessionEnvelope } | Record<string, unknown>
      >(NEST_ENDPOINTS.auth.session);
      const data = unwrapData(payload);
      const session =
        data && typeof data === "object" && "session" in data
          ? normalizeSession((data as SessionEnvelope).session)
          : normalizeSession(data);
      const tokenType =
        sessionBoundary.auth.getTokenType()?.toLowerCase() === "oauth"
          ? "oauth"
          : "email";
      persistSession(session, tokenType);
      return { data: { session } } satisfies AuthResponse;
    });
  },

  async checkProfileGate(userId?: string) {
    initAuthListener();
    const payload = await http.get<
      AuthResponse | { data: SessionEnvelope } | Record<string, unknown>
    >(NEST_ENDPOINTS.auth.session);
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
    const hasDisplayName = Boolean(
      profile.full_name && profile.full_name.trim().length > 0,
    );
    return {
      status: hasDisplayName ? ("complete" as const) : ("incomplete" as const),
      profile,
    };
  },
});
