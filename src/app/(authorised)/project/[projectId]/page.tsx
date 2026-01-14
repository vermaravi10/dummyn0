"use client";

import { useEffect, useState } from "react";
import { DesktopPlaygroundHeader } from "@/components/Playground/DesktopPlaygroundHeader";
import { MobilePlaygroundHeader } from "@/components/Playground/MobilePlaygroundHeader";
import {
  ChatPanel,
  MobileProjectFooter,
} from "@/components/Playground/ChatPanel";
import { PlaygroundContentArea } from "@/components/Playground/PlaygroundContentArea";
import { usePlaygroundStore } from "@/stores/playground-store";
import { createProjectFromId } from "@/components/Playground/mock-data";
import { cn } from "@/lib/utils";

interface ProjectPageProps {
  params: Promise<{ projectId: string }>;
}

export default function ProjectPage({ params }: ProjectPageProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [projectId, setProjectId] = useState<string>("");
  const [project, setProject] = useState<ReturnType<typeof createProjectFromId> | null>(null);
  const { 
    mobileView, 
    isChatSidebarOpen, 
  } = usePlaygroundStore();


  // Resolve params and set project ID
  useEffect(() => {
    params.then((p) => {
      setProjectId(p.projectId);
      setProject(createProjectFromId(p.projectId));
    });
  }, [params]);

  // Responsive detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#F2F7FF] flex flex-col">
      {/* Headers */}
      {project && (
        <>
          {isMobile ? (
            <MobilePlaygroundHeader project={project} />
          ) : (
            <DesktopPlaygroundHeader project={project} />
          )}
        </>
      )}

      {/* Main Content */}
      {isMobile ? (
        // Mobile: Single content area with slide animation
        <>
          <main className="flex-1 overflow-hidden relative">
            <div className="flex h-full w-[300%] transition-transform duration-300 ease-in-out" style={{
              transform: mobileView === "chat" 
                ? "translateX(0)" 
                : mobileView === "preview" 
                ? "translateX(-33.333%)" 
                : "translateX(-66.666%)"
            }}>
              <div className="w-1/3 flex-shrink-0 h-full">
                <ChatPanel isMobile projectId={projectId} />
              </div>
              <div className="w-1/3 flex-shrink-0 h-full">
                <PlaygroundContentArea view="preview" isMobile />
              </div>
              <div className="w-1/3 flex-shrink-0 h-full">
                <PlaygroundContentArea view="code" isMobile />
              </div>
            </div>
          </main>
          {/* Mobile Footer - Always visible */}
          <MobileProjectFooter />
        </>
      ) : (
        // Desktop: Split layout with Chat on left, Content on right
        <main
          className={cn(
            "flex-1 flex overflow-hidden p-4 transition-all duration-300 ease-in-out",
            isChatSidebarOpen ? "gap-4" : "gap-0"
          )}
        >
          {/* Left Sidebar - Chat Panel */}
          <aside
            className={cn(
              "flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden",
              isChatSidebarOpen ? "w-[380px] opacity-100" : "w-0 opacity-0"
            )}
          >
            <div className="w-[380px] h-full">
              <ChatPanel projectId={projectId} />
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 transition-all duration-300 ease-in-out min-w-0">
            <PlaygroundContentArea />
          </div>
        </main>
      )}
    </div>
  );
}
