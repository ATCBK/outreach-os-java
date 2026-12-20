"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  RiArrowDownLine,
  RiArrowRightSLine,
  RiArrowUpLine,
  RiDeleteBinLine,
  RiDraggable,
  RiMoreLine,
  RiSettings3Line,
  type RemixiconComponentType,
} from "@remixicon/react";
import { Card, DropdownMenu, IconButton } from "@/components/ui";
import type { WidgetTile } from "@/components/widgets/registry";
import { cn } from "@/lib/cn";
import type { WidgetInstance } from "@/lib/types";

const FALLBACK_TILE: WidgetTile = { from: "#a3a3a3", to: "#737373" };

interface WidgetChromeProps {
  widget: WidgetInstance;
  icon: RemixiconComponentType;
  tile?: WidgetTile;
  href?: string;
  caption?: string;
  editing: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onConfigure: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  children: ReactNode;
}

export function WidgetChrome({
  widget,
  icon: Icon,
  tile = FALLBACK_TILE,
  href,
  caption,
  editing,
  canMoveUp,
  canMoveDown,
  onConfigure,
  onMoveUp,
  onMoveDown,
  onRemove,
  children,
}: WidgetChromeProps) {
  return (
    <Card
      className={cn(
        "flex h-full w-full flex-col",
        editing &&
          "outline-1 outline-dashed outline-line-strong outline-offset-[3px]",
      )}
    >
      <div
        className={cn(
          // Named container so "wide card" queries resolve against the card
          // (span-aware), not the viewport.
          "@container/head relative px-5 pt-5",
          // Narrow cards (≤380px, e.g. a 4-column span on a 1024 screen)
          // stack the "查看全部" action under the title instead of squeezing
          // both onto one row and truncating the heading. On wider cards the
          // action is absolutely pinned to the top-right so the title keeps
          // its full width.
          "flex flex-wrap items-start gap-x-2.5 gap-y-1",
          "@min-[380px]/head:block",
        )}
      >
        <Icon size={16} aria-hidden className="mt-[3px] shrink-0 text-ink-3" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {editing ? (
              <RiDraggable
                size={14}
                aria-hidden
                className="shrink-0 text-ink-3"
              />
            ) : null}
            <h2
              title={widget.title}
              className="truncate text-[15px] font-semibold leading-snug text-ink"
            >
              {widget.title}
            </h2>
          </div>
          {widget.subtitle?.trim() || caption ? (
            <p className="mt-0.5 truncate text-xs text-ink-3">
              {widget.subtitle?.trim() || caption}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 @min-[380px]/head:absolute @min-[380px]/head:right-3 @min-[380px]/head:top-4">
          {href && !editing ? (
            <Link
              href={href}
              className="inline-flex h-8 items-center gap-0.5 rounded-[8px] px-2 text-xs font-medium text-ink-2 transition-colors duration-150 hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              查看全部
              <RiArrowRightSLine size={15} aria-hidden />
            </Link>
          ) : null}

          {editing ? (
            <DropdownMenu
              align="end"
              aria-label="模块操作"
              trigger={
                <IconButton
                  icon={RiMoreLine}
                  label="模块操作"
                  variant="secondary"
                  size="sm"
                />
              }
              items={[
                {
                  label: "配置",
                  icon: RiSettings3Line,
                  onClick: onConfigure,
                },
                {
                  label: "上移",
                  icon: RiArrowUpLine,
                  onClick: onMoveUp,
                  disabled: !canMoveUp,
                },
                {
                  label: "下移",
                  icon: RiArrowDownLine,
                  onClick: onMoveDown,
                  disabled: !canMoveDown,
                },
                {
                  label: "移除",
                  icon: RiDeleteBinLine,
                  onClick: onRemove,
                  danger: true,
                },
              ]}
            />
          ) : null}
        </div>
      </div>

      <div className="flex-1 px-5 pb-5 pt-4">{children}</div>
    </Card>
  );
}
