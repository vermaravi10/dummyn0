/**
 * WebContainer Preview - Live preview using StackBlitz WebContainer
 *
 * Features:
 * - Initialize WebContainer
 * - Mount generated files
 * - Run npm install and npm run dev
 * - Capture dev server URL and display in iframe
 * - Show progress and terminal output
 */

"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { WebContainer } from "@webcontainer/api";
import { cn } from "@/lib/utils";
import { useDemoStore } from "../../store/demo-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { toWebContainerFiles } from "../../utils/file-parser";
import {
  Loader2,
  RefreshCw,
  Terminal,
  ExternalLink,
  AlertCircle,
} from "lucide-react";

interface WebContainerPreviewProps {
  className?: string;
}

// WebContainer singleton instance
let webContainerInstance: WebContainer | null = null;
let bootPromise: Promise<WebContainer> | null = null;

// Boot WebContainer (singleton pattern)
async function bootWebContainer(): Promise<WebContainer> {
  if (webContainerInstance) {
    return webContainerInstance;
  }

  if (bootPromise) {
    return bootPromise;
  }

  console.log("[WebContainer] Booting...");
  bootPromise = WebContainer.boot();
  webContainerInstance = await bootPromise;
  console.log("[WebContainer] Booted successfully");
  return webContainerInstance;
}

// Clear WebContainer filesystem
export async function clearWebContainerFiles(): Promise<void> {
  if (!webContainerInstance) {
    return;
  }

  try {
    console.log("[WebContainer] Clearing filesystem...");
    // List all files and directories
    const entries = await webContainerInstance.fs.readdir("/", {
      withFileTypes: true,
    });

    // Delete all files and directories recursively
    for (const entry of entries) {
      if (entry.name === "." || entry.name === "..") continue;

      const path = `/${entry.name}`;
      try {
        if (entry.isDirectory()) {
          await webContainerInstance.fs.rm(path, {
            recursive: true,
            force: true,
          });
        } else {
          await webContainerInstance.fs.rm(path, { force: true });
        }
      } catch (error) {
        console.warn(`[WebContainer] Failed to delete ${path}:`, error);
      }
    }
    console.log("[WebContainer] Filesystem cleared");
  } catch (error) {
    console.error("[WebContainer] Error clearing filesystem:", error);
  }
}

