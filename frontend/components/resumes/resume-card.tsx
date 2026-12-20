"use client";

import {
  RiDeleteBinLine,
  RiEyeLine,
  RiFileTextLine,
  RiRefreshLine,
  RiTimeLine,
} from "@remixicon/react";
import { Badge, Button, Card } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import type { ResumeListItem } from "@/lib/types";

export interface ResumeCardProps {
  resume: ResumeListItem;
  /** null = source file state not known yet; false = detail loaded without file_path. */
  hasSourceFile: boolean | null;
  reparsing: boolean;
  onView: () => void;
  onReparse: () => void;
  onDelete: () => void;
}

export function ResumeCard({
  resume,
  hasSourceFile,
  reparsing,
  onView,
  onReparse,
  onDelete,
}: ResumeCardProps) {
  const parsed = Boolean(resume.full_name || resume.email);
  const displayName =
    resume.full_name?.trim() || resume.email?.trim() || "尚未识别姓名或邮箱";
  const reparseDisabled = hasSourceFile === false;
  const reparseTitle = reparseDisabled
    ? "源文件缺失，无法重新解析这份简历"
    : "使用 AI 重新解析这份简历";

  return (
    <Card
      data-testid="resume-card"
      className="flex h-full flex-col p-5 transition-colors duration-150 hover:border-line-strong"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-surface text-ink-2">
          <RiFileTextLine size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className="break-words text-[14px] font-semibold leading-snug text-ink"
            title={resume.filename}
          >
            {resume.filename}
          </h3>
          <p
            className="mt-1 truncate text-[13px] text-ink-2"
            title={displayName}
          >
            {displayName}
          </p>
        </div>
        <Badge tone={parsed ? "success" : "warning"} dot>
          {parsed ? "已解析" : "待补充"}
        </Badge>
      </div>

      <div className="mt-4 flex items-center gap-1.5 text-xs text-ink-3">
        <RiTimeLine size={14} aria-hidden />
        <span title={formatDateTime(resume.created_at)}>
          上传于 {formatDate(resume.created_at)}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={RiEyeLine}
          onClick={onView}
          className="flex-1"
        >
          查看详情
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={RiRefreshLine}
          onClick={onReparse}
          loading={reparsing}
          disabled={reparseDisabled}
          title={reparseTitle}
        >
          重新解析
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={RiDeleteBinLine}
          onClick={onDelete}
          className="text-danger hover:bg-danger-soft hover:text-danger"
          title="删除这份简历"
        >
          删除
        </Button>
      </div>
    </Card>
  );
}
