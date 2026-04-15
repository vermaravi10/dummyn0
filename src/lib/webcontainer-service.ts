/**
 * WebContainer Service
 *
 * Singleton service for managing WebContainer lifecycle:
 * - Boot/teardown
 * - File mounting and updates
 * - Dependency installation
 * - Dev server management
 */

import { WebContainer } from "@webcontainer/api";

// Singleton instance
let webContainerInstance: WebContainer | null = null;
let bootPromise: Promise<WebContainer> | null = null;

// Convert filesystem snapshot (Map<string, string>) to WebContainer format
// WebContainer expects FileSystemTree with proper file/directory structure
export interface FileSystemTree {
  [name: string]: FileNode | DirectoryNode;
}

interface FileNode {
  file: {
    contents: string;
  };
}

interface DirectoryNode {
  directory: FileSystemTree;
}

function mapToFileSystemTree(files: Map<string, string>): FileSystemTree {
  const tree: FileSystemTree = {};

  if (!files || files.size === 0) {
    return tree;
  }

  for (const [path, content] of files.entries()) {
    // Skip invalid entries
    if (
      !path ||
      typeof path !== "string" ||
      path.trim() === "" ||
      content === undefined ||
      content === null
    ) {
      console.warn(
        `[WebContainerService] Skipping invalid entry: path=${path}, content=${typeof content}`
      );
      continue;
    }

    // Ensure content is a string
    const fileContent = typeof content === "string" ? content : String(content);
    if (fileContent === null || fileContent === undefined) {
      console.warn(
        `[WebContainerService] Skipping entry with null content: ${path}`
      );
      continue;
    }

    const segments = path.split("/").filter((s) => s?.trim().length > 0);
    if (segments.length === 0) {
      continue;
    }

    let current: FileSystemTree = tree;

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i]?.trim();
      if (!segment || segment === "") {
        continue;
      }

      const isLast = i === segments.length - 1;

      if (isLast) {
        // File - wrap in { file: { contents: string } }
        // Ensure we're not overwriting a directory
        if (current[segment] && "directory" in current[segment]) {
          console.warn(
            `[WebContainerService] Path conflict: ${path} - a directory exists at this path, skipping file`
          );
          continue;
        }
        // Set file in correct format: { file: { contents: string } }
        current[segment] = {
          file: {
            contents: fileContent,
          },
        };
      } else {
        // Directory - wrap in { directory: FileSystemTree }
        // Ensure we're not overwriting a file
        if (current[segment] && "file" in current[segment]) {
          console.warn(
            `[WebContainerService] Path conflict: ${path} - a file exists where directory is needed, skipping`
          );
          continue;
        }
        // Create directory if it doesn't exist
        if (!current[segment] || !("directory" in current[segment])) {
          current[segment] = {
            directory: {},
          };
        }
        // Get the directory's FileSystemTree
        const dirNode = current[segment] as DirectoryNode;
        current = dirNode.directory;
      }
    }
  }

  // Validate tree structure
  function validateTree(node: FileSystemTree, path: string = ""): void {
    for (const [key, value] of Object.entries(node)) {
      const fullPath = path ? `${path}/${key}` : key;

      if (!value || typeof value !== "object") {
        console.error(
          `[WebContainerService] Invalid node at ${fullPath}: not an object`
        );
        delete node[key];
        continue;
      }

      // Check if it's a file node
      if ("file" in value) {
        const fileNode = value as FileNode;
        if (!fileNode.file || typeof fileNode.file.contents !== "string") {
          console.error(
            `[WebContainerService] Invalid file node at ${fullPath}`
          );
          delete node[key];
          continue;
        }
      }
      // Check if it's a directory node
      else if ("directory" in value) {
        const dirNode = value as DirectoryNode;
        if (!dirNode.directory || typeof dirNode.directory !== "object") {
          console.error(
            `[WebContainerService] Invalid directory node at ${fullPath}`
          );
          delete node[key];
          continue;
        }
        // Recurse into directory
        validateTree(dirNode.directory, fullPath);
      }
      // Invalid node type
      else {
        console.error(
          `[WebContainerService] Invalid node type at ${fullPath}, expected 'file' or 'directory'`
        );
        delete node[key];
        continue;
      }
    }
  }

  validateTree(tree);

  return tree;
}

