"use client";

import * as React from "react";
import {
  RiDeleteBinLine,
  RiEyeLine,
  RiPauseLine,
  RiPlayLine,
  RiRestartLine,
} from "@remixicon/react";
import { Badge, Button, Card, IconButton, Progress } from "@/components/ui";
import { AB_MODE_LABELS, CAMPAIGN_STATUS_META, formatDate } from "@/lib/format";
import type { Campaign } from "@/lib/types";
import { cn } from "@/lib/cn";
import { campaignDelivered, campaignProgress } from "./campaign-utils";

interface CampaignCardProps {
  campaign: Campaign;
  busy?: boolean;
  smtpConfigured?: boolean;
  globalIntervalSeconds?: number;
  onOpen: (campaign: Campaign) => void;
  onStart: (campaign: Campaign) => void;
  onPause: (campaign: Campaign) => void;
  onResume: (campaign: Campaign) => void;
  onDelete: (campaign: Campaign) => void;
}

export function CampaignCard({
  campaign,
  busy = false,
  smtpConfigured = false,
  globalIntervalSeconds = 0,
  onOpen,
  onStart,
  onPause,
  onResume,
  onDelete,
}: CampaignCardProps) {
  const status = CAMPAIGN_STATUS_META[campaign.status];
  const counts = campaign.counts;
  const progress = campaignProgress(counts, campaign.dry_run);
  const label = campaign.dry_run ? "已生成" : "已发送";
  const replies = counts?.replied ?? 0;
  const progressTone =
    campaign.status === "completed"
      ? "success"
      : campaign.status === "failed"
        ? "danger"
        : campaign.status === "paused"
          ? "warning"
          : "accent";

  const canPrepare =
    campaign.status === "draft" || campaign.status === "prepared";
  const canStart = canPrepare && (campaign.dry_run || smtpConfigured);
  const canPause = campaign.status === "running";
  const canResume = campaign.status === "paused";
  const canDelete = campaign.status !== "running" && !busy;

  return (
    <Card
      data-testid="campaign-card"
      className="flex h-full flex-col overflow-hidden"
    >
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpen(campaign)}
              title={campaign.name}
              className="max-w-full truncate rounded-[6px] text-left text-[15px] font-semibold text-ink transition-colors duration-150 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {campaign.name}
            </button>
            <p className="mt-0.5 text-xs text-ink-3">
              创建于 {formatDate(campaign.created_at)}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
            {campaign.dry_run ? (
              <Badge tone="warning">dry-run</Badge>
            ) : (
              <Badge tone="info">真实发送</Badge>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-3">
              {campaign.dry_run ? "生成进度" : "发送进度"}
            </span>
            <span className="tabular-nums text-ink-2">
              {counts
                ? `${progress.done} / ${progress.total} ${label}（${progress.percent}%）`
                : "尚未准备名单"}
            </span>
          </div>
          <Progress
            value={progress.percent}
            tone={progressTone}
            aria-label={`${campaign.name} 发送进度`}
          />
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
          <span>
            A/B · {AB_MODE_LABELS[campaign.ab_mode] ?? campaign.ab_mode}
          </span>
          <span aria-hidden className="text-line-strong">
            ·
          </span>
          <span>{campaign.template_ids.length} 个模板</span>
          <span aria-hidden className="text-line-strong">
            ·
          </span>
          <span>{campaign.company_ids.length} 家公司</span>
          <span aria-hidden className="text-line-strong">
            ·
          </span>
          <span>每日 {campaign.daily_limit} 封</span>
          <span aria-hidden className="text-line-strong">
            ·
          </span>
          <span>
            间隔 {Math.max(campaign.interval_seconds, globalIntervalSeconds)} 秒
          </span>
        </p>

        {counts ? (
          <p className="text-xs leading-relaxed text-ink-3">
            已回复{" "}
            <span className="font-medium tabular-nums text-ink-2">
              {replies}
            </span>
            <span className="px-1.5 text-line-strong">·</span>
            面试{" "}
            <span className="font-medium tabular-nums text-ink-2">
              {counts.interview}
            </span>
            <span className="px-1.5 text-line-strong">·</span>
            失败{" "}
            <span
              className={cn(
                "font-medium tabular-nums",
                counts.failed > 0 ? "text-danger" : "text-ink-2",
              )}
            >
              {counts.failed}
            </span>
            <span className="px-1.5 text-line-strong">·</span>共{" "}
            <span className="font-medium tabular-nums text-ink-2">
              {campaignDelivered(counts)}
            </span>{" "}
            封已投递
          </p>
        ) : null}

        {campaign.last_error ? (
          <p className="break-words rounded-[8px] border border-line bg-danger-soft px-2.5 py-2 text-xs leading-relaxed text-danger">
            最近错误：{campaign.last_error}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={RiEyeLine}
          onClick={() => onOpen(campaign)}
          disabled={busy}
        >
          查看
        </Button>

        {canPrepare ? (
          <Button
            size="sm"
            leadingIcon={RiPlayLine}
            loading={busy}
            disabled={busy || !canStart}
            title={
              canStart ? undefined : "请先在「设置 → 发信配置」中配置 SMTP"
            }
            onClick={() => onStart(campaign)}
          >
            {campaign.dry_run ? "预览" : "启动"}
          </Button>
        ) : null}

        {canPause ? (
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RiPauseLine}
            loading={busy}
            disabled={busy}
            onClick={() => onPause(campaign)}
          >
            暂停
          </Button>
        ) : null}

        {canResume ? (
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RiRestartLine}
            loading={busy}
            disabled={busy}
            onClick={() => onResume(campaign)}
          >
            继续
          </Button>
        ) : null}

        <div className="ml-auto">
          <IconButton
            icon={RiDeleteBinLine}
            label="删除活动"
            title={
              campaign.status === "running"
                ? "运行中的活动请先暂停再删除"
                : "删除活动"
            }
            variant="danger"
            size="sm"
            disabled={!canDelete}
            onClick={() => onDelete(campaign)}
          />
        </div>
      </div>
    </Card>
  );
}
