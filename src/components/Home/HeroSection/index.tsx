"use client";

import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  LayoutTemplate,
  ListFilter,
  Mic,
  MoreVertical,
  Paperclip,
  Search,
  Shuffle,
  User as UserIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { ModelFamilySelect } from "@/components/Playground/ModelFamilySelect";
import { replaySnapshot } from "@/lib/replay-service";

/* ------------------------------------------------------------------ */
/* Filled glyph icons for the home-page quick-prompt pills.
 * lucide-react is outline-only, so we inline purpose-built solid SVGs
 * here to match the reference design. Each accepts the standard SVG
 * prop surface so callers can size/colour them via Tailwind (`h-4 w-4
 * text-[#0E1C29]`). `fill="currentColor"` lets the ink follow text
 * colour for hover / dark-mode parity later on.
 * ------------------------------------------------------------------ */

const DumbbellSolidIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
    {...props}
  >
    {/* outer caps */}
    <rect x="1" y="9.25" width="1.6" height="5.5" rx="0.6" />
    <rect x="21.4" y="9.25" width="1.6" height="5.5" rx="0.6" />
    {/* main weight plates */}
    <rect x="2.8" y="7" width="3" height="10" rx="1" />
    <rect x="18.2" y="7" width="3" height="10" rx="1" />
    {/* inner smaller plates */}
    <rect x="5.8" y="9.5" width="2" height="5" rx="0.6" />
    <rect x="16.2" y="9.5" width="2" height="5" rx="0.6" />
    {/* bar */}
    <rect x="7.6" y="11" width="8.8" height="2" rx="0.6" />
  </svg>
);

const CartSolidIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path d="M2.25 3.75a.9.9 0 0 1 .9-.9h1.73a1.1 1.1 0 0 1 1.07.84l.41 1.7h14.3a.95.95 0 0 1 .92 1.19l-1.85 7.05a2 2 0 0 1-1.93 1.49H8.06l.28 1.18a.4.4 0 0 0 .39.3H20v1.8H8.44a2 2 0 0 1-1.95-1.54L3.95 6.2 3.2 3.1a.9.9 0 0 1-.95-.35.9.9 0 0 1 0 .99zM9.5 20.15a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 0 1 3.1 0zm9.2 0a1.55 1.55 0 1 1-3.1 0 1.55 1.55 0 0 1 3.1 0z" />
  </svg>
);

const BarChartSolidIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
    {...props}
  >
    <rect x="3" y="13" width="4" height="8" rx="1" />
    <rect x="10" y="8" width="4" height="13" rx="1" />
    <rect x="17" y="3" width="4" height="18" rx="1" />
  </svg>
);

const PortfolioSolidIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
    {...props}
  >
    {/* browser window frame */}
    <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
    {/* negative-space top bar to read as a window chrome */}
    <rect x="3.25" y="8.25" width="17.5" height="10.5" rx="1.1" fill="#fff" />
    <circle cx="5.3" cy="6.25" r="0.7" fill="#fff" />
    <circle cx="7.4" cy="6.25" r="0.7" fill="#fff" />
    <circle cx="9.5" cy="6.25" r="0.7" fill="#fff" />
  </svg>
);

