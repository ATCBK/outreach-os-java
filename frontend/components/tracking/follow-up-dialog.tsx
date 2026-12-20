"use client";

import * as React from "react";
import {
  RiCheckLine,
  RiFileCopyLine,
  RiInformationLine,
} from "@remixicon/react";
import { Avatar, Button, Dialog } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { EmailRecordListItem, Profile } from "@/lib/types";

interface FollowUpDialogProps {
  record: EmailRecordListItem | null;
  open: boolean;
  onClose: () => void;
  onMarked: () => void;
}

function buildSubject(record: EmailRecordListItem | null) {
  if (!record) return "";
  return record.subject?.startsWith("Re:")
    ? record.subject
    : `Re: ${record.subject || "之前的邮件"}`;
}

function buildSignature(profile: Profile | null) {
  return (
    profile?.signature?.trim() ||
    [profile?.full_name, profile?.github_url].filter(Boolean).join("\n") ||
    "此致"
  );
}

function buildBody(record: EmailRecordListItem | null, profile: Profile | null) {
  if (!record) return "";
  const contact = record.contact_name?.trim() || "您好";
  const subject = record.subject?.trim() || "之前的邮件";
  const signature = buildSignature(profile);

  return `您好${contact === "您好" ? "" : `，${contact}`}！

冒昧跟进一下我之前关于「${subject}」的邮件，不知您是否有机会看到。如果方便，我很愿意补充任何材料，或就贵团队的 AI Agent 方向进一步交流。

感谢您的时间！

${signature}`;
}

async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to the legacy path.
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("浏览器未允许复制");
}

export function FollowUpDialog({
  record,
  open,
  onClose,
  onMarked,
}: FollowUpDialogProps) {
  const toast = useToast();
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [marking, setMarking] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setActionError(null);
      setMarking(false);
      return;
    }
    let alive = true;
    api.profile
      .get()
      .then((data) => {
        if (alive) setProfile(data);
      })
      .catch(() => {
        // Signature fallback is built into the email body.
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const alreadyFollowedUp = Boolean(record?.followed_up_at);
  const subject = buildSubject(record);
  const body = buildBody(record, profile);

  const handleCopy = async () => {
    try {
      await copyText(`主题：${subject}\n\n${body}`);
      toast.success("跟进邮件已复制", "粘贴到邮箱后确认收件人再发送。");
    } catch {
      toast.error("复制失败", "请手动选中下方正文复制。");
    }
  };

  const handleMarked = async () => {
    if (!record || alreadyFollowedUp) return;
    setMarking(true);
    setActionError(null);
    try {
      await api.emails.markFollowedUp(record.id);
      toast.success("已记录跟进", "该联系人不会再出现在待跟进提醒中。");
      onMarked();
      onClose();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "记录跟进失败，请稍后重试";
      setActionError(message);
      toast.error("记录跟进失败", message);
    } finally {
      setMarking(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="写一封跟进邮件"
      description="同一收件人最多跟进一次。发送后回来标记，提醒会停止。"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={marking}>
            关闭
          </Button>
          <Button
            variant="outline"
            leadingIcon={RiFileCopyLine}
            onClick={() => void handleCopy()}
            disabled={!record}
          >
            复制跟进邮件
          </Button>
          <Button
            leadingIcon={RiCheckLine}
            loading={marking}
            disabled={!record || alreadyFollowedUp}
            onClick={() => void handleMarked()}
            data-testid="mark-followed-up"
          >
            {alreadyFollowedUp ? "已记录跟进" : "标记已跟进"}
          </Button>
        </>
      }
    >
      {record ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-[12px] border border-line bg-surface-2 px-3 py-2.5">
            <Avatar
              name={record.contact_name?.trim() || "联系人"}
              size="sm"
            />
            <div className="min-w-0 text-xs leading-relaxed text-ink-2">
              <p className="truncate font-medium text-ink">
                {record.contact_name?.trim() || "未知联系人"}
              </p>
              <p className="truncate text-ink-3">
                收件人
                {record.contact_company ? ` · ${record.contact_company}` : ""}
              </p>
            </div>
          </div>
          <div className="rounded-[12px] border border-line bg-surface-2 p-4">
            <p className="text-xs text-ink-3">主题</p>
            <p className="mt-1 text-[13px] font-medium text-ink">{subject}</p>
            <div className="mt-3 border-t border-line pt-3 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-2">
              {body}
            </div>
          </div>
          <div className="rounded-[12px] border border-line bg-surface-2 px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-ink-3">签名预览</p>
              <p className="text-[11px] text-ink-3">
                来自设置 · 个人档案
              </p>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-2">
              {buildSignature(profile)}
            </p>
          </div>
          {alreadyFollowedUp ? (
            <p className="flex items-start gap-2 rounded-[10px] border border-line bg-success-soft px-3 py-2.5 text-xs leading-relaxed text-success">
              <RiCheckLine size={15} aria-hidden className="mt-0.5 shrink-0" />
              已于 {formatDateTime(record.followed_up_at)} 记录跟进，不再重复提醒。
            </p>
          ) : (
            <p className="flex items-start gap-2 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-ink-3">
              <RiInformationLine
                size={15}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              建议在发送后 5 天左右跟进一次，不重复原邮件内容。标记后不再出现在待跟进列表。
            </p>
          )}
          {actionError ? (
            <p className="rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
              {actionError}
            </p>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
