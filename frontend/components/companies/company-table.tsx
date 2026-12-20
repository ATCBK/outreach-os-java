"use client";

import {
  RiDeleteBinLine,
  RiEditLine,
  RiFileCopyLine,
  RiMore2Line,
  RiSendPlaneLine,
  RiSparklingLine,
} from "@remixicon/react";
import { cn } from "@/lib/cn";
import {
  Avatar,
  DropdownMenu,
  IconButton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import type { Company } from "@/lib/types";
import {
  priorityMeta,
  websiteHref,
  websiteLabel,
} from "@/components/companies/company-utils";

export interface CompanyTableProps {
  companies: Company[];
  onAnalyze: (company: Company) => void;
  onEdit: (company: Company) => void;
  onDelete: (company: Company) => void;
  onUseForCampaign: (company: Company) => void;
  onCopyEmail: (company: Company) => void;
}

export function CompanyTable({
  companies,
  onAnalyze,
  onEdit,
  onDelete,
  onUseForCampaign,
  onCopyEmail,
}: CompanyTableProps) {
  return (
    <Table className="min-w-[880px] [&_td]:py-2.5">
      <THead className="bg-surface-2">
        <TR>
          <TH>公司</TH>
          <TH>官网</TH>
          <TH>招聘邮箱</TH>
          <TH className="w-[88px]">优先级</TH>
          <TH>业务描述</TH>
          <TH className="w-[132px] text-right">操作</TH>
        </TR>
      </THead>
      <TBody>
        {companies.map((company) => {
          const priority = priorityMeta(company.priority);
          const href = websiteHref(company.website);
          const label = websiteLabel(company.website);
          const email = company.email?.trim();
          return (
            <TR key={company.id} data-testid="company-row">
              <TD className="max-w-[260px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={company.name} size="sm" />
                  <div className="min-w-0">
                    <p
                      className="truncate text-[13px] font-medium text-ink"
                      title={company.name}
                    >
                      {company.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-3">
                      {company.city?.trim() || "未填写城市"}
                    </p>
                  </div>
                </div>
              </TD>
              <TD className="max-w-[200px]">
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-[13px] text-ink-2 transition-colors duration-150 hover:text-accent"
                    title={company.website ?? label}
                  >
                    {label}
                  </a>
                ) : (
                  <span className="text-ink-4">—</span>
                )}
              </TD>
              <TD className="max-w-[230px]">
                {email ? (
                  <div className="group/email flex min-w-0 items-center gap-1">
                    <a
                      href={`mailto:${email}`}
                      className="block min-w-0 flex-1 truncate text-[13px] transition-colors duration-150 hover:text-accent"
                      title={email}
                    >
                      {email}
                    </a>
                    <IconButton
                      icon={RiFileCopyLine}
                      label={`复制 ${company.name} 的邮箱`}
                      onClick={() => onCopyEmail(company)}
                      className="shrink-0 opacity-0 transition-opacity duration-150 group-hover/email:opacity-100 focus-visible:opacity-100"
                    />
                  </div>
                ) : (
                  <span className="text-ink-4">—</span>
                )}
              </TD>
              <TD>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-[13px]",
                    priority.tone === "danger"
                      ? "text-danger"
                      : priority.tone === "warning"
                        ? "text-warning"
                        : "text-ink-2",
                  )}
                  title={priority.hint}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      priority.tone === "danger"
                        ? "bg-danger"
                        : priority.tone === "warning"
                          ? "bg-warning"
                          : priority.tone === "success"
                            ? "bg-success"
                            : "bg-ink-4",
                    )}
                  />
                  {priority.label}
                </span>
              </TD>
              <TD className="max-w-[240px]">
                <span
                  className="block truncate text-[13px] text-ink-2"
                  title={company.description?.trim() || undefined}
                >
                  {company.description?.trim() || "—"}
                </span>
              </TD>
              <TD className="text-right">
                <div className="flex items-center justify-end gap-0.5">
                  <IconButton
                    icon={RiSparklingLine}
                    label={`AI 评估 ${company.name}`}
                    onClick={() => onAnalyze(company)}
                    data-testid="company-analyze"
                  />
                  <IconButton
                    icon={RiSendPlaneLine}
                    label={`用 ${company.name} 创建发信活动`}
                    onClick={() => onUseForCampaign(company)}
                    data-testid="company-use-campaign"
                  />
                  <DropdownMenu
                    aria-label={`${company.name} 的操作`}
                    trigger={<IconButton icon={RiMore2Line} label="更多操作" />}
                    items={[
                      {
                        label: "AI 评估",
                        icon: RiSparklingLine,
                        onClick: () => onAnalyze(company),
                      },
                      {
                        label: "编辑",
                        icon: RiEditLine,
                        onClick: () => onEdit(company),
                      },
                      {
                        label: "删除",
                        icon: RiDeleteBinLine,
                        danger: true,
                        onClick: () => onDelete(company),
                      },
                      {
                        label: "用于发信活动",
                        icon: RiSendPlaneLine,
                        onClick: () => onUseForCampaign(company),
                      },
                    ]}
                  />
                </div>
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
