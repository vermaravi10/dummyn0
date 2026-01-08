export const API_ENDPOINTS = {
  auth: {
    login: "/api/auth/login",
    signup: "/api/auth/signup",
    oauth: "/api/auth/oauth",
    logout: "/api/auth/logout",
    session: "/api/auth/session",
    initializeUser: "/api/auth/initialize-user",
  },
   project: {
    create: "/api/project/create",
    iterate: (projectId: string) =>  `/api/project/${projectId}/iterate`,
  },
  people: {
    list: "/api/people",
    role: (id: string) => `/api/people/${id}/role`,
    remove: (id: string) => `/api/people/${id}`,
  },
};
