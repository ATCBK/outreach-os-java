"use client";

import {
  RiBuilding2Line,
  RiDeleteBinLine,
  RiEditLine,
  RiLightbulbLine,
  RiMailLine,
  RiTimeLine,
} from "@remixicon/react";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { categoryMeta, formatDate, formatDateTime } from "@/lib/format";
import type { Contact } from "@/lib/types";

export interface ContactCardProps {
  contact: Contact;
  onEdit: () => void;
  onRecommendStrategy: () => void;
  onDelete: () => void;
}

export function ContactCard({
  contact,
  onEdit,
  onRecommendStrategy,
  onDelete,
}: ContactCardProps) {
  const meta = categoryMeta(contact.category);
  const company = contact.company?.trim() || "—";
  const title = contact.title?.trim() || "未填写职位";

  return (
    <Card
      data-testid="contact-row"
      className="p-4 transition-colors duration-150 hover:border-line-strong"
    >
      <div className="flex items-start gap-3">
        <Avatar name={contact.name} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">
            {contact.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-ink-3">{title}</p>
        </div>
        <Badge tone={meta.tone} dot title={meta.hint}>
          {meta.label}
        </Badge>
      </div>

      <div className="mt-3 space-y-1.5 text-[13px] text-ink-2">
        <p className="flex items-center gap-1.5">
          <RiBuilding2Line
            size={14}
            aria-hidden
            className="shrink-0 text-ink-3"
          />
          <span className="truncate" title={company === "—" ? undefined : company}>
            {company}
          </span>
        </p>
        <p className="flex items-center gap-1.5">
          <RiMailLine
            size={14}
            aria-hidden
            className="shrink-0 text-ink-3"
          />
          <a
            href={`mailto:${contact.email}`}
            className="truncate transition-colors duration-150 hover:text-accent"
            title={contact.email}
          >
            {contact.email}
          </a>
        </p>
        <p className="flex items-center gap-1.5 text-xs text-ink-3">
          <RiTimeLine size={14} aria-hidden className="shrink-0" />
          <span title={formatDateTime(contact.created_at)}>
            创建于 {formatDate(contact.created_at)}
          </span>
        </p>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={RiEditLine}
          onClick={onEdit}
          className="flex-1"
        >
          编辑
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={RiLightbulbLine}
          onClick={onRecommendStrategy}
          className="flex-1"
        >
          推荐策略
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={RiDeleteBinLine}
          onClick={onDelete}
          className="text-danger hover:bg-danger-soft hover:text-danger"
          title="删除联系人"
        >
          删除
        </Button>
      </div>
    </Card>
  );
}
