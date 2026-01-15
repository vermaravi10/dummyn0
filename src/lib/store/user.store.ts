"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type UserState = {
  userId: string | null;
  email: string | null;
  name: string | null;
  workspaceName: string | null;
  project: {
    id: string | null;
    name: string | null;
  } | null;
  setUser: (user: Partial<Omit<UserState, "setUser" | "clearUser">>) => void;
  setProject: (project: { id: string | null; name: string | null }) => void;
  clearProject: () => void;
  clearUser: () => void;
};

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      userId: null,
      email: null,
      name: null,
      workspaceName: null,
      project: null,
      setUser: (user) => set((state) => ({ ...state, ...user })),
      setProject: (project) =>
        set(() => ({
          project,
        })),
      clearProject: () =>
        set(() => ({
          project: null,
        })),
      clearUser: () =>
        set({
          userId: null,
          email: null,
          name: null,
          workspaceName: null,
          project: null,
        }),
    }),
    {
      name: "n0-user",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        userId: state.userId,
        email: state.email,
        name: state.name,
        workspaceName: state.workspaceName,
        project: state.project,
      }),
    }
  )
);
