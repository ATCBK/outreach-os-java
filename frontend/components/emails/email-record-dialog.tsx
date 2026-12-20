"use client";

import * as React from "react";
import {
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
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
  EmailRecordDetail,
  EmailRecordListItem,
  EmailStatus,
} from "@/lib/types";
import { StrategyChip } from "./strategy-chip";

interface EmailRecordDialogProps {
  open: boolean;
  recordId: number | null;
  summary?: EmailRecordListItem | null;
  onClose: () => void;
  onChanged?: () => void;
}

function statusOptionsFor(status?: EmailStatus) {
  if (!status) {
    return STATUS_ORDER.map((value) => ({
      value,
      label: STATUS_META[value].label,
    }));
  }
  // A reply implies the mail was sent. Do not allow draft→replied or
  // demoting an already-replied record back to sent.
  const allowed: EmailStatus[] =
    status === "replied" || status === "interview"
      ? ["replied", "interview"]
      : status === "sent"
        ? ["sent", "replied", "interview", "bounced", "rejected"]
        : status === "queued" || status === "sending"
          ? [status]
          : ["draft", "generated", "sent"];
  return allowed.map((value) => ({
    value,
    label: STATUS_META[value].label,
  }));
}

export function EmailRecordDialog({
  open,
  recordId,
  summary,
  onClose,
  onChanged,
}: EmailRecordDialogProps) {
  const toast = useToast();
  const [data, setData] = React.useState<EmailRecordDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [updating, setUpdating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [reloadToken, setReloadToken] = React.useState(0);
  const [subjectDraft, setSubjectDraft] = React.useState("");
  const [bodyDraft, setBodyDraft] = React.useState("");
  const [notesDraft, setNotesDraft] = React.useState("");
  const [savingContent, setSavingContent] = React.useState(false);
  const [viewUpdating, setViewUpdating] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setData(null);
      setError(null);
      setLoading(false);
      setActionError(null);
      setUpdating(false);
      setDeleting(false);
      setConfirmOpen(false);
      setSubjectDraft("");
      setBodyDraft("");
      setNotesDraft("");
      setSavingContent(false);
      setViewUpdating(false);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open || recordId == null) return;
    let alive = true;

    setLoading(true);
    setError(null);
    setActionError(null);
    setData(null);

    api.emails
      .record(recordId)
      .then((record) => {
        if (alive) {
          setData(record);
          setSubjectDraft(record.subject);
          setBodyDraft(record.body);
          setNotesDraft(record.notes ?? "");
        }
      })
      .catch((err: unknown) => {
        if (alive) {
          setError(
            err instanceof Error ? err.message : "邮件记录加载失败，请稍后重试",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [open, recordId, reloadToken]);

  const handleClose = () => {
    setConfirmOpen(false);
    onClose();
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (!data || data.status === nextStatus) return;
    const status = nextStatus as EmailStatus;
    setUpdating(true);
    setActionError(null);

    const payload: {
      status: EmailStatus;
      sent_at?: string;
      reply_received_at?: string;
    } = { status };

    if (status === "sent" && !data.sent_at) {
      payload.sent_at = new Date().toISOString();
    }
    if (status === "replied") {
      payload.reply_received_at = new Date().toISOString();
    }

    try {
      const updated = await api.emails.updateRecord(data.id, payload);
      setData(updated);
      toast.success("邮件状态已更新");
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "状态更新失败，请稍后重试";
      setActionError(message);
      toast.error("状态更新失败", message);
    } finally {
      setUpdating(false);
    }
  };

  const canEditContent =
    data?.status === "draft" || data?.status === "generated";
  const canCheckDelivery =
    !!data && !["draft", "generated", "queued", "sending"].includes(data.status);
  const canCheckReply = !!data && data.delivery_view === "delivered";
  const contentChanged =
    canEditContent &&
    (subjectDraft !== data?.subject || bodyDraft !== data?.body);
  const notesChanged = notesDraft !== (data?.notes ?? "");

  const handleDelivery = async (status: "delivered" | "undelivered" | "clear") => {
    if (!data || viewUpdating) return;
    setViewUpdating(true);
    setActionError(null);
    try {
      const updated = await api.emails.updateDelivery(data.id, status);
      mergeViews(updated);
      toast.success(
        status === "delivered"
          ? "已勾选：投递成功"
          : status === "undelivered"
            ? "已勾选：未投递"
            : "已清除投递勾选",
      );
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "投递状态更新失败，请稍后重试";
      setActionError(message);
      toast.error("投递状态更新失败", message);
    } finally {
      setViewUpdating(false);
    }
  };

  const handleReply = async (
    status: "replied" | "interview" | "rejected" | "none",
  ) => {
    if (!data || viewUpdating) return;
    setViewUpdating(true);
    setActionError(null);
    try {
      const updated = await api.emails.updateReply(data.id, status);
      mergeViews(updated);
      toast.success(
        status === "none"
          ? "已清除回复勾选"
          : `已勾选：${STATUS_META[updated.status]?.label ?? status}`,
      );
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "回复状态更新失败，请稍后重试";
      setActionError(message);
      toast.error("回复状态更新失败", message);
    } finally {
      setViewUpdating(false);
    }
  };

  const mergeViews = (updated: EmailRecordListItem) => {
    setData((current) =>
      current
        ? {
            ...current,
            status: updated.status,
            status_label: updated.status_label,
            delivery_view: updated.delivery_view,
            reply_view: updated.reply_view,
            delivery_checked_at: updated.delivery_checked_at ?? null,
            reply_checked_at: updated.reply_checked_at ?? null,
            sent_at: updated.sent_at ?? current.sent_at,
            reply_received_at:
              updated.reply_received_at ?? current.reply_received_at,
          }
        : current,
    );
  };

  const handleSaveContent = async () => {
    if (!data) return;
    if (canEditContent && (!subjectDraft.trim() || !bodyDraft.trim())) {
      toast.error("内容不能为空", "主题和正文都需要保留内容。");
      return;
    }
    setSavingContent(true);
    setActionError(null);
    try {
      const updated = await api.emails.updateRecord(data.id, {
        ...(canEditContent
          ? { subject: subjectDraft.trim(), body: bodyDraft }
          : {}),
        notes: notesDraft,
      });
      setData(updated);
      setSubjectDraft(updated.subject);
      setBodyDraft(updated.body);
      setNotesDraft(updated.notes ?? "");
      toast.success("邮件记录已保存");
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "保存失败，请稍后重试";
      setActionError(message);
      toast.error("保存失败", message);
    } finally {
      setSavingContent(false);
    }
  };

  const handleDelete = async () => {
    if (!data) return;
    setDeleting(true);
    setActionError(null);
    try {
      await api.emails.deleteRecord(data.id);
      toast.success("邮件记录已删除");
      setConfirmOpen(false);
      handleClose();
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "删除失败，请稍后重试";
      setActionError(message);
      toast.error("删除失败", message);
    } finally {
      setDeleting(false);
    }
  };

  const strategy = strategyMeta(summary?.template_strategy);
  const contactLabel =
    summary?.contact_name?.trim() || `联系人 #${data?.contact_id ?? "—"}`;
  const statusMeta = data ? STATUS_META[data.status] : null;

  return (
    <>
      <Dialog
        open={open}
        onClose={handleClose}
        title="邮件详情"
        description="查看正文、补充备注，并同步当前跟进状态。"
        size="lg"
        footer={
          <>
            {data ? (
              <Button
                variant="danger"
                leadingIcon={RiDeleteBinLine}
                className="mr-auto"
                onClick={() => setConfirmOpen(true)}
                disabled={updating || deleting}
              >
                删除
              </Button>
            ) : null}
            <Button variant="secondary" onClick={handleClose}>
              关闭
            </Button>
            {data && (contentChanged || notesChanged) ? (
              <Button
                loading={savingContent}
                onClick={() => void handleSaveContent()}
                disabled={updating || deleting}
              >
                保存修改
              </Button>
            ) : null}
          </>
        }
      >
        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-28" />
                </div>
              ))}
            </div>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : error ? (
          <EmptyState
            icon={RiErrorWarningLine}
            title="邮件详情加载失败"
            description={error}
            action={
              <Button
                variant="outline"
                leadingIcon={RiRefreshLine}
                onClick={() => setReloadToken((value) => value + 1)}
              >
                重试
              </Button>
            }
          />
        ) : data ? (
          <div className="space-y-5">
            <div className="relative grid grid-cols-2 gap-x-4 gap-y-4 overflow-hidden rounded-[14px] border border-line bg-surface-2 p-4">
              {strategy ? (
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-[3px]"
                  style={{ backgroundColor: strategy.color }}
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-xs text-ink-3">联系人</p>
                <div className="mt-1.5 flex min-w-0 items-center gap-2">
                  <Avatar name={contactLabel} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {contactLabel}
                    </p>
                    {summary?.contact_company ? (
                      <p className="mt-0.5 truncate text-xs text-ink-3">
                        {summary.contact_company}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-ink-3">策略 / 模板</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <StrategyChip code={summary?.template_strategy} />
                  <span className="text-[13px] text-ink-2">
                    {data.template_id ? `模板 #${data.template_id}` : "未使用模板"}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-ink-3">创建时间</p>
                <p className="mt-1 text-[13px] text-ink-2">
                  {formatDateTime(data.created_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-3">发送时间</p>
                <p className="mt-1 text-[13px] text-ink-2">
                  {formatDateTime(data.sent_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-3">回复时间</p>
                <p className="mt-1 text-[13px] text-ink-2">
                  {formatDateTime(data.reply_received_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-3">处理方式</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
                  {statusMeta ? (
                    <Badge tone={statusMeta.tone} dot>
                      {statusMeta.label}
                    </Badge>
                  ) : null}
                  {data.ai_enhanced ? <Badge tone="info">AI 增强</Badge> : null}
                  {data.followed_up_at ? (
                    <Badge tone="success">已跟进</Badge>
                  ) : null}
                </p>
              </div>
              {data.followed_up_at ? (
                <div>
                  <p className="text-xs text-ink-3">跟进时间</p>
                  <p className="mt-1 text-[13px] text-ink-2">
                    {formatDateTime(data.followed_up_at)}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <Select
                label="跟进状态"
                value={data.status}
                options={statusOptionsFor(data.status)}
                onChange={(event) => void handleStatusChange(event.target.value)}
                disabled={updating || deleting || viewUpdating}
                hint={
                  updating || viewUpdating
                    ? "正在保存状态…"
                    : data.status === "sent"
                      ? "回复后请标记为「已回复」。"
                      : "修改后立即同步到列表。"
                }
                className="sm:max-w-[220px]"
              />
            </div>

            <div className="rounded-[12px] border border-line bg-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">勾选记录</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {data.delivery_view && data.status_label ? (
                    <Badge tone="neutral">{data.status_label}</Badge>
                  ) : null}
                  {data.is_follow_up ? (
                    <Badge tone="info">跟进邮件</Badge>
                  ) : null}
                  {data.is_demo ? <Badge tone="warning">演示数据</Badge> : null}
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Checkbox
                    label="已投递"
                    checked={data.delivery_view === "delivered"}
                    disabled={viewUpdating || !canCheckDelivery}
                    onChange={(event) =>
                      void handleDelivery(
                        event.target.checked
                          ? "delivered"
                          : data.delivery_view === "undelivered"
                            ? "clear"
                            : "undelivered",
                      )
                    }
                  />
                  <Checkbox
                    label="未投递"
                    checked={data.delivery_view === "undelivered"}
                    disabled={viewUpdating || !canCheckDelivery}
                    onChange={(event) =>
                      void handleDelivery(
                        event.target.checked ? "undelivered" : "clear",
                      )
                    }
                  />
                  <p className="pl-[28px] text-xs text-ink-3">
                    {canCheckDelivery
                      ? data.delivery_checked_at
                        ? `上次核对：${formatDateTime(data.delivery_checked_at)}`
                        : "尚未核对投递结果"
                      : "邮件发送后才能勾选投递状态"}
                  </p>
                </div>
                <div className="space-y-2">
                  <Checkbox
                    label="已回复"
                    checked={
                      data.reply_view === "replied" ||
                      data.reply_view === "interview" ||
                      data.reply_view === "rejected"
                    }
                    disabled={viewUpdating || !canCheckReply}
                    onChange={(event) =>
                      void handleReply(
                        event.target.checked
                          ? "replied"
                          : data.reply_view === "replied"
                            ? "none"
                            : "replied",
                      )
                    }
                  />
                  <div className="flex flex-wrap gap-x-4">
                    <Checkbox
                      label="面试邀约"
                      checked={data.reply_view === "interview"}
                      disabled={
                        viewUpdating || !canCheckReply || data.reply_view === "rejected"
                      }
                      onChange={(event) =>
                        void handleReply(
                          event.target.checked ? "interview" : "replied",
                        )
                      }
                    />
                    <Checkbox
                      label="拒绝"
                      checked={data.reply_view === "rejected"}
                      disabled={
                        viewUpdating || !canCheckReply || data.reply_view === "interview"
                      }
                      onChange={(event) =>
                        void handleReply(
                          event.target.checked ? "rejected" : "replied",
                        )
                      }
                    />
                  </div>
                  <p className="pl-[28px] text-xs text-ink-3">
                    {canCheckReply
                      ? data.reply_checked_at
                        ? `上次核对：${formatDateTime(data.reply_checked_at)}`
                        : "尚未核对回复结果"
                      : "邮件发送后才能勾选回复状态"}
                  </p>
                </div>
              </div>
            </div>

            {actionError ? (
              <p className="rounded-[10px] border border-line bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger">
                {actionError}
              </p>
            ) : null}

            {canEditContent ? (
              <>
                <Input
                  label="主题"
                  value={subjectDraft}
                  onChange={(event) => setSubjectDraft(event.target.value)}
                  hint="草稿和已生成状态可以直接修改。"
                />
                <Textarea
                  label="正文"
                  rows={14}
                  value={bodyDraft}
                  onChange={(event) => setBodyDraft(event.target.value)}
                />
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs font-medium text-ink-3">主题</p>
                  <h3 className="mt-1.5 break-words text-[15px] font-semibold leading-relaxed text-ink">
                    {data.subject}
                  </h3>
                </div>

                <div>
                  <p className="text-xs font-medium text-ink-3">正文</p>
                  <div className="mt-1.5 whitespace-pre-wrap break-words rounded-[12px] border border-line bg-surface-2 p-4 text-[13px] leading-7 text-ink-2">
                    {data.body}
                  </div>
                </div>
              </>
            )}

            <Textarea
              label="备注"
              rows={3}
              placeholder="记录对方回复要点、下一步动作或需要补充的材料。"
              hint="备注只保存在本地，不会出现在邮件正文中。"
              value={notesDraft}
              onChange={(event) => setNotesDraft(event.target.value)}
            />
          </div>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (!deleting) setConfirmOpen(false);
        }}
        onConfirm={() => void handleDelete()}
        title="删除这封邮件记录？"
        description="删除后无法恢复，记录会从发件箱和跟进列表中移除。"
        confirmLabel="删除"
        tone="danger"
        loading={deleting}
      />
    </>
  );
}
