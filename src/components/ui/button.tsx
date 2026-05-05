"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Base styles shared by all buttons
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "text-[var(--n0-btn-primary-text)] " +
          "bg-[var(--n0-btn-primary-bg)] " +
          "shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] " +
          "hover:bg-[var(--n0-btn-primary-bg-hover)] " +
          "hover:shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] " +
          "active:bg-[var(--n0-btn-primary-bg-active)] " +
          "disabled:bg-[var(--n0-btn-primary-bg-disabled)] disabled:shadow-none disabled:text-[var(--n0-btn-primary-text-disabled)]",

        default:
          "text-[var(--n0-btn-primary-text)] " +
          "bg-[var(--n0-btn-primary-bg)] " +
          "shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)] " +
          "hover:bg-[var(--n0-btn-primary-bg-hover)] " +
          "hover:shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)] " +
          "active:bg-[var(--n0-btn-primary-bg-active)] " +
          "disabled:bg-[var(--n0-btn-primary-bg-disabled)] disabled:shadow-none disabled:text-[var(--n0-btn-primary-text-disabled)]",

        secondary:
          "border border-[var(--n0-btn-secondary-border)] bg-[var(--n0-btn-secondary-bg)] text-[var(--n0-btn-secondary-text)] " +
          "hover:border-[var(--n0-btn-secondary-border-hover)] hover:bg-[var(--n0-btn-secondary-bg-hover)] " +
          "active:border-[var(--n0-btn-secondary-border)] active:bg-[var(--n0-btn-secondary-bg-active)] " +
          "disabled:border-[var(--n0-btn-secondary-border-disabled)] disabled:bg-[var(--n0-btn-secondary-bg-disabled)] disabled:text-[var(--n0-btn-secondary-text-disabled)]",

        outline:
          "border border-[#303E4C] bg-transparent text-[var(--n0-text-primary)] " +
          "hover:bg-[var(--n0-bg-hover)] " +
          "active:bg-[#EFF8FF] " +
          "disabled:bg-[#EFF8FF] disabled:text-[var(--n0-text-secondary)]",

        delete:
          "border border-[var(--n0-border-danger)] text-[var(--n0-text-danger)] bg-transparent " +
          "hover:bg-[#FFF5F5] " +
          "active:bg-[#FFEFEF] " +
          "disabled:bg-[#FFEFEF]",

        destructive:
          "bg-[var(--n0-btn-danger-bg)] text-[var(--n0-btn-danger-text)] " +
          "hover:bg-[var(--n0-btn-danger-bg-hover)] " +
          "active:bg-[var(--n0-btn-danger-bg-active)] " +
          "disabled:bg-[var(--n0-btn-danger-bg-disabled)] disabled:text-[var(--n0-btn-danger-text-disabled)]",
        tertiary:
          "bg-transparent border-0 text-[var(--n0-btn-tertiary-text)] " +
          "hover:bg-[var(--n0-btn-tertiary-bg-hover)] " +
          "active:bg-[var(--n0-btn-tertiary-bg-active)] active:text-[var(--n0-btn-tertiary-text-active)] " +
          "disabled:bg-[var(--n0-btn-tertiary-bg-disabled)] disabled:text-[var(--n0-btn-tertiary-text-disabled)]",
        ghost:
          "bg-transparent hover:bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]",
        link: "bg-transparent ",

        "icon-primary":
          "text-[var(--n0-btn-primary-text)] " +
          "bg-[var(--n0-btn-primary-bg)] " +
          "shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] " +
          "hover:bg-[var(--n0-btn-primary-bg-hover)] " +
          "hover:shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] " +
          "active:bg-[var(--n0-btn-primary-bg-active)] " +
          "disabled:bg-[var(--n0-btn-primary-bg-disabled)] disabled:shadow-none disabled:text-[var(--n0-btn-primary-text-disabled)]" +
          "data-[state=stop]:bg-[linear-gradient(180deg,#2B3947_0%,#010911_100%)]",

        "icon-secondary":
          "border border-[var(--n0-border-primary)] bg-[var(--n0-white)] text-[var(--n0-text-primary)] " +
          "hover:bg-[#F4F6F8] " +
          "data-[state=stop]:bg-[#F4F6F8]",

        // click-chip: single layout with default/hover/active (selected)
        "click-chip":
          "border border-[var(--n0-border-primary)] bg-[var(--n0-white)] text-[var(--n0-text-primary)] " +
          "hover:bg-[var(--n0-bg-soft)] ",
      },

      size: {
        default:
          "h-10 rounded-[var(--n0-btn-radius-md)] px-[var(--n0-btn-px-md)] py-[var(--n0-btn-py-md)]", // medium
        md: "h-10 rounded-[var(--n0-btn-radius-md)] px-[var(--n0-btn-px-md)] py-[var(--n0-btn-py-md)]",
        lg: "h-12 rounded-[var(--n0-btn-radius-lg)] px-[var(--n0-btn-px-lg)] py-[var(--n0-btn-py-lg)]", // large
        sm: "h-9 rounded-[var(--n0-btn-radius-sm)] px-[var(--n0-btn-px-sm)] py-[var(--n0-btn-py-sm)]", // small

        // Icon buttons
        "icon-md": "h-8 w-8 rounded-[99px] p-0", // 32x32, radius 99px
        "icon-sm": "h-6 w-6 rounded-[74.25px] p-0", // 24x24, radius 74.25px
        icon: "h-8 w-8 rounded-[99px] p-0", // alias to icon-md

        // click-chip single size
        "click-chip": "h-[32px] px-[12px] py-[16px] rounded-[99px] gap-2",
      },

      // loading: global interaction lock / cursor; real visual variants handled by compoundVariants as needed
      loading: {
        true: "cursor-wait pointer-events-none",
        false: "",
      },

      // checked/selected for toggle-like buttons (used for click-chip)
      checked: {
        true: "",
        false: "",
      },
    },

    compoundVariants: [
      // PRIMARY LOADING -> same visual as hover per design
      {
        variant: "primary",
        loading: true,
        className:
          "bg-[var(--n0-btn-primary-bg-loading)] " +
          "shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)]",
      },
      {
        variant: "default",
        loading: true,
        className:
          "bg-[var(--n0-btn-primary-bg-loading)] " +
          "shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)]",
      },

      // ICON PRIMARY shadows (size specific)
      {
        variant: "icon-primary",
        size: "icon-md",
        className:
          "shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] hover:shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] data-[state=stop]:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)]",
      },
      {
        variant: "icon-primary",
        size: "icon",
        className:
          " shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)]  hover:shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)] data-[state=stop]:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)]",
      },
      {
        variant: "icon-primary",
        size: "icon-sm",
        className:
          "shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)]  hover:shadow-[inset_0_4px_4px_rgba(72,86,100,0.70)]  data-[state=stop]:shadow-[inset_0_3px_3px_rgba(0,0,0,0.25)]",
      },

      // CLICK-CHIP checked -> apply primary gradient + white text (selected)
      {
        variant: "click-chip",
        checked: true,
        className:
          "bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] text-white shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)]",
      },
    ],

    defaultVariants: {
      variant: "default", // alias to primary
      size: "default",
      loading: false,
      checked: false,
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  checked?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      loading = false,
      checked = false,
      asChild = false,
      disabled,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";

    // IMPORTANT: Chips should never show "loading" visuals â€” if caller passes loading for click-chip, ignore it.
    const effectiveLoading = variant === "click-chip" ? false : loading;

    return (
      <Comp
        ref={ref}
        disabled={disabled || effectiveLoading}
        data-checked={checked ? "true" : undefined}
        aria-pressed={checked}
        className={cn(
          buttonVariants({
            variant,
            size,
            loading: effectiveLoading,
            checked,
            className,
          }),
        )}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { Button, buttonVariants };