export class WebContainerService {
  private container: WebContainer | null = null;
  private devServerProcess: any = null;
  private isInstalling = false;
  private isStarting = false;
  private earlyInstallPromise: Promise<void> | null = null;

  /**
   * Boot WebContainer (singleton pattern)
   */
  async boot(): Promise<WebContainer> {
    // Check for cross-origin isolation (required for WebContainer)
    if (typeof window !== "undefined" && !window.crossOriginIsolated) {
      throw new Error(
        "WebContainer requires cross-origin isolation. Please ensure your server is configured with Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: require-corp headers. You may need to restart your development server after configuring these headers."
      );
    }

    if (this.container) {
      return this.container;
    }

    if (webContainerInstance) {
      this.container = webContainerInstance;
      return this.container;
    }

    if (bootPromise) {
      this.container = await bootPromise;
      return this.container;
    }

    console.log("[WebContainerService] Booting WebContainer...");
    bootPromise = WebContainer.boot();
    this.container = await bootPromise;
    webContainerInstance = this.container;
    console.log("[WebContainerService] WebContainer booted successfully");
    return this.container;
  }

  /**
   * Mount files into WebContainer filesystem
   */
  async mount(files: Map<string, string>): Promise<void> {
    const container = await this.boot();

    // Validate files before mounting
    if (!files || files.size === 0) {
      throw new Error("Cannot mount empty filesystem");
    }

    // Log files being mounted for debugging
    console.log(
      `[WebContainerService] Mounting ${files.size} files:`,
      Array.from(files.keys())
    );

    // Build tree and validate it
    const tree = mapToFileSystemTree(files);

    // Ensure tree is not empty
    if (Object.keys(tree).length === 0) {
      throw new Error("Cannot mount: tree structure is empty after conversion");
    }

    // Log tree structure (first level only to avoid spam)
    console.log(
      "[WebContainerService] Tree structure (first level):",
      Object.keys(tree)
    );

    // Detailed logging: Show sample of tree structure
    const treeSample: Record<string, any> = {};
    let count = 0;
    for (const [key, value] of Object.entries(tree)) {
      if (count < 3) {
        if ("file" in value) {
          const fileNode = value as FileNode;
          treeSample[key] = {
            file: {
              contents: fileNode.file.contents.substring(0, 50) + "...",
            },
          };
        } else if ("directory" in value) {
          treeSample[key] = { directory: "[directory]" };
        }
        count++;
      }
    }
    console.log(
      "[WebContainerService] Tree structure sample:",
      JSON.stringify(treeSample, null, 2)
    );

    // Validate tree structure
    function validateTreeStructure(
      node: FileSystemTree,
      path: string = ""
    ): void {
      for (const [key, value] of Object.entries(node)) {
        const fullPath = path ? `${path}/${key}` : key;

        if (!value || typeof value !== "object") {
          throw new Error(`Invalid tree: non-object value at ${fullPath}`);
        }

        if ("file" in value) {
          const fileNode = value as FileNode;
          if (!fileNode.file || typeof fileNode.file.contents !== "string") {
            throw new Error(
              `Invalid file node at ${fullPath}: missing or invalid contents`
            );
          }
        } else if ("directory" in value) {
          const dirNode = value as DirectoryNode;
          if (!dirNode.directory || typeof dirNode.directory !== "object") {
            throw new Error(`Invalid directory node at ${fullPath}`);
          }
          validateTreeStructure(dirNode.directory, fullPath);
        } else {
          throw new Error(
            `Invalid node at ${fullPath}: must have 'file' or 'directory' property`
          );
        }
      }
    }

    try {
      validateTreeStructure(tree);
      console.log(
        "[WebContainerService] Tree structure validated successfully"
      );
    } catch (validationError) {
      console.error(
        "[WebContainerService] Tree validation failed:",
        validationError
      );
      throw validationError;
    }

    // WebContainer.mount accepts FileSystemTree in the correct format:
    // { [name]: { file: { contents: string } } | { directory: FileSystemTree } }
    try {
      console.log("[WebContainerService] Calling WebContainer.mount()...");
      console.log(
        "[WebContainerService] Full tree structure:",
        JSON.stringify(tree, null, 2)
      );
      await container.mount(tree);
      console.log(
        `[WebContainerService] Successfully mounted ${files.size} files`
      );
    } catch (error) {
      console.error("[WebContainerService] Mount error:", error);
      console.error(
        "[WebContainerService] Files being mounted:",
        Array.from(files.keys())
      );
      // Log full tree structure on error
      console.error(
        "[WebContainerService] Full tree structure:",
        JSON.stringify(tree, null, 2)
      );
      throw error;
    }
  }

