"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RiArrowRightLine,
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Dialog,
  Progress,
  Skeleton,
  Spinner,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { strategyMeta } from "@/lib/format";
import type { Contact, StrategyRecommendation } from "@/lib/types";

export interface StrategyDialogProps {
  open: boolean;
  contact: Contact | null;
  onClose: () => void;
}

export function StrategyDialog({
  open,
  contact,
  onClose,
}: StrategyDialogProps) {
  const toast = useToast();
  const router = useRouter();
  const [result, setResult] = useState<StrategyRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const contactId = contact?.id ?? null;

  useEffect(() => {
    if (!open) {
      setResult(null);
      setError(null);
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || contactId == null) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setResult(null);
    api.ai
      .recommendStrategy(contactId)
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch((err) => {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "推荐策略失败，请稍后重试";
          setError(message);
          toast.error("推荐策略失败", message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, contactId, attempt, toast]);

  const meta = result ? strategyMeta(result.strategy) : null;
  const confidence =
    result && Number.isFinite(result.confidence)
      ? Math.max(0, Math.min(1, result.confidence))
      : 0;
  const percent = Math.round(confidence * 100);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="推荐策略"
      description={
        contact
          ? `为「${contact.name}」匹配最合适的开场方式`
          : "根据联系人分类与职位匹配开场方式"
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            关闭
          </Button>
          <Button
            disabled={!result || contactId == null}
            trailingIcon={result ? RiArrowRightLine : undefined}
            onClick={() => {
              if (!result || contactId == null) return;
              onClose();
              router.push(
                `/emails?contact=${contactId}&strategy=${result.strategy}`,
              );
            }}
          >
            用此策略写信
          </Button>
        </>
      }
    >
      <div data-testid="strategy-dialog">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="flex items-center gap-2 text-[13px] text-ink-2">
              <Spinner size="sm" />
              <span>正在分析联系人并匹配策略…</span>
            </div>
            <Skeleton className="h-24 w-full rounded-[14px]" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-16 w-full rounded-[12px]" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[14px] border border-danger/20 bg-danger-soft p-4"
          >
            <span className="flex items-start gap-2 text-[13px] leading-relaxed text-danger">
              <RiErrorWarningLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={RiRefreshLine}
              className="self-start"
              onClick={() => setAttempt((value) => value + 1)}
            >
              重新推荐
            </Button>
          </div>
        ) : result ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface-2">
              <div
                aria-hidden
                className="h-1 w-full"
                style={{ backgroundColor: meta?.color ?? "#458eff" }}
              />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-lg font-semibold text-neutral-925 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
                      style={{ backgroundColor: meta?.color ?? "#458eff" }}
                    >
                      {result.strategy}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold leading-snug text-ink">
                        {meta?.name ?? `策略 ${result.strategy}`}
                      </p>
                      {meta ? (
                        <p className="mt-0.5 truncate text-xs text-ink-3">
                          适合 {meta.audience}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <Badge tone={meta?.tone ?? "accent"}>推荐</Badge>
                </div>
                {meta ? (
                  <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
                    {meta.description}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-ink-2">规则匹配度</span>
                <span className="font-medium tabular-nums text-ink">
                  {percent}%
                </span>
              </div>
              <Progress
                value={percent}
                aria-label="规则匹配度"
                className="mt-2"
              />
              <p className="mt-2 text-xs leading-relaxed text-ink-3">
                基于联系人分类与职位的规则评估；未配置 AI
                密钥时不会调用外部模型。
              </p>
            </div>

            <div>
              <p className="text-[13px] font-medium text-ink">推荐理由</p>
              <p className="mt-1.5 whitespace-pre-line break-words rounded-[12px] border border-line bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
                {result.reason?.trim() || "暂无推荐理由"}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
