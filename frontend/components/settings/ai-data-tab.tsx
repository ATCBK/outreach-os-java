"use client";

import * as React from "react";
import {
  RiAnthropicFill,
  RiDatabase2Line,
  RiDeleteBinLine,
  RiDownload2Line,
  RiErrorWarningLine,
  RiInformationLine,
  RiOpenaiFill,
  RiRobot2Line,
  RiSparkling2Line,
  type RemixiconComponentType,
} from "@remixicon/react";
import { api } from "@/lib/api";
import type { AIProvider, AIProvidersResponse } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import {
  formatDemoCounts,
  getErrorMessage,
  sumCounts,
} from "./utils";

const PROVIDER_META: Record<
  string,
  { label: string; icon: RemixiconComponentType }
> = {
  openai: { label: "OpenAI", icon: RiOpenaiFill },
  anthropic: { label: "Anthropic", icon: RiAnthropicFill },
};

const AI_NOT_CONFIGURED_HINT =
  "未配置 AI 密钥时，邮件仍会用 A–F 模板正常生成，只是不会做 AI 润色。在 backend/.env 中配置 OPENAI_API_KEY 或 ANTHROPIC_API_KEY 后重启后端。";

function providerMeta(name: string) {
  const key = name.trim().toLowerCase();
  const meta = PROVIDER_META[key];
  if (meta) return meta;
  const label = name.trim()
    ? name.trim().charAt(0).toUpperCase() + name.trim().slice(1)
    : "AI 提供方";
  return { label, icon: RiRobot2Line };
}

