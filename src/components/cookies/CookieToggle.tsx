"use client";

import { COOKIE_TOGGLE_CLASS_NAMES } from "./constants";

type CookieToggleProps = {
  checked: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

export function CookieToggle({
  checked,
  disabled = false,
  readOnly = false,
  onCheckedChange,
}: CookieToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-readonly={readOnly || undefined}
      disabled={disabled}
      onClick={() => {
        if (disabled || readOnly) {
          return;
        }

        onCheckedChange?.(!checked);
      }}
      className={`${COOKIE_TOGGLE_CLASS_NAMES.base} ${
        checked
          ? COOKIE_TOGGLE_CLASS_NAMES.checked
          : COOKIE_TOGGLE_CLASS_NAMES.unchecked
      } ${
        disabled
          ? COOKIE_TOGGLE_CLASS_NAMES.disabled
          : readOnly
            ? COOKIE_TOGGLE_CLASS_NAMES.readOnly
          : COOKIE_TOGGLE_CLASS_NAMES.enabled
      }`}
    >
      <span
        className={`${COOKIE_TOGGLE_CLASS_NAMES.thumb} ${
          checked
            ? COOKIE_TOGGLE_CLASS_NAMES.thumbChecked
            : COOKIE_TOGGLE_CLASS_NAMES.thumbUnchecked
        }`}
      />
    </button>
  );
}