const quickPrompts: Array<{
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  content: string;
}> = [
  {
    label: "Fitness Track Application",
    icon: DumbbellSolidIcon,
    content: `Generate a multi-page SPA (Single Page Application) fitness tracking web application with real client-side routing.
  Include a persistent navbar for navigation between Dashboard, Workouts, Progress, and Profile.
   
  Design the UI with a modern, vibrant, and energetic visual style, using a responsive layout that works seamlessly across devices.
  Incorporate smooth animations and transitions for navigation and data updates to enhance user experience.
   
  Add features such as workout logging, daily activity tracking, calorie monitoring, and interactive progress charts.
  Ensure the interface is visually appealing, intuitive, and optimized for engagement.`,
  },

  {
    label: "Grocery Delivery Application",
    icon: CartSolidIcon,
    content: `Build a multi-page SPA (Single Page Application) grocery delivery web application with proper client-side routing.
  Include a persistent navbar for navigation between Home, Categories, Cart, and Orders.
   
  Use a modern, vibrant, and clean UI design with a fully responsive layout across mobile, tablet, and desktop.
  Incorporate smooth animations for page transitions, cart updates, and user interactions to create a fluid experience.
   
  Implement product listings, category-based filtering, cart management, and an order tracking flow.
  Ensure the application is visually appealing, fast, and user-friendly with strong UX patterns.`,
  },

  {
    label: "Report Dashboard",
    icon: BarChartSolidIcon,
    content: `Create a multi-page SPA (Single Page Application) analytics dashboard with structured client-side routing.
  Include a persistent navbar with navigation between Overview, Reports, Metrics, and Insights.
   
  Design a modern, vibrant yet professional UI with a responsive layout optimized for large datasets.
  Incorporate smooth animations for chart rendering, data updates, and page transitions.
   
  Display KPI cards, interactive performance charts, and structured data tables.
  Ensure the dashboard is visually appealing, data-focused, and provides a seamless analytical experience.`,
  },

  {
    label: "Portfolio Website",
    icon: PortfolioSolidIcon,
    content: `Build a multi-page SPA (Single Page Application) personal portfolio website for a photographer using client-side routing.
  Include a persistent navbar for navigation between Home, About, Projects, Experience, and Contact.
   
  Use a modern, vibrant, and minimal design with a fully responsive layout across all devices.
  Add smooth animations, subtle transitions, and interactive elements to enhance visual storytelling.
   
  Ensure the website is highly visually appealing, well-structured, and optimized for showcasing projects and experience effectively.`,
  },
];

const normalizeQuickPromptContent = (content: string) => {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const nonEmptyLines = lines.filter((line) => line.trim().length > 0);

  if (nonEmptyLines.length === 0) return "";

  // Template literals often keep the first line unindented while
  // subsequent lines share a visual indent. Ignore the first non-empty line
  // when deriving common indent so inserted quick prompts remain aligned.
  const linesForIndent =
    nonEmptyLines.length > 1 ? nonEmptyLines.slice(1) : nonEmptyLines;

  const leadingIndent = linesForIndent.reduce<number>((min, line) => {
    const match = line.match(/^\s*/);
    const indent = match ? match[0].length : 0;
    return Math.min(min, indent);
  }, Number.POSITIVE_INFINITY);

  return lines
    .map((line, index) => {
      if (!Number.isFinite(leadingIndent)) return line;
      if (index === 0) return line.trimStart();
      return line.trim().length > 0 ? line.slice(leadingIndent) : line;
    })
    .filter((line) => line.trim().length > 0)
    .join("\n")
    .trim();
};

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
      <div style={{ fontSize: "12px", color: "#6a6e72" }}>{usageCount}</div>
    </div>
  </div>
);

/**
 * LoggedInFooter
 *
 * Shown only for authenticated users on the home page. Matches the Figma
 * design: a centered N0 mark with copyright text on top, a large faded
 * "N-Zero" wordmark below, and a soft lavender/peach arc glow anchored to
 * the bottom edge. The glow sits inside this footer only (not in the page
 * background) so the rest of the home surface stays flat and seamless.
 */
