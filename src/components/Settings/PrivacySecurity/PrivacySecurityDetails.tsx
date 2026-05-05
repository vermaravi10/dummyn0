"use client";

import { useState, useCallback } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DROPDOWN_SETTINGS,
  TOGGLE_SETTINGS,
  type PrivacyDropdownId,
  type PrivacyToggleId,
  type DropdownOption,
} from "./privacy-security-config";

interface PrivacySecurityState {
  dropdowns: Record<PrivacyDropdownId, string>;
  toggles: Record<PrivacyToggleId, boolean>;
}

function buildInitialState(): PrivacySecurityState {
  const dropdowns = {} as Record<PrivacyDropdownId, string>;
  for (const setting of DROPDOWN_SETTINGS) {
    dropdowns[setting.id] = setting.defaultValue;
  }

  const toggles = {} as Record<PrivacyToggleId, boolean>;
  for (const setting of TOGGLE_SETTINGS) {
    toggles[setting.id] = setting.defaultValue;
  }

  return { dropdowns, toggles };
}

function PlanBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--n0-border-primary)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--n0-text-primary)] whitespace-nowrap">
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        fill="none"
        className="flex-shrink-0"
      >
        <circle cx="7" cy="7" r="6.5" stroke="#435260" />
        <text
          x="7"
          y="7"
          dominantBaseline="central"
          textAnchor="middle"
          fontSize="8"
          fontWeight="600"
          fill="#435260"
        >
          $
        </text>
      </svg>
      {label}
    </span>
  );
}

function UpgradeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className="flex-shrink-0"
    >
      <path
        d="M3 18H21V20H3V18ZM3.5 16L2 8L7.5 11L12 5L16.5 11L22 8L20.5 16H3.5Z"
        fill="#9CA3AF"
      />
    </svg>
  );
}

function getSelectedLabel(
  options: DropdownOption[],
  currentValue: string,
): string {
  return (
    options.find((opt) => opt.value === currentValue)?.label ?? currentValue
  );
}

export function PrivacySecurityDetails() {
  const [state, setState] = useState<PrivacySecurityState>(buildInitialState);

  const handleDropdownChange = useCallback(
    (id: PrivacyDropdownId, value: string) => {
      setState((prev) => ({
        ...prev,
        dropdowns: { ...prev.dropdowns, [id]: value },
      }));
    },
    [],
  );

  const handleToggleChange = useCallback((id: PrivacyToggleId) => {
    setState((prev) => ({
      ...prev,
      toggles: { ...prev.toggles, [id]: !prev.toggles[id] },
    }));
  }, []);

  return (
    <div className="flex h-full flex-col bg-white md:bg-transparent pb-24 md:pb-6 overflow-hidden">
      <div className="mx-auto w-full max-w-[380px] md:max-w-5xl flex flex-col h-full">
        <h2 className="hidden md:block text-lg font-semibold text-[var(--n0-text-primary)]">
          Privacy &amp; Security
        </h2>

        <div className="flex-1 md:mt-2 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
          {/* Dropdown Settings */}
          <div className="space-y-1">
            {DROPDOWN_SETTINGS?.map((setting) => (
              <div
                key={setting?.id}
                className="grid items-start gap-2 py-3 md:grid-cols-[1fr_auto] md:gap-8"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                    {setting?.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--n0-text-secondary)] leading-relaxed">
                    {setting?.description}
                  </p>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex h-10 w-full min-w-[180px] items-center justify-between gap-2 rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 text-sm font-medium text-[var(--n0-text-primary)] md:w-auto"
                    >
                      <span>
                        {getSelectedLabel(
                          setting?.options ?? [],
                          state.dropdowns[setting?.id],
                        )}
                      </span>
                      <ChevronDown className="h-4 w-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={6}
                    className="z-[1300] w-[200px] rounded-xl border border-[var(--n0-border-secondary)] bg-white p-1.5 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                  >
                    {setting.options?.map((option) => (
                      <DropdownMenuItem
                        key={option?.value}
                        onSelect={() => {
                          if (!option.requiresUpgrade) {
                            handleDropdownChange(setting.id, option.value);
                          }
                        }}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-3 py-2 text-sm",
                          option.requiresUpgrade
                            ? "text-[var(--n0-text-muted)] cursor-default"
                            : "text-[var(--n0-text-primary)]",
                          state.dropdowns[setting.id] === option.value &&
                            "font-medium",
                        )}
                      >
                        <span>{option.label}</span>
                        {option?.requiresUpgrade ? <UpgradeIcon /> : null}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>

          {/* Toggle Settings */}
          <div className="space-y-1">
            {TOGGLE_SETTINGS.map((setting) => (
              <div
                key={setting?.id}
                className="flex items-start justify-between gap-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      {setting.title}
                    </p>
                    {setting?.requiresPremium && setting?.premiumLabel ? (
                      <PlanBadge label={setting?.premiumLabel} />
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--n0-text-secondary)] leading-relaxed">
                    {setting?.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleChange(setting?.id)}
                  className={cn(
                    "relative mt-0.5 inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors",
                    state.toggles[setting?.id]
                      ? "bg-[var(--n0-bg-active)]"
                      : "bg-[var(--n0-bg-track)]",
                  )}
                  aria-pressed={state.toggles[setting?.id]}
                  aria-label={`${setting?.title} toggle`}
                >
                  <span
                    className={cn(
                      "absolute left-0.5 top-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.22)] transition-transform",
                      state.toggles[setting?.id]
                        ? "translate-x-5"
                        : "translate-x-0",
                    )}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

