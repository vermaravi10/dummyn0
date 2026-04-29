"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const isProjectRoute = (path: string | null) => Boolean(path?.startsWith("/project/"));

/**
 * Prevents returning to /project/* through browser back/forward navigation.
 * Normal in-app navigation (push/replace) remains unaffected.
 */
export function ProjectHistoryGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const previousPathRef = useRef<string | null>(pathname);
  const wasPopNavigationRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      wasPopNavigationRef.current = true;
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    const cameFromProject = isProjectRoute(previousPath);
    const isNowProject = isProjectRoute(pathname);
    const fromBrowserHistory = wasPopNavigationRef.current;

    if (fromBrowserHistory && !cameFromProject && isNowProject) {
      router.replace("/");
      wasPopNavigationRef.current = false;
      previousPathRef.current = pathname;
      return;
    }

    if (fromBrowserHistory && cameFromProject && !isNowProject) {
      // Drop the forward entry that points back to /project/*
      window.history.pushState(window.history.state, "", window.location.href);
    }

    wasPopNavigationRef.current = false;
    previousPathRef.current = pathname;
  }, [pathname, router]);

  return null;
}
