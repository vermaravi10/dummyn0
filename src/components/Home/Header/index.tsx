"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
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
import { ProfileMenu } from "@/components/Profile/ProfileMenu";
import { mockUserProfile } from "@/components/Workspace/mock-data";
import { SettingsModal } from "@/components/Settings/SettingsModal";
import { CreateWorkspace } from "@/components/Workspace/CreateWorkspace";
import { notify } from "../../../lib/notify";
import { UserProfile } from "@/components/Profile/types";
import { auth } from "@/lib/auth/auth-service";

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setauthModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [userLoggedIn, setUserLoggedIn] = useState(false);
  const [profile, setProfile] = useState<UserProfile | undefined>(undefined);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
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
              atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
            );
            const fullName =
              payload?.user_metadata?.full_name ||
              payload?.user_metadata?.name ||
              payload?.full_name ||
              payload?.name ||
              "";
            const emailFromToken = payload?.email || payload?.user_metadata?.email || "";
            const userId = payload?.sub || payload?.user_id;

            if (fullName) localStorage.setItem("n0_user_name", fullName);
            if (emailFromToken) localStorage.setItem("n0_user_email", emailFromToken);
            if (userId) localStorage.setItem("n0_user_id", userId);
          } catch (err) {
            console.warn("Failed to decode OAuth token payload", err);
          }

          window.dispatchEvent(new Event("n0-auth-changed"));
          // Remove hash for cleanliness
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }
    }

    const syncAuthState = () => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("n0_access_token");
      const uid = localStorage.getItem("n0_user_id");
      const email = localStorage.getItem("n0_user_email") ?? "";
      const name = localStorage.getItem("n0_user_name") ?? "";
      const firstName = name.split(" ")[0] || name;
      const workspaceNameStored = localStorage.getItem("n0_workspace_name");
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
          workspaceName: workspaceNameStored || (firstName ? `${firstName}'s Workspace` : null),
        });
      } else {
        setProfile(undefined);
      }
    };
    syncAuthState();
    const handleAuthChanged = () => syncAuthState();
    window.addEventListener("storage", handleAuthChanged);
    window.addEventListener("n0-auth-changed", handleAuthChanged as EventListener);
    return () => {
      window.removeEventListener("storage", handleAuthChanged);
      window.removeEventListener("n0-auth-changed", handleAuthChanged as EventListener);
    };
  }, []);

  return (
    <CustomHeader>
      {/* Mobile Menu Button - Only visible on mobile */}
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="md:hidden p-2 -ml-2 hover:opacity-70 transition-opacity"
        aria-label="Menu"
      >
        <Menu className="h-6 w-6 text-[#192028]" />
      </button>

      {/* Logo */}
      <Image
        src={"/assets/YottaLogo.svg"}
        width={53.619}
        height={34.869}
        alt="Yotta logo"
        className="md:justify-self-start"
        loading="eager"
      />

      {/* Desktop Navigation */}
      <NavigationContainer>
        <Link href={"/Solutions"}>
          <NavigationItemContainer>Solutions</NavigationItemContainer>
        </Link>

        <Link href={"/Solutions"}>
          <NavigationItemContainer>Pricing</NavigationItemContainer>
        </Link>

        <Link href={"/Solutions"}>
          <NavigationItemContainer>Enterprise</NavigationItemContainer>
        </Link>

        <Link href={"/Solutions"}>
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
                    localStorage.removeItem("n0_user_id");
                    localStorage.removeItem("n0_user_email");
                    localStorage.removeItem("n0_user_name");
                    localStorage.removeItem("n0_workspace_name");
                    localStorage.removeItem("n0_token_type");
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
            <div className="flex justify-between items-center pb-4 border-b border-[#E5E7EB]">
              <Image
                src={"/assets/YottaLogo.svg"}
                width={53.619}
                height={34.869}
                alt="Yotta logo"
                loading="eager"
              />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 hover:opacity-70 transition-opacity"
              >
                <X className="h-6 w-6 text-[#192028]" />
              </button>
            </div>
            <nav className="flex flex-col gap-2 flex-1">
              <Link
                href={"/Solutions"}
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="py-3 px-4 text-[#192028] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Solutions
                </div>
              </Link>

              <Link
                href={"/Solutions"}
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="py-3 px-4 text-[#192028] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Pricing
                </div>
              </Link>

              <Link
                href={"/Solutions"}
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="py-3 px-4 text-[#192028] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Enterprise
                </div>
              </Link>

              <Link
                href={"/Solutions"}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Go to solutions page"
              >
                <div className="py-3 px-4 text-[#192028] hover:bg-[#F3F4F6] rounded-lg transition-colors">
                  Community
                </div>
              </Link>
            </nav>
            <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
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
                        localStorage.removeItem("n0_user_id");
                        localStorage.removeItem("n0_user_email");
                        localStorage.removeItem("n0_user_name");
                        localStorage.removeItem("n0_workspace_name");
                        localStorage.removeItem("n0_token_type");
                        window.dispatchEvent(new Event("n0-auth-changed"));
                        setUserLoggedIn(false);
                        setMobileMenuOpen(false);
                        notify.success("Logged out successfully.");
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
        onCreate={(workspaceName) => {
          notify?.success("Workspace created successfully", {
            variant: "solid",
          });
          // console.log("Creating workspace:", workspaceName);
          // TODO: Implement actual workspace creation logic
        }}
      />
    </CustomHeader>
  );
}
