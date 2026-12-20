"use client";

import { RiPencilLine } from "@remixicon/react";
import { IconButton, Progress } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { WidgetRenderProps } from "./types";
import { configNumber, configString } from "./widget-utils";

export function GoalWidget({ widget, onConfigure }: WidgetRenderProps) {
  const label = configString(widget.config, "label").trim() || "本周目标";
  const target = Math.max(0, Math.round(configNumber(widget.config, "target", 10)));
  const current = Math.max(
    0,
    Math.round(configNumber(widget.config, "current", 0)),
  );
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const completed = target > 0 && current >= target;

  return (
    <div className="flex h-full min-h-[88px] flex-col">
      <div className="flex-1 rounded-[14px] bg-success-soft/60 p-3.5">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-ink">{label}</p>
            <p className="mt-2 text-[32px] font-semibold leading-none tracking-tight text-ink tabular-nums">
              {current}
              <span className="text-sm font-normal text-ink-3">
                {" "}
                / {target > 0 ? target : "—"}
              </span>
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums shadow-card",
              completed ? "text-success" : "text-accent",
            )}
          >
            {percent}%
          </span>
        </div>

        <Progress
          value={percent}
          tone={completed ? "success" : "accent"}
          className="mt-3"
          aria-label={`${label}进度`}
        />

        <p className="mt-2.5 truncate text-[11px] text-ink-3">
          {target > 0
            ? completed
              ? "目标已完成"
              : `还差 ${Math.max(target - current, 0)} 个`
            : "设置目标数量后显示进度"}
        </p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-3">周目标</span>
        <IconButton
          icon={RiPencilLine}
          label="编辑目标"
          variant="ghost"
          size="sm"
          onClick={onConfigure}
          disabled={!onConfigure}
        />
      </div>
    </div>
  );
}
