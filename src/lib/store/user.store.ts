"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type UserState = {
  userId: string | null;
  email: string | null;
  name: string | null;
  workspaceName: string | null;
  setUser: (user: Partial<Omit<UserState, "setUser" | "clearUser" | "hydrateFromLegacyStorage">>) => void;
  clearUser: () => void;
  hydrateFromLegacyStorage: () => void;
};

const legacyKeys = {
  userId: "n0_user_id",
  email: "n0_user_email",
  name: "n0_user_name",
  workspaceName: "n0_workspace_name",
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      userId: null,
      email: null,
      name: null,
      workspaceName: null,
      setUser: (user) => set((state) => ({ ...state, ...user })),
      clearUser: () =>
        set({
          userId: null,
          email: null,
          name: null,
          workspaceName: null,
        }),
      hydrateFromLegacyStorage: () => {
        if (typeof window === "undefined") return;
        const current = get();
        const userId = current.userId ?? localStorage.getItem(legacyKeys.userId);
        const email = current.email ?? localStorage.getItem(legacyKeys.email);
        const name = current.name ?? localStorage.getItem(legacyKeys.name);
        const workspaceName =
          current.workspaceName ?? localStorage.getItem(legacyKeys.workspaceName);
        set({
          userId,
          email,
          name,
          workspaceName,
        });
      },
    }),
    {
      name: "n0-user",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        userId: state.userId,
        email: state.email,
        name: state.name,
        workspaceName: state.workspaceName,
      }),
    }
  )
);
