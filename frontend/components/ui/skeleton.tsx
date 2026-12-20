"use client";

import * as React from "react";
import { RiLoader4Line } from "@remixicon/react";
import { cn } from "@/lib/cn";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse rounded-lg bg-line", className)}
      {...props}
    />
  );
}

export type SpinnerSize = "sm" | "md" | "lg";

export interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
}

const spinnerSizes: Record<SpinnerSize, number> = {
  sm: 14,
  md: 18,
  lg: 24,
};

export function Spinner({ size = "md", className }: SpinnerProps) {
  return (
    <RiLoader4Line
      role="status"
      aria-label="加载中"
      size={spinnerSizes[size]}
      className={cn("animate-spin text-ink-3", className)}
    />
  );
}
