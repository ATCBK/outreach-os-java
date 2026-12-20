"use client";

import { useCallback, useRef, useState } from "react";
import {
  RiAddLine,
  RiErrorWarningLine,
  RiLayoutGridLine,
  RiRefreshLine,
} from "@remixicon/react";
import { api } from "@/lib/api";
import type {
  DashboardSnapshot,
  Profile,
  WidgetCatalogItem,
  WidgetInstance,
} from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { AddWidgetDialog } from "@/components/workspace/add-widget-dialog";
import { ConfigDialog } from "@/components/workspace/config-dialog";
import { WidgetGrid } from "@/components/workspace/widget-grid";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { toErrorMessage } from "@/components/workspace/utils";

interface WorkspaceData {
  snapshot: DashboardSnapshot;
  widgets: WidgetInstance[];
  catalog: WidgetCatalogItem[];
  profile: Profile | null;
}

export default function WorkspacePage() {
  const toast = useToast();

  const { data, loading, error, reload, setData } = useAsync<WorkspaceData>(
    async () => {
      const [snapshot, widgets, catalog, profile] = await Promise.all([
        api.dashboard.snapshot(),
        api.widgets.list(),
        api.widgets.catalog(),
        api.profile.get().catch(() => null),
      ]);
      return {
        snapshot,
        widgets: widgets.items,
        catalog: catalog.items,
        profile,
      };
    },
    [],
  );

  const [editing, setEditing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [configTarget, setConfigTarget] = useState<WidgetInstance | null>(null);
  const [removeTarget, setRemoveTarget] = useState<WidgetInstance | null>(null);
  const [removing, setRemoving] = useState(false);
  const reorderingRef = useRef(false);

  const widgets = (data?.widgets ?? []).filter((widget) => widget.visible);
  const configCatalogItem = configTarget
    ? data?.catalog.find((item) => item.type === configTarget.widget_type)
    : undefined;

  const handleWidgetsChanged = useCallback(async () => {
    try {
      const result = await api.widgets.list();
      setData((current) =>
        current ? { ...current, widgets: result.items } : current,
      );
    } catch (refreshError) {
      toast.error("刷新模块失败", toErrorMessage(refreshError));
    }
  }, [setData, toast]);

  async function handleMove(widget: WidgetInstance, direction: -1 | 1) {
    const current = data?.widgets;
    if (!current || reorderingRef.current) return;

    const visible = current.filter((item) => item.visible);
    const index = visible.findIndex((item) => item.id === widget.id);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= visible.length) return;

    const nextVisible = [...visible];
    const [moved] = nextVisible.splice(index, 1);
    nextVisible.splice(targetIndex, 0, moved);

    // Keep hidden widgets in their slots so persisted positions stay unique.
    let cursor = 0;
    const nextFull = current.map((item) =>
      item.visible ? nextVisible[cursor++] : item,
    );

    reorderingRef.current = true;
    setData((state) => (state ? { ...state, widgets: nextFull } : state));
    try {
      const result = await api.widgets.reorder(nextFull.map((item) => item.id));
      setData((state) =>
        state ? { ...state, widgets: result.items } : state,
      );
      toast.success("模块顺序已更新");
    } catch (moveError) {
      setData((state) => (state ? { ...state, widgets: current } : state));
      toast.error("排序失败", toErrorMessage(moveError));
    } finally {
      reorderingRef.current = false;
    }
  }

  async function handleConfirmRemove() {
    const target = removeTarget;
    if (!target) return;

    setRemoving(true);
    try {
      await api.widgets.remove(target.id);
      setData((state) =>
        state
          ? {
              ...state,
              widgets: state.widgets.filter((item) => item.id !== target.id),
            }
          : state,
      );
      setRemoveTarget(null);
      toast.success("模块已移除", `「${target.title}」已从工作台移除`);
      await handleWidgetsChanged();
    } catch (removeError) {
      toast.error("移除失败", toErrorMessage(removeError));
    } finally {
      setRemoving(false);
    }
  }

  const showSkeleton = loading && !data;
  const showError = !loading && !data && Boolean(error);

  return (
    <div data-testid="workspace-page" className="space-y-6">
      <WorkspaceHeader
        profileName={data?.profile?.full_name}
        editing={editing}
        disabled={!data}
        onToggleEditing={() => setEditing((value) => !value)}
        onAddWidget={() => setAddOpen(true)}
      />

      {showSkeleton ? (
        <WorkspaceSkeleton />
      ) : showError ? (
        <Card>
          <EmptyState
            icon={RiErrorWarningLine}
            title="工作台加载失败"
            description={error ?? "请稍后重试"}
            action={
              <Button
                variant="secondary"
                leadingIcon={RiRefreshLine}
                onClick={() => void reload()}
              >
                重新加载
              </Button>
            }
          />
        </Card>
      ) : !data ? null : widgets.length === 0 ? (
        <Card>
          <EmptyState
            icon={RiLayoutGridLine}
            title="工作台还是空的"
            description="从模块目录里挑几个，把工作台搭成你自己的样子。"
            action={
              <Button
                variant="primary"
                leadingIcon={RiAddLine}
                onClick={() => setAddOpen(true)}
              >
                添加模块
              </Button>
            }
          />
        </Card>
      ) : (
        <WidgetGrid
          widgets={widgets}
          snapshot={data.snapshot}
          editing={editing}
          onConfigure={(widget) => setConfigTarget(widget)}
          onMove={(widget, direction) => void handleMove(widget, direction)}
          onRemove={(widget) => setRemoveTarget(widget)}
        />
      )}

      <AddWidgetDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        catalog={data?.catalog ?? []}
        onAdded={handleWidgetsChanged}
      />

      {configTarget ? (
        <ConfigDialog
          key={configTarget.id}
          widget={configTarget}
          catalogItem={configCatalogItem}
          onClose={() => setConfigTarget(null)}
          onSaved={handleWidgetsChanged}
        />
      ) : null}

      <ConfirmDialog
        open={removeTarget !== null}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
        onConfirm={() => void handleConfirmRemove()}
        title="移除模块"
        description={
          removeTarget
            ? `确定从工作台移除「${removeTarget.title}」吗？`
            : undefined
        }
        confirmLabel="移除"
        loading={removing}
        tone="danger"
      />
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <p role="status" className="sr-only">
        正在加载工作台
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Skeleton className="h-52 rounded-[16px] md:col-span-12" />
        <Skeleton className="h-56 rounded-[16px] md:col-span-4" />
        <Skeleton className="h-56 rounded-[16px] md:col-span-8" />
        <Skeleton className="h-64 rounded-[16px] md:col-span-4" />
        <Skeleton className="h-64 rounded-[16px] md:col-span-8" />
        <Skeleton className="h-64 rounded-[16px] md:col-span-8" />
        <Skeleton className="h-64 rounded-[16px] md:col-span-4" />
        <Skeleton className="h-48 rounded-[16px] md:col-span-4" />
        <Skeleton className="h-48 rounded-[16px] md:col-span-8" />
      </div>
    </div>
  );
}