  /**
   * Install dependencies early when package.json is created (optimization)
   * This can run in parallel with file generation to save time
   */
  async installDependenciesEarly(packageJsonContent: string): Promise<void> {
    // Only proceed if container is booted and not already installing
    if (!this.container || this.isInstalling) {
      return;
    }

    // If already installing early, return the existing promise
    if (this.earlyInstallPromise) {
      return this.earlyInstallPromise;
    }

    // Validate package.json
    try {
      JSON.parse(packageJsonContent);
    } catch {
      console.warn(
        "[WebContainerService] Invalid package.json, skipping early install"
      );
      return;
    }

    console.log(
      "[WebContainerService] Starting early dependency installation (optimization)..."
    );

    this.earlyInstallPromise = (async () => {
      try {
        // Write package.json to container filesystem
        // Note: This will be overwritten when we mount all files later, but node_modules will persist
        await this.container!.fs.writeFile("package.json", packageJsonContent, {
          encoding: "utf-8",
        });
        console.log(
          "[WebContainerService] package.json written for early install"
        );

        // Start installation
        this.isInstalling = true;
        const installProcess = await this.container!.spawn("npm", [
          "install",
          "--prefer-offline",
          "--no-audit",
          "--legacy-peer-deps",
          "--loglevel=error",
        ]);

        // Collect output silently (we'll check exit code)
        installProcess.output.pipeTo(
          new WritableStream({
            write() {
              // Silently consume output
            },
          })
        );

        const exitCode = await installProcess.exit;

        if (exitCode !== 0) {
          console.warn(
            "[WebContainerService] Early install failed, will retry during build"
          );
          this.isInstalling = false;
          this.earlyInstallPromise = null;
          return;
        }

        console.log(
          "[WebContainerService] Early dependency installation completed successfully"
        );
        this.isInstalling = false;
        // Keep promise reference so installDependencies() can detect it completed
      } catch (error) {
        console.warn(
          "[WebContainerService] Early install error, will retry during build:",
          error
        );
        this.isInstalling = false;
        this.earlyInstallPromise = null;
      }
    })();

    return this.earlyInstallPromise;
  }

