"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RiAlertLine,
  RiArrowLeftSLine,
  RiCalendarCheckLine,
  RiErrorWarningLine,
  RiFileList3Line,
  RiFileTextLine,
  RiInformationLine,
  RiMailLine,
  RiMailSendLine,
  RiPauseLine,
  RiRefreshLine,
  RiReplyLine,
  RiRestartLine,
  RiSendPlane2Line,
  RiTimeLine,
  RiTrophyLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  PageHeader,
  Progress,
  Skeleton,
  StatTile,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  Tabs,
} from "@/components/ui";
import { PaginationBar } from "@/components/emails/pagination-bar";
import { useToast } from "@/components/providers/toast-provider";
import {
  STRATEGY_BADGE_TONES,
  campaignProgress,
  campaignReplyPercent,
  errorMessage,
  formatPercentValue,
  normalizeRate,
  ratioPercent,
} from "@/components/campaigns/campaign-utils";
import { api } from "@/lib/api";
import {
  AB_MODE_LABELS,
  CAMPAIGN_STATUS_META,
  STATUS_META,
  formatDate,
  formatDateTime,
  strategyMeta,
} from "@/lib/format";
import type {
  Campaign,
  CampaignVariant,
  EmailRecordListItem,
  EmailSettings,
  EmailStatus,
  EmailTemplateSummary,
  Paginated,
  SignificanceResult,
} from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { cn } from "@/lib/cn";

const PAGE_SIZE = 20;

const RECORD_FILTERS = [
  "all",
  "queued",
  "sending",
  "sent",
  "replied",
  "interview",
  "failed",
  "generated",
] as const;

type RecordFilter = (typeof RECORD_FILTERS)[number];

type ActionBusy =
  | "prepare"
  | "start"
  | "pause"
  | "resume"
  | "retry"
  | "toggle"
  | null;

/** A/B cells below this sample size are shown but never crowned "best". */
const MIN_AB_SAMPLE = 10;

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {Array.from({ length: 7 }).map((_, index) => (
          <div
            key={index}
            className="rounded-[16px] border border-line bg-surface p-4 shadow-card"
          >
            <Skeleton className="h-3 w-12" />
            <Skeleton className="mt-3 h-7 w-10" />
          </div>
        ))}
      </div>
      <Skeleton className="h-24 w-full rounded-[16px]" />
      <Skeleton className="h-52 w-full rounded-[16px]" />
      <Skeleton className="h-64 w-full rounded-[16px]" />
    </div>
  );
}

