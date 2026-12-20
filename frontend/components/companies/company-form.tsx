"use client";

import { useState, type FormEvent } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import type { Company } from "@/lib/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface CompanyFormValues {
  name: string;
  email: string;
  website: string;
  city: string;
  description: string;
  funding_stage: string;
  company_size: string;
  priority: number | null;
  notes: string;
}

type FieldErrors = Partial<Record<"name" | "email", string>>;

export interface CompanyFormProps {
  initialCompany?: Company | null;
  submitting: boolean;
  serverError?: string | null;
  onSubmit: (values: CompanyFormValues) => void | Promise<void>;
  onCancel: () => void;
}

const priorityOptions = [
  { value: "", label: "未分级" },
  { value: "1", label: "Tier 1 · 最高" },
  { value: "2", label: "Tier 2 · 关注" },
  { value: "3", label: "Tier 3 · 常规" },
];

function textValue(value?: string | null): string {
  return value ?? "";
}

export function CompanyForm({
  initialCompany,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: CompanyFormProps) {
  const [values, setValues] = useState<CompanyFormValues>({
    name: textValue(initialCompany?.name),
    email: textValue(initialCompany?.email),
    website: textValue(initialCompany?.website),
    city: textValue(initialCompany?.city),
    description: textValue(initialCompany?.description),
    funding_stage: textValue(initialCompany?.funding_stage),
    company_size: textValue(initialCompany?.company_size),
    priority: initialCompany?.priority ?? null,
    notes: textValue(initialCompany?.notes),
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  function clearFieldError(field: "name" | "email") {
    setErrors((previous) =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
  }

  function updateField<K extends keyof CompanyFormValues>(
    key: K,
    value: CompanyFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    if (key === "name" || key === "email") {
      clearFieldError(key);
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors = {};
    if (!values.name.trim()) nextErrors.name = "请输入公司名称";
    if (
      values.email.trim() &&
      !EMAIL_PATTERN.test(values.email.trim())
    ) {
      nextErrors.email = "请输入有效的邮箱地址";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit({
      name: values.name.trim(),
      email: values.email.trim(),
      website: values.website.trim(),
      city: values.city.trim(),
      description: values.description.trim(),
      funding_stage: values.funding_stage.trim(),
      company_size: values.company_size.trim(),
      priority: values.priority,
      notes: values.notes.trim(),
    });
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      {serverError ? (
        <div
          role="alert"
          className="rounded-[12px] border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13px] leading-relaxed text-danger"
        >
          {serverError}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={
            <>
              公司名称 <span className="text-danger">*</span>
            </>
          }
          value={values.name}
          onChange={(event) => updateField("name", event.target.value)}
          placeholder="例如：澜舟智研"
          autoComplete="organization"
          aria-required="true"
          error={errors.name}
          disabled={submitting}
          data-testid="company-form-name"
        />
        <Input
          label="招聘邮箱"
          type="email"
          inputMode="email"
          value={values.email}
          onChange={(event) => updateField("email", event.target.value)}
          placeholder="hr@company.com"
          autoComplete="email"
          error={errors.email}
          hint={errors.email ? undefined : "可留空；用于发信时需要合法邮箱"}
          disabled={submitting}
          data-testid="company-form-email"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="官网"
          type="text"
          inputMode="url"
          value={values.website}
          onChange={(event) => updateField("website", event.target.value)}
          placeholder="company.com"
          autoComplete="url"
          disabled={submitting}
        />
        <Input
          label="城市"
          value={values.city}
          onChange={(event) => updateField("city", event.target.value)}
          placeholder="例如：北京"
          autoComplete="address-level2"
          disabled={submitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="融资阶段"
          value={values.funding_stage}
          onChange={(event) =>
            updateField("funding_stage", event.target.value)
          }
          placeholder="例如：A 轮"
          disabled={submitting}
        />
        <Input
          label="团队规模"
          value={values.company_size}
          onChange={(event) =>
            updateField("company_size", event.target.value)
          }
          placeholder="例如：50-200 人"
          disabled={submitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="优先级"
          options={priorityOptions}
          value={values.priority === null ? "" : String(values.priority)}
          onChange={(event) =>
            updateField(
              "priority",
              event.target.value === "" ? null : Number(event.target.value),
            )
          }
          disabled={submitting}
        />
      </div>

      <Textarea
        label="业务描述"
        rows={3}
        value={values.description}
        onChange={(event) => updateField("description", event.target.value)}
        placeholder="用一两句话描述公司业务与招聘方向"
        disabled={submitting}
      />

      <Textarea
        label="备注"
        rows={3}
        value={values.notes}
        onChange={(event) => updateField("notes", event.target.value)}
        placeholder="记录线索来源、联系人或跟进提醒"
        disabled={submitting}
      />

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={submitting}
          className="w-full sm:w-auto"
        >
          取消
        </Button>
        <Button
          type="submit"
          loading={submitting}
          className="w-full sm:w-auto"
          data-testid="company-form-submit"
        >
          {initialCompany ? "保存修改" : "添加公司"}
        </Button>
      </div>
    </form>
  );
}
