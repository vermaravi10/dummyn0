/**
 * usePreview Hook
 *
 * Orchestrates preview lifecycle by subscribing to filesystem changes
 * and triggering incremental preview updates.
 */

import { useEffect, useRef, useCallback } from "react";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { webContainerService } from "@/lib/webcontainer-service";

export function usePreview() {
  const { filesystem, getFilesystemSnapshot } = useCodeStore();
  const { isStreaming } = usePlaygroundStore();
  const {
    status,
    previewUrl,
    error,
    buildPreview,
    updateFile,
    deleteFile,
    reset,
  } = usePreviewStore();

  // Track if we've already started building preview
  const hasStartedBuildingRef = useRef(false);
  // Track last filesystem snapshot to detect changes
  const lastSnapshotRef = useRef<Map<string, string>>(new Map());
  // Track which files we've already updated
  const updatedFilesRef = useRef<Set<string>>(new Set());
  // Track file change timeout for debouncing
  const fileChangeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Track if we've booted WebContainer early (for optimization)
  const hasBootedEarlyRef = useRef(false);

  // Helper to check if critical files exist
  const hasCriticalFiles = useCallback(
    (snapshot: Map<string, string>): boolean => {
      let hasPackageJson = false;
      let hasEntryFile = false;

      for (const path of snapshot.keys()) {
        if (path === "package.json" || path.endsWith("/package.json")) {
          hasPackageJson = true;
        }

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
        }
      }

      return hasPackageJson && hasEntryFile;
    },
    []
  );

  // Track if we've started early install
  const hasStartedEarlyInstallRef = useRef(false);

  // OPTIMIZATION: Early boot WebContainer and install dependencies when package.json is detected
  // This happens in parallel with streaming, saving significant time
  useEffect(() => {
    if (!filesystem) {
      return;
    }

    const snapshot = getFilesystemSnapshot();
    if (!snapshot || snapshot.size === 0) {
      return;
    }

    const currentStatus = usePreviewStore.getState().status;
    const packageJsonContent = snapshot.get("package.json");

    // Boot WebContainer early if package.json is ready and we haven't booted yet
    // This is safe because boot() is idempotent and doesn't mount files
    if (
      packageJsonContent &&
      !hasBootedEarlyRef.current &&
      (currentStatus === "idle" || currentStatus === "error")
    ) {
      hasBootedEarlyRef.current = true;
      console.log(
        "[usePreview] package.json detected, booting WebContainer early (optimization)..."
      );

      // Boot in background (don't await - let it happen in parallel)
      // This saves 2-3 seconds by starting boot while files are still being generated
      webContainerService
        .boot()
        .then(() => {
          console.log("[usePreview] Early boot completed successfully");

          // Re-read latest snapshot and streaming state to avoid using stale closure values
          const freshSnapshot = getFilesystemSnapshot();
          const freshPackageJsonContent = freshSnapshot
            ? freshSnapshot.get("package.json")
            : undefined;
          const freshIsStreaming =
            typeof usePlaygroundStore !== "undefined"
              ? usePlaygroundStore.getState().isStreaming
              : isStreaming;

          // OPTIMIZATION: Start installing dependencies early (in parallel with file generation)
          // This can save 10-30 seconds by installing while other files are still being created
          if (
            freshPackageJsonContent &&
            !hasStartedEarlyInstallRef.current &&
            freshIsStreaming
          ) {
            hasStartedEarlyInstallRef.current = true;
            console.log(
              "[usePreview] Starting early dependency installation (optimization)..."
            );

            // Start early install in background (fire and forget)
            webContainerService
              .installDependenciesEarly(freshPackageJsonContent)
              .then(() => {
                console.log(
                  "[usePreview] Early dependency installation completed"
                );
              })
              .catch((error: unknown) => {
                console.warn(
                  "[usePreview] Early install failed, will retry during build:",
                  error
                );
                hasStartedEarlyInstallRef.current = false;
              });
          }
        })
        .catch((error) => {
          console.warn(
            "[usePreview] Early boot failed, will retry during build:",
            error
          );
          // Reset flag so we can retry during actual build
          hasBootedEarlyRef.current = false;
        });
    }
  }, [filesystem, getFilesystemSnapshot, isStreaming]);

  // Build preview ONLY when streaming is complete and all files are ready
  useEffect(() => {
    if (!filesystem) {
      return;
    }

    const snapshot = getFilesystemSnapshot();

    // Skip if snapshot is empty
    if (!snapshot || snapshot.size === 0) {
      return;
    }

    // Check if critical files are ready
    const criticalFilesReady = hasCriticalFiles(snapshot);

    // Clear any existing timeout
    if (fileChangeTimeoutRef.current) {
      clearTimeout(fileChangeTimeoutRef.current);
      fileChangeTimeoutRef.current = null;
    }

    // Only build preview when:
    // 1. Critical files are ready
    // 2. Streaming is complete (not actively streaming)
    // 3. We haven't started building yet
    // 4. Status is idle
    if (
      criticalFilesReady &&
      !isStreaming && // Wait for streaming to complete
      !hasStartedBuildingRef.current &&
      status === "idle"
    ) {
      // OPTIMIZATION: Reduced debounce from 2000ms to 500ms
      // This still provides stability while reducing wait time by 1.5 seconds
      fileChangeTimeoutRef.current = setTimeout(() => {
        // Double-check conditions before mounting
        const currentSnapshot = getFilesystemSnapshot();
        const currentStatus = usePreviewStore.getState().status;
        const stillStreaming = usePlaygroundStore.getState().isStreaming;

        if (
          currentSnapshot &&
          currentSnapshot.size > 0 &&
          hasCriticalFiles(currentSnapshot) &&
          !stillStreaming &&
          currentStatus === "idle" &&
          !hasStartedBuildingRef.current
        ) {
          hasStartedBuildingRef.current = true;
          console.log(
            "[usePreview] All files ready, streaming complete. Starting preview build...",
            {
              filesCount: currentSnapshot.size,
              files: Array.from(currentSnapshot.keys()),
            }
          );
          buildPreview(currentSnapshot);
          lastSnapshotRef.current = new Map(currentSnapshot);
          updatedFilesRef.current.clear();
        }
      }, 500); // OPTIMIZATION: Reduced from 2000ms to 500ms (saves 1.5 seconds)
    }

    // Cleanup timeout on unmount
    return () => {
      if (fileChangeTimeoutRef.current) {
        clearTimeout(fileChangeTimeoutRef.current);
      }
    };
  }, [
    filesystem,
    getFilesystemSnapshot,
    hasCriticalFiles,
    buildPreview,
    status,
    isStreaming, // Add isStreaming to dependencies
  ]);

  // Handle incremental file updates
  useEffect(() => {
    if (!filesystem || status !== "ready") {
      return;
    }

    const snapshot = getFilesystemSnapshot();
    if (!snapshot || snapshot.size === 0) {
      return;
    }

    const lastSnapshot = lastSnapshotRef.current;

    // Find new or updated files
    for (const [path, content] of snapshot.entries()) {
      const lastContent = lastSnapshot.get(path);
      const wasUpdated = updatedFilesRef.current.has(path);

      // File is new or content changed
      if (lastContent !== content || (!wasUpdated && content)) {
        // Skip if it's package.json (would require reinstall)
        if (path === "package.json" || path.endsWith("/package.json")) {
          // Package.json changed - rebuild preview
          console.log(
            "[usePreview] package.json changed, rebuilding preview..."
          );
          hasStartedBuildingRef.current = false;
          updatedFilesRef.current.clear();
          buildPreview(snapshot);
          lastSnapshotRef.current = new Map(snapshot);
          return;
        }

        // Update file incrementally
        if (content) {
          console.log(`[usePreview] Updating file incrementally: ${path}`);
          updateFile(path, content);
          updatedFilesRef.current.add(path);
        }
      }
    }

    // Find deleted files
    for (const path of lastSnapshot.keys()) {
      if (!snapshot.has(path)) {
        console.log(`[usePreview] Deleting file: ${path}`);
        deleteFile(path);
        updatedFilesRef.current.delete(path);
      }
    }

    // Update last snapshot
    lastSnapshotRef.current = new Map(snapshot);
  }, [
    filesystem,
    getFilesystemSnapshot,
    status,
    updateFile,
    deleteFile,
    buildPreview,
  ]);

  // Reset on unmount or when filesystem is cleared
  useEffect(() => {
    if (!filesystem) {
      reset();
      hasStartedBuildingRef.current = false;
      hasBootedEarlyRef.current = false; // Reset early boot flag
      lastSnapshotRef.current.clear();
      updatedFilesRef.current.clear();
      if (fileChangeTimeoutRef.current) {
        clearTimeout(fileChangeTimeoutRef.current);
        fileChangeTimeoutRef.current = null;
      }
    }
  }, [filesystem, reset]);

  // Reset build flag when streaming starts (new generation)
  useEffect(() => {
    if (isStreaming) {
      hasStartedBuildingRef.current = false;
      hasBootedEarlyRef.current = false; // Reset early boot flag for new generation
      hasStartedEarlyInstallRef.current = false; // Reset early install flag
      console.log(
        "[usePreview] Streaming started, resetting build flag and early boot/install flags"
      );
    }
  }, [isStreaming]);

  return {
    status,
    previewUrl,
    error,
  };
}
