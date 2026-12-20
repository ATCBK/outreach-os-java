"use client";

import {
  RiDeleteBinLine,
  RiEditLine,
  RiFileCopyLine,
  RiMailLine,
  RiMapPinLine,
  RiMore2Line,
  RiSendPlaneLine,
  RiSparklingLine,
} from "@remixicon/react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  DropdownMenu,
  IconButton,
} from "@/components/ui";
import type { Company } from "@/lib/types";
import {
  priorityMeta,
  websiteHref,
  websiteLabel,
} from "@/components/companies/company-utils";

export interface CompanyCardProps {
  company: Company;
  onAnalyze: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUseForCampaign: () => void;
  onCopyEmail: () => void;
}

export function CompanyCard({
  company,
  onAnalyze,
  onEdit,
  onDelete,
  onUseForCampaign,
  onCopyEmail,
}: CompanyCardProps) {
  const priority = priorityMeta(company.priority);
  const href = websiteHref(company.website);
  const label = websiteLabel(company.website);
  const email = company.email?.trim();
  const description = company.description?.trim();

  return (
    <Card
      data-testid="company-row"
      className="p-4 transition-colors duration-150 hover:border-line-strong"
    >
      <div className="flex items-start gap-3">
        <Avatar name={company.name} size="md" />
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-sm font-semibold text-ink"
            title={company.name}
          >
            {company.name}
          </p>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 block truncate text-xs text-ink-3 transition-colors duration-150 hover:text-accent"
              title={company.website ?? label}
            >
              {label}
            </a>
          ) : (
            <p className="mt-0.5 truncate text-xs text-ink-3">未填写官网</p>
          )}
        </div>
        <Badge tone={priority.tone} dot title={priority.hint}>
          {priority.label}
        </Badge>
      </div>

      <div className="mt-3 space-y-1.5 text-[13px] text-ink-2">
        <p className="flex items-center gap-1.5">
          <RiMapPinLine
            size={14}
            aria-hidden
            className="shrink-0 text-ink-3"
          />
          <span
            className="truncate"
            title={company.city?.trim() || undefined}
          >
            {company.city?.trim() || "城市未填写"}
          </span>
        </p>
        {email ? (
          <div className="flex min-w-0 items-center gap-1.5">
            <RiMailLine
              size={14}
              aria-hidden
              className="shrink-0 text-ink-3"
            />
            <a
              href={`mailto:${email}`}
              className="min-w-0 flex-1 truncate transition-colors duration-150 hover:text-accent"
              title={email}
            >
              {email}
            </a>
            <IconButton
              icon={RiFileCopyLine}
              label={`复制 ${company.name} 的邮箱`}
              onClick={onCopyEmail}
              className="-my-1 shrink-0"
            />
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-ink-3">
            <RiMailLine size={14} aria-hidden className="shrink-0" />
            未填写招聘邮箱
          </p>
        )}
      </div>

      {description ? (
        <p
          className="mt-3 line-clamp-2 text-xs leading-relaxed text-ink-3"
          title={description}
        >
          {description}
        </p>
      ) : null}

      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={RiSparklingLine}
          onClick={onAnalyze}
          className="flex-1"
          data-testid="company-analyze"
        >
          AI 评估
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={RiSendPlaneLine}
          onClick={onUseForCampaign}
          className="flex-1"
        >
          用于发信
        </Button>
        <DropdownMenu
          aria-label={`${company.name} 的操作`}
          trigger={
            <IconButton
              icon={RiMore2Line}
              label="更多操作"
              variant="secondary"
            />
          }
          items={[
            {
              label: "AI 评估",
              icon: RiSparklingLine,
              onClick: onAnalyze,
            },
            {
              label: "编辑",
              icon: RiEditLine,
              onClick: onEdit,
            },
            {
              label: "删除",
              icon: RiDeleteBinLine,
              danger: true,
              onClick: onDelete,
            },
            {
              label: "用于发信活动",
              icon: RiSendPlaneLine,
              onClick: onUseForCampaign,
            },
          ]}
        />
      </div>
    </Card>
  );
}
