"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Base styles shared by all buttons
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "text-white " +
          "bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] " +
          "shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)] " +
          "hover:bg-[linear-gradient(180deg,#536372_0%,#1F2D3A_100%)] " +
          "hover:shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)] " +
          "active:bg-[linear-gradient(180deg,#2B3947_0%,#010911_100%)] " +
          "disabled:bg-[#EFF8FF] disabled:shadow-none disabled:text-[#435260]",

        default:
          "text-white " +
          "bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] " +
          "shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)] " +
          "hover:bg-[linear-gradient(180deg,#536372_0%,#1F2D3A_100%)] " +
          "hover:shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)] " +
          "active:bg-[linear-gradient(180deg,#2B3947_0%,#010911_100%)] " +
          "disabled:bg-[#EFF8FF] disabled:shadow-none disabled:text-[#435260]",

        secondary:
          "border border-[#E3ECF5] bg-[#FFFFFF] text-[#192028] " +
          "hover:border-[#192028] hover:bg-[#F4F6F9] " +
          "active:border-[#E3ECF5] active:bg-[#EFF8FF] " +
          "disabled:border-[#E3ECF5] disabled:bg-[#EFF8FF] disabled:text-[#6A6E72]",

        outline:
          "border border-[#303E4C] bg-transparent text-[#192028] " +
          "hover:bg-[#F4F6F9] " +
          "active:bg-[#EFF8FF] " +
          "disabled:bg-[#EFF8FF] disabled:text-[#6A6E72]",

        delete:
          "border border-[#D32822] text-[#D32822] bg-transparent " +
          "hover:bg-[#FFF5F5] " +
          "active:bg-[#FFEFEF] " +
          "disabled:bg-[#FFEFEF]",

        destructive: "bg-[#D32822] text-white hover:bg-[#B71C1A]",
        ghost: "bg-transparent hover:bg-[#F4F6F9] text-[#192028]",
        link: "bg-transparent ",

        "icon-primary":
          "text-white " +
          "bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] " +
          "hover:bg-[linear-gradient(180deg,#2B3947_0%,#010911_100%)] " +
          "data-[state=stop]:bg-[linear-gradient(180deg,#2B3947_0%,#010911_100%)]",

        "icon-secondary":
          "border border-[#E3ECF5] bg-[#FFFFFF] text-[#192028] " +
          "hover:bg-[#F4F6F8] " +
          "data-[state=stop]:bg-[#F4F6F8]",

        // click-chip: single layout with default/hover/active (selected)
        "click-chip":
          "border border-[#E3ECF5] bg-[#FFFFFF] text-[#192028] " +
          "hover:bg-[#F7F9FF] ",
      },

      size: {
        default: "h-10 px-4 rounded-[12px]", // medium
        md: "h-10 px-4 rounded-[12px]",
        lg: "h-12 px-4 rounded-[12px]", // 48px
        sm: "h-9 px-3 rounded-[8px]", // ~36px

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
          "bg-[linear-gradient(180deg,#536372_0%,#1F2D3A_100%)] " +
          "shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)]",
      },
      {
        variant: "default",
        loading: true,
        className:
          "bg-[linear-gradient(180deg,#536372_0%,#1F2D3A_100%)] " +
          "shadow-[inset_0_4px_4px_rgba(63,79,95,0.70)]",
      },

      // ICON PRIMARY shadows (size specific)
      {
        variant: "icon-primary",
        size: "icon-md",
        className:
          "shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)] hover:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)] data-[state=stop]:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)]",
      },
      {
        variant: "icon-primary",
        size: "icon",
        className:
          "shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)] hover:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)] data-[state=stop]:shadow-[inset_0_4px_4px_rgba(0,0,0,0.25)]",
      },
      {
        variant: "icon-primary",
        size: "icon-sm",
        className:
          "shadow-[inset_0_3px_3px_rgba(0,0,0,0.25)] hover:shadow-[inset_0_3px_3px_rgba(0,0,0,0.25)] data-[state=stop]:shadow-[inset_0_3px_3px_rgba(0,0,0,0.25)]",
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
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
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
    ref
  ) => {
    const Comp = asChild ? Slot : "button";

    // IMPORTANT: Chips should never show "loading" visuals — if caller passes loading for click-chip, ignore it.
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
          })
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
