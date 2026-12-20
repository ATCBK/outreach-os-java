"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "teal"
  | "lime"
  | "pink"
  | "sky"
  | "purple";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-badge-neutral-bg text-badge-neutral-fg",
  accent: "bg-badge-accent-bg text-badge-accent-fg",
  success: "bg-badge-success-bg text-badge-success-fg",
  warning: "bg-badge-warning-bg text-badge-warning-fg",
  danger: "bg-badge-danger-bg text-badge-danger-fg",
  info: "bg-badge-info-bg text-badge-info-fg",
  teal: "bg-badge-teal-bg text-badge-teal-fg",
  lime: "bg-badge-lime-bg text-badge-lime-fg",
  pink: "bg-badge-pink-bg text-badge-pink-fg",
  sky: "bg-badge-sky-bg text-badge-sky-fg",
  purple: "bg-badge-purple-bg text-badge-purple-fg",
};

export function Badge({
  className,
  tone = "neutral",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium leading-none",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden
          className="h-[5px] w-[5px] shrink-0 rounded-full bg-current"
        />
      ) : null}
      {children}
    </span>
  );
}
