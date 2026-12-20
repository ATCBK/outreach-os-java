"use client";

import { RiPencilLine } from "@remixicon/react";
import { IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { WidgetRenderProps } from "./types";
import { configString } from "./widget-utils";

function daysUntil(dateText: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText);
  if (!match) return null;
  const target = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

export function CountdownWidget({ widget, onConfigure }: WidgetRenderProps) {
  const label = configString(widget.config, "label").trim() || "倒计时";
  const dateText = configString(widget.config, "date").trim();
  const days = dateText ? daysUntil(dateText) : null;

  const isNumber = days !== null && days > 0;
  const isToday = days === 0;
  const isExpired = days !== null && days < 0;
  const warning = days !== null && days <= 7;

  return (
    <div className="flex h-full min-h-[88px] flex-col">
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center rounded-[14px] p-3 text-center",
          warning ? "bg-warning-soft/60" : "bg-danger-soft/40",
        )}
      >
        <p className="max-w-full truncate text-xs font-medium text-ink-3">
          {label}
        </p>

        {days === null ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-3">
            设置目标日期后显示倒计时。
          </p>
        ) : (
          <>
            <p
              className={cn(
                "mt-2 font-semibold leading-none tracking-tight tabular-nums",
                warning ? "text-warning" : isExpired ? "text-danger" : "text-ink",
                isNumber ? "text-[44px]" : "text-[24px]",
              )}
            >
              {isNumber ? (
                <>
                  {days}
                  <span className="ml-1 text-sm font-medium text-ink-3">天</span>
                </>
              ) : null}
              {isToday ? "就是今天" : null}
              {isExpired ? "已到期" : null}
            </p>
            {isNumber ? (
              <p className="mt-1.5 text-[11px] text-ink-3">距离目标日期</p>
            ) : null}
            <p className="mt-2 text-[11px] text-ink-3">{formatDate(dateText)}</p>
          </>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-3">倒计时</span>
        <IconButton
          icon={RiPencilLine}
          label="编辑倒计时"
          variant="ghost"
          size="sm"
          onClick={onConfigure}
          disabled={!onConfigure}
        />
      </div>
    </div>
  );
}