export default function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const router = useRouter();
  const toast = useToast();
  const campaignId = Number(id);
  const validId = Number.isInteger(campaignId) && campaignId > 0;

  const [refreshKey, setRefreshKey] = React.useState(0);
  const [statusFilter, setStatusFilter] =
    React.useState<RecordFilter>("all");
  const [page, setPage] = React.useState(1);
  const [busy, setBusy] = React.useState<ActionBusy>(null);
  const [startConfirmOpen, setStartConfirmOpen] = React.useState(false);
  const [retryConfirmOpen, setRetryConfirmOpen] = React.useState(false);
  const [dryRunConfirmOpen, setDryRunConfirmOpen] = React.useState(false);
  const [previewRecord, setPreviewRecord] =
    React.useState<EmailRecordListItem | null>(null);

  const campaignAsync = useAsync<Campaign>(() => {
    if (!validId) return Promise.reject(new Error("活动 ID 无效"));
    return api.campaigns.get(campaignId);
  }, [campaignId, refreshKey, validId]);

  const recordsAsync = useAsync<Paginated<EmailRecordListItem>>(() => {
    if (!validId) return Promise.reject(new Error("活动 ID 无效"));
    return api.campaigns.records(campaignId, {
      page,
      page_size: PAGE_SIZE,
      ...(statusFilter === "all" ? {} : { status: statusFilter }),
    });
  }, [campaignId, statusFilter, page, refreshKey, validId]);

  const templatesAsync = useAsync<EmailTemplateSummary[]>(async () => {
    try {
      return await api.templates.list();
    } catch {
      return [];
    }
  }, []);

  const settingsAsync = useAsync<EmailSettings | null>(async () => {
    try {
      return await api.settings.email.get();
    } catch {
      return null;
    }
  }, []);

  const campaign = campaignAsync.data;
  const records = recordsAsync.data;
  const counts = campaign?.counts;
  const variants = React.useMemo(
    () => campaign?.variants ?? [],
    [campaign?.variants],
  );

  const refresh = React.useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  React.useEffect(() => {
    if (!records) return;
    const maxPage = Math.max(records.total_pages, 1);
    if (page > maxPage) setPage(maxPage);
  }, [page, records]);

  // Lightweight polling only while the worker is running; cleared on unmount.
  const { setData: setCampaignData } = campaignAsync;
  const { setData: setRecordsData } = recordsAsync;
  const campaignStatus = campaign?.status;
  React.useEffect(() => {
    if (campaignStatus !== "running") return;
    let cancelled = false;
    let inflight = false;

    const poll = async () => {
      if (inflight) return;
      inflight = true;
      try {
        const next = await api.campaigns.get(campaignId);
        if (cancelled) return;
        setCampaignData(next);
        const nextRecords = await api.campaigns.records(campaignId, {
          page,
          page_size: PAGE_SIZE,
          ...(statusFilter === "all" ? {} : { status: statusFilter }),
        });
        if (!cancelled) setRecordsData(nextRecords);
      } catch {
        // Polling failures stay silent; manual refresh remains available.
      } finally {
        inflight = false;
      }
    };

    const timer = window.setInterval(() => void poll(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    campaignStatus,
    campaignId,
    page,
    statusFilter,
    setCampaignData,
    setRecordsData,
  ]);

  const handlePrepare = async () => {
    if (!campaign) return;
    setBusy("prepare");
    try {
      const result = await api.campaigns.prepare(campaign.id);
      toast.success(
        "名单已准备",
        `生成 ${result.prepared} 封，跳过 ${result.skipped} 封，失败 ${result.failed} 封。`,
      );
      refresh();
    } catch (error) {
      toast.error("准备名单失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusy(null);
    }
  };

  const runStart = async (target: Campaign) => {
    setBusy("start");
    try {
      if (target.status === "draft") {
        const prepared = await api.campaigns.prepare(target.id);
        toast.info(
          "名单已准备",
          `生成 ${prepared.prepared} 封，跳过 ${prepared.skipped} 封。`,
        );
      }
      await api.campaigns.start(target.id);
      toast.success(
        target.dry_run ? "预览已完成" : "活动已开始发送",
        target.dry_run
          ? "邮件已生成，不会真实发送；可先查看记录，再新建或切换活动。"
          : `按每日 ${target.daily_limit} 封、间隔 ${target.interval_seconds} 秒发送。`,
      );
      setStartConfirmOpen(false);
      refresh();
    } catch (error) {
      toast.error("启动活动失败", errorMessage(error, "请稍后重试"));
      // Prepare may have succeeded before start failed; reload the campaign.
      refresh();
    } finally {
      setBusy(null);
    }
  };

  const handleStart = () => {
    if (!campaign) return;
    if (campaign.dry_run) {
      void runStart(campaign);
      return;
    }
    setStartConfirmOpen(true);
  };

  const handlePause = async () => {
    if (!campaign) return;
    setBusy("pause");
    try {
      await api.campaigns.pause(campaign.id);
      toast.success("活动已暂停", "可随时点击继续恢复发送。");
      refresh();
    } catch (error) {
      toast.error("暂停失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusy(null);
    }
  };

  const handleResume = async () => {
    if (!campaign) return;
    setBusy("resume");
    try {
      await api.campaigns.resume(campaign.id);
      toast.success("活动已继续", "后台会按限额与间隔继续发送。");
      refresh();
    } catch (error) {
      toast.error("继续失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusy(null);
    }
  };

  const handleRetryFailed = async () => {
    if (!campaign) return;
    setBusy("retry");
    try {
      await api.campaigns.retryFailed(campaign.id);
      toast.success(
        "失败记录已重新排队",
        "不会立即发送；确认后点击「继续」或「启动发送」才会开始。",
      );
      setRetryConfirmOpen(false);
      refresh();
    } catch (error) {
      toast.error("重试失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusy(null);
    }
  };

  const handleToggleDryRun = async (nextDryRun: boolean) => {
    if (!campaign) return;
    setBusy("toggle");
    try {
      await api.campaigns.update(campaign.id, {
        dry_run: nextDryRun,
      } as Partial<Campaign>);
      toast.success(
        nextDryRun ? "已切回 dry-run" : "已切换为真实发送模式",
        nextDryRun
          ? "启动后只会生成记录，不会真实发送。"
          : "已生成的邮件已进入队列；仍需点击「启动发送」才会真实发出。",
      );
      setDryRunConfirmOpen(false);
      refresh();
    } catch (error) {
      toast.error("切换失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusy(null);
    }
  };

  const templateNames = React.useMemo(() => {
    const map = new Map<number, string>();
    variants.forEach((variant) =>
      map.set(variant.template_id, variant.name),
    );
    (templatesAsync.data ?? []).forEach((template) => {
      if (!map.has(template.id)) map.set(template.id, template.name);
    });
    return map;
  }, [variants, templatesAsync.data]);

  const bestVariant = React.useMemo<CampaignVariant | null>(() => {
    let best: CampaignVariant | null = null;
    let bestPercent = -1;
    variants.forEach((variant) => {
      // n=1 at 100% is noise, not a winner. Require a minimum sample before
      // highlighting a variant as best.
      if (variant.sent < MIN_AB_SAMPLE) return;
      const percent = ratioPercent(
        variant.replied + variant.interview,
        variant.sent,
      );
      if (percent > bestPercent) {
        best = variant;
        bestPercent = percent;
      }
    });
    return bestPercent > 0 ? best : null;
  }, [variants]);

  const variantRows = React.useMemo(
    () =>
      variants.map((variant) => {
        const hasSample = variant.sent > 0;
        const replyRate = hasSample
          ? ratioPercent(
              variant.replied + variant.interview,
              variant.sent,
            )
          : normalizeRate(variant.reply_rate);
        const interviewRate = hasSample
          ? ratioPercent(variant.interview, variant.sent)
          : normalizeRate(variant.interview_rate);
        return {
          variant,
          replyRate,
          interviewRate,
          hasSample,
          lowSample: hasSample && variant.sent < MIN_AB_SAMPLE,
        };
      }),
    [variants],
  );

  const progress = campaign
    ? campaignProgress(counts, campaign.dry_run)
    : { done: 0, total: 0, percent: 0 };
  const replyPercent = campaignReplyPercent(counts);

  const countByFilter: Record<RecordFilter, number | undefined> = {
    all: counts?.total,
    queued: counts?.queued,
    sending: counts?.sending,
    sent: counts?.sent,
    replied: counts?.replied,
    interview: counts?.interview,
    failed: counts?.failed,
    generated: counts?.generated,
  };

  const filterItems = RECORD_FILTERS.map((value) => ({
    value,
    label:
      value === "all"
        ? "全部"
        : STATUS_META[value as EmailStatus].label,
    count: countByFilter[value],
  }));

  const statusMeta = campaign
    ? CAMPAIGN_STATUS_META[campaign.status]
    : null;

  const smtpConfigured = settingsAsync.data?.configured === true;
  const smtpKnown = settingsAsync.data !== null || !settingsAsync.loading;
  const canPrepare =
    campaign?.status === "draft" || campaign?.status === "prepared";
  // A real send must not start while SMTP is known to be missing.
  const canStart =
    canPrepare && (campaign?.dry_run === true || smtpConfigured);
  const canPause = campaign?.status === "running";
  const canResume = campaign?.status === "paused";
  const canRetry =
    (counts?.failed ?? 0) > 0 && campaign?.status !== "running";
  const canToggleDryRun = campaign?.status === "prepared";
  const effectiveInterval = campaign
    ? Math.max(
        campaign.interval_seconds,
        settingsAsync.data?.interval_seconds ?? 0,
      )
    : 0;
  const realStartBlockedReason =
    campaign && !campaign.dry_run && smtpKnown && !smtpConfigured
      ? "请先在「设置 → 发信配置」中配置 SMTP"
      : undefined;

  const progressTone =
    campaign?.status === "completed"
      ? "success"
      : campaign?.status === "failed"
        ? "danger"
        : campaign?.status === "paused"
          ? "warning"
          : "accent";

  const noRecords = (counts?.total ?? 0) === 0;

  return (
    <div data-testid="campaign-detail" className="space-y-6">
      {campaign ? (
        <>
          <PageHeader
            eyebrow="发信活动"
            title={
              <span className="inline-flex flex-wrap items-center gap-2.5">
                {campaign.name}
                {statusMeta ? (
                  <Badge tone={statusMeta.tone} dot>
                    {statusMeta.label}
                  </Badge>
                ) : null}
                {campaign.dry_run ? (
                  <Badge tone="warning">dry-run</Badge>
                ) : (
                  <Badge tone="info">真实发送</Badge>
                )}
              </span>
            }
            description={`创建于 ${formatDate(campaign.created_at)} · ${
              AB_MODE_LABELS[campaign.ab_mode] ?? campaign.ab_mode
            } · ${campaign.template_ids.length} 个模板 / ${
              campaign.company_ids.length
            } 家公司`}
            actions={
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RiArrowLeftSLine}
                  onClick={() => router.push("/campaigns")}
                >
                  返回列表
                </Button>
                {canPrepare ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={RiFileList3Line}
                    data-testid="campaign-prepare"
                    disabled={busy !== null}
                    loading={busy === "prepare"}
                    onClick={() => void handlePrepare()}
                  >
                    准备名单
                  </Button>
                ) : null}
                {canPrepare ? (
                  <Button
                    size="sm"
                    leadingIcon={RiSendPlane2Line}
                    data-testid="campaign-start"
                    disabled={!canStart || busy !== null}
                    loading={busy === "start"}
                    title={realStartBlockedReason}
                    onClick={handleStart}
                  >
                    {campaign.dry_run ? "完成预览" : "启动发送"}
                  </Button>
                ) : null}
                {canPause ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={RiPauseLine}
                    data-testid="campaign-pause"
                    disabled={busy !== null}
                    loading={busy === "pause"}
                    onClick={() => void handlePause()}
                  >
                    暂停
                  </Button>
                ) : null}
                {canResume ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={RiRestartLine}
                    data-testid="campaign-resume"
                    disabled={busy !== null}
                    loading={busy === "resume"}
                    onClick={() => void handleResume()}
                  >
                    继续
                  </Button>
                ) : null}
                {canRetry ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={RiRefreshLine}
                    data-testid="campaign-retry"
                    disabled={busy !== null}
                    loading={busy === "retry"}
                    onClick={() => setRetryConfirmOpen(true)}
                  >
                    重试失败
                  </Button>
                ) : null}
              </>
            }
          />

          {campaignAsync.error ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
              <span>活动刷新失败：{campaignAsync.error}</span>
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RiRefreshLine}
                onClick={() => void campaignAsync.reload()}
              >
                重试
              </Button>
            </div>
          ) : null}

          {campaign.last_error ? (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-danger-soft px-3.5 py-3 text-xs leading-relaxed text-danger">
              <RiAlertLine size={16} aria-hidden className="mt-0.5 shrink-0" />
              <p className="break-words">
                最近错误：{campaign.last_error}
              </p>
            </div>
          ) : null}

          {campaign.dry_run ? (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-warning-soft px-3.5 py-3 text-xs leading-relaxed text-warning">
              <RiInformationLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                <p>
                  当前为 <span className="font-semibold">dry-run</span>
                  模式：启动只会生成邮件记录，不会真实发送。
                  {canToggleDryRun
                    ? " 检查下方邮件内容后，可切换为真实发送；切换后仍需点击「启动发送」。"
                    : " 本活动已完成预览；如需真实发送，请新建活动并在创建时关闭 dry-run。"}
                </p>
                {canToggleDryRun ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="campaign-toggle-dry-run"
                    disabled={busy !== null || !smtpConfigured}
                    title={
                      smtpConfigured
                        ? undefined
                        : "请先在「设置 → 发信配置」中配置 SMTP"
                    }
                    loading={busy === "toggle"}
                    onClick={() => setDryRunConfirmOpen(true)}
                  >
                    切换为真实发送
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-info-soft px-3.5 py-3 text-xs leading-relaxed text-info">
              <RiInformationLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                <p>
                  真实发送会使用「设置 → 发信配置」中的 SMTP，按每日限额与间隔发送。
                  <Link
                    href="/settings"
                    className="ml-1 font-medium underline decoration-current/40 underline-offset-2 hover:decoration-current"
                  >
                    检查发信配置
                  </Link>
                  {settingsAsync.data && !settingsAsync.data.configured ? (
                    <span className="ml-1 font-medium text-danger">
                      当前 SMTP 尚未配置，启动会失败。
                    </span>
                  ) : null}
                </p>
                {canToggleDryRun ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy !== null}
                    loading={busy === "toggle"}
                    onClick={() => setDryRunConfirmOpen(true)}
                  >
                    切回 dry-run
                  </Button>
                ) : null}
              </div>
            </div>
          )}

          <Card>
            <div className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">
                    发送进度
                  </span>
                  {campaign.started_at ? (
                    <span className="text-xs text-ink-3">
                      启动于 {formatDateTime(campaign.started_at)}
                    </span>
                  ) : null}
                </div>
                <span className="text-xs tabular-nums text-ink-3">
                  {counts
                    ? `${progress.done} / ${progress.total}（${progress.percent}%）· 反馈率 ${formatPercentValue(replyPercent)}（回复+面试）`
                    : "尚未生成名单"}
                </span>
              </div>
              <Progress
                value={progress.percent}
                tone={progressTone}
                aria-label="活动发送进度"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="neutral">
                  A/B · {AB_MODE_LABELS[campaign.ab_mode] ?? campaign.ab_mode}
                </Badge>
                <Badge tone="neutral">
                  {campaign.template_ids.length} 个模板
                </Badge>
                <Badge tone="neutral">
                  {campaign.company_ids.length} 家公司
                </Badge>
                <Badge tone="neutral">
                  每日 {campaign.daily_limit} 封
                </Badge>
                <Badge
                  tone="neutral"
                  title="实际间隔取活动配置与全局设置的较大值"
                >
                  实际间隔 {effectiveInterval} 秒
                </Badge>
                {campaign.finished_at ? (
                  <Badge tone="neutral">
                    完成于 {formatDateTime(campaign.finished_at)}
                  </Badge>
                ) : null}
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            <StatTile
              label="总数"
              value={counts?.total ?? 0}
              hint="全部记录"
              icon={RiMailLine}
              tone="accent"
            />
            <StatTile
              label="排队中"
              value={counts?.queued ?? 0}
              hint="等待发送"
              icon={RiTimeLine}
              tone="sky"
            />
            <StatTile
              label="已发送"
              value={counts?.sent ?? 0}
              hint="已投递"
              icon={RiMailSendLine}
              tone="blue"
            />
            <StatTile
              label="已回复"
              value={counts?.replied ?? 0}
              hint="不含面试邀约"
              icon={RiReplyLine}
              tone="emerald"
            />
            <StatTile
              label="面试邀约"
              value={counts?.interview ?? 0}
              hint="收到面试邀请"
              icon={RiCalendarCheckLine}
              tone="orange"
            />
            <StatTile
              label="发送失败"
              value={counts?.failed ?? 0}
              hint="可在重试后恢复"
              icon={RiErrorWarningLine}
              tone="danger"
            />
            <StatTile
              label="已生成"
              value={counts?.generated ?? 0}
              hint="dry-run 生成"
              icon={RiFileTextLine}
              tone="purple"
            />
          </div>

          <Card data-testid="campaign-variant-table">
            <div className="flex flex-wrap items-start justify-between gap-2 p-5 pb-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-ink">
                  A/B 模板表现
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                  按实际发送记录聚合。反馈率 =（回复 + 面试）/ 已发送；
                  样本 ≥ {MIN_AB_SAMPLE} 且反馈率最高的版本才会标记为最佳。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <SignificanceButton
                  campaignId={campaign.id}
                  disabled={variants.length < 2}
                />
                <Badge tone="neutral">{variants.length} 个版本</Badge>
              </div>
            </div>
            {variants.length === 0 ? (
              <EmptyState
                icon={RiTrophyLine}
                title="还没有 A/B 数据"
                description="准备名单并开始生成或发送后，这里会按模板统计回复与面试表现。"
                className="py-8"
              />
            ) : (
              <div className="px-4 pb-5 sm:px-5">
                <div className="hidden sm:block">
                  <Table>
                    <THead>
                      <TR>
                        <TH>模板</TH>
                        <TH>策略</TH>
                        <TH className="text-right">发送</TH>
                        <TH className="text-right">回复</TH>
                        <TH className="text-right">面试</TH>
                        <TH className="text-right">反馈率</TH>
                        <TH className="text-right">面试率</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {variantRows.map(
                        ({
                          variant,
                          replyRate,
                          interviewRate,
                          hasSample,
                          lowSample,
                        }) => {
                          const isBest =
                            bestVariant?.template_id ===
                            variant.template_id;
                          return (
                            <TR
                              key={variant.template_id}
                              className={cn(isBest && "bg-success-soft")}
                            >
                              <TD className="max-w-[260px]">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span
                                    className="truncate font-medium text-ink"
                                    title={variant.name}
                                  >
                                    {variant.name}
                                  </span>
                                  {isBest ? (
                                    <Badge tone="success">最佳</Badge>
                                  ) : lowSample ? (
                                    <Badge
                                      tone="warning"
                                      title={`样本不足 ${MIN_AB_SAMPLE}，暂不判定最佳`}
                                    >
                                      样本不足
                                    </Badge>
                                  ) : null}
                                </div>
                              </TD>
                              <TD>
                                {variant.strategy_type ? (
                                  <Badge
                                    tone={
                                      STRATEGY_BADGE_TONES[
                                        variant.strategy_type
                                      ] ?? "neutral"
                                    }
                                  >
                                    策略 {variant.strategy_type}
                                  </Badge>
                                ) : (
                                  <span className="text-ink-3">未标注</span>
                                )}
                              </TD>
                              <TD className="text-right tabular-nums">
                                {variant.sent}
                              </TD>
                              <TD className="text-right tabular-nums">
                                {variant.replied}
                              </TD>
                              <TD className="text-right tabular-nums">
                                {variant.interview}
                              </TD>
                              <TD className="text-right font-medium tabular-nums text-ink">
                                {hasSample
                                  ? formatPercentValue(replyRate)
                                  : "暂无样本"}
                              </TD>
                              <TD className="text-right tabular-nums">
                                {hasSample
                                  ? formatPercentValue(interviewRate)
                                  : "—"}
                              </TD>
                            </TR>
                          );
                        },
                      )}
                    </TBody>
                  </Table>
                </div>

                {/* Mobile: stacked cards keep rates visible without x-scroll. */}
                <div className="space-y-2 sm:hidden">
                  {variantRows.map(
                    ({
                      variant,
                      replyRate,
                      interviewRate,
                      hasSample,
                      lowSample,
                    }) => {
                      const isBest =
                        bestVariant?.template_id === variant.template_id;
                      return (
                        <div
                          key={variant.template_id}
                          className={cn(
                            "rounded-[12px] border border-line px-3 py-3",
                            isBest && "border-success/30 bg-success-soft",
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
                              {variant.name}
                            </span>
                            {isBest ? (
                              <Badge tone="success">最佳</Badge>
                            ) : lowSample ? (
                              <Badge tone="warning">样本不足</Badge>
                            ) : null}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {variant.strategy_type ? (
                              <Badge
                                tone={
                                  STRATEGY_BADGE_TONES[
                                    variant.strategy_type
                                  ] ?? "neutral"
                                }
                              >
                                策略 {variant.strategy_type}
                              </Badge>
                            ) : (
                              <span className="text-xs text-ink-3">
                                未标注策略
                              </span>
                            )}
                          </div>
                          <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                            {[
                              ["发送", String(variant.sent)],
                              ["回复", String(variant.replied)],
                              ["面试", String(variant.interview)],
                              [
                                "反馈率",
                                hasSample
                                  ? formatPercentValue(replyRate)
                                  : "暂无",
                              ],
                            ].map(([label, value]) => (
                              <div
                                key={label}
                                className="rounded-[8px] bg-surface px-1 py-1.5"
                              >
                                <dt className="text-[10px] text-ink-3">
                                  {label}
                                </dt>
                                <dd className="mt-0.5 text-xs font-semibold tabular-nums text-ink">
                                  {value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                          {hasSample ? (
                            <p className="mt-2 text-[11px] text-ink-3">
                              面试率 {formatPercentValue(interviewRate)}
                            </p>
                          ) : null}
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            )}
          </Card>

          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  发送记录
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                  每封邮件的联系人、公司、主题与实际分配的模板；点击一行可查看收件人与完整正文。
                </p>
              </div>
              <Badge tone="neutral">
                {records?.total ?? counts?.total ?? 0} 条
              </Badge>
            </div>

            <Tabs
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value as RecordFilter);
                setPage(1);
              }}
              items={filterItems}
              aria-label="按记录状态筛选"
              className="flex-wrap"
            />

            {recordsAsync.error && records ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
                <span>记录刷新失败：{recordsAsync.error}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RiRefreshLine}
                  onClick={() => void recordsAsync.reload()}
                >
                  重试
                </Button>
              </div>
            ) : null}

            {recordsAsync.loading && !records ? (
              <Card aria-busy="true">
                <ul className="divide-y divide-line">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <li key={index} className="px-4 py-3.5 sm:px-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-36" />
                          <Skeleton className="h-3 w-56" />
                        </div>
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                      <Skeleton className="mt-2 h-3 w-44" />
                    </li>
                  ))}
                </ul>
              </Card>
            ) : recordsAsync.error && !records ? (
              <Card>
                <EmptyState
                  icon={RiErrorWarningLine}
                  title="发送记录加载失败"
                  description={recordsAsync.error}
                  action={
                    <Button
                      variant="outline"
                      leadingIcon={RiRefreshLine}
                      onClick={() => void recordsAsync.reload()}
                    >
                      重试
                    </Button>
                  }
                />
              </Card>
            ) : records && records.items.length === 0 ? (
              <Card>
                <EmptyState
                  icon={
                    statusFilter === "all" ? RiFileList3Line : RiTimeLine
                  }
                  title={
                    statusFilter !== "all"
                      ? "当前筛选下没有记录"
                      : noRecords
                        ? "还没有邮件名单"
                        : "还没有发送记录"
                  }
                  description={
                    statusFilter !== "all"
                      ? "换一个状态筛选，或查看全部记录。"
                      : noRecords
                        ? "点击「准备名单」为已选公司生成每人一封的邮件记录。"
                        : "名单已生成，等待 worker 开始处理。"
                  }
                  action={
                    statusFilter !== "all" ? (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setStatusFilter("all");
                          setPage(1);
                        }}
                      >
                        查看全部
                      </Button>
                    ) : noRecords && canPrepare ? (
                      <Button
                        variant="secondary"
                        leadingIcon={RiFileList3Line}
                        loading={busy === "prepare"}
                        disabled={busy !== null}
                        onClick={() => void handlePrepare()}
                      >
                        准备名单
                      </Button>
                    ) : undefined
                  }
                />
              </Card>
            ) : records ? (
              <>
                <Card>
                  <ul className="divide-y divide-line">
                    {records.items.map((record) => {
                      const status = STATUS_META[record.status];
                      const strategy = strategyMeta(
                        record.template_strategy,
                      );
                      const contactName =
                        record.contact_name?.trim() ||
                        `联系人 #${record.contact_id}`;
                      const templateName = record.template_id
                        ? templateNames.get(record.template_id) ??
                          `模板 #${record.template_id}`
                        : "未分配模板";

                      return (
                        <li
                          key={record.id}
                          data-testid="campaign-record-row"
                          className="px-4 py-3.5 transition-colors duration-150 first:rounded-t-[15px] last:rounded-b-[15px] hover:bg-surface-subtle sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(record)}
                            aria-label={`查看 ${contactName} 的邮件内容`}
                            className="block w-full rounded-[6px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                          >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="max-w-full truncate text-sm font-semibold text-ink">
                                  {contactName}
                                </p>
                                <p className="max-w-full truncate text-xs text-ink-3">
                                  {record.contact_company?.trim() ||
                                    "未填写公司"}
                                </p>
                              </div>
                              <Badge tone={status.tone} dot>
                                {status.label}
                              </Badge>
                            </div>

                            <p
                              className="max-w-full truncate text-[13px] text-ink-2"
                              title={record.subject}
                            >
                              {record.subject?.trim() || "（无主题）"}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone="neutral">{templateName}</Badge>
                              {strategy ? (
                                <Badge
                                  tone={
                                    STRATEGY_BADGE_TONES[strategy.code] ??
                                    strategy.tone
                                  }
                                  title={strategy.name}
                                >
                                  策略 {strategy.code}
                                </Badge>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                              <span className="inline-flex items-center gap-1.5">
                                <RiSendPlane2Line
                                  size={13}
                                  aria-hidden
                                  className="shrink-0"
                                />
                                {record.sent_at
                                  ? `发送 ${formatDateTime(record.sent_at)}`
                                  : `创建 ${formatDateTime(
                                      record.created_at,
                                    )}`}
                              </span>
                              {record.reply_received_at ? (
                                <span className="inline-flex items-center gap-1.5 text-success">
                                  <RiReplyLine
                                    size={13}
                                    aria-hidden
                                    className="shrink-0"
                                  />
                                  回复{" "}
                                  {formatDateTime(
                                    record.reply_received_at,
                                  )}
                                </span>
                              ) : null}
                            </div>

                            {record.send_error ? (
                              <p className="break-words rounded-[8px] bg-danger-soft px-2.5 py-1.5 text-xs leading-relaxed text-danger">
                                发送失败：{record.send_error}
                              </p>
                            ) : null}
                          </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Card>

                <PaginationBar
                  page={records.page}
                  totalPages={records.total_pages}
                  total={records.total}
                  loading={recordsAsync.loading}
                  unit="条记录"
                  onChange={setPage}
                />
              </>
            ) : null}
          </section>

          {startConfirmOpen ? (
            <ConfirmDialog
              open
              onClose={() => {
                if (busy !== "start") setStartConfirmOpen(false);
              }}
              onConfirm={() => void runStart(campaign)}
              title="确认开始真实发送？"
              description={`「${campaign.name}」将向 ${
                counts?.queued ?? campaign.company_ids.length
              } 位收件人真实发送（已发送/已回复记录不会重发），每日上限 ${
                campaign.daily_limit
              } 封、间隔 ${effectiveInterval} 秒（活动与全局设置取较大值）${
                campaign.status === "draft" ? "，启动前会先生成名单" : ""
              }。请确认 SMTP 已在设置中配置，并已查看收件人与正文。`}
              confirmLabel="确认启动"
              tone="primary"
              loading={busy === "start"}
            />
          ) : null}

          {retryConfirmOpen ? (
            <ConfirmDialog
              open
              onClose={() => {
                if (busy !== "retry") setRetryConfirmOpen(false);
              }}
              onConfirm={() => void handleRetryFailed()}
              title="重新排队失败邮件？"
              description={`当前有 ${counts?.failed ?? 0} 封失败记录。此操作只会把没有其他触达记录的联系人重新排队，不会立即发送；之后仍需点击「继续」或「启动发送」。`}
              confirmLabel="重新排队"
              tone="primary"
              loading={busy === "retry"}
            />
          ) : null}

          {dryRunConfirmOpen ? (
            <ConfirmDialog
              open
              onClose={() => {
                if (busy !== "toggle") setDryRunConfirmOpen(false);
              }}
              onConfirm={() =>
                void handleToggleDryRun(!campaign.dry_run)
              }
              title={
                campaign.dry_run
                  ? "切换为真实发送模式？"
                  : "切回 dry-run 模式？"
              }
              description={
                campaign.dry_run
                  ? `已生成的 ${
                      counts?.generated ?? counts?.total ?? 0
                    } 封邮件会进入发送队列，但仍需点击「启动发送」才会真实发出。请先逐封查看收件人与正文。`
                  : "已排队的邮件会退回「已生成」状态，启动后不会真实发送。可随时再切回真实发送。"
              }
              confirmLabel={
                campaign.dry_run ? "切换为真实发送" : "切回 dry-run"
              }
              tone="primary"
              loading={busy === "toggle"}
            />
          ) : null}

          {previewRecord ? (
            <Dialog
              open
              onClose={() => setPreviewRecord(null)}
              size="lg"
              title="邮件内容预览"
              description={`${previewRecord.contact_name ?? "联系人"} · ${
                previewRecord.contact_company ?? "未填写公司"
              }`}
              footer={
                <Button
                  variant="secondary"
                  onClick={() => setPreviewRecord(null)}
                >
                  关闭
                </Button>
              }
            >
              <div className="space-y-4">
                <dl className="grid gap-3 rounded-[12px] border border-line bg-surface px-3.5 py-3 text-xs sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-ink-3">收件人邮箱</dt>
                    <dd className="mt-0.5 break-all font-medium text-ink">
                      {previewRecord.contact_email || "（联系人邮箱缺失）"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-ink-3">状态</dt>
                    <dd className="mt-0.5">
                      <Badge
                        tone={
                          STATUS_META[previewRecord.status]?.tone ??
                          "neutral"
                        }
                        dot
                      >
                        {STATUS_META[previewRecord.status]?.label ??
                          previewRecord.status}
                      </Badge>
                    </dd>
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-ink-3">主题</dt>
                    <dd className="mt-0.5 break-words font-medium text-ink">
                      {previewRecord.subject?.trim() || "（无主题）"}
                    </dd>
                  </div>
                </dl>
                {previewRecord.send_error ? (
                  <p className="break-words rounded-[10px] border border-line bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger">
                    发送失败：{previewRecord.send_error}
                  </p>
                ) : null}
                <div>
                  <p className="text-xs text-ink-3">正文</p>
                  <pre className="mt-1.5 max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] border border-line bg-surface px-4 py-3 font-sans text-[13px] leading-relaxed text-ink-2">
                    {previewRecord.body?.trim() ||
                      "（此记录没有保存正文）"}
                  </pre>
                </div>
              </div>
            </Dialog>
          ) : null}
        </>
      ) : campaignAsync.error ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="活动加载失败"
            description={campaignAsync.error}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="outline"
                  leadingIcon={RiRefreshLine}
                  onClick={() => void campaignAsync.reload()}
                >
                  重试
                </Button>
                <Button
                  variant="secondary"
                  leadingIcon={RiArrowLeftSLine}
                  onClick={() => router.push("/campaigns")}
                >
                  返回列表
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <PageHeader
            title="活动详情"
            description="正在加载活动配置与发送记录…"
          />
          <DetailSkeleton />
        </>
      )}
    </div>
  );
}


function SignificanceButton({
  campaignId,
  disabled,
}: {
  campaignId: number;
  disabled: boolean;
}) {
  const toast = useToast();
  const [result, setResult] = React.useState<SignificanceResult | null>(null);
  const [loading, setLoading] = React.useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const data = await api.campaigns.significance(campaignId);
      setResult(data);
    } catch (err) {
      toast.error(
        "显著性检验失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="secondary"
        size="sm"
        loading={loading}
        disabled={disabled}
        onClick={() => void run()}
        data-testid="significance-run"
      >
        显著性检验
      </Button>
      {result ? (
        <div
          data-testid="significance-result"
          className="max-w-[420px] rounded-[12px] border border-line bg-surface-2 px-3 py-2 text-xs leading-relaxed text-ink-2"
        >
          <p className="font-medium text-ink">{result.message}</p>
          {result.z !== null && result.p_value !== null ? (
            <p className="mt-1 text-ink-3">
              z = {result.z} · p = {result.p_value} · α = {result.alpha} · 样本{" "}
              {result.total_sent} 封 / 回复 {result.total_replied} 封
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
