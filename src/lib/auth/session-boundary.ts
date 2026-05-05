type AuthTokenType = "oauth" | "email";
type AuthMode = "login" | "signup";
type AuthFlow = "login" | "signup";
type OnboardingStatus = "completed" | "skipped";

export const SESSION_STORAGE_KEYS = {
  accessToken: "n0_access_token",
  refreshToken: "n0_refresh_token",
  tokenType: "n0_token_type",
  tokenExpiry: "n0_token_expiry",
  emailVerifiedUserId: "n0_email_verified_user_id",
  authFlow: "n0_auth_flow",
  promptDraft: "n0_prompt_draft",
  onboardingDraft: "n0_onboarding_draft",
  onboardingCompleted: "n0_onboarding_completed",
  onboardingStatus: "n0_onboarding_status",
} as const;

export const SESSION_EVENTS = {
  authChanged: "n0-auth-changed",
  authOpen: "n0-auth-open",
} as const;

type LoginOptions = {
  accessToken: string;
  refreshToken?: string | null;
  tokenType: AuthTokenType;
  expiresIn?: number | null;
  expiresAt?: number | null;
  emit?: boolean;
};

type LogoutOptions = {
  emit?: boolean;
};

const getStorage = () =>
  typeof window !== "undefined" ? window.localStorage : null;

const getItem = (key: string) => getStorage()?.getItem(key) ?? null;
const setItem = (key: string, value: string) => getStorage()?.setItem(key, value);
const removeItem = (key: string) => getStorage()?.removeItem(key);

const resolveExpiry = (opts: LoginOptions): number | null => {
  if (Number.isFinite(opts.expiresAt)) {
    return Number(opts.expiresAt);
  }
  if (Number.isFinite(opts.expiresIn)) {
    return Math.floor(Date.now() / 1000) + Number(opts.expiresIn);
  }
  return null;
};

const emitAuthChanged = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_EVENTS.authChanged));
};

const emitAuthOpen = (mode: AuthMode) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(SESSION_EVENTS.authOpen, { detail: { mode } })
  );
};

const addAuthChangedListener = (listener: EventListener) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SESSION_EVENTS.authChanged, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(SESSION_EVENTS.authChanged, listener);
    window.removeEventListener("storage", listener);
  };
};

const addAuthOpenListener = (listener: EventListener) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SESSION_EVENTS.authOpen, listener);
  return () => window.removeEventListener(SESSION_EVENTS.authOpen, listener);
};

const getTokenSnapshot = () => ({
  accessToken: getItem(SESSION_STORAGE_KEYS.accessToken),
  refreshToken: getItem(SESSION_STORAGE_KEYS.refreshToken),
  tokenType: getItem(SESSION_STORAGE_KEYS.tokenType),
  tokenExpiry: getItem(SESSION_STORAGE_KEYS.tokenExpiry),
});

const login = (opts: LoginOptions) => {
  setItem(SESSION_STORAGE_KEYS.accessToken, opts.accessToken);
  if (opts.refreshToken && opts.refreshToken.trim().length > 0) {
    setItem(SESSION_STORAGE_KEYS.refreshToken, opts.refreshToken);
  } else {
    removeItem(SESSION_STORAGE_KEYS.refreshToken);
  }
  setItem(SESSION_STORAGE_KEYS.tokenType, opts.tokenType);
  const expiry = resolveExpiry(opts);
  if (expiry !== null) {
    setItem(SESSION_STORAGE_KEYS.tokenExpiry, String(expiry));
  } else {
    removeItem(SESSION_STORAGE_KEYS.tokenExpiry);
  }
  if (opts.emit !== false) {
    emitAuthChanged();
  }
};

const logout = (opts: LogoutOptions = {}) => {
  removeItem(SESSION_STORAGE_KEYS.accessToken);
  removeItem(SESSION_STORAGE_KEYS.refreshToken);
  removeItem(SESSION_STORAGE_KEYS.tokenType);
  removeItem(SESSION_STORAGE_KEYS.tokenExpiry);
  removeItem(SESSION_STORAGE_KEYS.emailVerifiedUserId);
  removeItem(SESSION_STORAGE_KEYS.authFlow);
  removeItem(SESSION_STORAGE_KEYS.promptDraft);
  removeItem(SESSION_STORAGE_KEYS.onboardingDraft);
  removeItem(SESSION_STORAGE_KEYS.onboardingCompleted);
  removeItem(SESSION_STORAGE_KEYS.onboardingStatus);
  if (opts.emit !== false) {
    emitAuthChanged();
  }
};

const syncFromOAuthHash = () => {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash?.replace("#", "");
  if (!hash) return null;

  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const expiresInRaw = params.get("expires_in");
  const expiresIn = expiresInRaw ? Number(expiresInRaw) : null;

  if (!accessToken) return null;

  login({
    accessToken,
    refreshToken,
    tokenType: "oauth",
    expiresIn,
  });

  return { accessToken };
};

export const sessionBoundary = {
  storage: {
    keys: SESSION_STORAGE_KEYS,
    getItem,
    setItem,
    removeItem,
  },
  events: {
    names: SESSION_EVENTS,
    emitAuthChanged,
    emitAuthOpen,
    addAuthChangedListener,
    addAuthOpenListener,
  },
  auth: {
    login,
    logout,
    syncFromOAuthHash,
    getTokenSnapshot,
    getAccessToken: () => getItem(SESSION_STORAGE_KEYS.accessToken),
    getTokenType: () => getItem(SESSION_STORAGE_KEYS.tokenType),
    setAuthFlow: (flow: AuthFlow) => setItem(SESSION_STORAGE_KEYS.authFlow, flow),
    getAuthFlow: () => getItem(SESSION_STORAGE_KEYS.authFlow) as AuthFlow | null,
    isAuthenticated: () => Boolean(getItem(SESSION_STORAGE_KEYS.accessToken)),
    markEmailVerifiedForUser: (userId: string) => {
      const normalized = userId.trim();
      if (!normalized) return;
      setItem(SESSION_STORAGE_KEYS.emailVerifiedUserId, normalized);
    },
    getEmailVerifiedUserId: () => getItem(SESSION_STORAGE_KEYS.emailVerifiedUserId),
  },
  promptDraft: {
    get: () => getItem(SESSION_STORAGE_KEYS.promptDraft),
    set: (value: string) => setItem(SESSION_STORAGE_KEYS.promptDraft, value),
    clear: () => removeItem(SESSION_STORAGE_KEYS.promptDraft),
  },
  onboardingDraft: {
    get: () => getItem(SESSION_STORAGE_KEYS.onboardingDraft),
    set: (value: string) => setItem(SESSION_STORAGE_KEYS.onboardingDraft, value),
    clear: () => removeItem(SESSION_STORAGE_KEYS.onboardingDraft),
    markCompleted: (status: OnboardingStatus = "completed") => {
      setItem(SESSION_STORAGE_KEYS.onboardingCompleted, "true");
      setItem(SESSION_STORAGE_KEYS.onboardingStatus, status);
    },
    getStatus: () => getItem(SESSION_STORAGE_KEYS.onboardingStatus) as OnboardingStatus | null,
    clearStatus: () => removeItem(SESSION_STORAGE_KEYS.onboardingStatus),
  },
};

export type { AuthFlow, AuthMode, AuthTokenType, OnboardingStatus };
