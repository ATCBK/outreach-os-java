"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  RiAlertLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiCalendarCheckLine,
  RiChat3Line,
  RiCloseLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiMailOpenLine,
  RiMailSendLine,
  RiMore2Line,
  RiRefreshLine,
  RiReplyLine,
  RiSendPlaneLine,
  RiTimeLine,
} from "@remixicon/react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DropdownMenu,
  EmptyState,
  IconButton,
  PageHeader,
  Skeleton,
  Spinner,
  StatStrip,
  StatTile,
  Switch,
  Tabs,
} from "@/components/ui";
import type { BadgeTone, DropdownMenuItem } from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { EmailRecordDialog } from "@/components/emails/email-record-dialog";
import { PaginationBar } from "@/components/emails/pagination-bar";
import { FollowUpDialog } from "@/components/tracking/follow-up-dialog";
import { api } from "@/lib/api";
import {
  STATUS_META,
  formatDateTime,
  daysSince,
  strategyMeta,
} from "@/lib/format";
import type { EmailRecordListItem, EmailStatus, Paginated } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

type TrackingFilter =
  "all" | "sent" | "replied" | "interview" | "draft" | "other";

const PAGE_SIZE = 20;
const FOLLOW_UP_DAYS = 5;
const OTHER_STATUSES: EmailStatus[] = [
  "generated",
  "queued",
  "sending",
  "bounced",
  "rejected",
  "failed",
];

/**
 * Primary filters stay visible; the long tail lives behind a "更多" menu so the
 * tab strip doesn't wrap into a ragged second row on narrow screens.
 */
const PRIMARY_FILTERS: Array<{ value: TrackingFilter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "sent", label: "已发送" },
  { value: "replied", label: "已回复" },
];

const SECONDARY_FILTERS: Array<{ value: TrackingFilter; label: string }> = [
  { value: "interview", label: "面试邀约" },
  { value: "draft", label: "草稿" },
  { value: "other", label: "其他" },
];

const filterTabs = [...PRIMARY_FILTERS, ...SECONDARY_FILTERS];

/** Pastel chip tones aligned with STRATEGY_META colors (A–F). */
const STRATEGY_BADGE_TONES: Record<string, BadgeTone> = {
  A: "teal",
  B: "lime",
  C: "pink",
  D: "sky",
  E: "purple",
  F: "accent",
};

function isFollowUpDue(item: EmailRecordListItem) {
  if (item.followed_up_at) return false;
  if (item.follow_up_due) return true;
  if (item.status !== "sent") return false;
  const days = daysSince(item.sent_at);
  return days !== null && days >= FOLLOW_UP_DAYS;
}

function waitingDays(item: EmailRecordListItem) {
  return Math.max(0, daysSince(item.sent_at) ?? 0);
}

function paginateLocally<T>(
  items: T[],
  page: number,
  pageSize: number,
): Paginated<T> {
  const total = items.length;
  const totalPages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    page_size: pageSize,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
  };
}

