"use client";

import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { assetPath } from "@/lib/assetPath";

export function ResetPageNavbar() {
  const router = useRouter();
  const handleBack = () => {
    if (window?.history?.length > 1) router.back();
    else router.push("/");
  };

  return (
    <div className="pt-[34px] fixed top-0 left-0 right-0 bg-transparent z-50 px-2 md:px-8 md:py-1 flex items-center gap-1 ">
      <button
        onClick={handleBack}
        className="p-2 md:hidden -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
        aria-label="Go back"
      >
        <ArrowLeft className="h-6 w-6 text-[var(--n0-text-primary)]" />
      </button>

      <Link href={"/"} aria-label="Go to home page">
        <Image
          src={assetPath("/assets/YottaLogo.svg")}
          alt="Yotta logo"
          width={53.619}
          height={34.869}
          className="md:mt-8 md:ml-4 md:h-12 md:w-auto"
          loading="eager"
        />
      </Link>
    </div>
  );
}

