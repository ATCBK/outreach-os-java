"use client";

import * as React from "react";
import Link from "next/link";
import {
  RiAddLine,
  RiApps2Line,
  RiArrowDownLine,
  RiArrowUpLine,
  RiContactsBook2Line,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiFileTextLine,
  RiFlagLine,
  RiFlashlightLine,
  RiInformationLine,
  RiLayoutGridLine,
  RiLineChartLine,
  RiLinkM,
  RiMailLine,
  RiPieChartLine,
  RiStickyNoteLine,
  RiTimerLine,
  RiTimeLine,
  RiBarChartLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { WidgetCatalogItem, WidgetInstance } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  Skeleton,
  Spinner,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { getErrorMessage } from "./utils";

interface ModulesData {
  widgets: WidgetInstance[];
  catalog: WidgetCatalogItem[];
}

function spanLabel(span: number): string {
  switch (span) {
    case 12:
      return "整行";
    case 8:
      return "2/3 宽";
    case 6:
      return "半宽";
    case 4:
      return "1/3 宽";
    case 3:
      return "1/4 宽";
    default:
      return `${span} 列`;
  }
}

const WIDGET_ICONS: Record<string, RemixiconComponentType> = {
  pulse: RiLineChartLine,
  quick_actions: RiFlashlightLine,
  followups: RiTimeLine,
  recent_emails: RiMailLine,
  strategy_mix: RiPieChartLine,
  weekly_activity: RiBarChartLine,
  recent_contacts: RiContactsBook2Line,
  resume_vault: RiFileTextLine,
  note: RiStickyNoteLine,
  link: RiLinkM,
  goal: RiFlagLine,
  countdown: RiTimerLine,
};

const CATEGORY_META: Record<
  WidgetCatalogItem["category"],
  { label: string; hint: string }
> = {
  core: { label: "核心", hint: "工作台的基础信息模块" },
  pipeline: { label: "求职流程", hint: "跟进邮件与求职进展" },
  diy: { label: "自定义", hint: "便签、链接、目标与倒计时" },
};

const CATEGORY_ORDER: Array<WidgetCatalogItem["category"]> = [
  "core",
  "pipeline",
  "diy",
];

/** Mirrors components/widgets/registry.tsx so the same module reads the same
 *  in the workspace chrome, settings list and add dialog. */
const WIDGET_GRADIENTS: Record<string, [string, string]> = {
  pulse: ["#458eff", "#2b7fff"],
  quick_actions: ["#ff8904", "#fac800"],
  followups: ["#fac800", "#ff8904"],
  recent_emails: ["#00bcff", "#458eff"],
  strategy_mix: ["#fb64b6", "#c07cff"],
  weekly_activity: ["#00d5be", "#9ae600"],
  recent_contacts: ["#c07cff", "#458eff"],
  resume_vault: ["#458eff", "#00bcff"],
  note: ["#fac800", "#9ae600"],
  link: ["#00bcff", "#00d5be"],
  goal: ["#fb64b6", "#ff8904"],
  countdown: ["#ff8904", "#fb64b6"],
};

const DEFAULT_WIDGET_GRADIENT: [string, string] = ["#c07cff", "#458eff"];

function getWidgetIcon(type: string): RemixiconComponentType {
  return WIDGET_ICONS[type] ?? RiLayoutGridLine;
}

function WidgetGlyph({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const Icon = getWidgetIcon(type);
  const [from, to] = WIDGET_GRADIENTS[type] ?? DEFAULT_WIDGET_GRADIENT;
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-white shadow-card",
        className,
      )}
      style={{ backgroundImage: `linear-gradient(180deg, ${from}, ${to})` }}
    >
      <Icon size={18} aria-hidden />
    </span>
  );
}

function ModulesSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">正在加载工作台模块</span>
      <Skeleton className="h-[62px] w-full rounded-[14px]" />
      <Card>
        <CardContent className="space-y-4 p-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 border-b border-line pb-4 last:border-b-0 last:pb-0"
            >
              <Skeleton className="h-9 w-9 shrink-0 rounded-[10px]" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              <Skeleton className="h-[22px] w-[82px] rounded-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function ModulesTab() {
  const toast = useToast();
  const state = useAsync<ModulesData>(async () => {
    const [widgetsResponse, catalogResponse] = await Promise.all([
      api.widgets.list(),
      api.widgets.catalog(),
    ]);
    return {
      widgets: widgetsResponse.items,
      catalog: catalogResponse.items,
    };
  }, []);

  const [pendingVisibilityId, setPendingVisibilityId] = React.useState<
    number | null
  >(null);
  const visibilityInFlight = React.useRef(false);
  const [reorderPending, setReorderPending] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<WidgetInstance | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const [addPendingType, setAddPendingType] = React.useState<string | null>(
    null,
  );

  const data = state.data;
  const actionsLocked = pendingVisibilityId !== null || reorderPending;

  const catalogByType = React.useMemo(() => {
    return new Map(
      (data?.catalog ?? []).map((item) => [item.type, item] as const),
    );
  }, [data?.catalog]);

  const visibleCount = React.useMemo(
    () => (data?.widgets ?? []).filter((widget) => widget.visible).length,
    [data?.widgets],
  );

  const catalogGroups = React.useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      items: (data?.catalog ?? []).filter(
        (item) => item.category === category,
      ),
    })).filter((group) => group.items.length > 0);
  }, [data?.catalog]);

  async function handleVisibility(
    widget: WidgetInstance,
    visible: boolean,
  ) {
    if (visibilityInFlight.current || pendingVisibilityId !== null) return;
    visibilityInFlight.current = true;
    setPendingVisibilityId(widget.id);
    try {
      const updated = await api.widgets.update(widget.id, { visible });
      state.setData((current) =>
        current
          ? {
              ...current,
              widgets: current.widgets.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      );
      toast.success(visible ? "模块已显示" : "模块已隐藏", widget.title);
    } catch (error) {
      toast.error("更新显示状态失败", getErrorMessage(error));
    } finally {
      visibilityInFlight.current = false;
      setPendingVisibilityId(null);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    if (!data || reorderPending) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= data.widgets.length) return;

    const ids = data.widgets.map((widget) => widget.id);
    [ids[index], ids[targetIndex]] = [ids[targetIndex], ids[index]];

    setReorderPending(true);
    try {
      const response = await api.widgets.reorder(ids);
      state.setData((current) =>
        current ? { ...current, widgets: response.items } : current,
      );
      toast.success("模块顺序已更新");
    } catch (error) {
      toast.error("调整顺序失败", getErrorMessage(error));
    } finally {
      setReorderPending(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleteLoading) return;
    const target = deleteTarget;
    setDeleteLoading(true);
    try {
      await api.widgets.remove(target.id);
      state.setData((current) =>
        current
          ? {
              ...current,
              widgets: current.widgets.filter(
                (widget) => widget.id !== target.id,
              ),
            }
          : current,
      );
      setDeleteTarget(null);
      toast.success("模块已删除", `「${target.title}」已从工作台移除。`);
    } catch (error) {
      toast.error("删除模块失败", getErrorMessage(error));
    } finally {
      setDeleteLoading(false);
    }
  }

  async function refreshWidgetList() {
    try {
      const response = await api.widgets.list();
      state.setData((current) =>
        current ? { ...current, widgets: response.items } : current,
      );
    } catch {
      // The newly created module is already in local state; keep it usable.
    }
  }

  async function handleAdd(item: WidgetCatalogItem) {
    if (addPendingType) return;
    setAddPendingType(item.type);
    try {
      const created = await api.widgets.create({
        widget_type: item.type,
        title: item.default_title,
        span: item.default_span,
        config: item.default_config,
      });
      state.setData((current) =>
        current
          ? { ...current, widgets: [...current.widgets, created] }
          : current,
      );
      setAddOpen(false);
      toast.success("模块已添加", `「${created.title}」已加入工作台。`);
      void refreshWidgetList();
    } catch (error) {
      toast.error("添加模块失败", getErrorMessage(error));
    } finally {
      setAddPendingType(null);
    }
  }

  function closeAddDialog() {
    if (addPendingType) return;
    setAddOpen(false);
  }

  if (state.loading && !data) {
    return <ModulesSkeleton />;
  }

  if (state.error && !data) {
    return (
      <Card>
        <CardContent className="p-0">
          <EmptyState
            icon={RiErrorWarningLine}
            title="工作台模块加载失败"
            description={getErrorMessage(state.error)}
            action={
              <Button
                variant="secondary"
                onClick={() => void state.reload()}
              >
                重试
              </Button>
            }
          />
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return <ModulesSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-[14px] border border-line bg-surface-2 p-4">
        <RiInformationLine
          size={18}
          aria-hidden
          className="mt-0.5 shrink-0 text-ink-3"
        />
        <p className="text-[13px] leading-relaxed text-ink-2">
          工作台由模块组成。你可以在工作台直接增删，也可以在这里统一管理。
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">当前模块</h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
            <span>
              共 {data.widgets.length} 个模块，已显示 {visibleCount} 个
            </span>
            {reorderPending ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
                <Spinner size="sm" />
                正在保存顺序
              </span>
            ) : null}
          </div>
        </div>
        <Button
          data-testid="add-module-settings"
          leadingIcon={RiAddLine}
          onClick={() => setAddOpen(true)}
          className="w-full sm:w-auto"
        >
          添加模块
        </Button>
      </div>

      {data.widgets.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={RiApps2Line}
              title="还没有工作台模块"
              description="前往工作台添加模块，或在这里从模块目录中挑选。"
              action={
                <Link
                  href="/"
                  className="inline-flex h-10 items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  前往工作台
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul>
            {data.widgets.map((widget, index) => {
              const catalogItem = catalogByType.get(widget.widget_type);
              const isVisibilityPending =
                pendingVisibilityId === widget.id;
              return (
                <li
                  key={widget.id}
                  data-testid="module-row"
                  className="flex flex-col gap-3 border-b border-line px-4 py-4 transition-colors duration-150 last:border-b-0 hover:bg-surface-2/60 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <WidgetGlyph type={widget.widget_type} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {widget.title}
                        </p>
                        {!widget.visible ? (
                          <span className="inline-flex h-[20px] shrink-0 items-center rounded-full bg-surface-hover px-2 text-[11px] font-medium text-ink-3">
                            已隐藏
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
                        <span className="inline-flex h-[20px] items-center rounded-full bg-surface-2 px-2 font-medium text-ink-2">
                          {spanLabel(widget.span)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden
                            className={cn(
                              "h-[5px] w-[5px] rounded-full",
                              widget.visible ? "bg-success" : "bg-line-strong",
                            )}
                          />
                          {widget.visible ? "已显示" : "已隐藏"}
                        </span>
                        {catalogItem ? (
                          <span className="sr-only">
                            {catalogItem.name}（{widget.widget_type}）
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5 self-end sm:self-auto">
                    <IconButton
                      icon={RiArrowUpLine}
                      label="上移"
                      size="md"
                      className="h-10 w-10"
                      disabled={
                        index === 0 ||
                        actionsLocked ||
                        deleteLoading ||
                        isVisibilityPending
                      }
                      onClick={() => void handleMove(index, -1)}
                    />
                    <IconButton
                      icon={RiArrowDownLine}
                      label="下移"
                      size="md"
                      className="h-10 w-10"
                      disabled={
                        index === data.widgets.length - 1 ||
                        actionsLocked ||
                        deleteLoading ||
                        isVisibilityPending
                      }
                      onClick={() => void handleMove(index, 1)}
                    />
                    <span
                      aria-hidden
                      className="mx-1.5 h-5 w-px bg-line"
                    />
                    {isVisibilityPending ? (
                      <Spinner size="sm" className="mr-1" />
                    ) : null}
                    <div
                      data-testid="module-visibility"
                      className="flex items-center"
                      onClick={(event) => {
                        const target = event.target as HTMLElement;
                        if (
                          target.closest('[role="switch"]') ||
                          target.closest("label")
                        ) {
                          return;
                        }
                        if (actionsLocked || deleteLoading) return;
                        void handleVisibility(widget, !widget.visible);
                      }}
                    >
                      <Switch
                        label="显示"
                        checked={widget.visible}
                        disabled={
                          actionsLocked || deleteLoading || isVisibilityPending
                        }
                        onChange={(checked) =>
                          void handleVisibility(widget, checked)
                        }
                        className="gap-2"
                      />
                    </div>
                    <IconButton
                      icon={RiDeleteBinLine}
                      label="删除"
                      variant="ghost"
                      size="md"
                      disabled={actionsLocked || deleteLoading}
                      onClick={() => setDeleteTarget(widget)}
                      className="ml-1 h-10 w-10 text-ink-3 hover:bg-danger-soft hover:text-danger"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Dialog
        open={addOpen}
        onClose={closeAddDialog}
        title="添加模块"
        description="从模块目录中选择，添加到工作台后可继续调整顺序和显示状态。"
        size="md"
        footer={
          <Button
            variant="secondary"
            onClick={closeAddDialog}
            disabled={Boolean(addPendingType)}
          >
            完成
          </Button>
        }
      >
        {catalogGroups.length === 0 ? (
          <EmptyState
            icon={RiApps2Line}
            title="暂无可添加的模块"
            description="模块目录暂时为空，请稍后再试。"
          />
        ) : (
          <div className="space-y-5">
            {catalogGroups.map((group) => {
              const meta = CATEGORY_META[group.category];
              return (
                <section key={group.category}>
                  <div className="mb-2">
                    <h3 className="text-[13px] font-semibold text-ink">
                      {meta.label}
                    </h3>
                    <p className="mt-0.5 text-xs text-ink-3">
                      {meta.hint}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {group.items.map((item) => {
                      const adding = addPendingType === item.type;
                      return (
                        <button
                          key={item.type}
                          type="button"
                          disabled={addPendingType !== null}
                          onClick={() => void handleAdd(item)}
                          className="flex w-full items-start gap-3 rounded-[12px] border border-line bg-surface p-3 text-left transition-colors duration-150 hover:border-line-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <WidgetGlyph type={item.type} />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-semibold text-ink">
                                {item.name}
                              </span>
                              <span className="inline-flex h-[20px] items-center rounded-full bg-surface-2 px-2 text-[11px] font-medium text-ink-3">
                                默认 {spanLabel(item.default_span)}
                              </span>
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-ink-3">
                              {item.description}
                            </span>
                          </span>
                          <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-3">
                            {adding ? (
                              <Spinner size="sm" />
                            ) : (
                              <RiAddLine size={16} aria-hidden />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleteLoading) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除这个模块？"
        description={
          deleteTarget
            ? `「${deleteTarget.title}」会从工作台移除，之后仍可从「添加模块」中重新加入。`
            : undefined
        }
        confirmLabel="确认删除"
        tone="danger"
        loading={deleteLoading}
      />
    </div>
  );
}
