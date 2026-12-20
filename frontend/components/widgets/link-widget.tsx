"use client";

import {
  RiExternalLinkLine,
  RiLink,
  RiPencilLine,
} from "@remixicon/react";
import { IconButton } from "@/components/ui";
import type { WidgetRenderProps } from "./types";
import { configString } from "./widget-utils";

function getHost(href: string): string {
  try {
    return new URL(href).host;
  } catch {
    return href.replace(/^https?:\/\//i, "").split("/")[0] || href;
  }
}

export function LinkWidget({ widget, onConfigure }: WidgetRenderProps) {
  const rawUrl = configString(widget.config, "url").trim();
  const label = configString(widget.config, "label").trim();
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(rawUrl)?.[1]?.toLowerCase();
  const href = rawUrl
    ? scheme
      ? ["http", "https", "mailto"].includes(scheme)
        ? rawUrl
        : ""
      : `https://${rawUrl}`
    : "";
  const host = href ? getHost(href) : "";

  return (
    <div className="flex h-full min-h-[88px] flex-col">
      <div className="flex-1 rounded-[14px] bg-info-soft/50 p-2.5">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start gap-3 rounded-[11px] border border-line bg-surface p-3 shadow-card transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <span
              aria-hidden
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-white"
              style={{
                backgroundImage:
                  "linear-gradient(180deg, #00bcff 0%, #00d5be 100%)",
              }}
            >
              <RiLink size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-ink">
                {label || host || "未命名链接"}
              </span>
              <span className="mt-0.5 block truncate text-xs text-ink-3">
                {host}
              </span>
            </span>
            <RiExternalLinkLine
              size={15}
              aria-hidden
              className="mt-0.5 shrink-0 text-ink-3 transition-colors group-hover:text-ink-2"
            />
          </a>
        ) : (
          <p className="p-2 text-[13px] leading-relaxed text-ink-2">
            还没有链接，点击编辑固定一个常用入口。
          </p>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-3">常用入口</span>
        <IconButton
          icon={RiPencilLine}
          label="编辑链接"
          variant="ghost"
          size="sm"
          onClick={onConfigure}
          disabled={!onConfigure}
        />
      </div>
    </div>
  );
}