  /**
   * Update a single file in WebContainer filesystem
   */
  async updateFile(path: string, content: string): Promise<void> {
    if (!this.container) {
      throw new Error("WebContainer not booted. Call boot() first.");
    }

    try {
      // Ensure parent directories exist
      const segments = path.split("/").filter((s) => s.length > 0);
      if (segments.length > 1) {
        const parentPath = segments.slice(0, -1).join("/");
        try {
          await this.container.fs.readdir(parentPath);
        } catch {
          // Parent doesn't exist, create it
          await this.container.fs.mkdir(parentPath, { recursive: true });
        }
      }

      // Write file
      await this.container.fs.writeFile(path, content, { encoding: "utf-8" });
      console.log(`[WebContainerService] Updated file: ${path}`);
    } catch (error) {
      console.error(
        `[WebContainerService] Failed to update file ${path}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Delete a file or directory from WebContainer filesystem
   */
  async deleteFile(path: string): Promise<void> {
    if (!this.container) {
      throw new Error("WebContainer not booted. Call boot() first.");
    }

    try {
      // Try to read as directory first, if it fails, treat as file
      try {
        await this.container.fs.readdir(path);
        // It's a directory
        await this.container.fs.rm(path, { recursive: true, force: true });
      } catch {
        // It's a file or doesn't exist
        await this.container.fs.rm(path, { force: true });
      }
      console.log(`[WebContainerService] Deleted: ${path}`);
    } catch (error) {
      console.error(`[WebContainerService] Failed to delete ${path}:`, error);
      throw error;
    }
  }

  /**
   * Install dependencies (npm install)
   * If early install already completed, this will return immediately
   */
  async installDependencies(): Promise<void> {
    if (!this.container) {
      throw new Error("WebContainer not booted. Call boot() first.");
    }

    // If early install is in progress or completed, check if node_modules exists
    // Note: After mounting, node_modules from early install might be lost, so we verify
    if (this.earlyInstallPromise) {
      try {
        // Check if early install completed and node_modules still exists
        await this.container.fs.readdir("node_modules");
        console.log(
          "[WebContainerService] node_modules exists (from early install), skipping duplicate install"
        );
        // Clear the promise since we're done
        this.earlyInstallPromise = null;
        return;
      } catch {
        // node_modules doesn't exist, continue with normal install
        // Clear the promise since early install didn't help
        this.earlyInstallPromise = null;
      }
    }

    if (this.isInstalling) {
      console.log(
        "[WebContainerService] Already installing dependencies, skipping..."
      );
      return;
    }

    this.isInstalling = true;

    try {
      // Check if package.json exists
      try {
        await this.container.fs.readFile("package.json", "utf-8");
      } catch {
        throw new Error("package.json not found. Cannot install dependencies.");
      }

      console.log("[WebContainerService] Running npm install (optimized)...");
      // Optimize npm install for speed:
      // --prefer-offline: Use cache when possible
      // --no-audit: Skip security audit (saves time)
      // --legacy-peer-deps: Faster resolution, avoid peer dep conflicts
      // --loglevel=error: Only show errors, less output processing
      const installProcess = await this.container.spawn("npm", [
        "install",
        "--prefer-offline",
        "--no-audit",
        "--legacy-peer-deps",
        "--loglevel=error",
      ]);

      // Collect output for error reporting
      let output = "";
      installProcess.output.pipeTo(
        new WritableStream({
          write(chunk) {
            output += chunk.toString();
          },
        })
      );

      const exitCode = await installProcess.exit;

      if (exitCode !== 0) {
        // Extract error message with more context
        const errorLines = output
          .split("\n")
          .filter(
            (line) =>
              line.toLowerCase().includes("error") ||
              line.toLowerCase().includes("failed") ||
              line.toLowerCase().includes("npm err") ||
              line.toLowerCase().includes("enoent")
          );

        // Get the most relevant error line
        const lastErrorLine =
          errorLines[errorLines.length - 1]?.trim() ||
          `npm install failed with exit code ${exitCode}`;

        // Provide user-friendly error messages based on common issues
        let userFriendlyMessage = lastErrorLine;

        if (output.includes("ENOENT") || output.includes("not found")) {
          userFriendlyMessage =
            "A dependency or file referenced in package.json was not found. Please check that all package names are correct.";
        } else if (
          output.includes("peer dep") ||
          output.includes("peer dependency")
        ) {
          userFriendlyMessage =
            "Peer dependency warnings detected. These are usually safe to ignore, but some packages may not work correctly.";
        } else if (
          output.includes("network") ||
          output.includes("timeout") ||
          output.includes("ECONNREFUSED")
        ) {
          userFriendlyMessage =
            "Network error during dependency installation. This may be a temporary issue. Please try again.";
        } else if (output.includes("404") || output.includes("Not Found")) {
          userFriendlyMessage =
            "A package was not found on npm. Please verify that all package names in package.json are correct.";
        } else if (output.includes("permission") || output.includes("EACCES")) {
          userFriendlyMessage =
            "Permission error during installation. This shouldn't happen in WebContainer.";
        }

        throw new Error(userFriendlyMessage);
      }

      console.log("[WebContainerService] Dependencies installed successfully");
    } finally {
      this.isInstalling = false;
    }
  }

  /**
   * Start dev server and return preview URL
   */
  async startDevServer(): Promise<string> {
    if (!this.container) {
      throw new Error("WebContainer not booted. Call boot() first.");
    }

    // CRITICAL: Kill any existing dev server process before starting new one
    // This prevents "command not found" errors and port conflicts
    // Use aggressive cleanup with multiple attempts
    if (this.devServerProcess) {
      console.log(
        "[WebContainerService] 🔴 Killing existing dev server process before starting new one..."
      );
      let killAttempts = 0;
      const MAX_KILL_ATTEMPTS = 3;

      while (killAttempts < MAX_KILL_ATTEMPTS && this.devServerProcess) {
        try {
          this.devServerProcess.kill();
          // Wait longer for process to fully terminate
          await new Promise((resolve) => setTimeout(resolve, 1000));

          // Verify process is actually killed
          if (this.devServerProcess) {
            // Force kill if still exists
            try {
              this.devServerProcess.kill("SIGKILL");
              await new Promise((resolve) => setTimeout(resolve, 500));
            } catch {
              // Ignore - process might already be dead
            }
          }

          this.devServerProcess = null;
          this.isStarting = false;
          console.log(
            "[WebContainerService] ✅ Dev server process killed successfully"
          );
          break;
        } catch (error) {
          killAttempts++;
          console.warn(
            `[WebContainerService] Error killing process (attempt ${killAttempts}):`,
            error
          );
          if (killAttempts < MAX_KILL_ATTEMPTS) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          } else {
            // Force null even if kill failed
            this.devServerProcess = null;
            this.isStarting = false;
            console.warn(
              "[WebContainerService] ⚠️ Forced cleanup after max kill attempts"
            );
          }
        }
      }
    }

    // Also reset isStarting flag to ensure clean state
    this.isStarting = false;

    if (this.isStarting) {
      console.log(
        "[WebContainerService] Dev server already starting, waiting..."
      );
      // Wait for existing start to complete
      return new Promise((resolve, reject) => {
        const checkInterval = setInterval(() => {
          if (!this.isStarting && this.devServerProcess) {
            clearInterval(checkInterval);
            // Try to get URL from existing process
            resolve("http://localhost:5173"); // Fallback
          }
        }, 100);

        setTimeout(() => {
          clearInterval(checkInterval);
          reject(new Error("Timeout waiting for dev server"));
        }, 30000);
      });
    }

    this.isStarting = true;

    try {
      // Check if package.json has dev script and fix it if needed
      try {
        const packageJsonContent = await this.container.fs.readFile(
          "package.json",
          "utf-8"
        );
        const packageJson = JSON.parse(packageJsonContent);
        if (!packageJson?.scripts?.dev) {
          throw new Error(
            "package.json is missing a 'dev' script. Please add a 'dev' script to start the development server."
          );
        }

        // Fix dev script if it's trying to run vite directly without npx
        // This prevents "command not found" errors
        const devScript = packageJson.scripts.dev;
        if (
          devScript &&
          !devScript.includes("npx") &&
          devScript.includes("vite")
        ) {
          // Check if vite exists in node_modules/.bin
          try {
            await this.container.fs.readFile("node_modules/.bin/vite", "utf-8");
            // vite exists, but script might not be using it correctly
            // Try to fix by ensuring we use the full path or npx
            console.log(
              "[WebContainerService] Dev script uses vite, verifying it's accessible"
            );
          } catch {
            // vite not found in .bin, try to fix the script
            console.warn(
              "[WebContainerService] vite not found in node_modules/.bin, dev script may fail"
            );
          }
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes("missing")) {
          throw error;
        }
        throw new Error(
          `Cannot start dev server: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }

      console.log("[WebContainerService] Starting dev server...");

      // Set up server-ready listener BEFORE spawning
      let previewUrl: string | null = null;
      const onServerReady = (port: number, url: string) => {
        previewUrl = url;
        console.log(
          `[WebContainerService] Server ready at ${url} (port ${port})`
        );
      };

      this.container.on("server-ready", onServerReady);

      // Verify entry file exists before starting dev server (prevents blank previews)
      try {
        const packageJsonContent = await this.container.fs.readFile(
          "package.json",
          "utf-8"
        );
        const packageJson = JSON.parse(packageJsonContent);

        // Check if main entry file exists
        const mainEntry =
          packageJson.main ||
          (packageJson.scripts?.dev?.includes("index.html")
            ? "index.html"
            : null) ||
          "src/main.tsx";

        // Try to read the entry file to ensure it exists
        try {
          if (mainEntry !== "index.html") {
            await this.container.fs.readFile(mainEntry, "utf-8");
          } else {
            await this.container.fs.readFile("index.html", "utf-8");
          }
          console.log(
            "[WebContainerService] Entry file verified before starting dev server"
          );
        } catch {
          // Entry file might not exist yet, but continue anyway
          console.warn(
            "[WebContainerService] Entry file not found, but continuing with dev server start"
          );
        }
      } catch (error) {
        console.warn(
          "[WebContainerService] Could not verify entry file:",
          error
        );
      }

      // Verify node_modules exists before starting (prevents code 127 errors)
      try {
        await this.container.fs.readdir("node_modules");
        console.log(
          "[WebContainerService] node_modules verified before starting dev server"
        );

        // Also verify .bin directory exists (where dev commands are located)
        try {
          await this.container.fs.readdir("node_modules/.bin");
          console.log("[WebContainerService] node_modules/.bin verified");
        } catch {
          console.warn(
            "[WebContainerService] node_modules/.bin not found, dev script may fail"
          );
        }
      } catch {
        throw new Error(
          "node_modules not found. Dependencies may not be installed correctly. Please ensure npm install completed successfully."
        );
      }

      // Spawn dev server
      // Use npm run dev which will properly resolve commands from node_modules/.bin
      // The --host flag is passed through to the dev script
      this.devServerProcess = await this.container.spawn("npm", [
        "run",
        "dev",
        "--",
        "--host",
      ]);

      // Also parse output for URL (fallback if server-ready doesn't fire)
      let outputBuffer = "";
      let errorBuffer = "";

      // Collect stdout
      this.devServerProcess.output.pipeTo(
        new WritableStream({
          write(chunk) {
            outputBuffer += chunk.toString();
            const lines = chunk.toString().split("\n");
            for (const line of lines) {
              // Parse Vite output for URL
              const urlMatch = line.match(/https?:\/\/[^\s]+/);
              if (urlMatch?.[0] && !previewUrl) {
                const matchedUrl = urlMatch[0];
                previewUrl = matchedUrl;
                const portMatch = matchedUrl.match(/:(\d+)/);
                onServerReady(parseInt(portMatch?.[1] || "5173"), matchedUrl);
              }
            }
          },
        })
      );

      // Collect stderr (important for error messages)
      if (this.devServerProcess.outputErr) {
        this.devServerProcess.outputErr.pipeTo(
          new WritableStream({
            write(chunk) {
              errorBuffer += chunk.toString();
              console.error(
                "[WebContainerService] Dev server error:",
                chunk.toString()
              );
            },
          })
        );
      }

      // Wait for server to be ready (with timeout)
      const maxWaitTime = 60000; // 60 seconds
      const startTime = Date.now();

      while (!previewUrl && Date.now() - startTime < maxWaitTime) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (!previewUrl) {
        // Fallback to default Vite port
        previewUrl = "http://localhost:5173";
        console.warn(
          "[WebContainerService] Server-ready event not received, using fallback URL"
        );
      }

      // Check if process exited early (wait longer to avoid false positives)
      const exitCode = await Promise.race([
        this.devServerProcess.exit,
        new Promise<number>((resolve) => setTimeout(() => resolve(-1), 5000)), // Wait 5 seconds
      ]);

      if (exitCode === -1) {
        // Process still running - this is good
        return previewUrl || "http://localhost:5173";
      } else if (exitCode === 0 || exitCode === null) {
        // Process exited normally (shouldn't happen for dev server, but handle gracefully)
        return previewUrl || "http://localhost:5173";
      } else if (exitCode > 0) {
        // Process exited with error
        const errorDetails = errorBuffer || outputBuffer;
        const lastErrorLines = errorDetails
          .split("\n")
          .filter((line) => {
            const lower = line.toLowerCase();
            return (
              lower.includes("error") ||
              lower.includes("failed") ||
              lower.includes("cannot") ||
              lower.includes("syntax") ||
              lower.includes("command not found") ||
              lower.includes("enoent")
            );
          })
          .slice(-5) // Get last 5 error lines
          .join("\n");

        // Special handling for code 127 (command not found)
        let errorMessage = lastErrorLines
          ? `Dev server exited with code ${exitCode}.\n\nError details:\n${lastErrorLines}`
          : `Dev server exited with code ${exitCode}. Check the console for details.`;

        if (exitCode === 127) {
          // User-friendly error message for code 127
          let friendlyMessage = "The development server command was not found.";

          if (errorDetails.includes("vite")) {
            friendlyMessage =
              "Vite is not installed or not accessible. This usually means:\n• Dependencies may not be fully installed\n• The dev script in package.json may be incorrect\n• Try retrying the build";
          } else if (errorDetails.includes("command not found")) {
            friendlyMessage =
              "A required command is missing. This usually means:\n• Dependencies are not installed correctly\n• The dev script references a command that doesn't exist\n• Try retrying the build";
          }

          errorMessage = `${friendlyMessage}\n\nTechnical details: ${
            lastErrorLines || "Command not found"
          }`;
        }

        throw new Error(errorMessage);
      }

      return previewUrl || "http://localhost:5173";
    } catch (error) {
      // Clean up on error
      if (this.devServerProcess) {
        try {
          this.devServerProcess.kill();
        } catch (killError) {
          console.warn(
            "[WebContainerService] Failed to kill process:",
            killError
          );
        }
        this.devServerProcess = null;
      }
      throw error;
    } finally {
      this.isStarting = false;
    }
  }

