"use client";

import {
  RiDeleteBinLine,
  RiEditLine,
  RiLightbulbLine,
  RiMore2Line,
} from "@remixicon/react";
import {
  Avatar,
  Badge,
  DropdownMenu,
  IconButton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { categoryMeta, formatDate, formatDateTime } from "@/lib/format";
import type { Contact } from "@/lib/types";

export interface ContactTableProps {
  contacts: Contact[];
  onEdit: (contact: Contact) => void;
  onRecommendStrategy: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
}

export function ContactTable({
  contacts,
  onEdit,
  onRecommendStrategy,
  onDelete,
}: ContactTableProps) {
  return (
    <Table className="min-w-[720px]">
      <THead className="bg-surface-2">
        <TR>
          <TH>联系人</TH>
          <TH>公司</TH>
          <TH>邮箱</TH>
          <TH>分类</TH>
          <TH>创建时间</TH>
          <TH className="w-[64px] text-right">操作</TH>
        </TR>
      </THead>
      <TBody>
        {contacts.map((contact) => {
          const meta = categoryMeta(contact.category);
          const company = contact.company?.trim() || "—";
          const title = contact.title?.trim() || "未填写职位";
          return (
            <TR key={contact.id} data-testid="contact-row">
              <TD>
                <div className="flex items-center gap-3">
                  <Avatar name={contact.name} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {contact.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-3">
                      {title}
                    </p>
                  </div>
                </div>
              </TD>
              <TD className="max-w-[180px]">
                <span
                  className="block truncate"
                  title={company === "—" ? undefined : company}
                >
                  {company}
                </span>
              </TD>
              <TD className="max-w-[220px]">
                <a
                  href={`mailto:${contact.email}`}
                  className="block truncate transition-colors duration-150 hover:text-accent"
                  title={contact.email}
                >
                  {contact.email}
                </a>
              </TD>
              <TD>
                <Badge tone={meta.tone} dot title={meta.hint}>
                  {meta.label}
                </Badge>
              </TD>
              <TD className="whitespace-nowrap text-ink-3">
                <span title={formatDateTime(contact.created_at)}>
                  {formatDate(contact.created_at)}
                </span>
              </TD>
              <TD className="text-right">
                <DropdownMenu
                  aria-label={`${contact.name} 的操作`}
                  trigger={
                    <IconButton
                      icon={RiMore2Line}
                      label="更多操作"
                      variant="secondary"
                    />
                  }
                  items={[
                    {
                      label: "编辑",
                      icon: RiEditLine,
                      onClick: () => onEdit(contact),
                    },
                    {
                      label: "推荐策略",
                      icon: RiLightbulbLine,
                      onClick: () => onRecommendStrategy(contact),
                    },
                    {
                      label: "删除",
                      icon: RiDeleteBinLine,
                      danger: true,
                      onClick: () => onDelete(contact),
                    },
                  ]}
                />
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
