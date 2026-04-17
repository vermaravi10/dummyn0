"use client";

import { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";
import { useCookieStore } from "@/stores/useCookieStore";
import { COOKIE_COPY } from "./constants";

type ManageCookiesButtonProps = ComponentPropsWithoutRef<"button"> & {
  label?: string;
};

export function ManageCookiesButton({
  className,
  label = COOKIE_COPY.manageCookiesLabel,
  onClick,
  type = "button",
  ...props
}: ManageCookiesButtonProps) {
  const openPreferences = useCookieStore((state) => state.openPreferences);

  return (
    <button
      type={type}
      className={cn(className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          openPreferences();
        }
      }}
      {...props}
    >
      {label}
    </button>
  );
}
