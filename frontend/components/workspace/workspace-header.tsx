"use client";

import { useEffect, useState } from "react";
import {
  RiAddLine,
  RiCalendarLine,
  RiCheckLine,
  RiEditLine,
} from "@remixicon/react";
import { Button } from "@/components/ui";

interface WorkspaceHeaderProps {
  profileName?: string | null;
  editing: boolean;
  disabled: boolean;
  onToggleEditing: () => void;
  onAddWidget: () => void;
}

const FALLBACK_NAME = "求职者";

const weekdayFormatter = new Intl.DateTimeFormat("zh-CN", {
  weekday: "short",
});

function firstName(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) return FALLBACK_NAME;
  return trimmed.split(/\s+/)[0] || FALLBACK_NAME;
}

function greetingFor(hour: number): string {
  if (hour < 12) return "早上好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

export function WorkspaceHeader({
  profileName,
  editing,
  disabled,
  onToggleEditing,
  onAddWidget,
}: WorkspaceHeaderProps) {
  // Render against the browser clock after hydration; suppressHydrationWarning
  // covers the brief server/client boundary case without a mismatch warning.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    setNow(new Date());
  }, []);

  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdayFormatter.format(now)}`;
  const greeting = greetingFor(now.getHours());
  const name = firstName(profileName);

  return (
    <div className="flex flex-col gap-4 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p
          suppressHydrationWarning
          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-ink-3"
        >
          <RiCalendarLine size={12} aria-hidden />
          {dateLabel}
        </p>
        <h1
          suppressHydrationWarning
          className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[24px]"
        >
          {greeting}，{name}
        </h1>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
          今天离下一次机会，只差一封邮件。
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pb-0.5">
        <Button
          variant="secondary"
          leadingIcon={editing ? RiCheckLine : RiEditLine}
          onClick={onToggleEditing}
          disabled={disabled}
          aria-pressed={editing}
          className={
            editing
              ? "border-accent bg-accent-soft text-accent hover:bg-accent-soft/80 active:bg-accent-soft"
              : undefined
          }
          data-testid="edit-workspace"
        >
          {editing ? "完成编辑" : "编辑工作台"}
        </Button>
        <Button
          variant="primary"
          leadingIcon={RiAddLine}
          onClick={onAddWidget}
          disabled={disabled}
          data-testid="add-widget"
        >
          添加模块
        </Button>
      </div>
    </div>
  );
}
