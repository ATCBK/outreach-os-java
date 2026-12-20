"use client";

import { useEffect, useRef, useState } from "react";
import {
  RiCheckboxCircleLine,
  RiCompass3Line,
  RiErrorWarningLine,
  RiInformationLine,
  RiRefreshLine,
  RiSparklingLine,
} from "@remixicon/react";
import { Badge, Button, Dialog, Skeleton, Spinner } from "@/components/ui";
import type { BadgeTone } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import type { Company, CompanyAnalysis } from "@/lib/types";
import { websiteLabel } from "@/components/companies/company-utils";

interface AnalyseResult {
  company: Company;
  analysis: CompanyAnalysis;
}

function matchTone(level?: string | null): BadgeTone {
  const value = (level ?? "").toLowerCase();
  if (value.includes("高") || value.includes("high")) return "lime";
  if (value.includes("中") || value.includes("medium")) return "warning";
  if (value.includes("低") || value.includes("low")) return "danger";
  return "neutral";
}

export interface CompanyAnalyzeDialogProps {
  open: boolean;
  company: Company | null;
  onClose: () => void;
  onAnalyzed?: () => void;
}

export function CompanyAnalyzeDialog({
  open,
  company,
  onClose,
  onAnalyzed,
}: CompanyAnalyzeDialogProps) {
  const toast = useToast();
  const [result, setResult] = useState<AnalyseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const analyzedRef = useRef(onAnalyzed);
  analyzedRef.current = onAnalyzed;
  const companyId = company?.id ?? null;

  useEffect(() => {
    if (!open) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }
    if (companyId == null) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    setResult(null);

    api.companies
      .analyze(companyId)
      .then((data) => {
        if (cancelled) return;
        setResult(data);
        analyzedRef.current?.();
      })
      .catch((err) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : "评估失败，请稍后重试";
        setError(message);
        toast.error("AI 评估失败", message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, companyId, attempt, toast]);

  const analysis = result?.analysis;
  const highlights = (
    Array.isArray(analysis?.highlights) ? analysis.highlights : []
  ).filter((item) => typeof item === "string" && item.trim());
  const matchLevel = analysis?.match_level?.trim() || "未评级";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="AI 评估"
      description={
        company
          ? `结合业务描述评估「${company.name}」与你的匹配度`
          : "评估公司与你的匹配度"
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            关闭
          </Button>
          <Button
            leadingIcon={RiRefreshLine}
            loading={loading}
            disabled={loading || companyId == null}
            onClick={() => setAttempt((value) => value + 1)}
          >
            重新评估
          </Button>
        </>
      }
    >
      <div data-testid="company-analysis-dialog">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="flex items-center gap-2 text-[13px] text-ink-2">
              <Spinner size="sm" />
              <span>正在评估公司与你的匹配度…</span>
            </div>
            <Skeleton className="h-[76px] w-full rounded-[14px]" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-20 w-full rounded-[12px]" />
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
              <span className="break-words">{error}</span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={RiRefreshLine}
              className="self-start"
              onClick={() => setAttempt((value) => value + 1)}
            >
              重试
            </Button>
          </div>
        ) : result && analysis ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface-2">
              <div
                aria-hidden
                className="h-1 w-full bg-linear-to-r from-blue-400 via-purple-400 to-pink-400"
              />
              <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-ink">
                    {result.company.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink-3">
                    {[
                      result.company.city,
                      websiteLabel(result.company.website),
                    ]
                      .filter(Boolean)
                      .join(" · ") || "公司信息待补充"}
                  </p>
                </div>
                <Badge tone={matchTone(analysis.match_level)} dot>
                  匹配度 · {matchLevel}
                </Badge>
              </div>
            </div>

            <div>
              <p className="text-[13px] font-medium text-ink">评估理由</p>
              <p className="mt-1.5 whitespace-pre-line break-words rounded-[12px] border border-line bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
                {analysis.reason?.trim() || "暂无评估理由"}
              </p>
            </div>

            <div>
              <p className="text-[13px] font-medium text-ink">重点关注</p>
              {highlights.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {highlights.map((item, index) => (
                    <li
                      key={`${index}-${item}`}
                      className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-2"
                    >
                      <RiCheckboxCircleLine
                        size={15}
                        aria-hidden
                        className="mt-0.5 shrink-0 text-success"
                      />
                      <span className="break-words">{item.trim()}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 rounded-[12px] border border-line bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-3">
                  暂无评估要点
                </p>
              )}
            </div>

            <div className="rounded-[12px] border border-accent/15 bg-accent-soft p-3">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                <RiCompass3Line
                  size={15}
                  aria-hidden
                  className="shrink-0 text-accent"
                />
                切入角度
              </p>
              <p className="mt-1.5 break-words text-[13px] leading-relaxed text-ink-2">
                {analysis.angle?.trim() || "暂无切入建议"}
              </p>
            </div>

            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink-3">
              {analysis.ai_used ? (
                <>
                  <RiSparklingLine
                    size={14}
                    aria-hidden
                    className="mt-0.5 shrink-0"
                  />
                  <span>
                    以上评估由 AI 生成，结合公司描述与你的求职背景；结果已保存到公司记录。
                  </span>
                </>
              ) : (
                <>
                  <RiInformationLine
                    size={14}
                    aria-hidden
                    className="mt-0.5 shrink-0"
                  />
                  <span>
                    当前未配置 AI Key，以上为规则兜底评估；前往设置配置后可使用
                    AI 深度分析。
                  </span>
                </>
              )}
            </p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
