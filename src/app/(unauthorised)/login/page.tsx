"use client";

import { AuthForm } from "@/components/Auth/AuthForm";
import { AuthLeftSider } from "@/components/Auth/AuthLeftSider";
import { useState, useEffect } from "react";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { ArrowLeft } from "lucide-react";

import Link from "next/link";

export default function LoginPage() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Mobile Navbar - Only visible on mobile */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-white z-50 px-4 py-6 flex items-center gap-4 ">
        <Link href={"/"} aria-label="Go to home page">
          {" "}
          <button
            className="p-2 -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-6 w-6 text-[var(--n0-text-primary)]" />
          </button>
        </Link>
        <Image
          src={assetPath("/assets/YottaLogo.svg")}
          alt="Yotta logo"
          width={53.619}
          height={34.869}
          loading="eager"
        />
      </div>

      {/* Left Section - AuthLeftSider (Hidden on mobile) */}
      <div className="hidden md:flex md:w-1/2  p-4">
        <AuthLeftSider />
      </div>

      {/* Right Section - Login Form */}
      <div className="flex-1 md:w-1/2 lg:w-2/5 flex items-center justify-center p-6 sm:p-8 md:p-12 lg:p-16 mt-16 md:mt-0">
        <div className="w-full max-w-[440px]">
          <AuthForm mode="login" isMobile={isMobile} showEmailSection={true} />
        </div>
      </div>
    </div>
  );
}

