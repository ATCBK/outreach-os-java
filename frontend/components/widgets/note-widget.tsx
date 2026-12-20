"use client";

import { RiPencilLine, RiStickyNoteLine } from "@remixicon/react";
import { IconButton } from "@/components/ui";
import type { WidgetRenderProps } from "./types";
import { configString } from "./widget-utils";

export function NoteWidget({ widget, onConfigure }: WidgetRenderProps) {
  const content = configString(widget.config, "content");

  return (
    <div className="flex h-full min-h-[88px] flex-col">
      <div className="flex-1 rounded-[14px] bg-warning-soft/60 p-3.5">
        {content.trim() ? (
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-2">
            {content}
          </p>
        ) : (
          <div className="flex h-full min-h-[72px] flex-col items-center justify-center gap-1.5 text-center">
            <RiStickyNoteLine size={20} aria-hidden className="text-warning" />
            <p className="text-[13px] font-medium text-ink-2">还没有内容</p>
            <p className="max-w-[220px] text-xs leading-relaxed text-ink-3">
              点击右下角编辑，把今天最重要的一件事写下来。
            </p>
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-3">随手记</span>
        <IconButton
          icon={RiPencilLine}
          label="编辑便签"
          variant="ghost"
          size="sm"
          onClick={onConfigure}
          disabled={!onConfigure}
        />
      </div>
    </div>
  );
}