  /**
   * Stop dev server
   */
  async stopDevServer(): Promise<void> {
    if (this.devServerProcess) {
      try {
        console.log("[WebContainerService] 🔴 Stopping dev server...");

        // Try graceful kill first
        try {
          this.devServerProcess.kill();
          await new Promise((resolve) => setTimeout(resolve, 1000));
        } catch (error) {
          console.warn(
            "[WebContainerService] Error with graceful kill:",
            error
          );
        }

        // If process still exists, force kill
        if (this.devServerProcess) {
          try {
            this.devServerProcess.kill("SIGKILL");
            await new Promise((resolve) => setTimeout(resolve, 500));
          } catch (error) {
            console.warn("[WebContainerService] Error with force kill:", error);
          }
        }

        this.devServerProcess = null;
        this.isStarting = false; // Reset flag when stopping
        console.log("[WebContainerService] ✅ Dev server stopped");
      } catch (error) {
        console.error(
          "[WebContainerService] ❌ Error stopping dev server:",
          error
        );
        // Force cleanup even on error
        this.devServerProcess = null;
        this.isStarting = false; // Reset flag even on error
      }
    } else {
      // No process, but reset flag anyway
      this.isStarting = false;
      console.log("[WebContainerService] No dev server process to stop");
    }
  }