export function WebContainerPreview({ className }: WebContainerPreviewProps) {
  const {
    files,
    previewUrl,
    setPreviewUrl,
    phase,
    setPhase,
    addTerminalLine,
    terminalOutput,
    clearTerminalOutput,
    addProgressStep,
    updateProgressStep,
  } = useDemoStore();

  const { setIsGenerating } = usePlaygroundStore();

  const [isBooting, setIsBooting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const isRunningRef = useRef(false);
  const hasRunRef = useRef(false);

  // Auto-scroll terminal
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminalOutput]);

  // Run the container when files are ready
  const runContainer = useCallback(async () => {
    // Prevent concurrent runs
    if (isRunningRef.current) {
      console.log("[WebContainer] Already running, skipping...");
      return;
    }

    if (files.size === 0) {
      console.log("[WebContainer] No files to mount, skipping...");
      return;
    }

    // Debug: Log files being mounted
    console.log("[WebContainer] Files to mount:", Array.from(files.keys()));

    isRunningRef.current = true;
    hasRunRef.current = true;
    setError(null);
    setPreviewUrl(null);
    clearTerminalOutput();
    setIsBooting(true);

    try {
      // Check for cross-origin isolation
      if (!crossOriginIsolated) {
        console.warn(
          "[WebContainer] Not cross-origin isolated! Headers may be missing."
        );
        addTerminalLine(
          "⚠️ Cross-Origin Isolation not enabled. WebContainer may not work."
        );
      }

      // Boot WebContainer
      setPhase("booting_container");
      addProgressStep({
        id: "boot",
        message: "Booting preview container...",
        status: "in_progress",
      });
      addTerminalLine("🚀 Booting WebContainer...");

      const container = await bootWebContainer();

      updateProgressStep("boot", { status: "completed" });
      addTerminalLine("✅ WebContainer ready");

      // Clear existing filesystem before mounting new files
      try {
        await clearWebContainerFiles();
        console.log(
          "[WebContainer] Cleared filesystem before mounting new files"
        );
        addTerminalLine("🧹 Cleared previous files...");
      } catch (error) {
        console.warn("[WebContainer] Failed to clear filesystem:", error);
      }

      // Mount files
      addProgressStep({
        id: "mount",
        message: "Mounting files...",
        status: "in_progress",
      });
      addTerminalLine("📁 Mounting files...");

      const wcFiles = toWebContainerFiles(files);
      console.log(
        "[WebContainer] Converted files structure:",
        Object.keys(wcFiles)
      );

      await container.mount(wcFiles);

      updateProgressStep("mount", { status: "completed" });
      addTerminalLine(`✅ Mounted ${files.size} files`);

      // List files to verify
      const lsProcess = await container.spawn("ls", ["-la"]);
      lsProcess.output.pipeTo(
        new WritableStream({
          write(chunk) {
            console.log("[WebContainer] ls -la:", chunk);
          },
        })
      );
      await lsProcess.exit;

      // Install dependencies
      setPhase("installing");
      addProgressStep({
        id: "install",
        message: "Installing dependencies (npm install)...",
        status: "in_progress",
      });
      addTerminalLine("📦 Running npm install...");

      // First, verify package.json exists and is valid
      let packageJsonContent = "";
      try {
        packageJsonContent = await container.fs.readFile(
          "package.json",
          "utf-8"
        );
        console.log(
          "[WebContainer] package.json content:",
          packageJsonContent.substring(0, 200)
        );

        // Try to parse it to check if it's valid JSON
        let packageJson: any;
        try {
          packageJson = JSON.parse(packageJsonContent);
          addTerminalLine("✓ package.json is valid JSON");

          // Validate required fields
          if (!packageJson.scripts || !packageJson.scripts.dev) {
            addTerminalLine("⚠️ Warning: package.json missing 'dev' script");
          }
          if (!packageJson.dependencies && !packageJson.devDependencies) {
            addTerminalLine("⚠️ Warning: package.json has no dependencies");
          }
        } catch (parseError) {
          const errorMsg =
            parseError instanceof Error
              ? parseError.message
              : String(parseError);
          addTerminalLine(
            `❌ Error: package.json is not valid JSON: ${errorMsg}`
          );
          console.error("[WebContainer] package.json parse error:", parseError);
          throw new Error(`Invalid package.json: ${errorMsg}`);
        }
      } catch (fsError) {
        const errorMsg =
          fsError instanceof Error ? fsError.message : String(fsError);
        if (errorMsg.includes("not found") || errorMsg.includes("ENOENT")) {
          addTerminalLine("❌ Error: package.json not found");
          throw new Error(
            "package.json file is missing. The generated code must include a package.json file."
          );
        } else {
          addTerminalLine(`❌ Error reading package.json: ${errorMsg}`);
          throw new Error(`Failed to read package.json: ${errorMsg}`);
        }
      }

      const installProcess = await container.spawn("npm", ["install"]);

      // Collect all output for error reporting
      let installOutput = "";
      let errorOutput = "";

      // Stream install output (stdout)
      installProcess.output.pipeTo(
        new WritableStream({
          write(chunk) {
            const text = chunk.toString();
            installOutput += text;
            const lines = text.split("\n").filter(Boolean);
            lines.forEach((line: string) => {
              addTerminalLine(line);
              console.log("[WebContainer] npm install:", line);
            });
          },
        })
      );

      // Also capture stderr if available
      if (installProcess.output) {
        // Note: WebContainer may combine stdout/stderr, but we try to capture both
      }

      const installExitCode = await installProcess.exit;
      console.log("[WebContainer] npm install exit code:", installExitCode);
      console.log("[WebContainer] npm install output:", installOutput);

      if (installExitCode !== 0) {
        // Extract error message from output
        const errorLines = installOutput
          .split("\n")
          .filter(
            (line) =>
              line.toLowerCase().includes("error") ||
              line.toLowerCase().includes("failed") ||
              line.toLowerCase().includes("npm err") ||
              line.toLowerCase().includes("enoent")
          );

        // Get the most relevant error line (usually the last one)
        const lastErrorLine =
          errorLines[errorLines.length - 1] ||
          installOutput.split("\n").slice(-3).join(" ");
        const errorMessage =
          lastErrorLine.trim() ||
          `npm install failed with exit code ${installExitCode}`;

        addTerminalLine(`❌ npm install failed`);
        addTerminalLine(`Error: ${errorMessage}`);

        // Show last 10 lines of output for context
        const outputLines = installOutput.split("\n").filter((l) => l.trim());
        if (outputLines.length > 0) {
          addTerminalLine("--- Last output lines ---");
          outputLines.slice(-10).forEach((line) => {
            addTerminalLine(line);
          });
        }

        // Try to provide helpful suggestions based on error
        if (
          installOutput.includes("ENOENT") ||
          installOutput.includes("not found")
        ) {
          addTerminalLine(
            "💡 Tip: A dependency name in package.json may be invalid"
          );
        } else if (installOutput.includes("peer dep")) {
          addTerminalLine(
            "💡 Tip: Peer dependency warnings are usually safe to ignore"
          );
        } else if (
          installOutput.includes("network") ||
          installOutput.includes("timeout") ||
          installOutput.includes("ECONNREFUSED")
        ) {
          addTerminalLine(
            "💡 Tip: Network issue - this may be a temporary problem"
          );
        } else if (
          installOutput.includes("404") ||
          installOutput.includes("not found")
        ) {
          addTerminalLine(
            "💡 Tip: A package name may be incorrect or doesn't exist"
          );
        } else if (
          installOutput.includes("permission") ||
          installOutput.includes("EACCES")
        ) {
          addTerminalLine(
            "💡 Tip: Permission issue - this shouldn't happen in WebContainer"
          );
        }

        // Create a more user-friendly error message
        const userFriendlyError =
          errorMessage.length > 100
            ? errorMessage.substring(0, 100) + "..."
            : errorMessage;

        throw new Error(`npm install failed: ${userFriendlyError}`);
      }

      updateProgressStep("install", { status: "completed" });
      addTerminalLine("✅ Dependencies installed");

      // Verify critical packages are installed (especially @vitejs/plugin-react)
      try {
        const viteConfigExists = await container.fs
          .readFile("vite.config.ts", "utf-8")
          .catch(() => null);
        if (
          viteConfigExists &&
          viteConfigExists.includes("@vitejs/plugin-react")
        ) {
          // Check if the package is actually installed
          try {
            await container.fs.readFile(
              "node_modules/@vitejs/plugin-react/package.json",
              "utf-8"
            );
            addTerminalLine("✓ @vitejs/plugin-react is installed");
          } catch {
            addTerminalLine("⚠️ @vitejs/plugin-react missing, installing...");
            const fixInstall = await container.spawn("npm", [
              "install",
              "@vitejs/plugin-react",
              "--save-dev",
            ]);
            let fixOutput = "";
            fixInstall.output.pipeTo(
              new WritableStream({
                write(chunk) {
                  const text = chunk.toString();
                  fixOutput += text;
                  const lines = text.split("\n").filter(Boolean);
                  lines.forEach((line: string) => {
                    addTerminalLine(line);
                  });
                },
              })
            );
            const fixExitCode = await fixInstall.exit;
            if (fixExitCode === 0) {
              addTerminalLine("✅ @vitejs/plugin-react installed");
            } else {
              addTerminalLine(
                `⚠️ Failed to install @vitejs/plugin-react (exit code: ${fixExitCode})`
              );
            }
          }
        }
      } catch (checkError) {
        console.warn("[WebContainer] Error checking vite config:", checkError);
      }

      // Set loading state in iframe first
      if (iframeRef.current) {
        iframeRef.current.srcdoc =
          "<html><body style='font:14px sans-serif;padding:12px;color:#ddd;background:#111'>Starting dev server…</body></html>";
      }

      // Verify required packages before starting dev server
      addTerminalLine("🔍 Verifying required packages...");
      const requiredPackages = [
        "@vitejs/plugin-react",
        "vite",
        "react",
        "react-dom",
      ];
      let missingPackages: string[] = [];

      for (const pkg of requiredPackages) {
        try {
          await container.fs.readFile(
            `node_modules/${pkg}/package.json`,
            "utf-8"
          );
        } catch {
          missingPackages.push(pkg);
        }
      }

      if (missingPackages.length > 0) {
        addTerminalLine(`⚠️ Missing packages: ${missingPackages.join(", ")}`);
        addTerminalLine("Installing missing packages...");

        // Separate dev dependencies from regular dependencies
        const devDeps = missingPackages.filter(
          (pkg) =>
            pkg === "@vitejs/plugin-react" ||
            pkg === "vite" ||
            pkg.startsWith("@types/")
        );
        const deps = missingPackages.filter((pkg) => !devDeps.includes(pkg));

        // Install dependencies first
        if (deps.length > 0) {
          const depsInstall = await container.spawn("npm", [
            "install",
            ...deps,
          ]);
          let depsOutput = "";
          depsInstall.output.pipeTo(
            new WritableStream({
              write(chunk) {
                depsOutput += chunk.toString();
              },
            })
          );
          await depsInstall.exit;
        }

        // Then install dev dependencies
        if (devDeps.length > 0) {
          const devDepsInstall = await container.spawn("npm", [
            "install",
            ...devDeps,
            "--save-dev",
          ]);
          let devDepsOutput = "";
          devDepsInstall.output.pipeTo(
            new WritableStream({
              write(chunk) {
                const text = chunk.toString();
                devDepsOutput += text;
                const lines = text.split("\n").filter(Boolean);
                lines.forEach((line: string) => {
                  addTerminalLine(line);
                });
              },
            })
          );
          const devDepsExitCode = await devDepsInstall.exit;
          if (devDepsExitCode === 0) {
            addTerminalLine(
              `✅ Installed missing packages: ${missingPackages.join(", ")}`
            );
          } else {
            addTerminalLine(
              `⚠️ Some packages may still be missing (exit code: ${devDepsExitCode})`
            );
          }
        }
      } else {
        addTerminalLine("✓ All required packages are installed");
      }

      // Start dev server with --host flag (critical for Vite accessibility)
      setPhase("building");
      addProgressStep({
        id: "dev",
        message: "Starting dev server (npm run dev)...",
        status: "in_progress",
      });
      addTerminalLine("🔧 Starting dev server...");

      // Set up server-ready listener BEFORE spawning (critical!)
      let navigated = false;
      const onServerReady = (port: number, url: string) => {
        if (navigated) return;
        navigated = true;

        console.log("[WebContainer] Server ready!", { port, url });
        addTerminalLine(`✅ Server ready at ${url} (port ${port})`);

        // Clear iframe before setting new URL (matches POC approach)
        const iframe = iframeRef.current;
        if (iframe) {
          try {
            iframe.removeAttribute("srcdoc");
          } catch {}
          try {
            iframe.src = "about:blank";
          } catch {}
          // Set the actual preview URL
          iframe.src = url;
        }

        setPreviewUrl(url);
        setPhase("preview_ready");
        updateProgressStep("dev", { status: "completed" });
        addProgressStep({
          id: "ready",
          message: "Preview ready!",
          status: "completed",
        });
        setIsBooting(false);
        setIsGenerating(false);
        isRunningRef.current = false;
      };

      // Register server-ready listener
      container.on("server-ready", onServerReady);

      // Spawn dev server with --host flag (matches POC)
      const devProcess = await container.spawn("npm", [
        "run",
        "dev",
        "--",
        "--host",
      ]);

      // Track if we've detected the server URL from output
      let detectedUrl: string | null = null;
      let outputBuffer = "";

      // Stream dev output and parse for Vite server URL
      devProcess.output.pipeTo(
        new WritableStream({
          write(chunk) {
            outputBuffer += chunk;
            const lines = chunk.split("\n").filter(Boolean);
            lines.forEach((line: string) => {
              addTerminalLine(line);
              console.log("[WebContainer] npm run dev:", line);

              // Parse Vite output for server URL
              // Vite outputs: "  ➜  Local:   http://localhost:5173/"
              // Or: "  ➜  Network: use --host to expose"
              // Or: "  ➜  Local:   http://localhost:5173/"
              // Or: "  ➜  Network: http://192.168.x.x:5173/"

              // Try to extract URL from line
              const urlMatch = line.match(/https?:\/\/[^\s]+/);
              if (urlMatch && !detectedUrl) {
                detectedUrl = urlMatch[0];
                console.log(
                  "[WebContainer] Detected URL from output:",
                  detectedUrl
                );

                // If server-ready event hasn't fired, use detected URL
                setTimeout(() => {
                  if (!navigated && detectedUrl) {
                    console.log(
                      "[WebContainer] Using detected URL (server-ready didn't fire)"
                    );
                    const port = parseInt(
                      detectedUrl.match(/:(\d+)/)?.[1] || "5173"
                    );
                    onServerReady(port, detectedUrl);
                  }
                }, 1000);
              }

              // Check for Vite ready patterns
              if (line.includes("Local:") || line.includes("ready in")) {
                console.log("[WebContainer] Vite appears ready");
                // Give it a moment then check for URL
                setTimeout(() => {
                  if (!navigated) {
                    // Try to extract port from any line
                    const portMatch = outputBuffer.match(/:(\d{4,5})/);
                    if (portMatch) {
                      const port = parseInt(portMatch[1]);
                      const url = `http://localhost:${port}`;
                      console.log(
                        "[WebContainer] Constructed URL from port:",
                        url
                      );
                      onServerReady(port, url);
                    }
                  }
                }, 2000);
              }

              // Check for errors
              if (
                line.toLowerCase().includes("error") ||
                line.toLowerCase().includes("failed")
              ) {
                console.error("[WebContainer] Error detected in output:", line);
                addTerminalLine(`❌ Error: ${line}`);
              }
            });
          },
        })
      );

      // Monitor process exit
      devProcess.exit
        .then((exitCode) => {
          console.log("[WebContainer] Dev process exited with code:", exitCode);
          if (exitCode !== 0 && exitCode !== null) {
            addTerminalLine(`❌ Dev server exited with code ${exitCode}`);
            if (!navigated) {
              setError(`Dev server failed to start (exit code: ${exitCode})`);
              setPhase("error");
              setIsBooting(false);
              isRunningRef.current = false;
            }
          }
        })
        .catch((err) => {
          console.error("[WebContainer] Error monitoring dev process:", err);
        });

      // Set a timeout for server startup (60 seconds)
      setTimeout(() => {
        if (!navigated && isRunningRef.current) {
          addTerminalLine("⚠️ Server startup timeout after 60 seconds");
          console.warn("[WebContainer] Server startup timeout");

          // Try to use detected URL if we have one
          if (detectedUrl) {
            console.log("[WebContainer] Using detected URL after timeout");
            const port = parseInt(detectedUrl.match(/:(\d+)/)?.[1] || "5173");
            onServerReady(port, detectedUrl);
          } else {
            // Fallback: try common Vite port
            const fallbackUrl = "http://localhost:5173";
            console.log("[WebContainer] Trying fallback URL:", fallbackUrl);
            onServerReady(5173, fallbackUrl);
          }
        }
      }, 60000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error("[WebContainer] Error:", errorMessage);
      setError(errorMessage);
      setPhase("error");
      addTerminalLine(`❌ Error: ${errorMessage}`);
      setIsBooting(false);
      setIsGenerating(false);
      isRunningRef.current = false;
    }
  }, [
    files,
    setPreviewUrl,
    setPhase,
    addTerminalLine,
    clearTerminalOutput,
    addProgressStep,
    updateProgressStep,
    previewUrl,
    setIsGenerating,
  ]);

  // Auto-run when files change and phase indicates completion
  useEffect(() => {
    // Only auto-run if we have files, phase is parsing, and we haven't run yet
    // Also check that we're not currently running to avoid conflicts
    if (
      phase === "parsing" &&
      files.size > 0 &&
      !hasRunRef.current &&
      !isRunningRef.current
    ) {
      console.log("[WebContainer] Phase is parsing, starting container...");
      // Delay slightly to allow UI to update
      const timeout = setTimeout(() => {
        runContainer();
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [phase, files.size, runContainer]);

  // Reset hasRunRef and isRunningRef when files are cleared
  useEffect(() => {
    // Reset refs when files are cleared (size becomes 0)
    if (files.size === 0) {
      hasRunRef.current = false;
      isRunningRef.current = false;
      console.log("[WebContainer] Files cleared, resetting run state");
    }
  }, [files.size]);

  // Track previous file count to detect when new files arrive
  const prevFileCountRef = useRef(files.size);
  useEffect(() => {
    // If file count increased, allow re-running
    if (files.size > prevFileCountRef.current && files.size > 0) {
      hasRunRef.current = false;
      console.log("[WebContainer] New files detected, allowing re-run");
    }
    prevFileCountRef.current = files.size;
  }, [files.size]);

  // Manual refresh
  const handleRefresh = () => {
    console.log("[WebContainer] Manual refresh triggered");
    isRunningRef.current = false;
    hasRunRef.current = false;
    runContainer();
  };

  // Open in new tab
  const handleOpenExternal = () => {
    if (previewUrl) {
      window.open(previewUrl, "_blank");
    }
  };

  // Show loading state during boot/install
  if (
    isBooting ||
    phase === "booting_container" ||
    phase === "installing" ||
    phase === "building"
  ) {
    return (
      <div className={cn("flex flex-col h-full bg-[#F8FAFC]", className)}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-[#E3ECF5]">
          <span className="text-sm font-medium text-[#192028]">Preview</span>
          <button
            onClick={() => setShowTerminal(!showTerminal)}
            className={cn(
              "p-1.5 rounded hover:bg-[#F4F6F9] transition-colors",
              showTerminal ? "text-[#435260]" : "text-[#6A6E72]"
            )}
          >
            <Terminal className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col">
          {showTerminal ? (
            <div
              ref={terminalRef}
              className="flex-1 bg-[#1E1E1E] p-4 overflow-auto font-mono text-xs text-[#D4D4D4]"
            >
              {terminalOutput.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap">
                  {line}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-8 h-8 animate-spin text-[#435260]" />
                <div className="text-center">
                  <p className="text-sm font-medium text-[#192028]">
                    {phase === "booting_container" &&
                      "Booting preview container..."}
                    {phase === "installing" && "Installing dependencies..."}
                    {phase === "building" && "Starting dev server..."}
                  </p>
                  <p className="text-xs text-[#6A6E72] mt-1">
                    This may take a moment
                  </p>
                </div>
                <button
                  onClick={() => setShowTerminal(true)}
                  className="text-xs text-[#435260] hover:underline"
                >
                  Show terminal output
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className={cn("flex flex-col h-full bg-[#F8FAFC]", className)}>
        <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-[#E3ECF5]">
          <span className="text-sm font-medium text-[#192028]">Preview</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowTerminal(!showTerminal)}
              className={cn(
                "p-1.5 rounded hover:bg-[#F4F6F9] transition-colors",
                showTerminal ? "text-[#435260]" : "text-[#6A6E72]"
              )}
            >
              <Terminal className="w-4 h-4" />
            </button>
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded hover:bg-[#F4F6F9] text-[#6A6E72]"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 flex flex-col">
          {showTerminal ? (
            <div
              ref={terminalRef}
              className="flex-1 bg-[#1E1E1E] p-4 overflow-auto font-mono text-xs text-[#D4D4D4]"
            >
              {terminalOutput.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap">
                  {line}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-4">
              <div className="text-center max-w-md">
                <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
                <p className="text-sm font-medium text-red-600 mb-2">
                  Preview Error
                </p>
                <p className="text-xs text-[#6A6E72] mb-4">{error}</p>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => setShowTerminal(true)}
                    className="px-4 py-2 text-sm border border-[#E3ECF5] text-[#435260] rounded-lg hover:bg-[#F4F6F9] transition-colors"
                  >
                    View Logs
                  </button>
                  <button
                    onClick={handleRefresh}
                    className="px-4 py-2 text-sm bg-[#435260] text-white rounded-lg hover:bg-[#2B3947] transition-colors"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Show preview iframe
  if (previewUrl) {
    return (
      <div className={cn("flex flex-col h-full bg-[#F8FAFC]", className)}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-[#E3ECF5]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#192028]">Preview</span>
            <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              Live
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowTerminal(!showTerminal)}
              className={cn(
                "p-1.5 rounded hover:bg-[#F4F6F9] transition-colors",
                showTerminal ? "text-[#435260]" : "text-[#6A6E72]"
              )}
            >
              <Terminal className="w-4 h-4" />
            </button>
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded hover:bg-[#F4F6F9] text-[#6A6E72]"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleOpenExternal}
              className="p-1.5 rounded hover:bg-[#F4F6F9] text-[#6A6E72]"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex min-h-0">
          {/* Terminal panel (collapsible) */}
          {showTerminal && (
            <div className="w-[300px] flex-shrink-0 border-r border-[#E3ECF5]">
              <div
                ref={terminalRef}
                className="h-full bg-[#1E1E1E] p-3 overflow-auto font-mono text-xs text-[#D4D4D4]"
              >
                {terminalOutput.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preview iframe */}
          <div className="flex-1 min-w-0">
            <iframe
              ref={iframeRef}
              src={previewUrl || undefined}
              className="w-full h-full border-0 bg-white"
              title="Preview"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
            />
          </div>
        </div>
      </div>
    );
  }

  // Show empty/idle state
  return (
    <div className={cn("flex flex-col h-full bg-[#F8FAFC]", className)}>
      <div className="flex items-center px-4 py-2 bg-white border-b border-[#E3ECF5]">
        <span className="text-sm font-medium text-[#192028]">Preview</span>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-[#F4F6F9] rounded-xl flex items-center justify-center">
            <Terminal className="w-8 h-8 text-[#6A6E72]" />
          </div>
          <p className="text-sm font-medium text-[#192028]">No Preview Yet</p>
          <p className="text-xs text-[#6A6E72] mt-1 max-w-[200px]">
            Enter a prompt to generate and preview a React application
          </p>
          {files.size > 0 && (
            <button
              onClick={handleRefresh}
              className="mt-4 px-4 py-2 text-sm bg-[#435260] text-white rounded-lg hover:bg-[#2B3947] transition-colors"
            >
              Start Preview
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
export default WebContainerPreview;
