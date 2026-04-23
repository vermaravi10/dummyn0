export const NEST_ENDPOINTS = {
  auth: {
    login: "/login",
    signup: "/signup",
    refresh: "/refresh",
    oauthGoogle: "/google",
    oauthGithub: "/github",
    oauthExchange: "/oauth/exchange",
    session: "/me",
    onboardingCurrent: "/onboarding/current",
    onboardingSave: "/onboarding/current/save",
    onboardingComplete: "/onboarding/current/complete",
    onboardingSkip: "/onboarding/current/skip",
    forgotPassword: "/forgot-password",
    resetPassword: "/reset-password",
    emailVerificationConfirm: "/email-verification/confirm",
    emailVerificationResend: "/email-verification/resend",
    updateUser: (userId: string) => `/api/users/${userId}`,
  },
  workspaces: {
    create: "/workspaces",
    my: "/workspaces/list",
    get: "/workspaces/get",
    update: "/workspaces/update",
    byUser: (userId: string) => `/workspaces/user/${userId}`,
    byId: (workspaceId: string) => `/workspaces/${workspaceId}`,
  },
  projects: {
    createFromPrompt: "/projects/from-prompt",
    create: "/projects",
    createVersion: "/projects/versions",
    chatByProjectId: (projectId: string) => `/projects/${projectId}/chat`,
  },
  projectHistory: {
    userProjects: "/projects/by-workspace",
    promptHistory: (projectId: string) => `/projects/${projectId}/prompt-history`,
  },
} as const;

