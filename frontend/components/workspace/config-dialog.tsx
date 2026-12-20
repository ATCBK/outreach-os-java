"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { WidgetCatalogItem, WidgetInstance } from "@/lib/types";
import { Button, Dialog, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/providers";
import { getWidgetIcon, getWidgetTile } from "@/components/widgets/registry";
import { spanOptions, toErrorMessage } from "./utils";

interface ConfigDialogProps {
  widget: WidgetInstance;
  catalogItem?: WidgetCatalogItem;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

function initialValues(
  widget: WidgetInstance,
  catalogItem?: WidgetCatalogItem,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of catalogItem?.config_fields ?? []) {
    const raw = widget.config?.[field.key];
    values[field.key] = raw === undefined || raw === null ? "" : String(raw);
  }
  return values;
}

export function ConfigDialog({
  widget,
  catalogItem,
  onClose,
  onSaved,
}: ConfigDialogProps) {
  const toast = useToast();
  const fields = catalogItem?.config_fields ?? [];
  const WidgetIcon = getWidgetIcon(widget.widget_type);
  const tile = getWidgetTile(widget.widget_type);

  const [title, setTitle] = useState(widget.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [span, setSpan] = useState(String(widget.span));
  const [values, setValues] = useState<Record<string, string>>(() =>
    initialValues(widget, catalogItem),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function setFieldValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function handleSave() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError("请输入模块标题");
      return;
    }

    const errors: Record<string, string> = {};
    const config: Record<string, unknown> = { ...widget.config };

    for (const field of fields) {
      const raw = values[field.key] ?? "";
      if (field.type === "number") {
        const text = raw.trim();
        if (!text) {
          delete config[field.key];
          continue;
        }
        const parsed = Number(text);
        if (!Number.isFinite(parsed)) {
          errors[field.key] = "请输入有效数字";
          continue;
        }
        if (
          field.min !== undefined &&
          field.min !== null &&
          parsed < field.min
        ) {
          errors[field.key] = `不能小于 ${field.min}`;
          continue;
        }
        if (
          field.max !== undefined &&
          field.max !== null &&
          parsed > field.max
        ) {
          errors[field.key] = `不能大于 ${field.max}`;
          continue;
        }
        config[field.key] = parsed;
      } else {
        config[field.key] = raw;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      await api.widgets.update(widget.id, {
        title: trimmedTitle,
        span: Number(span),
        config,
      });
      toast.success("模块已更新", `「${trimmedTitle}」的配置已保存`);
      await onSaved();
      onClose();
    } catch (error) {
      toast.error("保存失败", toErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      title="配置模块"
      description="调整模块标题、宽度与显示配置。"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button
            onClick={() => void handleSave()}
            loading={saving}
            data-testid="widget-config-save"
          >
            保存
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface-2 p-3.5">
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-surface text-ink-2"
          >
            <WidgetIcon size={16} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {widget.title}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-ink-3">
              {catalogItem?.name ?? "自定义模块"} · {span} 栏宽度
            </p>
          </div>
        </div>

        <Input
          label="模块标题"
          value={title}
          maxLength={200}
          placeholder="给模块起个名字"
          error={titleError ?? undefined}
          onChange={(event) => {
            setTitle(event.target.value);
            if (titleError) setTitleError(null);
          }}
        />

        <Select
          label="模块宽度"
          value={String(span)}
          options={spanOptions(Number(span), widget.widget_type)}
          hint={
            widget.widget_type === "strategy_mix" ||
            widget.widget_type === "weekly_activity"
              ? "图表模块至少占 1/2 宽，否则图例会挤在一起。"
              : "宽度按 12 栏网格计算。"
          }
          onChange={(event) => setSpan(event.target.value)}
        />

        {fields.length > 0 ? (
          <div className="space-y-4 border-t border-line pt-4">
            {fields.map((field) => {
              const value = values[field.key] ?? "";
              const error = fieldErrors[field.key];

              if (field.type === "textarea") {
                return (
                  <Textarea
                    key={field.key}
                    label={field.label}
                    rows={4}
                    value={value}
                    placeholder={field.placeholder}
                    error={error}
                    onChange={(event) =>
                      setFieldValue(field.key, event.target.value)
                    }
                  />
                );
              }

              if (field.type === "select") {
                return (
                  <Select
                    key={field.key}
                    label={field.label}
                    value={value}
                    options={(field.options ?? []).map((option) => ({
                      value: option.value,
                      label: option.label,
                    }))}
                    error={error}
                    onChange={(event) =>
                      setFieldValue(field.key, event.target.value)
                    }
                  />
                );
              }

              const inputType =
                field.type === "number"
                  ? "number"
                  : field.type === "date"
                    ? "date"
                    : field.type === "url"
                      ? "url"
                      : "text";

              return (
                <Input
                  key={field.key}
                  label={field.label}
                  type={inputType}
                  value={value}
                  placeholder={field.placeholder}
                  min={field.min}
                  max={field.max}
                  error={error}
                  onChange={(event) =>
                    setFieldValue(field.key, event.target.value)
                  }
                />
              );
            })}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
