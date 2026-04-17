"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowUp, AudioLines, Paperclip, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CustomHeroSection } from "./style";
import { api } from "@/lib/api";
import { notify, notifyKey } from "@/lib/notify";
import { useProjectStore } from "@/stores/project.store";
import { auth } from "@/lib/auth/auth-service";
import { useRouter } from "next/navigation";
import { AuthResolverLoader } from "@/components/Auth/AuthResolverLoader";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useUserStore } from "@/stores/user.store";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { replaySnapshot } from "@/lib/replay-service";
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { ManageCookiesButton } from "@/components/cookies/ManageCookiesButton";
import { ModelFamilySelect } from "@/components/Playground/ModelFamilySelect";

const quickPrompts = [
  {
    label: "Fitness Track Application",
    content: `Generate a multi-page fitness tracking web application.
Include a navbar that allows navigation between pages like Dashboard, Workouts, Progress, and Profile, with real page routing.
Add features such as workout logging, daily activity stats, calorie tracking, and progress charts, using a clean and energetic UI.`,
  },
  {
    label: "Stock Report Dashboard",
    content: `Create a multi-page stock market analytics dashboard.
Implement a persistent navbar with navigation between pages such as Overview, Stocks, Reports, and Insights, using proper client-side routing.
Display real-time stock prices, performance charts, and top gainers/losers with a professional, data-focused design.`,
  },
  {
    label: "Portfolio Website",
    content: `Build a multi-page personal portfolio website for a software developer.
Include a navbar that navigates between pages like Home, About, Projects, Experience, and Contact, with functional page transitions.
Use a modern, minimal design with responsive layout, smooth animations, and well-structured content.`,
  },
  {
    label: "Coffee Shop Website",
    content: `Generate a multi-page coffee shop website with a red and white color theme.
Add a navbar with working navigation between pages such as Home, Menu, About Us, and Contact.
Ensure clicking on navbar items performs real navigation and presents a warm, welcoming design with elegant typography.`,
  },
];

const cardPreviewImages = [
  assetPath("/assets/card1.png"),
  assetPath("/assets/card2.png"),
  assetPath("/assets/card3.png"),
  assetPath("/assets/card4.png"),
  assetPath("/assets/card5.png"),
  assetPath("/assets/card6.png"),
];

const pickPreviewImage = (projectId?: string | null) => {
  if (!projectId) return cardPreviewImages[0];
  let hash = 0;
  for (let i = 0; i < projectId.length; i += 1) {
    hash = (hash * 31 + projectId.charCodeAt(i)) >>> 0;
  }
  return cardPreviewImages[hash % cardPreviewImages.length];
};

const dummyCardData = [
  {
    name: "Instant Coffee Crafter",
    image: cardPreviewImages[0],
    remixes: "Viewed 4 days ago",
  },
  {
    name: "Your Daily Brew",
    image: cardPreviewImages[1],
    remixes: "Viewed 5 days ago",
  },
  {
    name: "Starbucks Brew Hub",
    image: cardPreviewImages[2],
    remixes: "Viewed 12 days ago",
  },
  {
    name: "AI Website Studio",
    image: cardPreviewImages[3],
    remixes: "Viewed 1 month ago",
  },
  {
    name: "Bliss-Body-Bloom",
    image: cardPreviewImages[4],
    remixes: "Viewed 2 months ago",
  },
  {
    name: "Cafe Canvas",
    image: cardPreviewImages[5],
    remixes: "Viewed 3 months ago",
  },
];

type DummyCardProps = {
  imageUrl: string;
  name: string;
  usageCount: string;
};

