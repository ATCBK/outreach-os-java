"use client";

import Link from "next/link";
import {
  RiArrowRightSLine,
  RiMailSendLine,
  RiUploadCloud2Line,
  RiUserAddLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import type { WidgetRenderProps } from "./types";

interface QuickAction {
  href: string;
  label: string;
  hint: string;
  icon: RemixiconComponentType;
}

const ACTIONS: QuickAction[] = [
  {
    href: "/resumes",
    label: "上传简历",
    hint: "更新版本，随时可用",
    icon: RiUploadCloud2Line,
  },
  {
    href: "/contacts",
    label: "添加联系人",
    hint: "记录新的目标联系人",
    icon: RiUserAddLine,
  },
  {
    href: "/emails",
    label: "写一封邮件",
    hint: "选好策略再出发",
    icon: RiMailSendLine,
  },
];

export function QuickActionsWidget(_props: WidgetRenderProps) {
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.href}
            href={action.href}
            className="group -mx-2 flex items-center gap-3 rounded-[8px] px-2 py-2 transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <span
              aria-hidden
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface text-ink-2"
            >
              <Icon size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-ink">
                {action.label}
              </span>
              <span className="mt-0.5 block truncate text-[11px] leading-tight text-ink-3">
                {action.hint}
              </span>
            </span>
            <RiArrowRightSLine
              size={16}
              aria-hidden
              className="shrink-0 text-ink-4 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-ink-2"
            />
          </Link>
        );
      })}
    </div>
  );
}
