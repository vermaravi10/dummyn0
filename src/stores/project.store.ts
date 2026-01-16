import { create } from "zustand";
import { persist } from "zustand/middleware";

type ProjectState = {
  currentProjectId: string | null;
  setCurrentProjectId: (projectId: string) => void;
  clearCurrentProjectId: () => void;
};

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      currentProjectId: null,
      setCurrentProjectId: (projectId) => set({ currentProjectId: projectId }),
      clearCurrentProjectId: () => set({ currentProjectId: null }),
    }),
    {
      name: "n0-current-project",
      partialize: (state) => ({ currentProjectId: state.currentProjectId }),
    }
  )
);
1;