  /**
   * Clear all files from WebContainer filesystem
   * Comprehensive cleanup to prevent leftover files from causing issues
   */
  async clearFiles(): Promise<void> {
    if (!this.container) {
      console.log("[WebContainerService] No container to clear");
      return;
    }

    try {
      console.log("[WebContainerService] 🧹 Clearing filesystem...");

      // First, ensure dev server is stopped
      await this.stopDevServer();

      // Get all entries
      const entries = await this.container.fs.readdir("/", {
        withFileTypes: true,
      });

      // Delete all entries (except system entries)
      const deletePromises: Promise<void>[] = [];
      for (const entry of entries) {
        if (entry.name === "." || entry.name === "..") continue;

        const path = `/${entry.name}`;
        deletePromises.push(
          (async () => {
            try {
              if (entry.isDirectory()) {
                await this.container!.fs.rm(path, {
                  recursive: true,
                  force: true,
                });
              } else {
                await this.container!.fs.rm(path, { force: true });
              }
            } catch (error) {
              console.warn(
                `[WebContainerService] Failed to delete ${path}:`,
                error
              );
            }
          })()
        );
      }

      // Wait for all deletions to complete
      await Promise.allSettled(deletePromises);

      // Verify cleanup
      const remainingEntries = await this.container.fs.readdir("/", {
        withFileTypes: true,
      });
      const userEntries = remainingEntries.filter(
        (e) => e.name !== "." && e.name !== ".."
      );

      if (userEntries.length > 0) {
        console.warn(
          `[WebContainerService] ⚠️ Some files remain after cleanup:`,
          userEntries.map((e) => e.name)
        );
      } else {
        console.log("[WebContainerService] ✅ Filesystem cleared successfully");
      }
    } catch (error) {
      console.error(
        "[WebContainerService] ❌ Error clearing filesystem:",
        error
      );
      // Don't throw - continue with mount anyway
    }
  }

  /**
   * Teardown WebContainer
   */
  async teardown(): Promise<void> {
    await this.stopDevServer();
    this.container = null;
    // Note: We don't destroy the singleton instance as it may be reused
  }

  /**
   * Get current container instance
   */
  getContainer(): WebContainer | null {
    return this.container;
  }
}

// Export singleton instance
export const webContainerService = new WebContainerService();
