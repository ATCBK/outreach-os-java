"use client";

import * as React from "react";
import {
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatDateTime, strategyMeta } from "@/lib/format";
import { StrategyTile } from "./strategy-tile";
import type { EmailTemplate } from "@/lib/types";

interface TemplateViewDialogProps {
  open: boolean;
  templateId: number | null;
  onClose: () => void;
}

function parseVariables(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function TemplateViewDialog({
  open,
  templateId,
  onClose,
}: TemplateViewDialogProps) {
  const [data, setData] = React.useState<EmailTemplate | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);

  React.useEffect(() => {
    if (!open) {
      setData(null);
      setLoading(false);
      setError(null);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open || templateId == null) return;
    let alive = true;

    setLoading(true);
    setError(null);
    setData(null);

    api.templates
      .get(templateId)
      .then((template) => {
        if (alive) setData(template);
      })
      .catch((err: unknown) => {
        if (alive) {
          setError(
            err instanceof Error ? err.message : "模板加载失败，请稍后重试",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [open, templateId, reloadToken]);

  const meta = data ? strategyMeta(data.strategy_type) : null;
  const variables = data ? parseVariables(data.variables) : [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="模板详情"
      description="查看策略定位、完整邮件模板与可替换变量。"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          关闭
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-[12px]" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : error ? (
        <EmptyState
          icon={RiErrorWarningLine}
          title="模板加载失败"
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-2 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <StrategyTile code={data.strategy_type} size="lg" />
              <div className="min-w-0">
                <h3 className="break-words text-[15px] font-semibold text-ink">
                  {data.name}
                </h3>
                <p className="mt-0.5 text-xs text-ink-3">
                  {meta ? `${meta.name} · 适合 ${meta.audience}` : "未识别策略"}
                </p>
              </div>
            </div>
            <Badge tone={data.is_active ? "success" : "neutral"} dot>
              {data.is_active ? "启用中" : "已停用"}
            </Badge>
          </div>

          {data.description ? (
            <p className="rounded-[10px] border border-line bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
              {data.description}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] border border-line bg-surface-2 p-3">
              <p className="text-xs text-ink-3">生成次数</p>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-ink">
                {data.usage_count}
                <span className="ml-1 text-xs font-normal text-ink-3">次</span>
              </p>
            </div>
            <div className="rounded-[12px] border border-line bg-surface-2 p-3">
              <p className="text-xs text-ink-3">反馈率</p>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-ink">
                {data.usage_count > 0 ? (
                  <>
                    {data.success_rate}
                    <span className="ml-0.5 text-xs font-normal text-ink-3">
                      %
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-normal text-ink-3">
                    暂无样本
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-[12px] border border-line bg-surface-2 p-3">
              <p className="text-xs text-ink-3">最近更新</p>
              <p className="mt-2 text-[13px] text-ink-2">
                {formatDateTime(data.updated_at ?? data.created_at)}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-3">邮件主题</p>
            <p className="mt-1.5 break-words rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 text-[13px] font-medium text-ink">
              {data.subject_template}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-3">邮件正文</p>
            <div className="mt-1.5 max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] border border-line bg-surface-2 p-4 text-[13px] leading-7 text-ink-2">
              {data.body_template}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-3">可替换变量</p>
            {variables.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {variables.map((variable) => (
                  <Badge
                    key={variable}
                    tone="accent"
                    className="font-mono text-[11px]"
                  >
                    {`{{${variable}}}`}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-[13px] text-ink-3">该模板没有自定义变量。</p>
            )}
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
