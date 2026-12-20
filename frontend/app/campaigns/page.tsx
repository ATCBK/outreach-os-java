"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  RiAddLine,
  RiChat3Line,
  RiErrorWarningLine,
  RiMailSendLine,
  RiPlayCircleLine,
  RiRefreshLine,
  RiSendPlane2Line,
} from "@remixicon/react";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Skeleton,
  StatStrip,
  StatTile,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { CampaignCreateDialog } from "@/components/campaigns/campaign-create-dialog";
import {
  campaignDelivered,
  campaignReplies,
  errorMessage,
} from "@/components/campaigns/campaign-utils";
import { api } from "@/lib/api";
import type { Campaign, CampaignCounts, EmailSettings } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

interface PendingAction {
  type: "start" | "delete";
  campaign: Campaign;
}

/** The list endpoint may omit counts; enrich pages that need progress. */
async function loadCampaignList(): Promise<Campaign[]> {
  const campaigns = await api.campaigns.list();
  const missing = campaigns.filter((campaign) => !campaign.counts).slice(0, 50);
  if (missing.length === 0) return campaigns;

  const results = await Promise.allSettled(
    missing.map((campaign) => api.campaigns.get(campaign.id)),
  );
  const countsById = new Map<number, CampaignCounts>();
  results.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value.counts) {
      countsById.set(missing[index].id, result.value.counts);
    }
  });
  if (countsById.size === 0) return campaigns;

  return campaigns.map((campaign) => {
    if (campaign.counts) return campaign;
    const counts = countsById.get(campaign.id);
    return counts ? { ...campaign, counts } : campaign;
  });
}

function StatsSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-4"
      aria-busy="true"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="space-y-2 bg-surface-2 px-4 py-3.5">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      ))}
    </div>
  );
}

function CampaignListSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index}>
          <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-48" />
          </div>
          <div className="flex gap-2 border-t border-line px-5 py-3">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function CampaignsPage() {
  const toast = useToast();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [pendingAction, setPendingAction] =
    React.useState<PendingAction | null>(null);
  const [busyId, setBusyId] = React.useState<number | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);

  const listAsync = useAsync<Campaign[]>(loadCampaignList, [refreshKey]);
  const settingsAsync = useAsync<EmailSettings | null>(async () => {
    try {
      return await api.settings.email.get();
    } catch {
      return null;
    }
  }, []);
  const smtpConfigured = settingsAsync.data?.configured === true;

  const refresh = React.useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  // 公司库「用于发信活动」会带 ?company=ID 过来，直接打开新建面板。
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("company");
    if (!raw) return;
    const companyId = Number(raw);
    if (Number.isInteger(companyId) && companyId > 0) {
      setCreateOpen(true);
    }
  }, []);

  const campaigns = React.useMemo(() => listAsync.data ?? [], [listAsync.data]);

  const stats = React.useMemo(() => {
    let sent = 0;
    let replies = 0;
    let running = 0;
    let hasCounts = false;
    campaigns.forEach((campaign) => {
      if (campaign.status === "running") running += 1;
      if (!campaign.counts) return;
      hasCounts = true;
      sent += campaignDelivered(campaign.counts);
      replies += campaignReplies(campaign.counts);
    });
    return {
      total: campaigns.length,
      running,
      sent,
      hasCounts,
      replyRate: sent > 0 ? Math.round((replies / sent) * 100) : 0,
    };
  }, [campaigns]);

  const runStart = async (campaign: Campaign) => {
    setBusyId(campaign.id);
    setActionLoading(true);
    try {
      if (campaign.status === "draft") {
        const prepared = await api.campaigns.prepare(campaign.id);
        toast.info(
          "名单已准备",
          `生成 ${prepared.prepared} 封，跳过 ${prepared.skipped} 封，失败 ${prepared.failed} 封。`,
        );
      }
      await api.campaigns.start(campaign.id);
      toast.success(
        campaign.dry_run ? "dry-run 活动已启动" : "活动已开始发送",
        campaign.dry_run
          ? "邮件已生成，不会真实发送。"
          : `按每日 ${campaign.daily_limit} 封、间隔 ${campaign.interval_seconds} 秒发送。`,
      );
      setPendingAction(null);
      refresh();
    } catch (error) {
      toast.error("启动活动失败", errorMessage(error, "请稍后重试"));
      // Prepare may have succeeded before start failed; show the new state.
      refresh();
    } finally {
      setBusyId(null);
      setActionLoading(false);
    }
  };

  const handleStart = (campaign: Campaign) => {
    if (campaign.dry_run) {
      void runStart(campaign);
      return;
    }
    setPendingAction({ type: "start", campaign });
  };

  const handlePause = async (campaign: Campaign) => {
    setBusyId(campaign.id);
    try {
      await api.campaigns.pause(campaign.id);
      toast.success("活动已暂停", "可随时点击继续恢复发送。");
      refresh();
    } catch (error) {
      toast.error("暂停失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusyId(null);
    }
  };

  const handleResume = async (campaign: Campaign) => {
    setBusyId(campaign.id);
    try {
      await api.campaigns.resume(campaign.id);
      toast.success("活动已继续", "后台会按限额与间隔继续发送。");
      refresh();
    } catch (error) {
      toast.error("继续失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (campaign: Campaign) => {
    setBusyId(campaign.id);
    setActionLoading(true);
    try {
      await api.campaigns.remove(campaign.id);
      toast.success("活动已删除");
      setPendingAction(null);
      refresh();
    } catch (error) {
      toast.error("删除失败", errorMessage(error, "请稍后重试"));
    } finally {
      setBusyId(null);
      setActionLoading(false);
    }
  };

  const handleCreated = () => {
    setCreateOpen(false);
    refresh();
  };

  const pendingCampaign = pendingAction?.campaign;

  return (
    <div data-testid="campaigns-page" className="space-y-6">
      <PageHeader
        title="发信活动"
        description="从公司库选线索，用 A/B 模板生成，按限额真实发送。"
        actions={
          <Button
            data-testid="new-campaign"
            leadingIcon={RiAddLine}
            onClick={() => setCreateOpen(true)}
          >
            新建活动
          </Button>
        }
      />

      {listAsync.loading && !listAsync.data ? (
        <StatsSkeleton />
      ) : (
        <StatStrip>
          <StatTile
            label="活动数"
            value={stats.total}
            hint="含草稿与已完成"
            icon={RiSendPlane2Line}
            tone="neutral"
          />
          <StatTile
            label="运行中"
            value={stats.running}
            hint="正在按限额发送"
            icon={RiPlayCircleLine}
            tone="success"
          />
          <StatTile
            label="已投递"
            value={stats.hasCounts ? stats.sent : "—"}
            hint="含回复与面试记录"
            icon={RiMailSendLine}
            tone="neutral"
          />
          <StatTile
            label="反馈率"
            value={stats.hasCounts ? `${stats.replyRate}%` : "—"}
            hint="（回复 + 面试）/ 已投递"
            icon={RiChat3Line}
            tone="accent"
          />
        </StatStrip>
      )}

      {listAsync.error && listAsync.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
          <span>活动刷新失败：{listAsync.error}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void listAsync.reload()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {listAsync.loading && !listAsync.data ? (
        <CampaignListSkeleton />
      ) : listAsync.error && !listAsync.data ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="发信活动加载失败"
            description={listAsync.error}
            action={
              <Button
                variant="outline"
                leadingIcon={RiRefreshLine}
                onClick={() => void listAsync.reload()}
              >
                重试
              </Button>
            }
          />
        </Card>
      ) : campaigns.length === 0 ? (
        <Card>
          <EmptyState
            icon={RiSendPlane2Line}
            title="还没有发信活动"
            description="从公司库挑选有邮箱的线索，选择模板和 A/B 模式，先 dry-run 验证，再真实发送。"
            action={
              <Button
                data-testid="new-campaign-empty"
                variant="secondary"
                leadingIcon={RiAddLine}
                onClick={() => setCreateOpen(true)}
              >
                新建活动
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {campaigns.map((campaign) => (
            <CampaignCard
              key={campaign.id}
              campaign={campaign}
              busy={busyId === campaign.id}
              smtpConfigured={smtpConfigured}
              globalIntervalSeconds={settingsAsync.data?.interval_seconds ?? 0}
              onOpen={(item) => router.push(`/campaigns/${item.id}`)}
              onStart={handleStart}
              onPause={(item) => void handlePause(item)}
              onResume={(item) => void handleResume(item)}
              onDelete={(item) =>
                setPendingAction({ type: "delete", campaign: item })
              }
            />
          ))}
        </div>
      )}

      {createOpen ? (
        <CampaignCreateDialog
          open
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {pendingAction && pendingCampaign ? (
        <ConfirmDialog
          open
          onClose={() => {
            if (!actionLoading) setPendingAction(null);
          }}
          onConfirm={() => {
            if (pendingAction.type === "delete") {
              void handleDelete(pendingCampaign);
            } else {
              void runStart(pendingCampaign);
            }
          }}
          title={
            pendingAction.type === "delete"
              ? "删除这个发信活动？"
              : "确认真实发送？"
          }
          description={
            pendingAction.type === "delete"
              ? `将删除活动「${pendingCampaign.name}」及其名单编排，此操作不可撤销。`
              : `「${pendingCampaign.name}」将向 ${
                  pendingCampaign.counts?.queued ??
                  pendingCampaign.company_ids.length
                } 位收件人真实发送，每日上限 ${
                  pendingCampaign.daily_limit
                } 封、间隔 ${Math.max(
                  pendingCampaign.interval_seconds,
                  settingsAsync.data?.interval_seconds ?? 0,
                )} 秒${
                  pendingCampaign.status === "draft"
                    ? "，启动前会先生成名单"
                    : ""
                }。请确认已在设置中配置 SMTP，并已查看收件人与正文。`
          }
          confirmLabel={pendingAction.type === "delete" ? "删除" : "确认启动"}
          tone={pendingAction.type === "delete" ? "danger" : "primary"}
          loading={actionLoading}
        />
      ) : null}
    </div>
  );
}
