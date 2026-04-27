import { create } from "zustand";
import { persist } from "zustand/middleware";

type ProjectState = {
  currentProjectId: string | null;
  currentProjectName: string | null;
  setCurrentProjectId: (projectId: string) => void;
  setCurrentProjectName: (projectName: string | null) => void;
  clearCurrentProjectId: () => void;
};

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      currentProjectId: null,
      currentProjectName: null,
      setCurrentProjectId: (projectId) =>
        set({
          currentProjectId: projectId,
          currentProjectName: null,
        }),
      setCurrentProjectName: (projectName) =>
        set({ currentProjectName: projectName }),
      clearCurrentProjectId: () =>
        set({ currentProjectId: null, currentProjectName: null }),
    }),
    {
      name: "n0-current-project",
      partialize: (state) => ({
        currentProjectId: state.currentProjectId,
        currentProjectName: state.currentProjectName,
      }),
    }
  )
);
