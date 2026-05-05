"use client";

import { AuthForm } from "@/components/Auth/AuthForm";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { assetPath } from "@/lib/assetPath";

export default function SignupPage() {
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
    <div className="n0-auth-shell h-dvh overflow-hidden md:p-4 lg:p-4">
      <div className="n0-auth-surface relative isolate h-full overflow-hidden md:rounded-[24px]">
        <header className="pointer-events-auto absolute left-0 top-0 z-20 flex items-center px-6 pt-12 sm:px-8 md:px-10 [@media(max-height:820px)]:pt-8">
          <Link href="/" aria-label="Go to homepage">
            <Image
              src={assetPath("/assets/YottaLogo.svg")}
              alt="N-zero logo"
              width={70}
              height={30}
              className="h-auto w-[72px]"
              loading="eager"
            />
          </Link>
        </header>

        <main className="flex h-full w-full flex-col items-center px-6 pb-10 pt-24 sm:px-8 md:px-10 md:py-20 [@media(max-height:820px)]:pb-4 [@media(max-height:820px)]:pt-16 [@media(max-height:820px)]:md:py-10">
          <div className="flex w-full max-w-[420px] flex-1 flex-col">
            <div className="mt-10 flex flex-1 flex-col justify-start md:mt-0 md:justify-center">
              <AuthForm mode="signup" isMobile={isMobile} showEmailSection={true} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

