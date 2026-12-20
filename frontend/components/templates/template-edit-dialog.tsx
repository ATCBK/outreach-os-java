"use client";

import * as React from "react";
import {
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  Skeleton,
  Switch,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/api";
import { strategyMeta } from "@/lib/format";
import type { EmailTemplate } from "@/lib/types";
import { StrategyTile } from "./strategy-tile";

interface TemplateEditDialogProps {
  open: boolean;
  templateId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

interface EditForm {
  name: string;
  subject_template: string;
  body_template: string;
  is_active: boolean;
}

interface FormErrors {
  name?: string;
  subject_template?: string;
  body_template?: string;
}

const emptyForm: EditForm = {
  name: "",
  subject_template: "",
  body_template: "",
  is_active: true,
};

export function TemplateEditDialog({
  open,
  templateId,
  onClose,
  onSaved,
}: TemplateEditDialogProps) {
  const toast = useToast();
  const [data, setData] = React.useState<EmailTemplate | null>(null);
  const [form, setForm] = React.useState<EditForm>(emptyForm);
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [reloadToken, setReloadToken] = React.useState(0);

  React.useEffect(() => {
    if (!open) {
      setData(null);
      setForm(emptyForm);
      setErrors({});
      setLoading(false);
      setLoadError(null);
      setActionError(null);
      setSaving(false);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open || templateId == null) return;
    let alive = true;

    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setErrors({});
    setData(null);

    api.templates
      .get(templateId)
      .then((template) => {
        if (!alive) return;
        setData(template);
        setForm({
          name: template.name,
          subject_template: template.subject_template,
          body_template: template.body_template,
          is_active: template.is_active,
        });
      })
      .catch((err: unknown) => {
        if (alive) {
          setLoadError(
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

  const updateField = <K extends keyof EditForm>(
    key: K,
    value: EditForm[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setActionError(null);
    if (key in errors) {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const handleSave = async () => {
    if (!data) return;
    const nextErrors: FormErrors = {};
    if (!form.name.trim()) nextErrors.name = "请填写模板名称";
    if (!form.subject_template.trim()) {
      nextErrors.subject_template = "请填写邮件主题模板";
    }
    if (!form.body_template.trim()) {
      nextErrors.body_template = "请填写邮件正文模板";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setActionError(null);
    try {
      await api.templates.update(data.id, {
        name: form.name.trim(),
        subject_template: form.subject_template.trim(),
        body_template: form.body_template,
        is_active: form.is_active,
      });
      toast.success("模板已保存");
      onSaved();
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "保存失败，请稍后重试";
      setActionError(message);
      toast.error("模板保存失败", message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="编辑模板"
      description="调整模板文案与启用状态；策略类型由模板创建时确定。"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button
            data-testid="template-save"
            loading={saving}
            disabled={!data || loading}
            onClick={() => void handleSave()}
          >
            保存模板
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-16 w-full" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-52 w-full" />
          </div>
        </div>
      ) : loadError ? (
        <EmptyState
          icon={RiErrorWarningLine}
          title="模板加载失败"
          description={loadError}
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
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-2 p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <StrategyTile code={data.strategy_type} />
              <div className="min-w-0">
                <p className="text-xs text-ink-3">策略类型（只读）</p>
                <p className="mt-0.5 text-[13px] font-medium text-ink">
                  {meta ? `${meta.code} · ${meta.name}` : "未知策略"}
                </p>
              </div>
            </div>
            <Switch
              label="启用"
              checked={form.is_active}
              onChange={(checked) => updateField("is_active", checked)}
              className="gap-2"
            />
          </div>

          <Input
            label="模板名称"
            value={form.name}
            maxLength={100}
            error={errors.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="例如：A 标准版"
          />

          <Input
            label="邮件主题模板"
            value={form.subject_template}
            maxLength={500}
            error={errors.subject_template}
            onChange={(event) =>
              updateField("subject_template", event.target.value)
            }
            placeholder="例如：AI Agent 研发实习咨询｜2028届"
          />

          <p className="rounded-[10px] border border-line bg-accent-soft px-3 py-2 text-xs leading-relaxed text-ink-2">
            常用变量：{" "}
            <span className="font-mono text-[11px] text-accent">
              my_name, my_school, my_github, contact_name, contact_company,
              signature
            </span>
            。变量缺失会留空，C/D/E 类必须使用真实的个性化内容。
          </p>

          <Textarea
            label="邮件正文模板"
            rows={9}
            value={form.body_template}
            error={errors.body_template}
            onChange={(event) =>
              updateField("body_template", event.target.value)
            }
            hint={"使用 {{变量}} 占位；保存后会按模板生成，不会自动发送。"}
          />

          {actionError ? (
            <p className="rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
              {actionError}
            </p>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
