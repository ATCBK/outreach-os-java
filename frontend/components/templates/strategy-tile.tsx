"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { strategyMeta } from "@/lib/format";

interface StrategyTileProps {
  code?: string | null;
  size?: "md" | "lg";
  className?: string;
}

/**
 * Square A–F strategy mark for template cards/dialogs. Uses a tinted
 * STRATEGY_META.color surface plus a top accent elsewhere on the card.
 */
export function StrategyTile({
  code,
  size = "md",
  className,
}: StrategyTileProps) {
  const meta = strategyMeta(code);
  const color = meta?.color ?? "#d4d4d4";

  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[13px] font-semibold",
        size === "lg" ? "h-12 w-12 text-lg" : "h-11 w-11 text-[15px]",
        className,
      )}
      style={{
        background: `color-mix(in srgb, ${color} 9%, var(--surface-2))`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 26%, transparent)`,
        color: `color-mix(in srgb, ${color} 55%, var(--text))`,
      }}
    >
      {meta?.code ?? "?"}
    </span>
  );
}
