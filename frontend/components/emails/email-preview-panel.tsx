"use client";

import { RiMailLine } from "@remixicon/react";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import { STRATEGY_META } from "@/lib/format";
import type { Contact, StrategyType } from "@/lib/types";
import { cn } from "@/lib/cn";
import { StrategyChip } from "./strategy-chip";

interface EmailPreviewPanelProps {
  contact: Contact | null;
  strategy: StrategyType | "";
  templateName?: string | null;
  senderName?: string | null;
  subject: string;
  body: string;
  className?: string;
}

export function EmailPreviewPanel({
  contact,
  strategy,
  templateName,
  senderName,
  subject,
  body,
  className,
}: EmailPreviewPanelProps) {
  const meta = strategy ? STRATEGY_META[strategy] : null;
  const hasContent = Boolean(subject.trim() || body.trim());

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <RiMailLine size={16} aria-hidden className="shrink-0 text-ink-3" />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-ink">邮件预览</h2>
            <p className="mt-0.5 text-xs text-ink-3">收件人看到的最终版本</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {meta ? <StrategyChip code={meta.code} showName /> : null}
          {hasContent ? (
            <Badge tone="warning" dot>
              待发送
            </Badge>
          ) : null}
          {templateName ? (
            <span
              className="max-w-[180px] truncate text-xs text-ink-3"
              title={templateName}
            >
              模板：{templateName}
            </span>
          ) : null}
        </div>
      </div>

      {hasContent ? (
        <div className="p-4 sm:p-5">
          <div className="overflow-hidden rounded-[14px] border border-line bg-surface-raised shadow-card">
            <div aria-hidden className="h-[2px] w-full bg-accent/70" />
            <div className="space-y-3 border-b border-line bg-surface-2 px-4 py-3.5">
              <div className="flex items-start gap-3 text-xs">
                <span className="w-11 shrink-0 pt-1 text-ink-3">发件人</span>
                <span className="flex min-w-0 items-center gap-2 text-ink-2">
                  <Avatar name={senderName || "我"} size="sm" />
                  <span className="truncate">{senderName || "我"}</span>
                </span>
              </div>
              <div className="flex items-start gap-3 text-xs">
                <span className="w-11 shrink-0 pt-1 text-ink-3">收件人</span>
                <span className="flex min-w-0 items-center gap-2 text-ink-2">
                  {contact ? (
                    <>
                      <Avatar name={contact.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">
                          {contact.name}
                        </span>
                        <span className="mt-0.5 block break-all text-ink-3">
                          {contact.email}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-3">尚未选择收件人</span>
                  )}
                </span>
              </div>
              <div className="flex items-start gap-3 text-xs">
                <span className="w-11 shrink-0 pt-0.5 text-ink-3">主题</span>
                <span className="min-w-0 break-words font-medium text-ink">
                  {subject.trim() || "（未填写主题）"}
                </span>
              </div>
            </div>
            <div className="bg-surface-raised px-4 py-5">
              <div className="whitespace-pre-wrap break-words text-[13px] leading-7 text-ink-2">
                {body || "（正文为空）"}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={RiMailLine}
          title="还没有生成邮件"
          description="选择收件人、策略和模板后，点击「生成邮件」，这里会出现完整预览。"
        />
      )}
    </Card>
  );
}
