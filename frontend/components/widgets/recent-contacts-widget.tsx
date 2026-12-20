"use client";

import { RiContactsBookLine } from "@remixicon/react";
import { Avatar, Badge } from "@/components/ui";
import { categoryMeta, formatRelative } from "@/lib/format";
import { WidgetEmpty, WidgetLinkButton } from "./shared";
import type { WidgetRenderProps } from "./types";
import { configLimit } from "./widget-utils";

export function RecentContactsWidget({ widget, snapshot }: WidgetRenderProps) {
  const limit = configLimit(widget.config, "limit", 4);
  const items = snapshot.recent_contacts.slice(0, limit);

  if (items.length === 0) {
    return (
      <WidgetEmpty
        icon={RiContactsBookLine}
        action={
          <WidgetLinkButton href="/contacts" size="sm" variant="secondary">
            添加联系人
          </WidgetLinkButton>
        }
      >
        还没有联系人，先记下第一位目标。
      </WidgetEmpty>
    );
  }

  return (
    <ul className="divide-y divide-line/80">
      {items.map((contact) => {
        const meta = categoryMeta(contact.category);
        return (
          <li
            key={contact.id}
            className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <Avatar name={contact.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">
                {contact.name}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-3">
                {[contact.company, contact.title].filter(Boolean).join(" · ") ||
                  "—"}
                {" · "}
                {formatRelative(contact.created_at)}
              </p>
            </div>
            <Badge tone={meta.tone} dot className="shrink-0">
              {meta.label}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
