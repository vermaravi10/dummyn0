/**
 * Preview Store
 *
 * Manages preview state and orchestration for WebContainer preview.
 * Designed to support both live generation and future history replay.
 */

import { create } from "zustand";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import { webContainerService } from "@/lib/webcontainer-service";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import {
  injectPreviewBridge,
  injectPreviewBridgeHtml,
} from "@/lib/preview-bridge";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";
import { usePlaygroundStore } from "@/stores/playground-store";

export type PreviewStatus =
  | "idle"
  | "booting"
  | "installing"
  | "starting"
  | "ready"
  | "error";

interface PreviewState {
  hasHydrated: boolean;
  status: PreviewStatus;
  previewUrl: string | null;
  rawPreviewUrl: string | null;
  error: string | null;
  previewsByProject: Record<
    string,
    {
      previewUrl: string | null;
      rawPreviewUrl: string | null;
      updatedAt: number;
    }
  >;

  // Actions
  setStatus: (status: PreviewStatus) => void;
  setPreviewUrl: (url: string | null) => void;
  setRawPreviewUrl: (url: string | null) => void;
  setError: (error: string | null) => void;
  setPreviewForProject: (
    projectId: string,
    previewUrl: string | null,
    rawPreviewUrl?: string | null,
  ) => void;
  restorePreviewForProject: (projectId: string) => void;
  clearPreviewForProject: (projectId: string) => void;

  // Build preview from filesystem snapshot (replay-aware)
  buildPreview: (
    filesystemSnapshot: Map<string, string>,
    retryCount?: number,
  ) => Promise<void>;

  // Update file incrementally (for live generation)
  updateFile: (path: string, content: string) => Promise<void>;

  // Delete file
  deleteFile: (path: string) => Promise<void>;

  // Reset preview state
  reset: () => void;
}

// Helper to check if critical files exist
function hasCriticalFiles(files: Map<string, string>): {
  hasPackageJson: boolean;
  hasEntryFile: boolean;
  entryFile?: string;
} {
  let hasPackageJson = false;
  let hasEntryFile = false;
  let entryFile: string | undefined;

  for (const path of files?.keys()) {
    if (path === "package.json" || path.endsWith("/package.json")) {
      hasPackageJson = true;
    }

    // Check for entry files
    if (
      path === "index.html" ||
      path === "src/main.tsx" ||
      path === "src/main.ts" ||
      path === "src/main.jsx" ||
      path === "src/main.js" ||
      path === "src/index.tsx" ||
      path === "src/index.ts" ||
      path === "src/index.jsx" ||
      path === "src/index.js"
    ) {
      hasEntryFile = true;
      entryFile = path;
    }
  }

  return { hasPackageJson, hasEntryFile, entryFile };
}

function getActiveProjectId(): string | null {
  const projectId = usePlaygroundStore.getState().projectId;
  return typeof projectId === "string" && projectId.trim().length > 0
    ? projectId
    : null;
}

