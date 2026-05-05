"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef, useCallback } from "react";
import { Bell, Gift, Menu, X } from "lucide-react";
import { AuthModal } from "@/components/Auth/AuthModal";

import {
  CustomHeader,
  NavigationButton,
  NavigationContainer,
  NavigationItemContainer,
  MobileMenuOverlay,
  MobileMenuContainer,
  ProgressiveBlurContainer,
} from "./style";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { ProfileMenu } from "@/components/Profile/ProfileMenu";
import { SettingsModal } from "@/components/Settings/SettingsModal";
import { SettingsDrawer } from "@/components/Settings/SettingsDrawer";
import { CreateWorkspace } from "@/components/Workspace/CreateWorkspace";
import { notify, notifyKey } from "../../../lib/notify";
import { UserProfile } from "@/components/Profile/types";
import { auth } from "@/lib/auth/auth-service";
import { useUserStore } from "@/stores/user.store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { appErrorMessage } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";

export function Header() {
  const router = useRouter();
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setauthModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [userLoggedIn, setUserLoggedIn] = useState(false);
  const [profile, setProfile] = useState<UserProfile | undefined>(undefined);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const setUser = useUserStore((state) => state.setUser);
  const {
    setWorkspaces,
    clearWorkspaces,
    setWorkspaceLoading,
    setWorkspaceError,
    hasHydrated: workspaceHasHydrated,
    isLoading: workspacesLoading,
    error: workspacesError,
  } = useWorkspaceStore();
  const oauthGateRan = useRef(false);
  const decodeAccessTokenPayload = (token: string) => {
    try {
      const [, payloadPart] = token.split(".");
      if (!payloadPart) return null;
      const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(normalized)) as Record<string, unknown>;
    } catch {
      return null;
    }
  };
  const deriveDisplayName = (nameValue: string, emailValue: string) => {
    const normalizedName = nameValue.trim();
    if (normalizedName) return normalizedName;
    const normalizedEmail = emailValue.trim();
    if (!normalizedEmail) return "User";
    const [localPart] = normalizedEmail.split("@");
    return localPart?.trim() || normalizedEmail;
  };
  const fallbackProfile: UserProfile = {
    name: "User",
    email: "user@n0.app",
    initials: "U",
    workspaceName: null,
  };

  const loadWorkspaces = useCallback(async () => {
    // if (process.env.NODE_ENV !== "production") {
    //   console.log("[Header] workspace-load:start", {
    //     workspaceHasHydrated,
    //     userLoggedIn,
    //   });
    // }
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    const result = await api.workspaces.getUserWorkspaces();
    if (!result.ok) {
      if (process.env.NODE_ENV !== "production") {
        console.log("[Header] workspace-load:error", {
          error: result.error,
        });
      }
      setWorkspaceError(appErrorMessage(result.error, { scope: "workspace" }));
      setWorkspaceLoading(false);
      return false;
    }
    // if (process.env.NODE_ENV !== "production") {
    //   console.log("[Header] workspace-load:success", {
    //     workspaceCount: result.data.length,
    //   });
    // }
    const latestToken = sessionBoundary.auth.getAccessToken();
    if (!latestToken) {
      setWorkspaceLoading(false);
      return false;
    }
    setWorkspaces(result.data);
    setWorkspaceLoading(false);
    return true;
  }, [
    setWorkspaceError,
    setWorkspaceLoading,
    setWorkspaces,
    userLoggedIn,
    workspaceHasHydrated,
  ]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsHeaderScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const openSettingsSurface = () => {
    if (isMobile) {
      setSettingsModalOpen(false);
      setSettingsDrawerOpen(true);
      return;
    }
    setSettingsDrawerOpen(false);
    setSettingsModalOpen(true);
  };

  useEffect(() => {
    if (isMobile && settingsModalOpen) {
      setSettingsModalOpen(false);
      setSettingsDrawerOpen(true);
      return;
    }
    if (!isMobile && settingsDrawerOpen) {
      setSettingsDrawerOpen(false);
      setSettingsModalOpen(true);
    }
  }, [isMobile, settingsDrawerOpen, settingsModalOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleAuthOpen = (event: Event) => {
      const { detail } = event as CustomEvent<{ mode?: "login" | "signup" }>;
      setMode(detail?.mode ?? "login");
      setauthModalOpen(true);
    };
    return sessionBoundary.events.addAuthOpenListener(
      handleAuthOpen as EventListener,
    );
  }, []);

  useEffect(() => {
    const runProfileGate = async (force = false) => {
      if (typeof window === "undefined") return;
      const token = sessionBoundary.auth.getAccessToken();
      const tokenType = sessionBoundary.auth.getTokenType();
      if (!token || tokenType !== "oauth") return;
      if (oauthGateRan.current && !force) return;
      oauthGateRan.current = true;
      try {
        const onboarding = await auth.getOnboardingCurrent();
        const onboardingStatus = onboarding?.data?.session?.status;
        const path = window.location.pathname;
        if (
          onboardingStatus === "completed" ||
          onboardingStatus === "skipped"
        ) {
          if (path === "/on-boarding") {
            router.replace("/");
          }
          return;
        }
        if (path !== "/on-boarding") {
          notifyKey("auth.profile.complete.warning");
          router.replace("/on-boarding");
        }
      } catch (error) {
        console.warn("[Header] OAuth profile gate failed:", error);
      }
    };

    // Capture OAuth hash params (if landing on / with tokens) and persist.
    if (typeof window !== "undefined") {
      const synced = sessionBoundary.auth.syncFromOAuthHash();
      if (synced?.accessToken) {
        try {
          const payload = JSON.parse(
            atob(
              synced.accessToken
                .split(".")[1]
                .replace(/-/g, "+")
                .replace(/_/g, "/"),
            ),
          );
          const fullName =
            payload?.user_metadata?.full_name ||
            payload?.user_metadata?.name ||
            payload?.full_name ||
            payload?.name ||
            "";
          const emailFromToken =
            payload?.email || payload?.user_metadata?.email || "";
          const userIdFromToken = payload?.sub || payload?.user_id;

          setUser({
            ...(fullName.trim()
              ? { name: fullName.trim() }
              : {}),
            email: emailFromToken || null,
            userId: userIdFromToken || null,
          });
        } catch (err) {
          console.warn("Failed to decode OAuth token payload", err);
        }

        // Remove hash for cleanliness
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
        oauthGateRan.current = false;
        void runProfileGate(true);
      }
    }

    const syncAuthState = async () => {
      if (typeof window === "undefined") return;
      const token = sessionBoundary.auth.getAccessToken();
      const storeSnapshot = useUserStore.getState();
      let uid = storeSnapshot.userId;
      let email = storeSnapshot.email ?? "";
      let name = storeSnapshot.name ?? "";
      let workspaceNameStored = storeSnapshot.workspaceName;

      if (token && !uid) {
        const payload = decodeAccessTokenPayload(token);
        if (payload) {
          uid =
            (payload.sub as string | undefined) ??
            (payload.user_id as string | undefined) ??
            uid;
          email =
            (payload.email as string | undefined) ??
            (payload.user_metadata as { email?: string } | undefined)?.email ??
            email;
          name =
            (
              payload.user_metadata as
                | { full_name?: string; name?: string }
                | undefined
            )?.full_name ??
            (
              payload.user_metadata as
                | { full_name?: string; name?: string }
                | undefined
            )?.name ??
            (payload.full_name as string | undefined) ??
            (payload.name as string | undefined) ??
            name;
          if (uid || email || name) {
            setUser({
              userId: uid ?? null,
              email: email || null,
              name: name || null,
              workspaceName: workspaceNameStored ?? null,
            });
          }
        }
      }

      const loggedIn = Boolean(token && uid);
      setUserLoggedIn(loggedIn);
      if (loggedIn) {
        const displayName = deriveDisplayName(name, email);
        const firstName = displayName.split(" ")[0] || displayName;
        const initials =
          displayName
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "U";
        setProfile({
          name: displayName,
          email: email || "user@n0.com",
          initials,
          workspaceName:
            workspaceNameStored ||
            (firstName ? `${firstName}'s Workspace` : null),
        });
      } else {
        setProfile(undefined);
        clearWorkspaces();
      }
    };
    syncAuthState();
    void runProfileGate();
    const handleAuthChanged = () => {
      void syncAuthState();
      void runProfileGate();
    };
    return sessionBoundary.events.addAuthChangedListener(
      handleAuthChanged as EventListener,
    );
  }, []);

  useEffect(() => {
    if (!userLoggedIn || !workspaceHasHydrated) {
      if (process.env.NODE_ENV !== "production") {
        console.log("[Header] workspace-load:skip", {
          userLoggedIn,
          workspaceHasHydrated,
        });
      }
      return;
    }
    void loadWorkspaces();
  }, [loadWorkspaces, userLoggedIn, workspaceHasHydrated]);

  return (
    <CustomHeader className={isHeaderScrolled ? "is-scrolled" : ""}>
      {/* Progressive blur backdrop — stacked layers with increasing blur
          strength and gradient masks. Sits behind the header content and
          fades in once the page has scrolled. */}
      <ProgressiveBlurContainer aria-hidden="true">
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="blur-layer" />
        <div className="gradient-overlay" />
      </ProgressiveBlurContainer>

      {/* Mobile Menu Button — glass pill (circular) to match design */}
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className=" md:hidden !p-0 h-10 w-10 shrink-0"
        aria-label="Menu"
      >
        <Menu className="h-5 w-5 text-[var(--n0-text-primary)]" />
      </button>

      {/* Logo — hidden on mobile per design */}
      <Image
        src={assetPath("/assets/YottaLogo.svg")}
        width={53.619}
        height={34.869}
        alt="Yotta logo"
        className=" h-auto w-auto md:block md:justify-self-start"
        loading="eager"
      />

      {/* Desktop Navigation */}
      <NavigationContainer>
        <Link href={"/"}>
          <NavigationItemContainer>Solutions</NavigationItemContainer>
        </Link>

        <Link href={"/"}>
          <NavigationItemContainer>Pricing</NavigationItemContainer>
        </Link>

        <Link href={"/"}>
          <NavigationItemContainer>Enterprise</NavigationItemContainer>
        </Link>

        <Link href={"/"}>
          <NavigationItemContainer>Community</NavigationItemContainer>
        </Link>
      </NavigationContainer>

      {/* Buttons */}
      <NavigationButton>
        {userLoggedIn ? (
          <>
            <div className="flex items-center gap-6 justify-center">
              <button
                type="button"
                aria-label="Gifts"
                className="flex items-center justify-center px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors"
              >
                <Gift />
              </button>
              <button
                type="button"
                aria-label="Notifications"
                className="flex items-center justify-center px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors"
              >
                <Bell />
              </button>
              <ProfileMenu
                user={profile ?? fallbackProfile}
                workspaceReady={workspaceHasHydrated}
                workspaceLoading={workspacesLoading}
                workspaceError={workspacesError}
                onRetryWorkspaces={loadWorkspaces}
                onSettingsClick={openSettingsSurface}
                onSignOut={async () => {
                  try {
                    await auth.logout();
                  } catch (err) {
                    console.warn("Logout error", err);
                  }
                  setUserLoggedIn(false);
                  notifyKey("auth.logout.success");
                }}
                onCreateWorkspace={() => setCreateWorkspaceOpen(true)}
              />
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setauthModalOpen(true);
              }}
              className="home-pill px-5 h-10"
            >
              Log In
            </button>
            <Button
              size="default"
              variant="primary"
              onClick={() => {
                setMode("signup");
                setauthModalOpen(true);
              }}
              // className="inline-flex items-center justify-center h-10 gap-2 rounded-[var(--n0-btn-radius-lg)] px-[var(--n0-btn-px-md)] bg-[var(--n0-btn-primary-bg)] text-[var(--n0-btn-primary-text)] text-sm font-medium whitespace-nowrap transition-colors hover:bg-[var(--n0-btn-primary-bg-hover)] active:bg-[var(--n0-btn-primary-bg-active)]"
            >
              Get Started
            </Button>
          </>
        )}
      </NavigationButton>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <>
          <MobileMenuOverlay
            data-menu-layer="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <MobileMenuContainer data-menu-layer="true">
            <div className="flex justify-between items-center pb-4 border-b border-[var(--n0-border-secondary)]">
              <Image
                src={assetPath("/assets/YottaLogo.svg")}
                width={53.619}
                height={34.869}
                alt="Yotta logo"
                className="h-auto w-auto"
                loading="eager"
              />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 hover:opacity-70 transition-opacity"
              >
                <X className="h-6 w-6 text-[var(--n0-text-primary)]" />
              </button>
            </div>
            <nav className="flex flex-col gap-2 flex-1">
              <Link href={"/"} onClick={() => setMobileMenuOpen(false)}>
                <div className="py-3 px-4 text-[var(--n0-text-primary)] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Solutions
                </div>
              </Link>

              <Link href={"/"} onClick={() => setMobileMenuOpen(false)}>
                <div className="py-3 px-4 text-[var(--n0-text-primary)] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Pricing
                </div>
              </Link>

              <Link href={"/"} onClick={() => setMobileMenuOpen(false)}>
                <div className="py-3 px-4 text-[var(--n0-text-primary)] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Enterprise
                </div>
              </Link>

              <Link
                href={"/"}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Go to solutions page"
              >
                <div className="py-3 px-4 text-[var(--n0-text-primary)] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Community
                </div>
              </Link>
            </nav>
            <div className="pt-4 border-t border-[var(--n0-border-secondary)] space-y-3">
              {!userLoggedIn ? (
                <>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setauthModalOpen(true);
                      setMode("login");
                      setMobileMenuOpen(false);
                    }}
                  >
                    Log In
                  </Button>
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                      setauthModalOpen(true);
                      setMode("signup");
                      setMobileMenuOpen(false);
                    }}
                  >
                    Get Started
                  </Button>
                </>
              ) : (
                <div className="flex items-center gap-6 justify-center">
                  <button
                    type="button"
                    aria-label="Gifts"
                    className="flex items-center justify-center px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors"
                  >
                    <Gift />
                  </button>
                  <button
                    type="button"
                    aria-label="Notifications"
                    className="flex items-center justify-center px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors"
                  >
                    <Bell />
                  </button>
                  <ProfileMenu
                    user={profile ?? fallbackProfile}
                    workspaceReady={workspaceHasHydrated}
                    workspaceLoading={workspacesLoading}
                    workspaceError={workspacesError}
                    onRetryWorkspaces={loadWorkspaces}
                    onSettingsClick={() => {
                      openSettingsSurface();
                      setMobileMenuOpen(false);
                    }}
                    onSignOut={async () => {
                      try {
                        await auth.logout();
                      } catch (err) {
                        console.warn("Logout error", err);
                      }
                      setUserLoggedIn(false);
                      setMobileMenuOpen(false);
                      notifyKey("auth.logout.success");
                    }}
                    onCreateWorkspace={() => {
                      setCreateWorkspaceOpen(true);
                      setMobileMenuOpen(false);
                    }}
                  />
                </div>
              )}
            </div>
          </MobileMenuContainer>
        </>
      )}

      {/* Login Modal */}
      <AuthModal
        mode={mode}
        open={authModalOpen}
        onOpenChange={setauthModalOpen}
        isMobile={isMobile}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsModalOpen}
        onOpenChange={setSettingsModalOpen}
        hasProjectContext={false}
        workspaceListMode="all"
      />
      <SettingsDrawer
        open={settingsDrawerOpen}
        onOpenChange={setSettingsDrawerOpen}
        hasProjectContext={false}
        workspaceListMode="all"
      />

      {/* Create Workspace Modal */}
      <CreateWorkspace
        open={createWorkspaceOpen}
        onOpenChange={setCreateWorkspaceOpen}
        onCreate={async (workspaceName) => {
          const createResult = await api.workspaces.createWorkspace({
            name: workspaceName,
          });
          if (!createResult.ok) {
            notify.error(
              appErrorMessage(createResult.error, { scope: "workspace" }),
            );
            return;
          }
          const refreshed = await loadWorkspaces();
          if (!refreshed) {
            notify.error(
              "Workspace created, but failed to refresh workspace list.",
            );
            return;
          }
          notifyKey("workspace.create.success");
          setCreateWorkspaceOpen(false);
        }}
      />
    </CustomHeader>
  );
}
