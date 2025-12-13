"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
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

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setauthModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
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
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setauthModalOpen(true);
                  setMobileMenuOpen(false);
                }}
              >
                Log In
              </Button>
              <Button variant="primary" className="w-full">
                Get Started
              </Button>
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
    </CustomHeader>
  );
}
