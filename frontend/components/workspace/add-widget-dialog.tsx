"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { WidgetCatalogItem } from "@/lib/types";
import { Button, Dialog } from "@/components/ui";
import { useToast } from "@/components/providers";
import {
  getCatalogIcon,
  getWidgetRenderer,
  getWidgetTile,
} from "@/components/widgets/registry";
import { toErrorMessage } from "./utils";

interface AddWidgetDialogProps {
  open: boolean;
  onClose: () => void;
  catalog: WidgetCatalogItem[];
  onAdded: () => Promise<void> | void;
}

const GROUPS: Array<{
  key: WidgetCatalogItem["category"];
  label: string;
  hint?: string;
}> = [
  { key: "core", label: "概览" },
  { key: "pipeline", label: "求职流程" },
  { key: "diy", label: "自定义", hint: "把自己需要的信息固定在开始页" },
];

export function AddWidgetDialog({
  open,
  onClose,
  catalog,
  onAdded,
}: AddWidgetDialogProps) {
  const toast = useToast();
  const [addingType, setAddingType] = useState<string | null>(null);

  async function handleAdd(item: WidgetCatalogItem) {
    if (addingType) return;
    setAddingType(item.type);
    try {
      await api.widgets.create({
        widget_type: item.type,
        title: item.default_title,
        span: item.default_span,
        config: item.default_config,
      });
      toast.success("模块已添加", `「${item.name}」已放到工作台末尾`);
      await onAdded();
    } catch (error) {
      toast.error("添加失败", toErrorMessage(error));
    } finally {
      setAddingType(null);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="添加模块"
      description="选择一个模块，它会出现在工作台末尾。可以连续添加多个。"
      footer={
        <>
          <p className="mr-auto text-xs leading-relaxed text-ink-3">
            添加后可在工作台调整位置、宽度与显示配置。
          </p>
          <Button variant="secondary" onClick={onClose}>
            完成
          </Button>
        </>
      }
    >
      <div className="space-y-5 pb-1">
        {catalog.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-line px-4 py-8 text-center text-[13px] text-ink-3">
            模块目录暂时为空。
          </p>
        ) : null}

        {GROUPS.map((group) => {
          const items = catalog.filter((item) => item.category === group.key);
          if (items.length === 0) return null;
          return (
            <section key={group.key}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-[13px] font-semibold text-ink">
                    {group.label}
                  </h3>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-3">
                    {items.length}
                  </span>
                </div>
                {group.hint ? (
                  <p className="text-[11px] text-ink-3">{group.hint}</p>
                ) : null}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {items.map((item) => {
                  const Icon =
                    getWidgetRenderer(item.type)?.icon ??
                    getCatalogIcon(item.icon);
                  return (
                    <article
                      key={item.type}
                      className="flex items-start gap-3 rounded-[14px] border border-line bg-surface-2 p-3.5 transition-colors duration-150 hover:bg-surface-hover"
                    >
                      <span
                        aria-hidden
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-surface text-ink-2"
                      >
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[13px] font-semibold text-ink">
                          {item.name}
                        </h4>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                          {item.description}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={addingType === item.type}
                        disabled={
                          addingType !== null && addingType !== item.type
                        }
                        onClick={() => void handleAdd(item)}
                        data-testid={`add-widget-${item.type}`}
                        className="bg-surface"
                      >
                        添加
                      </Button>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
