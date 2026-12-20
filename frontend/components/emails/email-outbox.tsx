"use client";

import * as React from "react";
import {
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiInboxLine,
  RiRefreshLine,
  RiSearchLine,
  RiSendPlaneLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Input,
  Skeleton,
  Table,
  Tabs,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/api";
import {
  STATUS_META,
  STATUS_ORDER,
  formatDateTime,
  strategyMeta,
} from "@/lib/format";
import type {
  EmailRecordListItem,
  EmailStatus,
  Paginated,
} from "@/lib/types";
import { useAsync, useDebouncedValue } from "@/lib/use-async";
import { EmailRecordDialog } from "./email-record-dialog";
import { PaginationBar } from "./pagination-bar";
import { StrategyChip } from "./strategy-chip";

const PAGE_SIZE = 10;

function canCheckDelivery(status: EmailStatus) {
  return !["draft", "generated", "queued", "sending"].includes(status);
}

function isFollowUp(record: EmailRecordListItem) {
  return record.is_follow_up === true || record.source === "auto_follow_up";
}

const statusTabs = [
  { value: "all", label: "全部" },
  ...STATUS_ORDER.map((status) => ({
    value: status,
    label: STATUS_META[status].label,
  })),
];

function OutboxSkeleton() {
  return (
    <Card className="overflow-hidden" aria-busy="true">
      <div className="grid grid-cols-5 gap-4 border-b border-line bg-surface-2 px-4 py-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-3 w-16" />
        ))}
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: 5 }).map((_, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-5 gap-4 px-4 py-4">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-8 w-24 justify-self-end" />
          </div>
        ))}
      </div>
    </Card>
  );
}

interface EmailOutboxProps {
  onCompose: () => void;
}

