"use client";

import {
  RiArrowRightLine,
  RiBuildingLine,
  RiChatCheckLine,
  RiChatSmile2Line,
  RiContactsBookLine,
  RiMailSendLine,
  RiTimeLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { WidgetLinkButton } from "./shared";
import type { WidgetRenderProps } from "./types";
import { configString } from "./widget-utils";

interface PulseMetric {
  label: string;
  value: string | number;
  hint: string;
  icon: RemixiconComponentType;
}

export function PulseWidget({ widget, snapshot }: WidgetRenderProps) {
  const showReplyRate =
    configString(widget.config, "show_reply_rate", "yes") !== "no";

  const metrics: PulseMetric[] = [
    {
      label: "联系人",
      value: snapshot.stats.contacts,
      hint: "目标人选在库",
      icon: RiContactsBookLine,
    },
    {
      label: "已发送",
      value: snapshot.stats.sent,
      hint: "累计外发邮件",
      icon: RiMailSendLine,
    },
    ...(showReplyRate
      ? [
          {
            label: "回复率",
            value: `${snapshot.stats.reply_rate}%`,
            hint: "真实回复占比",
            icon: RiChatSmile2Line,
          },
        ]
      : []),
    {
      label: "待跟进",
      value: snapshot.stats.followups_due,
      hint: "超过 5 天未跟进",
      icon: RiTimeLine,
    },
    {
      label: "已回复",
      value: snapshot.stats.replied,
      hint: "对方已回应",
      icon: RiChatCheckLine,
    },
    {
      label: "覆盖公司",
      value: snapshot.stats.companies,
      hint: "触达的目标公司",
      icon: RiBuildingLine,
    },
  ];

  return (
    <div className="flex h-full flex-col gap-4">
      <div
        className={cn(
          "grid grid-cols-3 gap-px overflow-hidden rounded-[12px] border border-line bg-line",
          showReplyRate ? "lg:grid-cols-6" : "lg:grid-cols-5",
        )}
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="flex min-w-0 flex-col gap-1.5 bg-surface-2 px-3.5 py-3"
            >
              <div className="flex items-center gap-1.5">
                <Icon size={13} aria-hidden className="shrink-0 text-ink-3" />
                <p className="truncate text-xs font-medium text-ink-3">
                  {metric.label}
                </p>
              </div>
              <p className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-ink tabular-nums">
                {metric.value}
              </p>
              <p className="truncate text-[11px] leading-tight text-ink-4">
                {metric.hint}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
        <p className="text-[11px] text-ink-3">
          数据更新于 {formatDateTime(snapshot.generated_at)}
        </p>
        <WidgetLinkButton
          href="/emails"
          variant="primary"
          trailingIcon={RiArrowRightLine}
        >
          开始写一封邮件
        </WidgetLinkButton>
      </div>
    </div>
  );
}
