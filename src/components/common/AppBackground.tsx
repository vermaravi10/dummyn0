"use client";

import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { cn } from "@/lib/utils";

interface NzeroWordmarkProps {
  mobile?: boolean;
  className?: string;
}

interface AppBackgroundProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  showLogo?: boolean;
}

export function NzeroWordmark({ mobile = false, className }: NzeroWordmarkProps) {
  return (
    <Image
      src={assetPath("/assets/nzero-logo.svg")}
      alt="Nzero logo"
      width={mobile ? 65 : 74}
      height={mobile ? 16 : 18}
      className={cn(mobile ? "h-4 w-auto" : "h-[18px] w-auto", className)}
      priority
    />
  );
}

export function AppBackground({
  children,
  className,
  contentClassName,
  showLogo = true,
}: AppBackgroundProps) {
  return (
    <div className={cn("relative h-full w-full overflow-hidden rounded-[12px] n0-auth-surface", className)}>
      {showLogo && (
        <div className="relative z-10 px-8 pt-5">
          <NzeroWordmark />
        </div>
      )}
      <div className={cn("relative z-10", contentClassName)}>{children}</div>
    </div>
  );
}

