"use client";

import * as React from "react";
import {
  Button,
  Dialog,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/api";
import { STRATEGY_META, STRATEGY_ORDER } from "@/lib/format";
import type { StrategyType, TemplateType } from "@/lib/types";

interface TemplateCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

interface CreateForm {
  name: string;
  strategy_type: StrategyType;
  template_type: TemplateType;
  description: string;
  subject_template: string;
  body_template: string;
  is_active: boolean;
}

interface FormErrors {
  name?: string;
  subject_template?: string;
  body_template?: string;
}

const emptyForm: CreateForm = {
  name: "",
  strategy_type: "A",
  template_type: "initial",
  description: "",
  subject_template: "",
  body_template: "",
  is_active: true,
};

function extractVariables(subject: string, body: string): string {
  const matches = new Set<string>();
  const pattern = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  for (const text of [subject, body]) {
    let match = pattern.exec(text);
    while (match) {
      matches.add(match[1]);
      match = pattern.exec(text);
    }
    pattern.lastIndex = 0;
  }
  return Array.from(matches).join(", ");
}

export function TemplateCreateDialog({
  open,
  onClose,
  onCreated,
}: TemplateCreateDialogProps) {
  const toast = useToast();
  const [form, setForm] = React.useState<CreateForm>(emptyForm);
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [saving, setSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setForm(emptyForm);
      setErrors({});
      setSaving(false);
      setActionError(null);
    }
  }, [open]);

  const validate = () => {
    const next: FormErrors = {};
    if (!form.name.trim()) next.name = "请填写模板名称";
    if (!form.subject_template.trim()) next.subject_template = "请填写主题模板";
    if (!form.body_template.trim()) next.body_template = "请填写正文模板";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    setActionError(null);
    try {
      await api.templates.create({
        name: form.name.trim(),
        strategy_type: form.strategy_type,
        template_type: form.template_type,
        description: form.description.trim() || undefined,
        subject_template: form.subject_template.trim(),
        body_template: form.body_template,
        variables:
          extractVariables(form.subject_template, form.body_template) ||
          undefined,
        is_active: form.is_active,
      });
      toast.success("模板已创建", "写邮件时可在对应策略下选择它。");
      onCreated();
      onClose();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "创建失败，请稍后重试";
      setActionError(message);
      toast.error("创建模板失败", message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="新建模板"
      description="在六种策略下增加一个可复用的版本；变量使用 {{变量名}} 占位。"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button
            onClick={() => void handleSave()}
            loading={saving}
            data-testid="template-create-submit"
          >
            创建模板
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="模板名称"
            data-testid="template-create-name"
            placeholder="例如：A 技术岗精简版"
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            error={errors.name}
          />
          <Select
            label="所属策略"
            value={form.strategy_type}
            options={STRATEGY_ORDER.map((code) => ({
              value: code,
              label: `${code} · ${STRATEGY_META[code].name}`,
            }))}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                strategy_type: event.target.value as StrategyType,
              }))
            }
            hint={
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      STRATEGY_META[form.strategy_type].color,
                  }}
                />
                同一策略可以有多个模板，写邮件时手动选择。
              </span>
            }
          />
          <Select
            label="模板类型"
            value={form.template_type}
            options={[
              { value: "initial", label: "首封邮件" },
              { value: "follow_up", label: "跟进邮件" },
            ]}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                template_type: event.target.value as TemplateType,
              }))
            }
            hint="跟进邮件只用于跟进提醒，不会进入批量首次发送。"
            data-testid="template-create-type"
          />
        </div>

        <Input
          label="简介（可选）"
          placeholder="这个版本适合什么场景？"
          value={form.description}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              description: event.target.value,
            }))
          }
        />

        <Input
          label="邮件主题模板"
          placeholder="例如：AI Agent 研发实习咨询｜2028届"
          value={form.subject_template}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              subject_template: event.target.value,
            }))
          }
          error={errors.subject_template}
        />

        <Textarea
          label="正文模板"
          rows={12}
          placeholder={
            "您好！\n\n我是{{ my_name }}，……\n\n感谢阅读！\n\n{{ my_name }}"
          }
          hint="可用变量：my_name, my_school, my_github, contact_name, contact_company, signature，以及自定义变量。"
          value={form.body_template}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              body_template: event.target.value,
            }))
          }
          error={errors.body_template}
        />

        <Switch
          label="启用模板"
          description="停用后不会出现在写邮件的模板选择中。"
          checked={form.is_active}
          onChange={(checked) =>
            setForm((current) => ({ ...current, is_active: checked }))
          }
        />

        {actionError ? (
          <p className="rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
            {actionError}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
