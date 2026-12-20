"use client";

import { RiMailLine } from "@remixicon/react";
import { Badge } from "@/components/ui";
import { formatRelative, statusMeta } from "@/lib/format";
import { WidgetEmpty, WidgetLinkButton } from "./shared";
import type { WidgetRenderProps } from "./types";
import { configLimit } from "./widget-utils";

export function RecentEmailsWidget({ widget, snapshot }: WidgetRenderProps) {
  const limit = configLimit(widget.config, "limit", 5);
  const items = snapshot.recent_emails.slice(0, limit);

  if (items.length === 0) {
    return (
      <WidgetEmpty
        icon={RiMailLine}
        action={
          <WidgetLinkButton href="/emails" size="sm" variant="secondary">
            写一封邮件
          </WidgetLinkButton>
        }
      >
        还没有邮件记录，从第一封开始。
      </WidgetEmpty>
    );
  }

  return (
    <ul className="divide-y divide-line/80">
      {items.map((email) => {
        const meta = statusMeta(email.status);
        return (
          <li
            key={email.id}
            className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  email.status === "replied"
                    ? "#9ae600"
                    : email.status === "sent"
                      ? "#00bcff"
                      : email.status === "bounced"
                        ? "#fb2c36"
                        : email.status === "rejected"
                          ? "#fac800"
                          : "#d4d4d4",
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">
                {email.subject?.trim() || "（无主题）"}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-3">
                {email.contact_name?.trim() || "未关联联系人"}
                {email.contact_company ? ` · ${email.contact_company}` : ""}
                {" · "}
                {formatRelative(email.sent_at ?? email.created_at)}
              </p>
            </div>
            <Badge tone={meta.tone} className="shrink-0">
              {meta.label}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
