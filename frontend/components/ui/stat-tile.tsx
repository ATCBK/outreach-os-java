"use client";

import * as React from "react";
import type { RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/lib/cn";

export type StatTileTone =
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "blue"
  | "orange"
  | "purple"
  | "pink"
  | "sky"
  | "emerald";

export interface StatTileProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: RemixiconComponentType;
  tone?: StatTileTone;
  className?: string;
}

/**
 * Metric tile: one restrained sheet per figure — quiet icon, label, display
 * value and a plain hint line. Colour is reserved for meaning (danger/warning
 * for attention metrics); everything else stays neutral so a row of metrics
 * reads as data, not decoration.
 *
 * Fuji treatment (opt-in via `highlight`): a near-black ink tile that carries
 * the single most important figure, used once per page at most.
 */
const accentTones = new Set<StatTileTone>([
  "accent",
  "info",
  "blue",
  "sky",
  "purple",
  "emerald",
  "orange",
  "pink",
]);

const toneClasses: Record<"success" | "warning" | "danger", string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "accent",
  className,
}: StatTileProps) {
  const semantic =
    tone === "success" || tone === "warning" || tone === "danger" ? tone : null;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-[12px] border border-line bg-surface-2 px-4 py-3.5",
        "group-data-[strip=on]:rounded-none group-data-[strip=on]:border-0 group-data-[strip=on]:bg-transparent",
        className,
      )}
    >
      <div className="flex items-center gap-1.5">
        {Icon ? (
          <Icon
            size={14}
            aria-hidden
            className={cn(
              "shrink-0",
              semantic
                ? {
                    success: "text-success",
                    warning: "text-warning",
                    danger: "text-danger",
                  }[semantic]
                : accentTones.has(tone)
                  ? "text-accent"
                  : "text-ink-3",
            )}
          />
        ) : null}
        <p className="min-w-0 truncate text-xs font-medium text-ink-3">
          {label}
        </p>
      </div>
      <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-ink tabular-nums">
        {value}
      </p>
      {hint ? (
        <p
          className={cn(
            "truncate text-[11px] leading-relaxed",
            semantic ? "text-ink-3" : "text-ink-4",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface FujiStatProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: RemixiconComponentType;
  className?: string;
}

/**
 * The signature ink tile. Dark in both themes, square-ish radius, no gradient.
 */
export function FujiStat({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: FujiStatProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-[12px] bg-[#161616] px-4 py-3.5 text-white ring-1 ring-white/10 dark:bg-[#0c0c0c]",
        "group-data-[strip=on]:rounded-none group-data-[strip=on]:ring-0",
        className,
      )}
    >
      <div className="flex items-center gap-1.5">
        {Icon ? (
          <Icon size={14} aria-hidden className="shrink-0 text-white/55" />
        ) : null}
        <p className="min-w-0 truncate text-xs font-medium text-white/55">
          {label}
        </p>
      </div>
      <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
        {value}
      </p>
      {hint ? (
        <p className="truncate text-[11px] leading-relaxed text-white/45">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A single metric sheet: cells share one surface and are divided by hairlines,
 * so a row of figures costs one card instead of four. Cells stack two-up on
 * phones and sit in one row from `sm` upward.
 */
export interface StatStripProps {
  children: React.ReactNode;
  className?: string;
}

export function StatStrip({ children, className }: StatStripProps) {
  const cells = React.Children.toArray(children).filter(Boolean);
  return (
    <div
      data-strip="on"
      className={cn(
        "group overflow-hidden rounded-[14px] border border-line bg-surface-2 shadow-card",
        className,
      )}
    >
      <div className="grid grid-cols-2 sm:hidden">
        {cells.map((cell, index) => (
          <div
            key={index}
            className="min-w-0 border-line even:border-l [&:nth-child(n+3)]:border-t [&>*]:h-full"
          >
            {cell}
          </div>
        ))}
      </div>
      <div
        className="hidden sm:grid"
        style={{
          gridTemplateColumns: `repeat(${Math.max(cells.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {cells.map((cell, index) => (
          <div
            key={index}
            className="min-w-0 border-line [&:not(:first-child)]:border-l [&>*]:h-full"
          >
            {cell}
          </div>
        ))}
      </div>
    </div>
  );
}
