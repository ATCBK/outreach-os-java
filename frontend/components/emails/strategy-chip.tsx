"use client";

import * as React from "react";
import { Badge, type BadgeTone } from "@/components/ui";
import type { StrategyType } from "@/lib/types";
import { cn } from "@/lib/cn";
import { strategyMeta } from "@/lib/format";

const STRATEGY_CHIP_TONE: Record<StrategyType, BadgeTone> = {
  A: "teal",
  B: "lime",
  C: "pink",
  D: "sky",
  E: "purple",
  F: "accent",
};

interface StrategyChipProps {
  code?: string | null;
  /** Append the strategy's display name (e.g. "直接展示实力"). */
  showName?: boolean;
  className?: string;
}

/**
 * BoardUI-style pastel strategy chip. The pastel tone comes from the UI kit,
 * while the dot always uses STRATEGY_META.color so each A–F strategy keeps
 * its own vivid hue.
 */
export function StrategyChip({
  code,
  showName = false,
  className,
}: StrategyChipProps) {
  const meta = strategyMeta(code);
  if (!meta) return null;

  return (
    <Badge
      tone={STRATEGY_CHIP_TONE[meta.code]}
      title={meta.name}
      className={cn("gap-1.5", className)}
    >
      <span
        aria-hidden
        className="h-[6px] w-[6px] shrink-0 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      <span className="truncate">策略 {meta.code}</span>
      {showName ? (
        <span className="truncate opacity-80">· {meta.name}</span>
      ) : null}
    </Badge>
  );
}