function dateStamp(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function ProviderSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
      {Array.from({ length: 2 }).map((_, index) => (
        <div
          key={index}
          className="rounded-[12px] border border-line bg-surface-2 p-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-[10px]" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <Skeleton className="h-[22px] w-14 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProviderRow({
  provider,
  isDefault,
}: {
  provider: AIProvider;
  isDefault: boolean;
}) {
  const meta = providerMeta(provider.name);
  const Icon = meta.icon;
  return (
    <li className="rounded-[12px] border border-line bg-surface-2 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
            <Icon size={18} aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-medium text-ink">{meta.label}</p>
              {isDefault ? (
                <Badge
                  tone="accent"
                  className="h-[19px] px-2 text-[11px]"
                >
                  默认
                </Badge>
              ) : null}
            </div>
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-ink-3"
              title={provider.model}
            >
              {provider.model || "未设置模型"}
            </p>
          </div>
        </div>
        <Badge
          tone={provider.configured ? "success" : "neutral"}
          dot
          className="shrink-0"
        >
          {provider.configured ? "已配置" : "未配置"}
        </Badge>
      </div>
    </li>
  );
}

export function AiDataTab() {
  const toast = useToast();
  const providersState = useAsync<AIProvidersResponse>(
    () => api.ai.providers(),
    [],
  );
  const [seedOpen, setSeedOpen] = React.useState(false);
  const [seedLoading, setSeedLoading] = React.useState(false);
  const [clearOpen, setClearOpen] = React.useState(false);
  const [clearLoading, setClearLoading] = React.useState(false);
  const [exportLoading, setExportLoading] = React.useState(false);

  const providers = providersState.data?.providers ?? [];
  const noneConfigured =
    !providersState.loading &&
    !providersState.error &&
    providers.every((provider) => !provider.configured);
  const defaultName = providersState.data?.default?.trim().toLowerCase() ?? "";

  async function handleSeedDemo() {
    if (seedLoading) return;
    setSeedLoading(true);
    try {
      const result = await api.dev.seedDemo();
      const countsText = formatDemoCounts(result.counts);
      const added = sumCounts(result.counts);
      setSeedOpen(false);
      toast.success(
        added > 0 ? "演示数据已载入" : "演示数据已存在",
        countsText ? `新增 ${countsText}` : result.message,
      );
    } catch (error) {
      toast.error("载入演示数据失败", getErrorMessage(error));
    } finally {
      setSeedLoading(false);
    }
  }

  async function handleClearDemo() {
    if (clearLoading) return;
    setClearLoading(true);
    try {
      const result = await api.dev.clearDemo();
      const countsText = formatDemoCounts(result.deleted);
      setClearOpen(false);
      toast.success(
        "演示数据已清除",
        countsText ? `已删除 ${countsText}` : result.message,
      );
    } catch (error) {
      toast.error("清除演示数据失败", getErrorMessage(error));
    } finally {
      setClearLoading(false);
    }
  }

  async function handleExport() {
    if (exportLoading) return;
    setExportLoading(true);
    try {
      const [
        snapshot,
        widgetsResponse,
        profile,
        templates,
        resumes,
        companiesResponse,
        campaigns,
      ] = await Promise.all([
        api.dashboard.snapshot(),
        api.widgets.list(),
        api.profile.get(),
        api.templates.list(),
        api.resumes.list(100),
        api.companies.list({ page: 1, page_size: 500 }),
        api.campaigns.list(),
      ]);

      const contacts: Awaited<ReturnType<typeof api.contacts.list>>["items"] =
        [];
      for (let page = 1; page <= 50; page += 1) {
        const result = await api.contacts.list({ page, page_size: 100 });
        contacts.push(...result.items);
        if (!result.has_next) break;
      }

      const emailRecords: Awaited<
        ReturnType<typeof api.emails.records>
      >["items"] = [];
      for (let page = 1; page <= 50; page += 1) {
        const result = await api.emails.records({ page, page_size: 100 });
        emailRecords.push(...result.items);
        if (!result.has_next) break;
      }

      const [templateDetails, resumeDetails] = await Promise.all([
        Promise.allSettled(templates.map((item) => api.templates.get(item.id))),
        Promise.allSettled(resumes.map((item) => api.resumes.get(item.id))),
      ]);

      const exportedAt = new Date();
      const filename = `outreach-os-export-${dateStamp(exportedAt)}.json`;
      const payload = {
        app: "发邮件",
        app_version: 2,
        exported_at: exportedAt.toISOString(),
        profile,
        widgets: widgetsResponse.items,
        templates: templateDetails.map((result) =>
          result.status === "fulfilled" ? result.value : null,
        ),
        resumes: resumeDetails.map((result) =>
          result.status === "fulfilled" ? result.value : null,
        ),
        contacts,
        email_records: emailRecords,
        companies: companiesResponse.items,
        campaigns,
        dashboard: snapshot,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      toast.success(
        "全部数据已导出",
        `${filename} · 联系人 ${contacts.length} 位 / 邮件 ${emailRecords.length} 封`,
      );
    } catch (error) {
      toast.error("导出失败", getErrorMessage(error));
    } finally {
      setExportLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent">
              <RiRobot2Line size={19} aria-hidden />
            </span>
            <div className="min-w-0">
              <CardTitle>AI 润色</CardTitle>
              <CardDescription>
                写邮件时可选用 AI 润色。密钥只保存在本地后端环境变量中，设置页不会读取或展示密钥内容。
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5 pt-0 sm:px-6 sm:pb-6">
          {providersState.loading && !providersState.data ? (
            <ProviderSkeleton />
          ) : providersState.error && !providersState.data ? (
            <EmptyState
              icon={RiErrorWarningLine}
              title="AI 配置加载失败"
              description={getErrorMessage(providersState.error)}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void providersState.reload()}
                >
                  重试
                </Button>
              }
              className="py-8"
            />
          ) : (
            <div className="space-y-4">
              {providers.length > 0 ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {providers.map((provider) => (
                    <ProviderRow
                      key={provider.name}
                      provider={provider}
                      isDefault={
                        defaultName !== "" &&
                        provider.name.trim().toLowerCase() === defaultName
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="rounded-[12px] border border-line bg-surface-2 p-4 text-[13px] text-ink-3">
                  后端暂未返回可用的 AI 提供方。
                </p>
              )}

              {noneConfigured ? (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-surface-2 p-3.5">
                  <RiInformationLine
                    size={17}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-ink-3"
                  />
                  <p className="text-[13px] leading-relaxed text-ink-2">
                    {AI_NOT_CONFIGURED_HINT}
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-warning-soft text-warning">
                <RiDatabase2Line size={19} aria-hidden />
              </span>
              <div className="min-w-0">
                <CardTitle>演示数据</CardTitle>
                <CardDescription>
                  用一组虚构数据快速体验联系人、邮件和简历的完整流程。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-5 pb-5 pt-0 sm:px-6 sm:pb-6">
            <p className="text-[13px] leading-relaxed text-ink-2">
              演示联系人、邮件记录和简历元数据都会带有{" "}
              <span className="rounded bg-surface-hover px-1 py-0.5 font-mono text-[11px] text-ink-2">
                demo
              </span>{" "}
              标记，仅用于体验，可随时清除，不会与你手动录入的数据混淆。
            </p>
            <div className="rounded-[12px] border border-line bg-surface-2 p-3.5 text-xs leading-relaxed text-ink-3">
              载入是幂等的，不会重复插入；清除只删除带有 demo 标记的数据。
            </div>
            <div className="mt-auto flex flex-col gap-2 sm:flex-row">
              <Button
                data-testid="seed-demo"
                variant="secondary"
                leadingIcon={RiSparkling2Line}
                onClick={() => setSeedOpen(true)}
                className="w-full border-transparent bg-warning-soft text-warning hover:bg-warning-soft/80 active:bg-warning-soft sm:w-auto"
              >
                载入演示数据
              </Button>
              <Button
                data-testid="clear-demo"
                variant="secondary"
                leadingIcon={RiDeleteBinLine}
                onClick={() => setClearOpen(true)}
                className="w-full border-transparent bg-danger-soft text-danger hover:bg-danger-soft/80 active:bg-danger-soft sm:w-auto"
              >
                清除演示数据
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-info-soft text-info">
                <RiDownload2Line size={19} aria-hidden />
              </span>
              <div className="min-w-0">
                <CardTitle>数据导出</CardTitle>
                <CardDescription>
                  将档案、公司库、联系人、简历、模板、邮件记录、发信活动与工作台配置打包为一份 JSON 备份。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-5 pb-5 pt-0 sm:px-6 sm:pb-6">
            <p className="text-[13px] leading-relaxed text-ink-2">
              JSON 在浏览器中即时生成并直接下载到本地，不会上传到任何服务器。文件名形如{" "}
              <span className="break-all font-mono text-[11px] text-ink-2">
                outreach-os-export-YYYYMMDD.json
              </span>
              。
            </p>
            <div className="rounded-[12px] border border-line bg-surface-2 p-3.5 text-xs leading-relaxed text-ink-3">
              导出内容包含：个人档案、公司库（含 AI 分析）、联系人、简历（含解析数据）、模板全文、邮件记录、发信活动、模块配置与工作台快照。
              目前不提供导入，避免意外覆盖本地数据。
            </div>
            <div className="mt-auto">
              <Button
                data-testid="export-data"
                leadingIcon={RiDownload2Line}
                loading={exportLoading}
                onClick={() => void handleExport()}
                className="w-full sm:w-auto"
              >
                导出全部数据
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={seedOpen}
        onClose={() => {
          if (!seedLoading) setSeedOpen(false);
        }}
        onConfirm={() => void handleSeedDemo()}
        title="载入演示数据？"
        description="将插入一组带有 demo 标记的虚构联系人、邮件记录和简历元数据。重复载入不会产生重复记录，也不会影响你手动录入的数据。"
        confirmLabel="载入"
        tone="primary"
        loading={seedLoading}
      />

      <ConfirmDialog
        open={clearOpen}
        onClose={() => {
          if (!clearLoading) setClearOpen(false);
        }}
        onConfirm={() => void handleClearDemo()}
        title="清除演示数据？"
        description="只会删除带有 demo 标记的联系人、邮件记录和简历元数据。手动录入的数据不受影响，此操作无法撤销。"
        confirmLabel="清除"
        tone="danger"
        loading={clearLoading}
      />
    </div>
  );
}
