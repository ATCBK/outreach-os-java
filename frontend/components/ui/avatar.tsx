"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export type AvatarSize = "sm" | "md" | "lg";

export interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
  name: string;
  size?: AvatarSize;
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-[15px]",
};

/** BoardUI avatar tints, picked deterministically so a person keeps their
 *  colour across every screen. */
const gradientClasses = [
  "bg-linear-to-br from-blue-400 to-blue-600",
  "bg-linear-to-br from-pink-400 to-pink-600",
  "bg-linear-to-br from-teal-400 to-teal-600",
  "bg-linear-to-br from-purple-400 to-purple-600",
  "bg-linear-to-br from-orange-400 to-orange-600",
] as const;

function nameGradient(name: string): string {
  let hash = 0;
  for (const character of Array.from(name.trim() || "?")) {
    hash = (hash + (character.codePointAt(0) ?? 0)) % 997;
  }
  return gradientClasses[hash % gradientClasses.length];
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words
      .slice(0, 2)
      .map((word) => Array.from(word)[0] ?? "")
      .join("")
      .toUpperCase();
  }
  // Chinese names read best as the surname character; echoing the last two
  // characters next to the full name looked like a duplicate label.
  const chars = Array.from(trimmed);
  return chars[0] ?? "?";
}

export function Avatar({
  className,
  name,
  size = "md",
  ...props
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold leading-none text-white shadow-xs",
        nameGradient(name),
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {getInitials(name)}
    </span>
  );
}