const DummyCard = ({ imageUrl, name, usageCount }: DummyCardProps) => (
  <div
    style={{
      backgroundColor: "#ffffff",
      borderRadius: "14px",
      padding: "12px",
      border: "1px solid #e5e7eb",
      color: "#192028",
      flex: "1 1 280px",
      minWidth: "240px",
      maxWidth: "320px",
      boxShadow: "0 12px 24px rgba(15, 23, 42, 0.08)",
    }}
  >
    <div
      style={{
        borderRadius: "12px",
        overflow: "hidden",
        backgroundColor: "#f8fafc",
      }}
    >
      <Image
        src={imageUrl}
        alt={name}
        width={320}
        height={180}
        className="h-36 w-full object-cover"
      />
    </div>
    <div style={{ marginTop: "12px" }}>
      <div style={{ fontWeight: 600, fontSize: "14px" }}>{name}</div>
      <div style={{ fontSize: "12px", color: "#6a6e72" }}>
        {usageCount}
      </div>
    </div>
  </div>
);

const LandingFooter = () => {
  return (
    <div className="footer-container">
      <div
        style={{
          backgroundColor: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "16px",
          padding: "24px",
          width: "min(1100px, 100%)",
          margin: "0 auto 30px",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.12)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            color: "#192028",
            gap: "16px",
            fontSize: "15px",
            fontWeight: 400,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: "32px",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {[
              "About",
              "Community",
              "Blog",
              "Pricing",
              "Docs",
              "Contact",
              "Privacy",
              "Terms",
            ].map((label) => (
              <a
                key={label}
                href="#"
                style={{
                  color: "#192028",
                  textDecoration: "none",
                  transition: "color 0.2s",
                }}
                className="footer-link hover:underline"
              >
                {label}
              </a>
            ))}
            <ManageCookiesButton
              style={{
                color: "#192028",
                textDecoration: "none",
                transition: "color 0.2s",
              }}
              className="footer-link hover:underline"
            />
          </div>
          <div style={{ display: "flex", gap: "18px", marginTop: "8px" }}>
            <a
              href="#"
              aria-label="Twitter"
              style={{ color: "#192028", opacity: 0.7 }}
            >
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                <path d="M22.46 5.92c-.8.36-1.66.6-2.56.71a4.48 4.48 0 0 0 1.97-2.48 8.94 8.94 0 0 1-2.83 1.08 4.48 4.48 0 0 0-7.64 4.09A12.7 12.7 0 0 1 3.1 4.86a4.48 4.48 0 0 0 1.39 5.98c-.73-.02-1.42-.22-2.02-.56v.06a4.48 4.48 0 0 0 3.6 4.39c-.34.09-.7.14-1.07.14-.26 0-.51-.02-.76-.07a4.48 4.48 0 0 0 4.18 3.11A9 9 0 0 1 2 19.54a12.7 12.7 0 0 0 6.88 2.02c8.26 0 12.78-6.84 12.78-12.78 0-.19 0-.37-.01-.56a9.2 9.2 0 0 0 2.27-2.34z" />
              </svg>
            </a>
            <a
              href="#"
              aria-label="GitHub"
              style={{ color: "#192028", opacity: 0.7 }}
            >
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.39-3.87-1.39-.53-1.34-1.3-1.7-1.3-1.7-1.06-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.73 1.27 3.4.97.11-.76.41-1.27.74-1.56-2.56-.29-5.26-1.28-5.26-5.7 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .98-.31 3.2 1.18a11.1 11.1 0 0 1 2.92-.39c.99 0 1.99.13 2.92.39 2.22-1.49 3.2-1.18 3.2-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.43-2.7 5.41-5.27 5.7.42.36.79 1.08.79 2.18v3.23c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
              </svg>
            </a>
            <a
              href="#"
              aria-label="Discord"
              style={{ color: "#192028", opacity: 0.7 }}
            >
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.317 4.369A19.791 19.791 0 0 0 16.885 3.1a.074.074 0 0 0-.079.037c-.34.607-.719 1.396-.984 2.013a18.524 18.524 0 0 0-5.614 0 12.51 12.51 0 0 0-.997-2.013.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.684 4.369a.07.07 0 0 0-.032.027C.533 9.09-.32 13.579.099 18.021a.082.082 0 0 0 .031.056c2.104 1.547 4.13 2.488 6.102 3.104a.077.077 0 0 0 .084-.027c.47-.646.889-1.329 1.247-2.049a.076.076 0 0 0-.041-.104c-.662-.251-1.292-.548-1.899-.892a.077.077 0 0 1-.008-.128c.127-.096.254-.197.373-.299a.074.074 0 0 1 .077-.01c3.967 1.813 8.27 1.813 12.199 0a.073.073 0 0 1 .078.009c.12.102.246.203.374.299a.077.077 0 0 1-.006.128 12.298 12.298 0 0 1-1.9.892.076.076 0 0 0-.04.105c.36.72.779 1.403 1.247 2.049a.076.076 0 0 0 .084.028c1.978-.616 4.004-1.557 6.107-3.104a.077.077 0 0 0 .03-.055c.5-5.177-.838-9.637-3.549-13.625a.061.061 0 0 0-.031-.028zM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.174 1.094 2.157 2.418 0 1.334-.955 2.419-2.157 2.419zm7.974 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.174 1.094 2.157 2.418 0 1.334-.947 2.419-2.157 2.419z" />
              </svg>
            </a>
          </div>
          <div style={{ color: "#6a6e72", fontSize: "13px", marginTop: "8px" }}>
            (c) {new Date().getFullYear()} Shakti.AI. All rights reserved.
          </div>
        </div>
      </div>
    </div>
  );
};

const HeroSection = () => {
  const [placeholder, setPlaceholder] = useState("");
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showSortOptions, setShowSortOptions] = useState(false);
  const [sortOption, setSortOption] = useState("Popular");
  const [historyTab, setHistoryTab] = useState<"Recently viewed" | "My projects">(
    "Recently viewed",
  );
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [userProjects, setUserProjects] = useState<
    { id: string; name: string | null; created_at: string }[]
  >([]);
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [projectPreviews, setProjectPreviews] = useState<Record<string, string>>(
    {}
  );
  const setCurrentProjectId = useProjectStore(
    (state) => state.setCurrentProjectId,
  );
  const currentProjectId = useProjectStore((state) => state.currentProjectId);
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId
  );
  const workspaceHasHydrated = useWorkspaceStore((state) => state.hasHydrated);
  const userName = useUserStore((state) => state.name);
  const { setCurrentPromptValue, setProjectId, setChatId, setPromptHistory } =
    usePlaygroundStore(); const router = useRouter();
  const recentProject =
    userProjects.find((project) => project.id === currentProjectId) ??
    userProjects[0] ??
    null;
  const handleProjectCardClick = async (projectId: string) => {
    try {
      const res = await api.projectHistory.getProjectPromptHistory(projectId);
      if (!res.ok) {
        throw res.error;
      }
      if (res.data) {
        setProjectId(projectId);
        if (res.data[0]?.project_chat_id) {
          setChatId(res.data[0].project_chat_id);
        }
        setPromptHistory(
          res.data.map((entry) => ({
            ...entry,
            project_chat_id: entry.project_chat_id ?? "",
            prompt_id: entry.prompt_id ?? "",
          }))
        );
        if (res.data[0]?.storage_data) {
          await replaySnapshot(res.data[0].storage_data as any);
        }
        router.push(`/project/${projectId}`);
      } else {
        console.log('Error');
      }
    } catch (err) {
      notify.error(appErrorMessage(err, { scope: "project" }));
    }
  };

  const fullText = "Build a grocery app that delivers grocery in 10 minutes...";
  const formatRelativeTime = (value: string) => {
    const createdAt = new Date(value);
    if (Number.isNaN(createdAt.getTime())) return "Just now";
    const now = Date.now();
    const diffMs = now - createdAt.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes} min ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hrs ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
  };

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
    const storedPrompt = sessionBoundary.promptDraft.get();
    if (storedPrompt) {
      setPrompt(storedPrompt);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncLoginState = () => {
      const token = sessionBoundary.auth.getAccessToken();
      setIsLoggedIn(Boolean(token));
    };
    syncLoginState();
    return sessionBoundary.events.addAuthChangedListener(
      syncLoginState as EventListener
    );
  }, []);

  useEffect(() => {
    const authFlow =
      typeof window !== "undefined" ? sessionBoundary.auth.getAuthFlow() : null;
    if (!workspaceHasHydrated || !isLoggedIn || !userName?.trim() || authFlow === "signup") {
      if (process.env.NODE_ENV !== "production") {
        console.log("[HeroSection] project-load:skip", {
          workspaceHasHydrated,
          isLoggedIn,
          hasUserName: Boolean(userName?.trim()),
          authFlow,
        });
      }
      return;
    }
    let isActive = true;
    const loadProjects = async () => {
      if (process.env.NODE_ENV !== "production") {
        console.log("[HeroSection] project-load:start", {
          workspaceId: currentWorkspaceId,
        });
      }
      setProjectsLoading(true);
      try {
        const rows = await api.projectHistory.getUserProjects(currentWorkspaceId);
        if (!rows.ok) {
          const normalizedError = toAppError(rows.error, { scope: "project" });
          if (
            normalizedError.code === "resource_not_found" ||
            normalizedError.status === 404
          ) {
            if (isActive) {
              setUserProjects([]);
              setProjectPreviews({});
            }
            return;
          }
          throw normalizedError;
        }
        if (isActive) {
          setUserProjects(rows.data);
          setProjectPreviews({});
          if (process.env.NODE_ENV !== "production") {
            console.log("[HeroSection] project-load:success", {
              workspaceId: currentWorkspaceId,
              projectCount: rows.data.length,
            });
          }
        }
      } catch (err) {
        if (isActive) {
          const normalizedError = toAppError(err, { scope: "project" });
          if (
            normalizedError.code === "resource_not_found" ||
            normalizedError.status === 404
          ) {
            setUserProjects([]);
            setProjectPreviews({});
            return;
          }
          notify.error(appErrorMessage(normalizedError, { scope: "project" }));
          if (process.env.NODE_ENV !== "production") {
            console.log("[HeroSection] project-load:error", {
              workspaceId: currentWorkspaceId,
              error: normalizedError,
            });
          }
        }
      } finally {
        if (isActive) {
          setProjectsLoading(false);
        }
      }
    };
    loadProjects();
    return () => {
      isActive = false;
    };
  }, [workspaceHasHydrated, isLoggedIn, userName, currentWorkspaceId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let isMounted = true;
    const searchParams = new URLSearchParams(window.location.search);
    const type = searchParams.get("type");
    const hashParams = new URLSearchParams(
      window.location.hash.replace("#", "")
    );
    const hashToken = hashParams.get("access_token");
    const token = hashToken || sessionBoundary.auth.getAccessToken();
    if (!token && type !== "signup") return;

    const checkOnboarding = async () => {
      setIsCheckingOnboarding(true);
      try {
        const onboarding = await auth.getOnboardingCurrent();
        const onboardingStatus = onboarding?.data?.session?.status;
        const needsOnboarding =
          onboardingStatus === "not_started" || onboardingStatus === "in_progress";
        if (needsOnboarding) {
          router.push("/on-boarding");
        }
      } catch {
        if (type === "signup") {
          router.push("/on-boarding");
        }
      } finally {
        setIsCheckingOnboarding(false);
      }
    };

    checkOnboarding();
    return () => {
      isMounted = false;
    };
  }, [router, userName]);

  const isSubmittingRef = useRef(false);

  if (isCheckingOnboarding) {
    return <AuthResolverLoader />;
  }

  const handleSend = async () => {
    const token =
      typeof window !== "undefined"
        ? sessionBoundary.auth.getAccessToken()
        : null;
    if (!token) {
      if (typeof window !== "undefined") {
        console.log(prompt, 'prompt');
        if (prompt.trim().length > 0) {
          sessionBoundary.promptDraft.set(prompt.trim());
        }
        sessionBoundary.events.emitAuthOpen("signup");
      }
      return;
    }
    if (isSubmittingRef.current) return;
    const trimmed = prompt.trim();
    if (!trimmed) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      // Home seed prompts should enter playground generation flow directly.
      // This ensures the stream is started from ProjectPage via useSSE.startStream,
      // which posts to NEXT_PUBLIC_SSE_ENDPOINT (/generate in handshake flow).
      const generatedProjectId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `prj_${crypto.randomUUID()}`
          : `prj_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      if (typeof window !== "undefined") {
        (window as any).__N0_SEED_DEBUG = {
          projectId: generatedProjectId,
          startedAt: Date.now(),
          promptLength: trimmed.length,
        };
        window.setTimeout(() => {
          const current = (window as any).__N0_SEED_DEBUG;
          if (current?.projectId === generatedProjectId) {
            delete (window as any).__N0_SEED_DEBUG;
          }
        }, 120000);
        console.info("[N0 Seed Debug] Seed submit started", {
          projectId: generatedProjectId,
        });
      }

      setCurrentProjectId(generatedProjectId);
      setProjectId(generatedProjectId);
      setChatId(null);
      setCurrentPromptValue(trimmed);

      // Clear input
      setPrompt("");
      if (typeof window !== "undefined") {
        sessionBoundary.promptDraft.clear();
      }

      notifyKey("project.create.success");

      // Redirect to project page where initial stream bootstraps.
      router.push(`/project/${generatedProjectId}`);
    } catch (err) {
      notify.error(appErrorMessage(err, { scope: "project" }));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // const testUpload = async () => {
  //   const result = await uploadGeneratedFilesToStorage({
  //     projectId: "0a6d1df3-d51f-417a-99da-83f73aae7765",
  //     versionNumber: 4,
  //     "files": {
  //       "index.html": {
  //         "content": "<!DOCTYPE html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n    <title>Generated App</title>\n  </head>\n  <body>\n    <div id=\"root\"></div>\n    <script type=\"module\" src=\"/src/main.tsx\"></script>\n  </body>\n</html>\n",
  //       },
  //       "package.json": {
  //         "content": "{\n  \"name\": \"react-website\",\n  \"private\": true,\n  \"version\": \"1.0.0\",\n  \"type\": \"module\",\n  \"scripts\": {\n    \"dev\": \"vite\",\n    \"build\": \"tsc && vite build\",\n    \"preview\": \"vite preview\"\n  },\n  \"dependencies\": {\n    \"react\": \"^18.2.0\",\n    \"react-dom\": \"^18.2.0\"\n  },\n  \"devDependencies\": {\n    \"@types/react\": \"^18.2.0\",\n    \"@types/react-dom\": \"^18.2.0\",\n    \"@vitejs/plugin-react\": \"^4.0.0\",\n    \"typescript\": \"^5.0.0\",\n    \"vite\": \"^5.0.0\"\n  }\n}",
  //       },
  //       "vite.config.ts": {
  //         "content": "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\n\n// https://vitejs.dev/config/\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: 3000,\n    open: true\n  },\n  build: {\n    outDir: 'dist',\n    sourcemap: true\n  }\n})",
  //       },
  //       "src/main.tsx": {
  //         "content": "import React from \"react\";\nimport ReactDOM from \"react-dom/client\";\nimport App from \"./App\";\nimport \"./index.css\";\n\nReactDOM.createRoot(document.getElementById(\"root\")!).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>\n);",
  //       },
  //       "src/App.tsx": {
  //         "content": "function App() {\n  return (\n    <div className=\"container\">\n      <nav className=\"navbar\">\n        <div className=\"logo\">Brand</div>\n        <div className=\"nav-links\">\n          <a href=\"#home\">Home</a>\n          <a href=\"#services\">Services</a>\n          <a href=\"#about\">About</a>\n          <a href=\"#contact\">Contact</a>\n        </div>\n      </nav>\n\n      <section className=\"hero\">\n        <h1>Welcome to the Future of Innovation</h1>\n        <p>We build exceptional digital experiences that transform businesses and delight users. Discover what's possible with cutting-edge technology.</p>\n        <div className=\"hero-buttons\">\n          <button className=\"button-primary\">Get Started</button>\n          <button className=\"button-secondary\">Learn More</button>\n        </div>\n      </section>\n\n      <section className=\"section\">\n        <h2>Our Services</h2>\n        <div className=\"grid\">\n          <div className=\"card\">\n            <h3>Web Development</h3>\n            <p>Custom websites and web applications built with modern frameworks and best practices.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Mobile Apps</h3>\n            <p>Native and cross-platform mobile applications for iOS and Android devices.</p>\n          </div>\n          <div className=\"card\">\n            <h3>UI/UX Design</h3>\n            <p>Beautiful, intuitive interfaces designed with your users in mind.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Cloud Solutions</h3>\n            <p>Scalable cloud infrastructure and deployment strategies for your business.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Consulting</h3>\n            <p>Expert guidance to help you navigate technology decisions and strategies.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Support</h3>\n            <p>Ongoing maintenance and support to keep your systems running smoothly.</p>\n          </div>\n        </div>\n      </section>\n\n      <section className=\"section\">\n        <h2>Why Choose Us</h2>\n        <div className=\"grid\">\n          <div className=\"card\">\n            <h3>Expert Team</h3>\n            <p>Our skilled professionals bring years of experience to every project.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Fast Delivery</h3>\n            <p>We deliver high-quality results on time, every time.</p>\n          </div>\n          <div className=\"card\">\n            <h3>24/7 Support</h3>\n            <p>Round-the-clock assistance whenever you need it.</p>\n          </div>\n        </div>\n      </section>\n    </div>\n  );\n}\n\nexport default App;"
  //       },
  //       "src/index.css": {
  //         "content": "* {\n  margin: 0;\n  padding: 0;\n  box-sizing: border-box;\n}\n\nbody {\n  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;\n  line-height: 1.6;\n  color: #1a1a2e;\n  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);\n  min-height: 100vh;\n}\n\n.container {\n  max-width: 1200px;\n  margin: 0 auto;\n  padding: 0 20px;\n}\n\n.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 20px 0;\n  border-bottom: 1px solid rgba(0, 0, 0, 0.08);\n  background: rgba(255, 255, 255, 0.9);\n  backdrop-filter: blur(10px);\n  position: sticky;\n  top: 0;\n  z-index: 100;\n  margin: 0 -20px;\n  padding-left: 20px;\n  padding-right: 20px;\n}\n\n.logo {\n  font-size: 1.75rem;\n  font-weight: 800;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  -webkit-background-clip: text;\n  -webkit-text-fill-color: transparent;\n  background-clip: text;\n  cursor: pointer;\n  letter-spacing: -0.5px;\n}\n\n.nav-links {\n  display: flex;\n  gap: 32px;\n  align-items: center;\n}\n\n.nav-links a {\n  text-decoration: none;\n  color: #4a4a6a;\n  font-weight: 500;\n  font-size: 0.95rem;\n  transition: color 0.3s ease;\n  position: relative;\n}\n\n.nav-links a:hover {\n  color: #667eea;\n}\n\n.nav-links a::after {\n  content: '';\n  position: absolute;\n  bottom: -4px;\n  left: 0;\n  width: 0;\n  height: 2px;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  transition: width 0.3s ease;\n}\n\n.nav-links a:hover::after {\n  width: 100%;\n}\n\n.hero {\n  text-align: center;\n  padding: 100px 20px;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  margin: 40px -20px;\n  border-radius: 24px;\n  color: white;\n}\n\n.hero h1 {\n  font-size: 3.5rem;\n  font-weight: 800;\n  margin-bottom: 20px;\n  letter-spacing: -1px;\n  line-height: 1.2;\n}\n\n.hero p {\n  font-size: 1.25rem;\n  max-width: 600px;\n  margin: 0 auto 40px;\n  opacity: 0.9;\n  line-height: 1.7;\n}\n\n.hero-buttons {\n  display: flex;\n  gap: 16px;\n  justify-content: center;\n  flex-wrap: wrap;\n}\n\n.button-primary {\n  background: white;\n  color: #667eea;\n  border: none;\n  padding: 16px 36px;\n  font-size: 1rem;\n  font-weight: 600;\n  border-radius: 50px;\n  cursor: pointer;\n  transition: all 0.3s ease;\n  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);\n}\n\n.button-primary:hover {\n  transform: translateY(-3px);\n  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);\n}\n\n.button-secondary {\n  background: transparent;\n  color: white;\n  border: 2px solid rgba(255, 255, 255, 0.8);\n  padding: 14px 34px;\n  font-size: 1rem;\n  font-weight: 600;\n  border-radius: 50px;\n  cursor: pointer;\n  transition: all 0.3s ease;\n}\n\n.button-secondary:hover {\n  background: rgba(255, 255, 255, 0.15);\n  border-color: white;\n  transform: translateY(-3px);\n}\n\n.section {\n  padding: 80px 0;\n}\n\n.section h2 {\n  font-size: 2.5rem;\n  font-weight: 700;\n  text-align: center;\n  margin-bottom: 50px;\n  color: #1a1a2e;\n  letter-spacing: -0.5px;\n}\n\n.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));\n  gap: 30px;\n}\n\n.card {\n  background: white;\n  padding: 36px;\n  border-radius: 20px;\n  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);\n  transition: all 0.3s ease;\n  border: 1px solid rgba(0, 0, 0, 0.04);\n}\n\n.card:hover {\n  transform: translateY(-8px);\n  box-shadow: 0 20px 50px rgba(102, 126, 234, 0.15);\n}\n\n.card h3 {\n  font-size: 1.35rem;\n  font-weight: 700;\n  margin-bottom: 12px;\n  color: #1a1a2e;\n}\n\n.card p {\n  color: #6b7280;\n  font-size: 1rem;\n  line-height: 1.7;\n}\n\n@media (max-width: 768px) {\n  .hero h1 {\n    font-size: 2.25rem;\n  }\n  \n  .hero {\n    padding: 60px 20px;\n  }\n  \n  .nav-links {\n    gap: 16px;\n  }\n  \n  .section h2 {\n    font-size: 1.75rem;\n  }\n}"
  //       },
  //     },
  //   });

  //   console.log("Uploaded files:", result);
  // };

  //  const handleClick = async () => {
  //   try {
  //     await downloadProjectVersionZip({
  //       projectId: "0a6d1df3-d51f-417a-99da-83f73aae7765",
  //       versionNumber: 2,
  //     });
  //   } catch (err) {
  //     console.error("ZIP download failed", err);
  //   }
  // };

  return (
    <CustomHeroSection>
      {isSubmitting && (
        <AuthResolverLoader
          title="Initializing your project"
          subtitle="Configuring essentials for you..."
        />
      )}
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
          <div className="prompt-wrapper rounded-[20px] bg-[#e8e5e54d]">
            <div className="relative bg-white m-2 rounded-[20px] p-4 md:p-6">
              <Textarea
                placeholder={placeholder}
                value={prompt}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSend();
                  }
                }}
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
                  <ModelFamilySelect
                    disabled={isSubmitting}
                    className="!h-7 md:!h-8 !px-2 md:!px-3 !text-xs md:!text-sm"
                  />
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
          {quickPrompts.map(
            (quickPrompt: { label: string; content: string }) => (
              <Button
                variant="outline"
                key={quickPrompt.label}
                onClick={() => setPrompt(quickPrompt.content)}
                className="px-3 md:px-4 py-1.5 md:py-2 bg-white rounded-full text-xs md:text-sm text-[#192028] hover:bg-[#F3F4F6] transition-colors shadow-sm border border-[#E5E7EB]"
              >
                {quickPrompt.label}
              </Button>
            ),
          )}
        </div>
      </div>
      {isLoggedIn && (
        <div
          className="card-container"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "18px",
            border: "1px solid #e5e7eb",
            padding: "26px",
            margin: "60px auto 80px",
            width: "min(1200px, 100%)",
            boxShadow: "0 30px 80px rgba(15, 23, 42, 0.12)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
              {(["Recently viewed", "My projects"] as const).map((label) => {
                const active = label === historyTab;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setHistoryTab(label)}
                    className="inline-flex items-center rounded-full px-4 py-2 text-sm transition-colors"
                    style={{
                      color: active ? "#192028" : "#6a6e72",
                      backgroundColor: active ? "#f3f4f6" : "transparent",
                      border: "1px solid #e5e7eb",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: "22px" }}>
            {historyTab === "My projects" ? (
              <div style={{ marginTop: "14px" }}>
                {projectsLoading ? (
                  <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                    Loading projects...
                  </div>
                ) : userProjects.length === 0 ? (
                  <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                    No projects yet.
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gap: "16px",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    }}
                  >
                    {(showAllProjects ? userProjects : userProjects.slice(0, 8)).map(
                      (project) => (
                      <div
                        key={project.id}
                        style={{
                          backgroundColor: "#ffffff",
                          borderRadius: "14px",
                          padding: "12px",
                          border: "1px solid #e5e7eb",
                          boxShadow: "0 10px 24px rgba(15, 23, 42, 0.08)",
                          cursor: "pointer",
                        }}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleProjectCardClick(project.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            handleProjectCardClick(project.id);
                          }
                        }}
                      >
                        <div
                          style={{
                            borderRadius: "12px",
                            overflow: "hidden",
                            backgroundColor: "#f8fafc",
                          }}
                        >
                          <Image
                            src={pickPreviewImage(project.id)}
                            alt={project.name || "Project preview"}
                            width={480}
                            height={220}
                            className="h-28 w-full object-cover"
                          />
                        </div>
                        <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                          <div
                            style={{
                              width: "34px",
                              height: "34px",
                              borderRadius: "999px",
                              backgroundColor: "#e5e7eb",
                              color: "#192028",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "13px",
                              fontWeight: 600,
                            }}
                          >
                            {(project.name || "P").slice(0, 1).toUpperCase()}
                          </div>
                          <div style={{ color: "#192028" }}>
                            <div style={{ fontWeight: 600, fontSize: "14px" }}>
                              {project.name || "Untitled Project"}
                            </div>
                            <div style={{ fontSize: "12px", color: "#6a6e72" }}>
                              Edited {formatRelativeTime(project.created_at)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!projectsLoading && userProjects.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllProjects((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-sm font-medium"
                    style={{ color: "#6a6e72", marginTop: "18px" }}
                  >
                    {showAllProjects ? "Show less" : "Browse all"}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </button>
                )}
              </div>
            ) : (
              <div style={{ marginTop: "14px" }}>
                {projectsLoading ? (
                  <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                    Loading projects...
                  </div>
                ) : recentProject ? (
                  <div
                    style={{
                      backgroundColor: "#ffffff",
                      borderRadius: "14px",
                      padding: "12px",
                      border: "1px solid #e5e7eb",
                      boxShadow: "0 10px 24px rgba(15, 23, 42, 0.08)",
                      maxWidth: "360px",
                      cursor: "pointer",
                    }}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleProjectCardClick(recentProject.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleProjectCardClick(recentProject.id);
                      }
                    }}
                  >
                    <div
                      style={{
                        borderRadius: "12px",
                        overflow: "hidden",
                        backgroundColor: "#f8fafc",
                      }}
                    >
                      <Image
                        src={pickPreviewImage(recentProject.id)}
                        alt={recentProject.name || "Project preview"}
                        width={480}
                        height={220}
                        className="h-28 w-full object-cover"
                      />
                    </div>
                    <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                      <div
                        style={{
                          width: "34px",
                          height: "34px",
                          borderRadius: "999px",
                          backgroundColor: "#e5e7eb",
                          color: "#192028",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "13px",
                          fontWeight: 600,
                        }}
                      >
                        {(recentProject.name || "P").slice(0, 1).toUpperCase()}
                      </div>
                      <div style={{ color: "#192028" }}>
                        <div style={{ fontWeight: 600, fontSize: "14px" }}>
                          {recentProject.name || "Untitled Project"}
                        </div>
                        <div style={{ fontSize: "12px", color: "#6a6e72" }}>
                          Edited {formatRelativeTime(recentProject.created_at)}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                    No recently viewed project.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <div
        style={{
          width: "100%",
          marginTop: isLoggedIn ? "5vh" : "12vh",
        }}
      >
        <LandingFooter />
      </div>
    </CustomHeroSection>
  );
};

export default HeroSection;
