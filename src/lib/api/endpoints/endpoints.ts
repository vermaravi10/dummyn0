export const NEST_ENDPOINTS = {
  auth: {
    login: "/api/auth/login",
    signup: "/api/auth/signup",
    oauthGoogle: "/api/auth/google",
    oauthGithub: "/api/auth/github",
    session: "/api/auth/me",
    updateUser: (userId: string) => `/api/users/${userId}`,
  },
  workspaces: {
    create: "/api/workspaces",
    my: "/api/workspaces/my",
    byUser: (userId: string) => `/api/workspaces/user/${userId}`,
    byId: (workspaceId: string) => `/api/workspaces/${workspaceId}`,
  },
  projects: {
    createFromPrompt: "/projects/from-prompt",
    create: "/projects",
    createVersion: "/projects/versions",
    chatByProjectId: (projectId: string) => `/projects/${projectId}/chat`,
  },
  projectHistory: {
    userProjects: "/projects/history",
    promptHistory: (projectId: string) => `/projects/${projectId}/prompt-history`,
  },
} as const;

