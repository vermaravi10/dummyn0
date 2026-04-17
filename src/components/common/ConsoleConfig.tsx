"use client";

import { useEffect } from "react";

type ConsoleLevel = "silent" | "error" | "warn" | "info" | "log" | "debug";

const LEVEL_ORDER: Record<Exclude<ConsoleLevel, "silent">, number> = {
  error: 0,
  warn: 1,
  info: 2,
  log: 3,
  debug: 4,
};

const normalizeLevel = (value: string | undefined): ConsoleLevel => {
  switch ((value ?? "").trim().toLowerCase()) {
    case "silent":
      return "silent";
    case "error":
      return "error";
    case "warn":
      return "warn";
    case "info":
      return "info";
    case "log":
      return "log";
    case "debug":
      return "debug";
    default:
      return "debug";
  }
};

const isEnabled = (value: string | undefined) =>
  (value ?? "").trim().toLowerCase() !== "false";

export function ConsoleConfig() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const enabled = isEnabled(process.env.NEXT_PUBLIC_CONSOLE_ENABLED);
    const level = normalizeLevel(process.env.NEXT_PUBLIC_CONSOLE_LEVEL);
    const original =
      (window as Window & { __n0OriginalConsole?: Partial<Console> })
        .__n0OriginalConsole ?? {
        error: console.error.bind(console),
        warn: console.warn.bind(console),
        info: console.info.bind(console),
        log: console.log.bind(console),
        debug: console.debug.bind(console),
      };

    (window as Window & { __n0OriginalConsole?: Partial<Console> }).__n0OriginalConsole =
      original;

    const currentLevelOrder =
      enabled && level !== "silent" ? LEVEL_ORDER[level] : -1;

    const applyMethod = (
      method: keyof typeof LEVEL_ORDER,
      severity: number
    ) => {
      const originalMethod = original[method];
      if (typeof originalMethod !== "function") return;
      console[method] =
        severity <= currentLevelOrder
          ? originalMethod.bind(console)
          : (() => { }) as Console[typeof method];
    };

    applyMethod("error", LEVEL_ORDER.error);
    applyMethod("warn", LEVEL_ORDER.warn);
    applyMethod("info", LEVEL_ORDER.info);
    applyMethod("log", LEVEL_ORDER.log);
    applyMethod("debug", LEVEL_ORDER.debug);
  }, []);

  return null;
}

