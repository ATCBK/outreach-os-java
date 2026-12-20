"use client";

import { RiCheckboxCircleLine } from "@remixicon/react";
import { Badge } from "@/components/ui";
import { daysSince } from "@/lib/format";
import { WidgetEmpty } from "./shared";
import type { WidgetRenderProps } from "./types";

export function FollowupsWidget({ snapshot }: WidgetRenderProps) {
  const items = snapshot.followups;

  if (items.length === 0) {
    return (
      <WidgetEmpty icon={RiCheckboxCircleLine}>
        没有等待中的邮件，保持节奏。
      </WidgetEmpty>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ul className="divide-y divide-line/80">
        {items.map((item) => {
          const waiting = daysSince(item.sent_at ?? item.created_at);
          return (
            <li
              key={item.id}
              className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full bg-warning ring-4 ring-warning-soft"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">
                  {item.contact_name?.trim() || "未知联系人"}
                  {item.contact_company ? (
                    <span className="font-normal text-ink-3">
                      {" "}
                      · {item.contact_company}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-3">
                  {item.subject?.trim() || "（无主题）"}
                </p>
              </div>
              <Badge tone="warning" dot className="shrink-0">
                {waiting !== null
                  ? `等待 ${Math.max(waiting, 0)} 天`
                  : "待跟进"}
              </Badge>
            </li>
          );
        })}
      </ul>
      {items.length < 3 ? (
        <div className="mt-3 flex flex-1 items-center justify-center rounded-[10px] border border-dashed border-line text-[11px] text-ink-4">
          暂无更多待跟进
        </div>
      ) : null}
      <div className="mt-auto pt-3">
        <p className="rounded-[10px] bg-warning-soft/60 px-3 py-2 text-[11px] leading-relaxed text-ink-2">
          跟进节奏：发送满 5 天后仍未回复，再跟进一次；跟进后不再提醒。
        </p>
      </div>
    </div>
  );
}
