"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export type ProgressTone = "accent" | "success" | "warning" | "danger";

export interface ProgressProps {
  value: number;
  tone?: ProgressTone;
  className?: string;
  "aria-label"?: string;
}

const toneClasses: Record<ProgressTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function Progress({
  value,
  tone = "accent",
  className,
  "aria-label": ariaLabel,
}: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={ariaLabel}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-line",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300 ease-out",
          toneClasses[tone],
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
