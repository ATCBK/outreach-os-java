"use client";

import { RiErrorWarningLine } from "@remixicon/react";
import type { WidgetRenderProps } from "./types";

/**
 * Defensive renderer for widget types this frontend does not know yet.
 * The title is rendered by WidgetChrome; the body stays useful and safe.
 */
export function UnknownWidget(_props: WidgetRenderProps) {
  return (
    <div className="flex items-start gap-3 rounded-[12px] bg-warning-soft p-3.5 text-warning">
      <RiErrorWarningLine size={18} aria-hidden className="mt-0.5 shrink-0" />
      <p className="min-w-0 text-[13px] font-medium leading-relaxed">
        此模块暂不可用，试试移除或重新添加。
      </p>
    </div>
  );
}