async function fetchAllRecords(status?: EmailStatus) {
  const items: EmailRecordListItem[] = [];
  let page = 1;

  // Local-first data set: fetch up to 10 pages so follow-up filters are not
  // limited to the first server page.
  while (page <= 10) {
    const result = await api.emails.records({
      page,
      page_size: 100,
      ...(status ? { status } : {}),
    });
    items.push(...result.items);
    if (!result.has_next) break;
    page += 1;
  }

  return items;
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

function TrackingListSkeleton() {
  return (
    <Card aria-busy="true">
      <ul className="divide-y divide-line">
        {Array.from({ length: 6 }).map((_, index) => (
          <li key={index} className="px-4 py-3.5 sm:px-5">
            <div className="flex items-start gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-8 w-8 rounded-[9px]" />
                </div>
                <Skeleton className="h-3 w-3/5" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function TrackingPage() {
  const toast = useToast();
  const router = useRouter();

  const [filter, setFilter] = React.useState<TrackingFilter>("all");
  const [page, setPage] = React.useState(1);
  const [onlyFollowups, setOnlyFollowups] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [viewTarget, setViewTarget] =
    React.useState<EmailRecordListItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<EmailRecordListItem | null>(null);
  const [followUpTarget, setFollowUpTarget] =
    React.useState<EmailRecordListItem | null>(null);
  const [rowBusyId, setRowBusyId] = React.useState<number | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const refreshAll = React.useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  const statsAsync = useAsync(() => api.emails.stats(), [refreshKey]);

  const sentAsync = useAsync<EmailRecordListItem[]>(
    () => fetchAllRecords("sent"),
    [refreshKey],
  );

  const recordsAsync = useAsync<Paginated<EmailRecordListItem>>(async () => {
    if (filter === "other") {
      const allRecords = await fetchAllRecords();
      const otherRecords = allRecords.filter((record) =>
        OTHER_STATUSES.includes(record.status),
      );
      return paginateLocally(otherRecords, page, PAGE_SIZE);
    }

    return api.emails.records({
      page,
      page_size: PAGE_SIZE,
      ...(filter === "all" ? {} : { status: filter }),
    });
  }, [filter, page, refreshKey]);

  const followupItems = React.useMemo(() => {
    return [...(sentAsync.data ?? [])]
      .filter(isFollowUpDue)
      .sort((a, b) => waitingDays(b) - waitingDays(a));
  }, [sentAsync.data]);

  const followupPage = React.useMemo(
    () => paginateLocally(followupItems, page, PAGE_SIZE),
    [followupItems, page],
  );

  const viewData = onlyFollowups
    ? sentAsync.data
      ? followupPage
      : null
    : recordsAsync.data;
  const viewLoading = onlyFollowups ? sentAsync.loading : recordsAsync.loading;
  const viewError = onlyFollowups ? sentAsync.error : recordsAsync.error;
  const retryView = onlyFollowups ? sentAsync.reload : recordsAsync.reload;

  const byStatus = statsAsync.data?.by_status ?? {};
  const sentCount = byStatus.sent ?? 0;
  const repliedCount = byStatus.replied ?? 0;
  const sentEver = statsAsync.data?.sent_ever ?? sentCount + repliedCount;
  const repliedEver = statsAsync.data?.replied_ever ?? repliedCount;
  const replyRate =
    statsAsync.data?.reply_rate ??
    (sentEver > 0 ? Math.round((repliedEver / sentEver) * 100) : 0);

  const filterTabItems: Array<{
    value: TrackingFilter;
    label: string;
    count?: number;
  }> = React.useMemo(() => {
    const stats = statsAsync.data;
    if (!stats) return filterTabs;
    const counts: Record<TrackingFilter, number> = {
      all: stats.total,
      sent: stats.by_status.sent ?? 0,
      replied: stats.by_status.replied ?? 0,
      interview: stats.by_status.interview ?? 0,
      draft: stats.by_status.draft ?? 0,
      other: OTHER_STATUSES.reduce(
        (sum, status) => sum + (stats.by_status[status] ?? 0),
        0,
      ),
    };
    return filterTabs.map((tab) => ({
      ...tab,
      count: counts[tab.value],
    }));
  }, [statsAsync.data]);

  const primaryTabItems = filterTabItems.slice(0, PRIMARY_FILTERS.length);
  const secondaryTabItems = filterTabItems.slice(PRIMARY_FILTERS.length);
  const activeSecondary = secondaryTabItems.find(
    (tab) => tab.value === filter,
  );
  const moreFilterItems: DropdownMenuItem[] = secondaryTabItems.map((tab) => ({
    label:
      typeof tab.count === "number" ? `${tab.label} · ${tab.count}` : tab.label,
    onClick: () => handleFilterChange(tab.value),
  }));

  React.useEffect(() => {
    if (!viewData) return;
    const maxPage = Math.max(viewData.total_pages, 1);
    if (page > maxPage) setPage(maxPage);
  }, [page, viewData]);

  const handleFilterChange = (value: string) => {
    const nextFilter = value as TrackingFilter;
    setFilter(nextFilter);
    setPage(1);
    if (onlyFollowups && nextFilter !== "sent") {
      setOnlyFollowups(false);
    }
  };

  const handleFollowupToggle = (checked: boolean) => {
    setOnlyFollowups(checked);
    setPage(1);
    if (checked) setFilter("sent");
  };

  const handleFollowupContainerClick = (
    event: React.MouseEvent<HTMLDivElement>,
  ) => {
    const switchButton = event.currentTarget.querySelector('[role="switch"]');
    if (
      switchButton &&
      event.target instanceof Node &&
      switchButton.contains(event.target)
    ) {
      return;
    }
    event.preventDefault();
    handleFollowupToggle(!onlyFollowups);
  };

  const handleMarkSent = async (record: EmailRecordListItem) => {
    setRowBusyId(record.id);
    try {
      await api.emails.markSent(record.id);
      toast.success("已标记为已发送");
      refreshAll();
    } catch (err) {
      toast.error(
        "标记已发送失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setRowBusyId(null);
    }
  };

  const handleMarkReplied = async (record: EmailRecordListItem) => {
    setRowBusyId(record.id);
    try {
      await api.emails.updateRecord(record.id, {
        status: "replied",
        reply_received_at: new Date().toISOString(),
      });
      toast.success("已标记为已回复");
      refreshAll();
    } catch (err) {
      toast.error(
        "标记已回复失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setRowBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const wasLastOnPage = (viewData?.items.length ?? 0) <= 1;
    setDeleting(true);
    try {
      await api.emails.deleteRecord(deleteTarget.id);
      toast.success("邮件记录已删除");
      setDeleteTarget(null);
      if (wasLastOnPage && page > 1) {
        setPage(page - 1);
      }
      refreshAll();
    } catch (err) {
      toast.error(
        "删除失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setDeleting(false);
    }
  };

  const buildMenuItems = (record: EmailRecordListItem) => {
    const items: DropdownMenuItem[] = [
      {
        label: "查看正文",
        icon: RiEyeLine,
        onClick: () => setViewTarget(record),
      },
    ];

    if (
      record.status !== "sent" &&
      record.status !== "replied" &&
      record.status !== "interview"
    ) {
      items.push({
        label: "标记已发送",
        icon: RiSendPlaneLine,
        onClick: () => void handleMarkSent(record),
      });
    }

    if (
      record.status === "sent" &&
      (isFollowUpDue(record) || record.followed_up_at)
    ) {
      items.push({
        label: record.followed_up_at ? "查看跟进记录" : "写跟进邮件",
        icon: RiMailOpenLine,
        onClick: () => setFollowUpTarget(record),
      });
    }

    items.push({
      label: "标记已回复",
      icon: RiReplyLine,
      disabled: record.status !== "sent",
      onClick: () => void handleMarkReplied(record),
    });

    items.push({
      label: "删除",
      icon: RiDeleteBinLine,
      danger: true,
      onClick: () => setDeleteTarget(record),
    });

    return items;
  };

  const noRecordsAtAll = statsAsync.data
    ? statsAsync.data.total === 0
    : filter === "all" && recordsAsync.data?.total === 0;

  return (
    <div data-testid="tracking-page" className="space-y-6">
      <PageHeader title="跟进" description="已发送之后，才是真正的开始" />

      {statsAsync.loading && !statsAsync.data ? (
        <StatsSkeleton />
      ) : statsAsync.error && !statsAsync.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line bg-danger-soft px-4 py-3 text-xs leading-relaxed text-danger">
          <span>统计加载失败：{statsAsync.error}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void statsAsync.reload()}
          >
            重试
          </Button>
        </div>
      ) : (
        <StatStrip>
          <StatTile
            label="已发送"
            value={sentEver}
            hint="含已回复的邮件"
            icon={RiMailSendLine}
            tone="neutral"
          />
          <StatTile
            label="已回复"
            value={repliedEver}
            hint="收到对方回复"
            icon={RiReplyLine}
            tone="success"
          />
          <StatTile
            label="回复率"
            value={`${replyRate}%`}
            hint="已回复 / 已发送（含已回复）"
            icon={RiChat3Line}
            tone="accent"
          />
          <StatTile
            label="待跟进"
            value={sentAsync.data ? followupItems.length : "—"}
            hint="发送满 5 天且未回复"
            icon={RiTimeLine}
            tone="warning"
          />
        </StatStrip>
      )}

      {statsAsync.error && statsAsync.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
          <span>统计刷新失败：{statsAsync.error}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void statsAsync.reload()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {sentAsync.error && !sentAsync.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
          <span>待跟进数据加载失败：{sentAsync.error}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void sentAsync.reload()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {sentAsync.error && sentAsync.data && !onlyFollowups ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
          <span>待跟进数据刷新失败：{sentAsync.error}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void sentAsync.reload()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {followupItems.length > 0 ? (
        <div className="rounded-[14px] border border-warning/25 bg-warning-soft/60 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <RiAlertLine
              size={16}
              aria-hidden
              className="shrink-0 text-warning"
            />
            <p className="min-w-0 text-[13px] font-medium text-ink">
              有 {followupItems.length} 封邮件可以跟进了
            </p>
            <span className="hidden text-xs text-ink-3 sm:inline">
              发送已满 5 天仍未回复，先重读原文再决定是否继续联系。
            </span>
          </div>
          <ul className="mt-2.5 divide-y divide-warning/15 border-t border-warning/15">
            {followupItems.slice(0, 3).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setViewTarget(item)}
                  className="group flex w-full items-center gap-3 py-2 text-left transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
                    {item.contact_name?.trim() || `联系人 #${item.contact_id}`}
                    <span className="ml-2 text-xs text-ink-3">
                      已等待 {waitingDays(item)} 天
                    </span>
                  </span>
                  <span className="hidden min-w-0 max-w-[38%] truncate text-xs text-ink-3 md:block">
                    {item.subject}
                  </span>
                  <RiArrowRightSLine
                    size={16}
                    aria-hidden
                    className="shrink-0 text-ink-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                  />
                </button>
              </li>
            ))}
          </ul>
          {followupItems.length > 3 ? (
            <p className="mt-1.5 text-xs text-ink-3">
              还有 {followupItems.length - 3}{" "}
              封待跟进，开启「仅看待跟进」查看全部。
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Tabs
            value={filter}
            onChange={handleFilterChange}
            items={primaryTabItems}
            aria-label="按跟进状态筛选"
          />
          <div className="flex items-center gap-1">
            <DropdownMenu
              align="start"
              aria-label="更多筛选"
              items={moreFilterItems}
              trigger={
                <Button
                  variant={activeSecondary ? "secondary" : "ghost"}
                  size="sm"
                  trailingIcon={RiArrowDownSLine}
                  aria-label="更多筛选"
                >
                  {activeSecondary
                    ? `${activeSecondary.label} · ${activeSecondary.count ?? 0}`
                    : "更多"}
                </Button>
              }
            />
            {activeSecondary ? (
              <IconButton
                icon={RiCloseLine}
                label="清除更多筛选"
                variant="ghost"
                size="sm"
                onClick={() => handleFilterChange("all")}
              />
            ) : null}
          </div>
        </div>
        <div
          data-testid="tracking-followup-toggle"
          className="flex items-center rounded-[10px] border border-line bg-surface px-3 py-2"
          onClick={handleFollowupContainerClick}
        >
          <Switch
            label="仅看待跟进"
            description="仅显示发送满 5 天且未回复的邮件"
            checked={onlyFollowups}
            onChange={handleFollowupToggle}
          />
        </div>
      </div>

      {viewError && viewData ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
          <span>刷新失败：{viewError}</span>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void retryView()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {viewLoading && !viewData ? (
        <TrackingListSkeleton />
      ) : viewError && !viewData ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="跟进记录加载失败"
            description={viewError}
            action={
              <Button
                variant="outline"
                leadingIcon={RiRefreshLine}
                onClick={() => void retryView()}
              >
                重试
              </Button>
            }
          />
        </Card>
      ) : viewData && viewData.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={onlyFollowups ? RiTimeLine : RiCalendarCheckLine}
            title={
              onlyFollowups
                ? noRecordsAtAll
                  ? "还没有跟进记录"
                  : "没有待跟进的邮件"
                : noRecordsAtAll
                  ? "还没有发送记录"
                  : "当前筛选下没有邮件"
            }
            description={
              onlyFollowups
                ? noRecordsAtAll
                  ? "先从写信页生成并标记发送，5 天后仍无回复的邮件会出现在这里。"
                  : "已发送邮件满 5 天仍未回复时，会自动进入待跟进。"
                : noRecordsAtAll
                  ? "先去写第一封邮件，发送后就可以在这里记录回复与跟进。"
                  : "换一个状态筛选，或关闭「仅看待跟进」查看全部记录。"
            }
            action={
              onlyFollowups ? (
                noRecordsAtAll ? (
                  <Button onClick={() => router.push("/emails")}>
                    去写邮件
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setOnlyFollowups(false);
                      setFilter("sent");
                      setPage(1);
                    }}
                  >
                    查看全部已发送
                  </Button>
                )
              ) : noRecordsAtAll ? (
                <Button onClick={() => router.push("/emails")}>去写邮件</Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => handleFilterChange("all")}
                >
                  查看全部
                </Button>
              )
            }
          />
        </Card>
      ) : viewData ? (
        <>
          <Card>
            <ul className="divide-y divide-line">
              {viewData.items.map((record) => {
                const strategy = strategyMeta(record.template_strategy);
                const status = STATUS_META[record.status];
                const wait = daysSince(record.sent_at);
                const isDue = isFollowUpDue(record);
                const contactName =
                  record.contact_name?.trim() || `联系人 #${record.contact_id}`;

                return (
                  <li
                    key={record.id}
                    data-testid="tracking-row"
                    className="px-4 py-3 transition-colors duration-150 first:rounded-t-[15px] last:rounded-b-[15px] hover:bg-surface-2 sm:px-5"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={contactName} size="sm" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <p className="max-w-full truncate text-[13px] font-medium text-ink">
                                {contactName}
                              </p>
                              <p className="max-w-full truncate text-xs text-ink-3">
                                {record.contact_company?.trim() || "未填写公司"}
                              </p>
                            </div>
                            <p
                              className="mt-0.5 max-w-full truncate text-[13px] text-ink-2"
                              title={record.subject}
                            >
                              {record.subject}
                            </p>
                          </div>

                          <div className="flex h-8 shrink-0 items-center justify-end">
                            {rowBusyId === record.id ? (
                              <span className="flex h-8 w-8 items-center justify-center">
                                <Spinner size="sm" />
                              </span>
                            ) : (
                              <DropdownMenu
                                align="end"
                                aria-label="跟进操作"
                                trigger={
                                  <IconButton
                                    icon={RiMore2Line}
                                    label={`操作：${contactName}`}
                                    disabled={viewLoading || rowBusyId !== null}
                                  />
                                }
                                items={buildMenuItems(record)}
                              />
                            )}
                          </div>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
                          ) : (
                            <Badge tone="neutral">未关联策略</Badge>
                          )}
                          <Badge tone={status.tone} dot>
                            {status.label}
                          </Badge>
                          {record.followed_up_at ? (
                            <Badge tone="success">已跟进</Badge>
                          ) : null}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                          {record.sent_at ? (
                            <span className="inline-flex items-center gap-1.5">
                              <RiSendPlaneLine
                                size={13}
                                aria-hidden
                                className="shrink-0"
                              />
                              发送{" "}
                              <span className="text-ink-2">
                                {formatDateTime(record.sent_at)}
                              </span>
                            </span>
                          ) : (
                            <span>尚未发送</span>
                          )}
                          {record.status === "sent" ? (
                            <span>
                              已等{" "}
                              <span
                                className={
                                  isDue
                                    ? "font-medium text-warning"
                                    : "text-ink-2"
                                }
                              >
                                {wait === null
                                  ? "—"
                                  : `${Math.max(wait, 0)} 天`}
                              </span>
                            </span>
                          ) : null}
                          {record.status === "replied" ? (
                            <span className="inline-flex items-center gap-1.5 text-success">
                              <RiReplyLine
                                size={13}
                                aria-hidden
                                className="shrink-0"
                              />
                              回复 {formatDateTime(record.reply_received_at)}
                            </span>
                          ) : null}
                          {record.followed_up_at ? (
                            <span className="inline-flex items-center gap-1.5 text-success">
                              <RiMailOpenLine
                                size={13}
                                aria-hidden
                                className="shrink-0"
                              />
                              跟进 {formatDateTime(record.followed_up_at)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <PaginationBar
            page={viewData.page}
            totalPages={viewData.total_pages}
            total={viewData.total}
            loading={viewLoading}
            onChange={setPage}
          />
        </>
      ) : null}

      <EmailRecordDialog
        open={viewTarget !== null}
        recordId={viewTarget?.id ?? null}
        summary={viewTarget}
        onClose={() => setViewTarget(null)}
        onChanged={refreshAll}
      />

      <FollowUpDialog
        open={followUpTarget !== null}
        record={followUpTarget}
        onClose={() => setFollowUpTarget(null)}
        onMarked={refreshAll}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除这封邮件记录？"
        description={
          deleteTarget
            ? `「${deleteTarget.subject}」会被永久删除，且从跟进记录中移除。`
            : undefined
        }
        confirmLabel="删除"
        tone="danger"
        loading={deleting}
      />
    </div>
  );
}
