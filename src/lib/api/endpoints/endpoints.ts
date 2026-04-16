export const NEST_ENDPOINTS = {
  auth: {
    login: "/api/auth/login",
    signup: "/api/auth/signup",
    refresh: "/api/auth/refresh",
    oauthGoogle: "/api/auth/google",
    oauthGithub: "/api/auth/github",
    oauthExchange: "/api/auth/oauth/exchange",
    session: "/api/auth/me",
    onboardingCurrent: "/api/auth/onboarding/current",
    onboardingSave: "/api/auth/onboarding/current/save",
    onboardingComplete: "/api/auth/onboarding/current/complete",
    onboardingSkip: "/api/auth/onboarding/current/skip",
    updateUser: (userId: string) => `/api/users/${userId}`,
  },
  workspaces: {
    create: "/api/workspaces",
    my: "/api/workspaces/list",
    byUser: (userId: string) => `/api/workspaces/user/${userId}`,
    byId: (workspaceId: string) => `/api/workspaces/${workspaceId}`,
  },
  projects: {
    createFromPrompt: "/projects/from-prompt",
    create: "/api/projects",
    createVersion: "/projects/versions",
    chatByProjectId: (projectId: string) => `/projects/${projectId}/chat`,
  },
  projectHistory: {
    userProjects: "/api/projects/by-workspace",
    promptHistory: (projectId: string) => `/projects/${projectId}/prompt-history`,
  },
} as const;

