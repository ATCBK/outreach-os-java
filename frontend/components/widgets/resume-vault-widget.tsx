"use client";

import { RiFileTextLine } from "@remixicon/react";
import { formatDate } from "@/lib/format";
import { WidgetEmpty, WidgetLinkButton } from "./shared";
import type { WidgetRenderProps } from "./types";
import { configLimit } from "./widget-utils";

export function ResumeVaultWidget({ widget, snapshot }: WidgetRenderProps) {
  const limit = configLimit(widget.config, "limit", 4);
  const items = snapshot.resumes.slice(0, limit);

  if (items.length === 0) {
    return (
      <WidgetEmpty
        icon={RiFileTextLine}
        action={
          <WidgetLinkButton href="/resumes" size="sm" variant="secondary">
            上传简历
          </WidgetLinkButton>
        }
      >
        简历库还是空的，上传一份开始。
      </WidgetEmpty>
    );
  }

  return (
    <ul className="divide-y divide-line/80">
      {items.map((resume) => (
        <li
          key={resume.id}
          className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
        >
          <span
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-white"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #00bcff 0%, #458eff 100%)",
            }}
          >
            <RiFileTextLine size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">
              {resume.filename}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-3">
              {resume.full_name?.trim() || "未解析姓名"} ·{" "}
              {formatDate(resume.created_at)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