export const usePreviewStore = create<PreviewState>()(
  devtools(
    persist(
      (set, get) => ({
        hasHydrated: false,
        status: "idle",
        previewUrl: null,
        rawPreviewUrl: null,
        error: null,
        previewsByProject: {},

        setStatus: (status) => set({ status }),
        setPreviewUrl: (url) =>
          set((state) => {
            const activeProjectId = getActiveProjectId();
            if (!activeProjectId) {
              return { previewUrl: url };
            }
            const currentRecord = state.previewsByProject[activeProjectId];
            return {
              previewUrl: url,
              previewsByProject: {
                ...state.previewsByProject,
                [activeProjectId]: {
                  previewUrl: url,
                  rawPreviewUrl:
                    currentRecord?.rawPreviewUrl ?? state.rawPreviewUrl,
                  updatedAt: Date.now(),
                },
              },
            };
          }),
        setRawPreviewUrl: (url) =>
          set((state) => {
            const activeProjectId = getActiveProjectId();
            if (!activeProjectId) {
              return { rawPreviewUrl: url };
            }
            const currentRecord = state.previewsByProject[activeProjectId];
            return {
              rawPreviewUrl: url,
              previewsByProject: {
                ...state.previewsByProject,
                [activeProjectId]: {
                  previewUrl: currentRecord?.previewUrl ?? state.previewUrl,
                  rawPreviewUrl: url,
                  updatedAt: Date.now(),
                },
              },
            };
          }),
        setError: (error) => set({ error }),
        setPreviewForProject: (projectId, previewUrl, rawPreviewUrl = null) =>
          set((state) => ({
            previewUrl,
            rawPreviewUrl,
            previewsByProject: {
              ...state.previewsByProject,
              [projectId]: {
                previewUrl,
                rawPreviewUrl,
                updatedAt: Date.now(),
              },
            },
          })),
        restorePreviewForProject: (projectId) =>
          set((state) => {
            const cachedPreview = state.previewsByProject[projectId];
            if (!cachedPreview) {
              return {
                status: "idle",
                previewUrl: null,
                rawPreviewUrl: null,
              };
            }
            return {
              status: cachedPreview.previewUrl ? "ready" : "idle",
              previewUrl: cachedPreview.previewUrl,
              rawPreviewUrl: cachedPreview.rawPreviewUrl,
              error: null,
            };
          }),
        clearPreviewForProject: (projectId) =>
          set((state) => {
            const { [projectId]: _, ...remaining } = state.previewsByProject;
            const activeProjectId = getActiveProjectId();
            const shouldClearCurrent = activeProjectId === projectId;
            return {
              previewsByProject: remaining,
              ...(shouldClearCurrent
                ? {
                    status: "idle" as const,
                    previewUrl: null,
                    rawPreviewUrl: null,
                    error: null,
                  }
                : {}),
            };
          }),

        reset: () => {
          if (isWebContainerFallbackEnabled()) {
            // Stop dev server if running (fire and forget)
            webContainerService.stopDevServer().catch((error) => {
              console.warn(
                "[PreviewStore] Error stopping dev server during reset:",
                error,
              );
            });
          } else {
            console.info(
              "[PreviewStore] WebContainer fallback disabled; skipping dev server stop in reset",
            );
          }

          set({
            status: "idle",
            previewUrl: null,
            rawPreviewUrl: null,
            error: null,
          });
        },

        buildPreview: async (
          filesystemSnapshot: Map<string, string>,
          retryCount = 0,
        ) => {
          if (!isWebContainerFallbackEnabled()) {
            console.info(
              "[PreviewStore] WebContainer fallback disabled; skipping buildPreview",
            );
            return;
          }
          const state = get();
          const MAX_RETRIES = 2;

          // Prevent multiple concurrent builds
          if (
            state.status === "booting" ||
            state.status === "installing" ||
            state.status === "starting"
          ) {
            console.log(
              "[PreviewStore] Build already in progress, skipping...",
            );
            return;
          }

          // Don't rebuild if already ready - use incremental updates instead
          if (
            state.status === "ready" &&
            state.previewUrl &&
            retryCount === 0
          ) {
            console.log(
              "[PreviewStore] Preview already ready, skipping build (use updateFile for changes)",
            );
            return;
          }

          // Check for critical files
          const { hasPackageJson, hasEntryFile } =
            hasCriticalFiles(filesystemSnapshot);

          if (!hasPackageJson) {
            set({
              status: "error",
              error:
                "package.json not found. The generated code must include a package.json file to start the preview.",
            });
            return;
          }

          if (!hasEntryFile) {
            set({
              status: "error",
              error: `Entry file not found. Expected one of: index.html, src/main.tsx, src/main.ts, src/index.tsx, src/index.ts, or similar entry point file.`,
            });
            return;
          }

          // Validate package.json syntax before building
          try {
            const packageJsonContent = filesystemSnapshot.get("package.json");
            if (packageJsonContent) {
              JSON.parse(packageJsonContent);
            }
          } catch (error) {
            set({
              status: "error",
              error:
                "package.json contains invalid JSON. Please check the generated package.json file.",
            });
            return;
          }

          try {
            // CRITICAL: Comprehensive cleanup before starting new build
            // This prevents port conflicts, "command not found" errors, and leftover processes
            console.log("[PreviewStore] Starting comprehensive cleanup...");

            // Step 1: Stop dev server (with retry)
            let stopAttempts = 0;
            const MAX_STOP_ATTEMPTS = 3;
            while (stopAttempts < MAX_STOP_ATTEMPTS) {
              try {
                await webContainerService.stopDevServer();
                console.log(
                  "[PreviewStore] Stopped dev server (attempt",
                  stopAttempts + 1,
                  ")",
                );
                // Wait longer for process to fully terminate
                await new Promise((resolve) => setTimeout(resolve, 1000));
                break;
              } catch (error) {
                stopAttempts++;
                console.warn(
                  `[PreviewStore] Error stopping dev server (attempt ${stopAttempts}):`,
                  error,
                );
                if (stopAttempts < MAX_STOP_ATTEMPTS) {
                  await new Promise((resolve) => setTimeout(resolve, 500));
                }
              }
            }

            // Step 2: Clear filesystem to remove any corrupted or leftover files
            try {
              await webContainerService.clearFiles();
              console.log("[PreviewStore] Cleared filesystem");
              // Wait a bit after clearing
              await new Promise((resolve) => setTimeout(resolve, 300));
            } catch (error) {
              console.warn("[PreviewStore] Error clearing filesystem:", error);
              // Continue anyway - mount will overwrite
            }

            // Step 3: Validate critical files before mounting
            // Check for syntax errors in config files that could cause dev server to fail
            const packageJsonContent = filesystemSnapshot.get("package.json");
            if (packageJsonContent) {
              try {
                JSON.parse(packageJsonContent);
              } catch (error) {
                throw new Error(
                  "package.json contains invalid JSON. Please check the generated package.json file.",
                );
              }
            }

            // Check vite.config.ts for syntax errors
            const viteConfigContent =
              filesystemSnapshot.get("vite.config.ts") ||
              filesystemSnapshot.get("vite.config.js") ||
              filesystemSnapshot.get("vite.config.mjs");
            if (viteConfigContent) {
              // Basic validation - check for common syntax errors
              const lines = viteConfigContent.split("\n");
              let openParens = 0;
              let openBraces = 0;
              let openBrackets = 0;

              for (const line of lines) {
                for (const char of line) {
                  if (char === "(") openParens++;
                  if (char === ")") openParens--;
                  if (char === "{") openBraces++;
                  if (char === "}") openBraces--;
                  if (char === "[") openBrackets++;
                  if (char === "]") openBrackets--;
                }
              }

              if (openParens !== 0 || openBraces !== 0 || openBrackets !== 0) {
                console.warn(
                  "[PreviewStore] ⚠️ vite.config.ts may have syntax errors (unmatched brackets/parens)",
                );
                // Don't throw - let it fail during build and show error
              }
            }

            // Boot WebContainer
            // OPTIMIZATION: If early boot already happened, this will return immediately
            // (boot() is idempotent and checks if already booted, saving 2-3 seconds)
            set({ status: "booting", error: null });
            await webContainerService.boot();

            // Transform preview files (inject AST ids) and add preview bridge
            set({ status: "installing" });
            const previewFiles = new Map(filesystemSnapshot);
            for (const [path, content] of previewFiles.entries()) {
              const ext = path.split(".").pop()?.toLowerCase();
              const shouldTransform =
                ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
              if (shouldTransform && content) {
                const transformed = runAstPipeline(content);
                previewFiles.set(path, transformed.code);
              }
            }
            const bridgedFiles = injectPreviewBridge(previewFiles);
            await webContainerService.mount(bridgedFiles);

            // Verify files are mounted and entry file exists (prevents blank previews)
            try {
              const container = webContainerService.getContainer();
              if (container) {
                // Verify package.json exists and is readable
                const packageJsonContent = await container.fs.readFile(
                  "package.json",
                  "utf-8",
                );
                console.log(
                  "[PreviewStore] Files mounted successfully, package.json verified",
                );

                // Verify entry file exists (prevents blank previews)
                const packageJson = JSON.parse(packageJsonContent);
                const entryFiles = [
                  "index.html",
                  "src/main.tsx",
                  "src/main.ts",
                  "src/index.tsx",
                  "src/index.ts",
                  packageJson.main,
                ].filter(Boolean);

                let entryFileExists = false;
                for (const entryFile of entryFiles) {
                  try {
                    if (entryFile) {
                      await container.fs.readFile(entryFile, "utf-8");
                      entryFileExists = true;
                      console.log(
                        `[PreviewStore] Entry file verified: ${entryFile}`,
                      );
                      break;
                    }
                  } catch {
                    // Try next entry file
                  }
                }

                if (!entryFileExists) {
                  console.warn(
                    "[PreviewStore] Warning: Entry file not found, preview might be blank",
                  );
                }

                // Small delay to ensure filesystem is stable (prevents blank previews)
                await new Promise((resolve) => setTimeout(resolve, 300));
              }
            } catch (error) {
              console.warn(
                "[PreviewStore] Warning: Could not verify mounted files:",
                error,
              );
              // Still continue, but log the warning
            }

            // Install dependencies
            // OPTIMIZATION: If early install already completed, this will return immediately
            try {
              await webContainerService.installDependencies();
            } catch (error) {
              const errorMessage =
                error instanceof Error
                  ? error.message
                  : "Failed to install dependencies";
              set({
                status: "error",
                error: `Dependency installation failed: ${errorMessage}. You can try retrying or check the package.json file for errors.`,
              });
              return;
            }

            // Start dev server
            set({ status: "starting" });
            const previewUrl = await webContainerService.startDevServer();

            set({
              status: "ready",
              previewUrl,
              rawPreviewUrl: previewUrl,
              error: null,
            });
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Unknown error";
            console.error(
              "[PreviewStore] Error building preview:",
              errorMessage,
            );

            // Retry on dev server errors
            if (
              errorMessage.includes("Dev server exited") &&
              retryCount < MAX_RETRIES
            ) {
              console.log(
                `[PreviewStore] Retrying build (attempt ${
                  retryCount + 1
                }/${MAX_RETRIES})...`,
              );

              // Clean up before retry
              try {
                await webContainerService.stopDevServer();
                await webContainerService.clearFiles();
              } catch (cleanupError) {
                console.warn(
                  "[PreviewStore] Cleanup error before retry:",
                  cleanupError,
                );
              }

              // Wait a bit before retry
              await new Promise((resolve) => setTimeout(resolve, 1000));

              // Reset state and retry
              set({ status: "idle", error: null });
              return get().buildPreview(
                filesystemSnapshot as Map<string, string>,
                retryCount + 1,
              );
            }

            // Provide more context for common errors
            let userFriendlyError = errorMessage;
            if (errorMessage.includes("Dev server exited")) {
              userFriendlyError =
                "The development server failed to start after multiple attempts. This may be due to a configuration issue, syntax errors in the code, or missing dependencies. Check the error details above for more information.";
            } else if (errorMessage.includes("timeout")) {
              userFriendlyError =
                "The preview server took too long to start. This may indicate a problem with the project configuration or dependencies.";
            }

            set({
              status: "error",
              error: userFriendlyError,
            });
          }
        },

        updateFile: async (path: string, content: string) => {
          if (!isWebContainerFallbackEnabled()) {
            console.info(
              "[PreviewStore] WebContainer fallback disabled; skipping updateFile",
            );
            return;
          }
          const state = get();

          // If preview is not ready, don't update files
          if (state?.status !== "ready") {
            return;
          }

          try {
            let nextContent = content;
            const ext = path.split(".").pop()?.toLowerCase();
            const shouldTransform =
              ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
            if (shouldTransform && content) {
              const transformed = runAstPipeline(content);
              nextContent = transformed.code;
            }
            if (path.endsWith("index.html")) {
              nextContent = injectPreviewBridgeHtml(nextContent);
            }
            await webContainerService.updateFile(path, nextContent);
            // HMR will handle reload automatically
          } catch (error) {
            console.error(
              `[PreviewStore] Failed to update file ${path}:`,
              error,
            );
            // Don't set error state for file update failures (non-critical)
          }
        },

        deleteFile: async (path: string) => {
          if (!isWebContainerFallbackEnabled()) {
            console.info(
              "[PreviewStore] WebContainer fallback disabled; skipping deleteFile",
            );
            return;
          }
          const state = get();

          // If preview is not ready, don't delete files
          if (state.status !== "ready") {
            return;
          }

          try {
            await webContainerService.deleteFile(path);
          } catch (error) {
            console.error(
              `[PreviewStore] Failed to delete file ${path}:`,
              error,
            );
            // Don't set error state for file delete failures (non-critical)
          }
        },
      }),
      {
        name: "n0-preview-v1",
        storage: createJSONStorage(() => sessionStorage),
        partialize: (state) => {
          return {
            previewUrl: state.previewUrl,
            rawPreviewUrl: state.rawPreviewUrl,
            previewsByProject: state.previewsByProject,
          };
        },
        onRehydrateStorage: () => (state) => {
          if (state) {
            console.log("[PreviewStore] Rehydrating preview state", {
              hasPreviewUrl: !!state.previewUrl,
              previewUrl: state.previewUrl,
              rawPreviewUrl: state.rawPreviewUrl,
              status: state.status,
              persistedProjects: Object.keys(state.previewsByProject ?? {})
                .length,
            });

            state.error = null;
            if (state.previewUrl) {
              state.status = "ready";
            } else {
              state.status = "idle";
            }
            state.hasHydrated = true;
          }
        },
      },
    ),
    { name: "preview-store" },
  ),
);
