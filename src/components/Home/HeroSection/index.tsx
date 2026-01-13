"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowUp, AudioLines, Paperclip, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { CustomHeroSection } from "./style";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { notify } from "@/lib/notify";
import { useProjectStore } from "@/lib/store/project.store";
import { auth } from "@/lib/auth/auth-service";
import { useRouter } from "next/navigation";

const HeroSection = () => {
  const [placeholder, setPlaceholder] = useState("");
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const setCurrentProjectId = useProjectStore((state) => state.setCurrentProjectId);
  const router = useRouter();
  const fullText = "Build a grocery app that delivers grocery in 10 minutes...";

  useEffect(() => {
    let index = 0;
    let isDeleting = false;
    let timeoutId: NodeJS.Timeout;

    const animate = () => {
      if (!isDeleting) {
        setPlaceholder(fullText.substring(0, index + 1));
        index++;
        if (index === fullText.length) {
          timeoutId = setTimeout(() => {
            isDeleting = true;
            animate();
          }, 500);
          return;
        }
        timeoutId = setTimeout(animate, 80);
      } else {
        setPlaceholder(fullText.substring(0, index));
        index--;
        if (index < 0) {
          isDeleting = false;
          timeoutId = setTimeout(animate, 500);
          return;
        }
        timeoutId = setTimeout(animate, 30);
      }
    };

    animate();
    return () => clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const searchParams = new URLSearchParams(window.location.search);
    const type = searchParams.get("type");
    const hashParams = new URLSearchParams(window.location.hash.replace("#", ""));
    const hashToken = hashParams.get("access_token");
    const token = hashToken || localStorage.getItem("n0_access_token");
    if (!token && type !== "signup") return;

    const checkOnboarding = async () => {
      try {
        const sessionRes = await auth.getSession();
        const fullName = sessionRes.data?.session.profile?.full_name;
        if (!fullName) {
          router.push("/on-boarding");
        }
      } catch {
        if (type === "signup") {
          router.push("/on-boarding");
        }
      }
    };

    checkOnboarding();
  }, [router]);

  const getReadableError = (err: unknown) => {
    if (err instanceof ApiError) {
      const payload = err.payload as any;
      return payload?.message || payload?.error || err.message;
    }
    if (err instanceof Error) return err.message;
    return "Something went wrong. Please try again.";
  };

  const handleSend = async () => {
    if (isSubmitting) return;
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      const project = await api.projects.createProjectFromPrompt(trimmed);
      // console.log(project, 'project');
      setCurrentProjectId(project.id);
      setPrompt("");
      notify.success("Project created.");
      const state = useProjectStore.getState();
      // console.log("Stored project id:", state.currentProjectId);
    } catch (err) {
      notify.error(getReadableError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <CustomHeroSection>
      <div className="flex flex-col items-center gap-6 md:gap-6">
        <div className="flex flex-col items-center gap-2">
          <h1 className="text-[var(--Text-Black,#192028)] text-center font-stackSans text-[28px] md:text-[36px] font-light leading-normal tracking-[-0.72px] px-4 md:px-0">
            Build websites with AI & No code
          </h1>
          <p className="text-[var(--Text-Subtext,#6A6E72)] text-center font-geist text-sm md:text-base font-normal leading-normal tracking-[-0.64px] px-4 md:px-0">
            Design, build, and deploy instantly. no coding needed.
          </p>
        </div>

        {/* Textarea Container */}
        <div className="flex flex-col w-full max-w-[800px] mx-auto px-4 md:px-0">
          <div className="rounded-[20px] bg-[#e8e5e54d]">
            <div className="relative bg-white m-2 rounded-[20px] p-4 md:p-6">
              <Textarea
                placeholder={placeholder}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                className="min-h-[100px] md:min-h-[120px] border-none resize-none text-sm md:text-base placeholder:text-[#6A6E7299-60%]/40 focus-visible:ring-0 shadow-none p-0 mb-1"
              />

              {/* Bottom Actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 md:gap-2">
                  <Button variant="icon-secondary" size="icon-md">
                    <Plus className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                  <Button
                    variant="icon-secondary"
                    className="rounded-full h-7 md:h-8 px-2 md:px-3  gap-1"
                  >
                    <Paperclip className="h-3 w-3 md:h-4 md:w-4" />
                    <span className="text-xs md:text-sm text-black">
                      Attach
                    </span>
                  </Button>
                </div>

                <div className="flex items-center gap-1 md:gap-2">
                  <Button variant="icon-secondary" size="icon">
                    <AudioLines className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                  <Button
                    variant={"icon-primary"}
                    size="icon"
                    onClick={handleSend}
                    disabled={isSubmitting || prompt.trim().length === 0}
                  >
                    <ArrowUp className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Suggestion Chips */}
        </div>

        <div className="flex h-auto md:h-8 flex-wrap items-center justify-center gap-2 px-4 md:px-0">
          {[
            "Fitness Track Application",
            "Grocery Delivery Application",
            "Report Dashboard",
            "Portfolio Website",
          ]?.map((suggestion) => (
            <Button
              variant="outline"
              key={suggestion}
              className="px-3 md:px-4 py-1.5 md:py-2 bg-white rounded-full text-xs md:text-sm text-[#192028] hover:bg-[#F3F4F6] transition-colors shadow-sm border border-[#E5E7EB]"
            >
              {suggestion}
            </Button>
          ))}
        </div>
      </div>
    </CustomHeroSection>
  );
};

export default HeroSection;