const LoggedInFooter = () => {
  return (
    <div
      className="logged-in-footer"
      style={{
        position: "relative",
        overflow: "hidden",
        paddingTop: "24px",
        paddingBottom: "40px",
        isolation: "isolate",
      }}
    >
      {/* Bottom arc glow — mirrors the hero's left/right edge arcs but
          anchored to the bottom so it sweeps from bottom-left to
          bottom-right. Colors are hard-coded to the desktop `--home-arc-*`
          values so the gradient stays visibly faded on mobile (the page-level
          tokens get heavily dimmed in the mobile media query). Circle sizes
          scale down on mobile via CSS. */}
      <div aria-hidden="true" className="logged-in-footer-glow" />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <Image
          src={assetPath("/assets/YottaLogo.svg")}
          alt="N0"
          width={44}
          height={28}
          loading="eager"
        />
        <div style={{ fontSize: "12px", color: "#6a6e72" }}>
          {new Date().getFullYear()} N-Zero Inc. All rights reserved.
        </div>
      </div>

      <div
        aria-hidden="true"
        className="logged-in-footer-wordmark"
        style={{
          marginTop: "48px",
          marginBottom: "0",
          fontFamily:
            '"stack sans notch", "Stack Sans Notch", var(--font-stack-headline), "Stack Sans Headline", var(--font-family-display), var(--font-family-base), var(--font-family-fallback)',
          fontWeight: 500,
          lineHeight: 0.85,
          letterSpacing: "-0.04em",
          textAlign: "center",
          userSelect: "none",
          whiteSpace: "nowrap",
          display: "block",
          color: "rgba(25, 32, 40, 0.14)",
        }}
      >
        N-Zero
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
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsRefreshTick, setProjectsRefreshTick] = useState(0);
  const [userProjects, setUserProjects] = useState<
    { id: string; name: string | null; created_at: string }[]
  >([]);
  const [projectPreviews, setProjectPreviews] = useState<
    Record<string, string>
  >({});
  const [projectSearch, setProjectSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [visibleProjectCount, setVisibleProjectCount] = useState(6);
  const setCurrentProjectId = useProjectStore(
    (state) => state.setCurrentProjectId,
  );
  const currentProjectId = useProjectStore((state) => state.currentProjectId);
  const currentWorkspaceId = useWorkspaceStore(
    (state) => state.currentWorkspaceId,
  );
  const workspaceHasHydrated = useWorkspaceStore((state) => state.hasHydrated);
  const userName = useUserStore((state) => state.name);
  const { setCurrentPromptValue, setProjectId, setChatId, setPromptHistory } =
    usePlaygroundStore();
  const router = useRouter();

  const projectCategories = [
    "All",
    "E-commerce",
    "Website",
    "Portfolio",
    "B2B App",
    "Consumer App",
  ] as const;

  const normalizedSearch = projectSearch.trim().toLowerCase();
  const filteredProjects = userProjects.filter((project) => {
    if (!normalizedSearch) return true;
    return (project.name ?? "").toLowerCase().includes(normalizedSearch);
  });
  const visibleProjects = filteredProjects.slice(0, visibleProjectCount);
  const hasMoreProjects = filteredProjects.length > visibleProjects.length;
  const pickRemixCount = (projectId: string) => {
    let hash = 0;
    for (let i = 0; i < projectId.length; i += 1) {
      hash = (hash * 31 + projectId.charCodeAt(i)) >>> 0;
    }
    return (hash % 20) + 1;
  };

  const handleProjectCardClick = async (projectId: string) => {
    setProjectId(projectId);
    setChatId(null);
    setPromptHistory([]);

    try {
      const res = await api.projectHistory.getProjectPromptHistory(projectId);
      if (!res.ok) {
        throw res.error;
      }

      if (res.data) {
        if (res.data[0]?.project_chat_id) {
          setChatId(res.data[0].project_chat_id);
        }
        setPromptHistory(
          res.data.map((entry) => ({
            ...entry,
            project_chat_id: entry.project_chat_id ?? "",
            prompt_id: entry.prompt_id ?? "",
          })),
        );

        if (res.data[0]?.storage_data) {
          await replaySnapshot(res.data[0].storage_data as any);
        }
      }
    } catch (err) {
      console.warn(
        "[HeroSection] Failed to preload project history; routing anyway",
        err,
      );
    } finally {
      router.push(`/project/${projectId}`);
    }
  };

  const fullText =
    "Ask Nzero to build a grocery app that delivers grocery in 10 minutes";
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
      syncLoginState as EventListener,
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePageShow = () => {
      setProjectsRefreshTick((prev) => prev + 1);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  useEffect(() => {
    if (!workspaceHasHydrated || !isLoggedIn) {
      if (process.env.NODE_ENV !== "production") {
        console.log("[HeroSection] project-load:skip", {
          workspaceHasHydrated,
          isLoggedIn,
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
        const rows =
          await api.projectHistory.getUserProjects(currentWorkspaceId);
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
  }, [
    workspaceHasHydrated,
    isLoggedIn,
    currentWorkspaceId,
    projectsRefreshTick,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let isMounted = true;
    const searchParams = new URLSearchParams(window.location.search);
    const type = searchParams.get("type");
    const hashParams = new URLSearchParams(
      window.location.hash.replace("#", ""),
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
          onboardingStatus === "not_started" ||
          onboardingStatus === "in_progress";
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

  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previousPromptHeightRef = useRef<number>(72);
  const promptMeasureRef = useRef<HTMLTextAreaElement | null>(null);

  const MAX_PROMPT_LENGTH = 10000;
  const isPromptTooLong = prompt.length > MAX_PROMPT_LENGTH;

  const resizePromptTextarea = (animate: boolean) => {
    const el = promptTextareaRef.current;
    const measureEl = promptMeasureRef.current;
    if (!el || !measureEl) return;

    const MIN_HEIGHT = 72;
    const MAX_HEIGHT = 120;
    const styles = window.getComputedStyle(el);

    measureEl.style.width = `${el.clientWidth}px`;
    measureEl.style.font = styles.font;
    measureEl.style.fontFamily = styles.fontFamily;
    measureEl.style.fontSize = styles.fontSize;
    measureEl.style.fontWeight = styles.fontWeight;
    measureEl.style.fontStyle = styles.fontStyle;
    measureEl.style.lineHeight = styles.lineHeight;
    measureEl.style.letterSpacing = styles.letterSpacing;
    measureEl.style.padding = styles.padding;
    measureEl.style.border = styles.border;
    measureEl.style.boxSizing = styles.boxSizing;
    measureEl.value = el.value || "";

    const nextHeight = Math.min(
      Math.max(measureEl.scrollHeight, MIN_HEIGHT),
      MAX_HEIGHT,
    );

    el.style.overflowY = nextHeight >= MAX_HEIGHT ? "auto" : "hidden";

    if (!animate) {
      const previousTransition = el.style.transition;
      el.style.transition = "none";
      el.style.height = `${nextHeight}px`;
      void el.offsetHeight;
      el.style.transition = previousTransition;
    } else {
      el.style.height = `${nextHeight}px`;
    }

    previousPromptHeightRef.current = nextHeight;
  };

  // Grow the prompt textarea with content up to 5 lines and animate the height
  // transition so panel expansion feels smooth instead of jumpy.
  useLayoutEffect(() => {
    const measureEl = document.createElement("textarea");
    measureEl.setAttribute("aria-hidden", "true");
    measureEl.tabIndex = -1;
    measureEl.style.position = "absolute";
    measureEl.style.visibility = "hidden";
    measureEl.style.pointerEvents = "none";
    measureEl.style.left = "-9999px";
    measureEl.style.top = "0";
    measureEl.style.height = "0";
    measureEl.style.overflow = "hidden";
    measureEl.style.whiteSpace = "pre-wrap";
    measureEl.style.wordWrap = "break-word";
    document.body.appendChild(measureEl);
    promptMeasureRef.current = measureEl;

    return () => {
      if (promptMeasureRef.current?.parentNode) {
        promptMeasureRef.current.parentNode.removeChild(
          promptMeasureRef.current,
        );
      }
      promptMeasureRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const el = promptTextareaRef.current;
    if (!el) return;
    el.style.height = "72px";
    el.style.overflowY = "hidden";
    previousPromptHeightRef.current = 72;
    resizePromptTextarea(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    resizePromptTextarea(true);
  }, [prompt]);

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
        // Removed prompt logging to avoid exposing user-entered content.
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
    if (prompt.length > MAX_PROMPT_LENGTH) return;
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
      <div className="flex flex-col items-center gap-7 md:gap-8 w-full min-h-[calc(100dvh-180px)] md:min-h-0">
        {/* Explore Templates pill — mt-auto centers the top group on mobile */}
        <Tag asChild size="medium" className="!flex-row mt-auto md:mt-0">
          <button type="button" className="group">
            <LayoutTemplate className="h-4 w-4" />
            <span>Explore Templates</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </Tag>

        {/* Headline */}
        <div className="flex flex-col items-center gap-3 md:gap-4">
          <h1 className="home-headline px-4 md:px-0">
            <span className="block text-[var(--n0-text-primary)]">
              Build Apps with
            </span>
            <span className="home-headline-gradient block">No Code and AI</span>
          </h1>
          <p className="text-center text-[var(--n0-text-secondary)] text-base md:text-lg leading-normal tracking-[-0.01em] px-4 md:px-0">
            Create apps &amp; websites by chatting with AI
          </p>
        </div>

        {/* Prompt card — appears after chips on mobile, before chips on desktop */}
        <div className="order-2 md:order-none flex w-full max-w-[780px] flex-col mx-auto px-4 md:px-0">
          <div
            className={`rounded-[20px] bg-white   p-4 md:p-5 transition-colors ${
              isPromptTooLong && "border border-[var(--n0-text-danger,#E5484D)]"
            }`}
            style={{
              boxShadow:
                "0 1px 2px rgba(15, 23, 42, 0.04), 0 18px 40px rgba(15, 23, 42, 0.08)",
            }}
          >
            <Textarea
              ref={promptTextareaRef}
              rows={3}
              placeholder={placeholder}
              value={prompt}
              aria-invalid={isPromptTooLong || undefined}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (isPromptTooLong) return;
                  handleSend();
                }
              }}
              onChange={(event) => setPrompt(event.target.value)}
              className="block min-h-[72px] md:min-h-[72px] max-h-[120px] overflow-y-auto border-none resize-none text-[15px] md:text-base leading-6 placeholder:text-[var(--n0-text-secondary)] focus-visible:ring-0 shadow-none p-0 mb-3 transition-[height] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            />

            {/* Bottom Actions */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button
                  variant="icon-secondary"
                  className="rounded-full h-8 px-3 gap-1.5"
                >
                  <Paperclip className="h-4 w-4" />
                  <span className="text-sm text-[var(--n0-text-primary)]">
                    Attach
                  </span>
                </Button>
                <ModelFamilySelect
                  disabled={isSubmitting}
                  className="!h-8 !px-3 !text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="icon-secondary"
                  size="icon"
                  className="rounded-full h-8 w-8"
                  aria-label="Voice input"
                >
                  <Mic className="h-4 w-4" />
                </Button>
                <Button
                  variant={"icon-primary"}
                  size="icon"
                  className="rounded-full h-8 w-8"
                  onClick={handleSend}
                  disabled={
                    isSubmitting ||
                    prompt.trim().length === 0 ||
                    isPromptTooLong
                  }
                  aria-label="Send"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          {isPromptTooLong ? (
            <div
              role="alert"
              className="mt-2 flex items-center justify-between text-xs text-[var(--n0-text-danger,#E5484D)]"
            >
              <span>
                Prompt exceeds the {MAX_PROMPT_LENGTH.toLocaleString()}{" "}
                characters limit.
              </span>
              <span className="tabular-nums">
                {prompt.length.toLocaleString()} /{" "}
                {MAX_PROMPT_LENGTH.toLocaleString()}
              </span>
            </div>
          ) : null}
        </div>

        {/* Suggestion Chips.
         * Mobile: seamless marquee loop (edge-to-edge, no side padding gap).
         * Desktop: wrapped, centered chip row. */}
        <div className="order-1 md:order-none mt-auto md:mt-0 w-full">
          <div className="md:hidden w-[calc(100%+2rem)] -ml-4 overflow-hidden">
            <div className="home-quick-prompts-marquee">
              {[...quickPrompts, ...quickPrompts].map((quickPrompt, index) => {
                const Icon = quickPrompt.icon;
                return (
                  <Tag
                    size="medium"
                    key={`${quickPrompt.label}-${index}`}
                    asChild
                    className="!flex-row shrink-0 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPrompt(normalizeQuickPromptContent(quickPrompt.content))
                      }
                    >
                      <Icon className="h-4 w-4 text-[#0E1C29]" />
                      <span>{quickPrompt.label}</span>
                    </button>
                  </Tag>
                );
              })}
            </div>
          </div>

          <div className="hidden md:flex h-auto items-center gap-3 flex-wrap justify-center">
            {quickPrompts.map((quickPrompt) => {
              const Icon = quickPrompt.icon;
              return (
                <Tag
                  size="medium"
                  key={quickPrompt?.label}
                  asChild
                  className="!flex-row shrink-0 text-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPrompt(normalizeQuickPromptContent(quickPrompt.content))
                    }
                  >
                    <Icon className="h-4 w-4 text-[#0E1C29]" />
                    <span>{quickPrompt.label}</span>
                  </button>
                </Tag>
              );
            })}
          </div>
        </div>
      </div>
      {isLoggedIn && userProjects.length > 0 && (
        <section
          className="my-projects"
          style={{
            width: "min(1084px, 100%)",
            margin: "72px auto 72px",
            padding: "0 4px",
          }}
        >
          <h2
            style={{
              fontSize: "22px",
              fontWeight: 600,
              color: "#192028",
              margin: 0,
            }}
          >
            My Projects
          </h2>

          <div
            style={{
              marginTop: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                position: "relative",
                flex: "1 1 380px",
                maxWidth: "480px",
                minWidth: "220px",
              }}
            >
              <Search
                size={16}
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#9ca3af",
                }}
                aria-hidden="true"
              />
              <input
                type="text"
                value={projectSearch}
                onChange={(event) => {
                  setProjectSearch(event.target.value);
                  setVisibleProjectCount(6);
                }}
                placeholder="Search"
                aria-label="Search projects"
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "0 14px 0 38px",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                  backgroundColor: "#ffffff",
                  fontSize: "14px",
                  color: "#192028",
                  outline: "none",
                }}
              />
            </div>

            <div className="projects-filter-buttons">
              <button
                type="button"
                className="projects-filter-button inline-flex items-center justify-center gap-2 text-sm"
              >
                <ListFilter size={16} aria-hidden="true" />
                <span>Sort by</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="projects-filter-button inline-flex items-center justify-center gap-2 text-sm"
              >
                <UserIcon size={16} aria-hidden="true" />
                <span>Created by</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="projects-category-chips">
            {projectCategories?.map((category) => {
              const active = category === activeCategory;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setActiveCategory(category);
                    setVisibleProjectCount(6);
                  }}
                  className="inline-flex items-center text-sm transition-colors shrink-0 whitespace-nowrap"
                  style={{
                    height: "34px",
                    padding: "0 16px",
                    borderRadius: "999px",
                    border: active ? "1px solid #192028" : "1px solid #e5e7eb",
                    backgroundColor: active ? "#192028" : "transparent",
                    color: active ? "#ffffff" : "#192028",
                  }}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: "28px" }}>
            {projectsLoading ? (
              <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                Loading projects...
              </div>
            ) : filteredProjects.length === 0 ? (
              <div style={{ fontSize: "13px", color: "#6a6e72" }}>
                {normalizedSearch
                  ? "No projects match your search."
                  : "No projects yet."}
              </div>
            ) : (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-10"
                style={{ justifyContent: "start" }}
              >
                {visibleProjects?.map((project) => {
                  const remixCount = pickRemixCount(project.id);
                  const ownerInitial = (userName || project.name || "U")
                    .trim()
                    .slice(0, 1)
                    .toUpperCase();
                  return (
                    <div
                      key={project.id}
                      role="button"
                      tabIndex={0}
                      // onClick={() => handleProjectCardClick(project.id)}
                      // onKeyDown={(event) => {
                      //   if (event.key === "Enter" || event.key === " ") {
                      //     event.preventDefault();
                      //     handleProjectCardClick(project.id);
                      //   }
                      // }}
                      style={{
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                      }}
                      className="group"
                    >
                      <div
                        className="mx-auto sm:mx-0"
                        style={{
                          borderRadius: "16px",
                          overflow: "hidden",
                          backgroundColor: "#f1f3f5",
                          aspectRatio: "340 / 202",
                          width: "100%",
                          maxWidth: "340px",
                          position: "relative",
                          border: " 1px solid #E8E8E8",
                        }}
                      >
                        <Image
                          src={pickPreviewImage(project.id)}
                          alt={project.name || "Project preview"}
                          fill
                          sizes="(max-width: 600px) 100vw, 340px"
                          className="object-cover transition-all duration-300 ease-out group-hover:blur-[3px] group-hover:scale-[1.02]"
                        />
                        <div
                          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[rgba(15,23,42,0.35)] opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100"
                          aria-hidden="true"
                        >
                          <button
                            type="button"
                            className="inline-flex h-12 min-w-[230px] items-center justify-center rounded-[16px] border border-[rgba(255,255,255,0.82)] bg-white px-6 text-[15px] font-semibold text-[#192028] shadow-[0_10px_24px_rgba(0,0,0,0.2)]"
                          >
                            View Website Template
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "10px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              width: "30px",
                              height: "30px",
                              borderRadius: "999px",
                              backgroundColor: "#e5e7eb",
                              color: "#192028",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "12px",
                              fontWeight: 600,
                              flexShrink: 0,
                            }}
                          >
                            {ownerInitial}
                          </div>
                          <div style={{ color: "#192028", minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: "14px",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                              title={project.name || "Untitled Project"}
                            >
                              {project.name || "Untitled Project"}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                fontSize: "12px",
                                color: "#6a6e72",
                              }}
                            >
                              <span>Website</span>
                              <span aria-hidden="true">•</span>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                <Shuffle size={12} aria-hidden="true" />
                                {remixCount} Remix
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Project actions"
                          onClick={(event) => event.stopPropagation()}
                          style={{
                            height: "28px",
                            width: "28px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: "8px",
                            color: "#6a6e72",
                            backgroundColor: "transparent",
                            border: "none",
                            flexShrink: 0,
                          }}
                        >
                          <MoreVertical size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!projectsLoading && hasMoreProjects && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginTop: "36px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setVisibleProjectCount((prev) => prev + 6)}
                  className="inline-flex items-center text-sm font-medium"
                  style={{
                    height: "40px",
                    padding: "0 22px",
                    borderRadius: "999px",
                    border: "1px solid #e5e7eb",
                    backgroundColor: "#ffffff",
                    color: "#192028",
                    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
                  }}
                >
                  Load more
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      <div
        className={isLoggedIn ? "" : "hidden md:block"}
        style={{
          width: "100%",
          marginTop: isLoggedIn
            ? userProjects.length > 0
              ? 0
              : "12vh"
            : "12vh",
        }}
      >
        <LoggedInFooter />
      </div>
    </CustomHeroSection>
  );
};

export default HeroSection;