export function EmailOutbox({ onCompose }: EmailOutboxProps) {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [page, setPage] = React.useState(1);
  const [viewUpdating, setViewUpdating] = React.useState<number | null>(null);
  const [viewTarget, setViewTarget] =
    React.useState<EmailRecordListItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<EmailRecordListItem | null>(null);
  const [markingId, setMarkingId] = React.useState<number | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const { data, loading, error, reload, setData } = useAsync<Paginated<EmailRecordListItem>>(
    () =>
      api.emails.records({
        page,
        page_size: PAGE_SIZE,
        ...(statusFilter === "all" ? {} : { status: statusFilter }),
        ...(debouncedSearch ? { q: debouncedSearch } : {}),
      }),
    [page, statusFilter, debouncedSearch],
  );

  const items = data?.items ?? [];

  React.useEffect(() => {
    if (!data) return;
    const maxPage = Math.max(data.total_pages, 1);
    if (page > maxPage) setPage(maxPage);
  }, [data, page]);

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const patchRecord = async (
    record: EmailRecordListItem,
    patch: {
      delivery?: "delivered" | "undelivered" | "clear";
      reply?: "replied" | "interview" | "rejected" | "none";
    },
  ) => {
    setViewUpdating(record.id);
    try {
      const updated = patch.delivery
        ? await api.emails.updateDelivery(record.id, patch.delivery)
        : await api.emails.updateReply(record.id, patch.reply!);
      toast.success(`「${record.subject}」已更新`);
      setData((current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) =>
                item.id === updated.id ? { ...item, ...updated } : item,
              ),
            }
          : current,
      );
    } catch (err) {
      toast.error("更新失败", err instanceof Error ? err.message : "请稍后重试");
    } finally {
      setViewUpdating(null);
    }
  };

  const handleMarkSent = async (record: EmailRecordListItem) => {
    setMarkingId(record.id);
    try {
      await api.emails.markSent(record.id);
      toast.success("已标记为已发送");
      if (statusFilter !== "all" && items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await reload();
      }
    } catch (err) {
      toast.error(
        "标记已发送失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setMarkingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.emails.deleteRecord(deleteTarget.id);
      toast.success("邮件记录已删除");
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await reload();
      }
    } catch (err) {
      toast.error(
        "删除失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          type="search"
          placeholder="搜索主题、正文、联系人或公司"
          aria-label="搜索邮件记录"
          data-testid="outbox-search"
          leadingIcon={RiSearchLine}
          value={search}
          onChange={(event) => handleSearchChange(event.target.value)}
          className="sm:max-w-[320px]"
        />
        <Tabs
          value={statusFilter}
          onChange={handleStatusChange}
          items={statusTabs}
          aria-label="按邮件状态筛选"
          className="w-full sm:w-auto"
        />
      </div>

      {error && data ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-danger/20 bg-danger-soft px-4 py-3"
        >
          <div className="flex min-w-0 items-start gap-2">
            <RiErrorWarningLine
              size={15}
              aria-hidden
              className="mt-0.5 shrink-0 text-danger"
            />
            <span className="min-w-0 break-words text-xs leading-relaxed text-ink-2">
              刷新失败：{error}
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RiRefreshLine}
            onClick={() => void reload()}
          >
            重试
          </Button>
        </div>
      ) : null}

      {loading && !data ? (
        <OutboxSkeleton />
      ) : error && !data ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="发件箱加载失败"
            description={error}
            action={
              <Button
                variant="outline"
                leadingIcon={RiRefreshLine}
                onClick={() => void reload()}
              >
                重试
              </Button>
            }
          />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={RiInboxLine}
            title={
              debouncedSearch
                ? `没有匹配「${debouncedSearch}」的邮件`
                : statusFilter === "all"
                  ? "还没有邮件记录"
                  : `没有「${STATUS_META[statusFilter as EmailStatus]?.label ?? "该状态"}」的邮件`
            }
            description={
              debouncedSearch
                ? "换一个关键词，或清空搜索框查看全部记录。"
                : statusFilter === "all"
                  ? "在「写信」生成并保存第一封邮件后，它会出现在这里。"
                  : "换一个状态筛选，或回到写信页生成新的邮件。"
            }
            action={
              statusFilter === "all" && !debouncedSearch ? (
                <Button onClick={onCompose}>去写信</Button>
              ) : debouncedSearch ? (
                <Button
                  variant="secondary"
                  onClick={() => handleSearchChange("")}
                >
                  清空搜索
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => handleStatusChange("all")}
                >
                  查看全部
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          <div className="hidden md:block">
          <Table className="min-w-[760px]">
            <THead>
              <TR>
                <TH>收件人</TH>
                <TH>主题</TH>
                <TH>策略</TH>
                <TH>状态</TH>
                <TH>投递</TH>
                <TH>回复</TH>
                <TH>创建时间</TH>
                <TH className="text-right">操作</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((record) => {
                const strategy = strategyMeta(record.template_strategy);
                const status = STATUS_META[record.status];
                const canMarkSent =
                  record.status !== "sent" && record.status !== "replied";

                return (
                  <TR key={record.id}>
                    <TD>
                      <p className="truncate font-medium text-ink">
                        {record.contact_name?.trim() ||
                          `联系人 #${record.contact_id}`}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-3">
                        {record.contact_company?.trim() || "未填写公司"}
                      </p>
                    </TD>
                    <TD>
                      <p
                        className="max-w-[280px] truncate text-ink-2"
                        title={record.subject}
                      >
                        {record.subject}
                      </p>
                    </TD>
                    <TD>
                      {strategy ? (
                        <StrategyChip code={record.template_strategy} />
                      ) : (
                        <span className="text-xs text-ink-3">—</span>
                      )}
                    </TD>
                    <TD>
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                      {isFollowUp(record) ? (
                        <Badge tone="neutral" className="ml-1">
                          跟进
                        </Badge>
                      ) : null}
                    </TD>
                    <TD>
                      <Checkbox
                        label="已投递"
                        aria-label={`${record.subject} 已投递`}
                        data-testid={`delivery-${record.id}`}
                        checked={record.delivery_view === "delivered"}
                        disabled={
                          viewUpdating === record.id ||
                          !canCheckDelivery(record.status)
                        }
                        onChange={(event) =>
                          void patchRecord(record, {
                            delivery: event.target.checked
                              ? "delivered"
                              : record.delivery_view === "undelivered"
                                ? "clear"
                                : "undelivered",
                          })
                        }
                      />
                    </TD>
                    <TD>
                      <Checkbox
                        label="已回复"
                        aria-label={`${record.subject} 已回复`}
                        data-testid={`reply-${record.id}`}
                        checked={
                          record.reply_view !== "none" &&
                          record.reply_view !== "pending"
                        }
                        disabled={
                          viewUpdating === record.id ||
                          record.delivery_view !== "delivered"
                        }
                        onChange={(event) =>
                          void patchRecord(record, {
                            reply: event.target.checked
                              ? "replied"
                              : record.reply_view === "replied"
                                ? "none"
                                : "replied",
                          })
                        }
                      />
                    </TD>
                    <TD className="whitespace-nowrap text-xs text-ink-3">
                      {formatDateTime(record.created_at)}
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={RiEyeLine}
                          onClick={() => setViewTarget(record)}
                        >
                          查看
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={RiSendPlaneLine}
                          loading={markingId === record.id}
                          disabled={
                            !canMarkSent || markingId !== null || loading
                          }
                          onClick={() => void handleMarkSent(record)}
                        >
                          标记已发送
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={RiDeleteBinLine}
                          className="text-danger hover:text-danger"
                          disabled={
                            deleting || markingId !== null || loading
                          }
                          onClick={() => setDeleteTarget(record)}
                        >
                          删除
                        </Button>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          </div>

          <div className="space-y-2 md:hidden">
            {items.map((record) => {
              const strategy = strategyMeta(record.template_strategy);
              const status = STATUS_META[record.status];
              const canMarkSent =
                record.status !== "sent" && record.status !== "replied";
              return (
                <Card
                  key={record.id}
                  className="relative overflow-hidden p-4"
                >
                  {strategy ? (
                    <span
                      aria-hidden
                      className="absolute inset-y-0 left-0 w-[3px]"
                      style={{ backgroundColor: strategy.color }}
                    />
                  ) : null}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {record.contact_name?.trim() ||
                          `联系人 #${record.contact_id}`}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-3">
                        {record.contact_company?.trim() || "未填写公司"}
                      </p>
                      <p
                        className="mt-1.5 truncate text-[13px] text-ink-2"
                        title={record.subject}
                      >
                        {record.subject}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {isFollowUp(record) ? (
                        <Badge tone="neutral">跟进</Badge>
                      ) : null}
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-2.5">
                    <Checkbox
                      label="已投递"
                      checked={record.delivery_view === "delivered"}
                      disabled={
                        viewUpdating === record.id ||
                        !canCheckDelivery(record.status)
                      }
                      onChange={(event) =>
                        void patchRecord(record, {
                          delivery: event.target.checked
                            ? "delivered"
                            : record.delivery_view === "undelivered"
                              ? "clear"
                              : "undelivered",
                        })
                      }
                    />
                    <Checkbox
                      label="已回复"
                      checked={
                        record.reply_view !== "none" &&
                        record.reply_view !== "pending"
                      }
                      disabled={
                        viewUpdating === record.id ||
                        record.delivery_view !== "delivered"
                      }
                      onChange={(event) =>
                        void patchRecord(record, {
                          reply: event.target.checked
                            ? "replied"
                            : record.reply_view === "replied"
                              ? "none"
                              : "replied",
                        })
                      }
                    />
                    <div className="ml-auto flex items-center gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-ink-3">
                      {strategy ? (
                        <StrategyChip code={record.template_strategy} />
                      ) : null}
                      <span>{formatDateTime(record.created_at)}</span>
                    </div>
                    </div>
                    <div className="flex w-full shrink-0 items-center justify-end gap-0.5">
                      <IconButton
                        icon={RiEyeLine}
                        label="查看邮件"
                        size="sm"
                        onClick={() => setViewTarget(record)}
                      />
                      <IconButton
                        icon={RiSendPlaneLine}
                        label="标记已发送"
                        size="sm"
                        disabled={
                          !canMarkSent || markingId !== null || loading
                        }
                        onClick={() => void handleMarkSent(record)}
                      />
                      <IconButton
                        icon={RiDeleteBinLine}
                        label="删除邮件"
                        variant="danger"
                        size="sm"
                        disabled={deleting || markingId !== null || loading}
                        onClick={() => setDeleteTarget(record)}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {data ? (
            <PaginationBar
              page={data.page}
              totalPages={data.total_pages}
              total={data.total}
              loading={loading}
              onChange={setPage}
            />
          ) : null}
        </>
      )}

      <EmailRecordDialog
        open={viewTarget !== null}
        recordId={viewTarget?.id ?? null}
        summary={viewTarget}
        onClose={() => setViewTarget(null)}
        onChanged={() => void reload()}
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
            ? `「${deleteTarget.subject}」将从发件箱与跟进列表中移除，且无法恢复。`
            : undefined
        }
        confirmLabel="删除"
        tone="danger"
        loading={deleting}
      />
    </div>
  );
}
