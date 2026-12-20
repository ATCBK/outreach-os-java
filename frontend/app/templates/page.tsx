"use client";

import * as React from "react";
import {
  RiAddLine,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiFileCopy2Line,
  RiInformationLine,
  RiRefreshLine,
} from "@remixicon/react";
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
  PageHeader,
  Skeleton,
  Tabs,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { StrategyTile } from "@/components/templates/strategy-tile";
import { TemplateCreateDialog } from "@/components/templates/template-create-dialog";
import { TemplateEditDialog } from "@/components/templates/template-edit-dialog";
import { TemplateViewDialog } from "@/components/templates/template-view-dialog";
import { api } from "@/lib/api";
import { STRATEGY_ORDER, strategyMeta } from "@/lib/format";
import type { EmailTemplateSummary, TemplateType } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

function TemplateGridSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      aria-busy="true"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-[12px]" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
            <Skeleton className="h-9 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function TemplatesPage() {
  const toast = useToast();
  const [initOpen, setInitOpen] = React.useState(false);
  const [initializing, setInitializing] = React.useState(false);
  const [viewTemplateId, setViewTemplateId] = React.useState<number | null>(
    null,
  );
  const [editTemplateId, setEditTemplateId] = React.useState<number | null>(
    null,
  );
  const [createOpen, setCreateOpen] = React.useState(false);

  const [typeFilter, setTypeFilter] = React.useState<"all" | TemplateType>(
    "all",
  );
  const { data, loading, error, reload } = useAsync<EmailTemplateSummary[]>(
    () => api.templates.list({ template_type: typeFilter }),
    [typeFilter],
  );

  const templates = React.useMemo(() => {
    return [...(data ?? [])].sort((a, b) => {
      const order =
        STRATEGY_ORDER.indexOf(a.strategy_type) -
        STRATEGY_ORDER.indexOf(b.strategy_type);
      return order !== 0 ? order : a.id - b.id;
    });
  }, [data]);

  const isEmpty = !loading && !error && templates.length === 0;

  const handleInitDefaults = async () => {
    setInitializing(true);
    try {
      const result = await api.templates.initDefaults();
      toast.success(
        "默认模板已初始化",
        result.count > 0
          ? `已写入 ${result.count} 个 A–F 策略模板。`
          : "模板已存在，无需重复初始化。",
      );
      setInitOpen(false);
      await reload();
    } catch (err) {
      toast.error(
        "初始化失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div data-testid="templates-page" className="space-y-6">
      <PageHeader
        title="模板库"
        description="六种策略，一种收件人一种版本"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isEmpty ? (
              <Button
                data-testid="template-init"
                variant="outline"
                leadingIcon={RiAddLine}
                onClick={() => setInitOpen(true)}
              >
                初始化默认模板
              </Button>
            ) : null}
            <Button
              data-testid="template-create"
              leadingIcon={RiAddLine}
              onClick={() => setCreateOpen(true)}
            >
              新建模板
            </Button>
          </div>
        }
      />

      <div className="flex items-start gap-2 text-xs leading-relaxed text-ink-3">
        <RiInformationLine size={14} aria-hidden className="mt-0.5 shrink-0" />
        <p>
          A–F 模板来自策略手册：先按收件人的角色选择策略，再用对应模板生成一版只属于这个人的邮件。
          “生成次数”统计预览生成，“回复率”只统计该模板已发送的记录；自定义修改只影响之后生成的版本。
        </p>
      </div>

      {loading && !data ? (
        <TemplateGridSkeleton />
      ) : error && !data ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="模板加载失败"
            description={error}
            action={
              <Button
                variant="outline"
                leadingIcon={RiRefreshLine}
                onClick={() => void reload()}
              >
                重试
              </Button>
            }
          />
        </Card>
      ) : templates.length === 0 ? (
        <Card>
          <EmptyState
            icon={RiFileCopy2Line}
            title="模板库还是空的"
            description="先初始化 A–F 六种策略模板，之后可以在写信页按策略直接生成。"
            action={
              <Button
                leadingIcon={RiAddLine}
                onClick={() => setInitOpen(true)}
              >
                初始化模板库
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-danger/20 bg-danger-soft px-4 py-3"
            >
              <div className="flex min-w-0 items-start gap-2">
                <RiErrorWarningLine
                  size={15}
                  aria-hidden
                  className="mt-0.5 shrink-0 text-danger"
                />
                <span className="min-w-0 break-words text-xs leading-relaxed text-ink-2">
                  刷新失败：{error}
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={RiRefreshLine}
                onClick={() => void reload()}
              >
                重试
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {templates.map((template) => {
              const meta = strategyMeta(template.strategy_type);
              return (
                <Card
                  key={template.id}
                  data-testid="template-card"
                  className="relative flex h-full flex-col overflow-hidden"
                >
                  <span
                    aria-hidden
                    className="absolute inset-x-0 top-0 h-[2px] opacity-70"
                    style={{ backgroundColor: meta?.color ?? "#d4d4d4" }}
                  />
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <StrategyTile code={template.strategy_type} />
                        <div className="min-w-0">
                          <CardTitle className="break-words">
                            {template.name}
                          </CardTitle>
                          <CardDescription className="mt-0.5">
                            {meta
                              ? `${meta.code} · ${meta.name}`
                              : "未知策略"}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge
                        tone={template.is_active ? "success" : "neutral"}
                        dot
                        className="mt-0.5"
                      >
                        {template.is_active ? "启用" : "停用"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col gap-4 pt-3">
                    <p className="text-[13px] leading-relaxed text-ink-2">
                      {meta?.description ?? "该模板的策略信息暂不可用。"}
                    </p>

                    <p className="text-xs leading-relaxed text-ink-3">
                      适用对象：
                      <span className="text-ink-2">
                        {meta?.audience ?? "未标注"}
                      </span>
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-[10px] border border-line bg-surface-2 px-3 py-2.5">
                        <p className="text-[11px] text-ink-3">生成次数</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {template.usage_count}
                          <span className="ml-1 text-xs font-normal text-ink-3">
                            次
                          </span>
                        </p>
                      </div>
                      <div className="rounded-[10px] border border-line bg-surface-2 px-3 py-2.5">
                        <p className="text-[11px] text-ink-3">反馈率</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {template.usage_count > 0 ? (
                            <>
                              {template.success_rate}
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
                    </div>

                    <div className="mt-auto flex items-center gap-2 border-t border-line pt-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        leadingIcon={RiEyeLine}
                        className="flex-1"
                        onClick={() => setViewTemplateId(template.id)}
                      >
                        查看
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        leadingIcon={RiEditLine}
                        className="flex-1"
                        data-testid="template-edit"
                        onClick={() => setEditTemplateId(template.id)}
                      >
                        编辑
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <TemplateViewDialog
        open={viewTemplateId !== null}
        templateId={viewTemplateId}
        onClose={() => setViewTemplateId(null)}
      />

      <TemplateEditDialog
        open={editTemplateId !== null}
        templateId={editTemplateId}
        onClose={() => setEditTemplateId(null)}
        onSaved={() => void reload()}
      />

      <TemplateCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void reload()}
      />

      <ConfirmDialog
        open={initOpen}
        onClose={() => {
          if (!initializing) setInitOpen(false);
        }}
        onConfirm={() => void handleInitDefaults()}
        title="初始化默认模板？"
        description="将写入 A–F 六种策略的默认模板，已有模板不会被覆盖。"
        confirmLabel="初始化"
        tone="primary"
        loading={initializing}
      />
    </div>
  );
}
