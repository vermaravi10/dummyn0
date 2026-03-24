"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { Bell, Gift, Menu, X } from "lucide-react";
import { AuthModal } from "@/components/Auth/AuthModal";

import {
  CustomHeader,
  NavigationButton,
  NavigationContainer,
  NavigationItemContainer,
  MobileMenuOverlay,
  MobileMenuContainer,
} from "./style";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { ProfileMenu } from "@/components/Profile/ProfileMenu";
import { mockUserProfile } from "@/components/Workspace/mock-data";
import { SettingsModal } from "@/components/Settings/SettingsModal";
import { CreateWorkspace } from "@/components/Workspace/CreateWorkspace";
import { notify } from "../../../lib/notify";
import { UserProfile } from "@/components/Profile/types";
import { auth } from "@/lib/auth/auth-service";
import { useUserStore } from "@/stores/user.store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export function Header() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setauthModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [userLoggedIn, setUserLoggedIn] = useState(false);
  const [profile, setProfile] = useState<UserProfile | undefined>(undefined);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const setUser = useUserStore((state) => state.setUser);
  const clearUser = useUserStore((state) => state.clearUser);
  const { setWorkspaces, clearWorkspaces } = useWorkspaceStore();
  const oauthGateRan = useRef(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleAuthOpen = (event: Event) => {
      const {detail} = (event as CustomEvent<{ mode?: "login" | "signup" }>);
      setMode(detail?.mode ?? "login");
      setauthModalOpen(true);
    };
    window.addEventListener("n0-auth-open", handleAuthOpen as EventListener);
    return () => {
      window.removeEventListener("n0-auth-open", handleAuthOpen as EventListener);
    };
  }, []);

  useEffect(() => {
    const runProfileGate = async (force = false) => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("n0_access_token");
      const tokenType = localStorage.getItem("n0_token_type");
      if (!token || tokenType !== "oauth") return;
      if (oauthGateRan.current && !force) return;
      oauthGateRan.current = true;
      try {
        const result = await auth.checkProfileGate();
        const path = window.location.pathname;
        if (result.status === "complete") {
          if (path === "/on-boarding") {
            router.replace("/");
          }
          return;
        }
        if (path !== "/on-boarding") {
          notify.warning('please complete your profile.');
          router.replace("/on-boarding");
        }
      } catch (error) {
        console.warn("[Header] OAuth profile gate failed:", error);
      }
    };

    // Capture OAuth hash params (if landing on / with tokens) and persist.
    if (typeof window !== "undefined") {
      const hash = window.location.hash?.replace("#", "");
      if (hash) {
        const params = new URLSearchParams(hash);
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        const expiresIn = params.get("expires_in");

        if (accessToken) {
          localStorage.setItem("n0_access_token", accessToken);
          if (refreshToken) {
            localStorage.setItem("n0_refresh_token", refreshToken);
          } else {
            localStorage.removeItem("n0_refresh_token");
          }
          localStorage.setItem("n0_token_type", "oauth");
          if (expiresIn) {
            const expiry = Math.floor(Date.now() / 1000) + Number(expiresIn);
            localStorage.setItem("n0_token_expiry", String(expiry));
          }

          try {
            const payload = JSON.parse(
              atob(
                accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
              )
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
              name: fullName || null,
              email: emailFromToken || null,
              userId: userIdFromToken || null,
            });
          } catch (err) {
            console.warn("Failed to decode OAuth token payload", err);
          }

          window.dispatchEvent(new Event("n0-auth-changed"));
          // Remove hash for cleanliness
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
          oauthGateRan.current = false;
          void runProfileGate(true);
        }
      }
    }

    const syncAuthState = async () => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("n0_access_token");
      const storeSnapshot = useUserStore.getState();
      const uid = storeSnapshot.userId;
      const email = storeSnapshot.email ?? "";
      const name = storeSnapshot.name ?? "";
      const firstName = name.split(" ")[0] || name;
      const workspaceNameStored = storeSnapshot.workspaceName;

      if (token && !uid) {
        try {
          const sessionRes = await auth.getSession();
          setUser({
            userId: sessionRes.data?.session.userId ?? null,
            email: sessionRes.data?.session.email ?? null,
            name: sessionRes.data?.session.profile?.full_name ?? null,
            workspaceName: sessionRes.data?.session.workspaceName ?? null,
          });
        } catch {
          // ignore, user may be logged out
        }
      }

      const loggedIn = Boolean(token && uid);
      setUserLoggedIn(loggedIn);
      if (loggedIn) {
        const displayName = name || email || "User";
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
    window.addEventListener("storage", handleAuthChanged);
    window.addEventListener(
      "n0-auth-changed",
      handleAuthChanged as EventListener
    );
    return () => {
      window.removeEventListener("storage", handleAuthChanged);
      window.removeEventListener(
        "n0-auth-changed",
        handleAuthChanged as EventListener
      );
    };
  }, []);

  useEffect(() => {
    if (!userLoggedIn) return;
    let isActive = true;
    const loadWorkspaces = async () => {
      try {
        const workspaces = await api.workspaces.getUserWorkspaces();
        if (isActive) {
          setWorkspaces(workspaces);
        }
      } catch (error) {
        console.warn("[Header] Failed to load workspaces:", error);
      }
    };
    loadWorkspaces();
    return () => {
      isActive = false;
    };
  }, [userLoggedIn, setWorkspaces]);

  return (
    <CustomHeader>
      {/* Mobile Menu Button - Only visible on mobile */}
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="md:hidden p-2 -ml-2 hover:opacity-70 transition-opacity"
        aria-label="Menu"
      >
        <Menu className="h-6 w-6 text-[var(--n0-text-primary)]" />
      </button>

      {/* Logo */}
      <Image
        src={assetPath("/assets/YottaLogo.svg")}
        width={53.619}
        height={34.869}
        alt="Yotta logo"
        className="md:justify-self-start"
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
            <div className="flex items-center gap-2 justify-center">
              <Gift />
              <Bell />
              <ProfileMenu
                user={profile ?? mockUserProfile}
                onSettingsClick={() => setSettingsModalOpen(true)}
                onSignOut={async () => {
                  try {
                    await auth.logout();
                  } catch (err) {
                    console.warn("Logout error", err);
                  } finally {
                    localStorage.removeItem("n0_access_token");
                    localStorage.removeItem("n0_refresh_token");
                    localStorage.removeItem("n0_token_type");
                    clearUser();
                    window.dispatchEvent(new Event("n0-auth-changed"));
                    setUserLoggedIn(false);
                    notify.success("Logged out successfully.");
                  }
                }}
                onCreateWorkspace={() => setCreateWorkspaceOpen(true)}
              />
            </div>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setMode("login");
                setauthModalOpen(true);
              }}
            >
              Log In
            </Button>
            <Button
              onClick={() => {
                setMode("signup");
                setauthModalOpen(true);
              }}
            >
              Get Started
            </Button>
          </>
        )}
      </NavigationButton>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <>
          <MobileMenuOverlay onClick={() => setMobileMenuOpen(false)} />
          <MobileMenuContainer>
            <div className="flex justify-between items-center pb-4 border-b border-[var(--n0-border-secondary)]">
              <Image
                src={assetPath("/assets/YottaLogo.svg")}
                width={53.619}
                height={34.869}
                alt="Yotta logo"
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
                <div className="flex items-center gap-2 justify-center">
                  <Gift />
                  <Bell />
                  <ProfileMenu
                    user={profile ?? mockUserProfile}
                    onSettingsClick={() => {
                      setSettingsModalOpen(true);
                      setMobileMenuOpen(false);
                    }}
                    onSignOut={() => {
                      auth.logout().finally(() => {
                        localStorage.removeItem("n0_access_token");
                        localStorage.removeItem("n0_refresh_token");
                        localStorage.removeItem("n0_token_type");
                        clearUser();
                        window.dispatchEvent(new Event("n0-auth-changed"));
                        setUserLoggedIn(false);
                        setMobileMenuOpen(false);
                        notify.success("Logged out successfully.");
                        localStorage.clear();
                      });
                      setMobileMenuOpen(false);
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
      />

      {/* Create Workspace Modal */}
      <CreateWorkspace
        open={createWorkspaceOpen}
        onOpenChange={setCreateWorkspaceOpen}
        onCreate={async (workspaceName) => {
          try {
            await api.workspaces.createWorkspace({ name: workspaceName });
            const workspaces = await api.workspaces.getUserWorkspaces();
            setWorkspaces(workspaces);
            notify?.success("Workspace created successfully", {
              variant: "solid",
            });
            setCreateWorkspaceOpen(false);
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "Failed to create workspace";
            notify?.error(message);
          }
        }}
      />
    </CustomHeader>
  );
}

