"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const tagVariants = cva(
  "inline-flex flex-col items-center justify-center gap-1 whitespace-nowrap text-[var(--n0-text-primary)] transition-colors duration-200 select-none",
  {
    variants: {
      size: {
        medium: "h-9 px-2 py-2.5",
        small: "h-7 p-2",
      },
    },
    defaultVariants: {
      size: "medium",
    },
  },
);

export interface TagProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof tagVariants> {
  asChild?: boolean;
  state?: "default" | "hover" | "clicked";
  interactive?: boolean;
}

const tagStateStyles: Record<
  NonNullable<TagProps["state"]>,
  React.CSSProperties
> = {
  default: {
    borderRadius: "107.344px",
    border: "1px solid var(--Buttons-lg-buttonGlass-border, #C6D0D8)",
    background:
      "var(--Buttons-lg-button-bgGlass-default, linear-gradient(90deg, rgba(240, 240, 255, 0.60) 0%, rgba(242, 242, 250, 0.36) 100%))",
    boxShadow:
      "0 4px 4px 0 #FFF inset, 0 4.879px 29.276px 0 rgba(255, 255, 255, 0.24)",
  },
  hover: {
    borderRadius: "107.344px",
    border: "1px solid var(--Buttons-lg-buttonGlass-border, #C6D0D8)",
    background:
      "linear-gradient(90deg, rgba(251, 251, 255, 0.80) 0%, rgba(242, 242, 250, 0.48) 100%)",
    boxShadow:
      "0 4px 4px 0 #FFF inset, 0 4.879px 29.276px 0 rgba(255, 255, 255, 0.24)",
  },
  clicked: {
    borderRadius: "107.344px",
    border: "1px solid var(--Border-n0-color-borderPrimary-hover, #13181E)",
    background:
      "linear-gradient(90deg, rgba(251, 251, 255, 0.80) 0%, rgba(242, 242, 250, 0.48) 100%)",
    boxShadow:
      "0 4px 4px 0 #FFF inset, 0 4.879px 29.276px 0 rgba(255, 255, 255, 0.24)",
  },
};

const Tag = React.forwardRef<HTMLSpanElement, TagProps>(
  (
    {
      className,
      size,
      state,
      asChild = false,
      interactive = true,
      style,
      onMouseEnter,
      onMouseLeave,
      onMouseDown,
      onMouseUp,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : "span";
    const [hovered, setHovered] = React.useState(false);
    const [pressed, setPressed] = React.useState(false);

    const computedState: NonNullable<TagProps["state"]> = state
      ? state
      : pressed
        ? "clicked"
        : hovered
          ? "hover"
          : "default";

    return (
      <Comp
        ref={ref}
        className={cn(tagVariants({ size }), className)}
        style={{
          ...tagStateStyles[computedState],
          ...style,
        }}
        onMouseEnter={(event) => {
          if (!state && interactive) setHovered(true);
          onMouseEnter?.(event);
        }}
        onMouseLeave={(event) => {
          if (!state && interactive) {
            setHovered(false);
            setPressed(false);
          }
          onMouseLeave?.(event);
        }}
        onMouseDown={(event) => {
          if (!state && interactive) setPressed(true);
          onMouseDown?.(event);
        }}
        onMouseUp={(event) => {
          if (!state && interactive) setPressed(false);
          onMouseUp?.(event);
        }}
        {...props}
      />
    );
  },
);

Tag.displayName = "Tag";

export { Tag, tagVariants };
