"use client";

import { useState, type FormEvent } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/format";
import type { Contact, ContactCategory } from "@/lib/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactFormValues {
  name: string;
  email: string;
  company: string;
  title: string;
  category: ContactCategory;
  tags: string;
  notes: string;
}

type FieldErrors = Partial<Record<"name" | "email", string>>;

export interface ContactFormProps {
  initialContact?: Contact | null;
  submitting: boolean;
  serverError?: string | null;
  onSubmit: (values: ContactFormValues) => void | Promise<void>;
  onCancel: () => void;
}

const categoryOptions = CATEGORY_ORDER.map((category) => ({
  value: category,
  label: CATEGORY_META[category].label,
}));

export function ContactForm({
  initialContact,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [values, setValues] = useState<ContactFormValues>({
    name: initialContact?.name ?? "",
    email: initialContact?.email ?? "",
    company: initialContact?.company ?? "",
    title: initialContact?.title ?? "",
    category: initialContact?.category ?? "general",
    tags: initialContact?.tags ?? "",
    notes: initialContact?.notes ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  function clearFieldError(field: "name" | "email") {
    setErrors((previous) =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
  }

  function updateField<K extends keyof ContactFormValues>(
    key: K,
    value: ContactFormValues[K],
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
    if (!values.name.trim()) nextErrors.name = "请输入姓名";
    if (!values.email.trim()) {
      nextErrors.email = "请输入邮箱";
    } else if (!EMAIL_PATTERN.test(values.email.trim())) {
      nextErrors.email = "请输入有效的邮箱地址";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit({
      name: values.name.trim(),
      email: values.email.trim(),
      company: values.company.trim(),
      title: values.title.trim(),
      category: values.category,
      tags: values.tags.trim(),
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
              姓名 <span className="text-danger">*</span>
            </>
          }
          value={values.name}
          onChange={(event) => updateField("name", event.target.value)}
          placeholder="例如：李闻"
          autoComplete="name"
          aria-required="true"
          error={errors.name}
          disabled={submitting}
          data-testid="contact-form-name"
        />
        <Input
          label={
            <>
              邮箱 <span className="text-danger">*</span>
            </>
          }
          type="email"
          inputMode="email"
          value={values.email}
          onChange={(event) => updateField("email", event.target.value)}
          placeholder="name@company.com"
          autoComplete="email"
          aria-required="true"
          error={errors.email}
          disabled={submitting}
          data-testid="contact-form-email"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="公司"
          value={values.company}
          onChange={(event) => updateField("company", event.target.value)}
          placeholder="例如：澜舟智研"
          autoComplete="organization"
          disabled={submitting}
        />
        <Input
          label="职位"
          value={values.title}
          onChange={(event) => updateField("title", event.target.value)}
          placeholder="例如：招聘负责人"
          autoComplete="organization-title"
          disabled={submitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="分类"
          options={categoryOptions}
          value={values.category}
          onChange={(event) =>
            updateField(
              "category",
              event.target.value as ContactCategory,
            )
          }
          disabled={submitting}
        />
        <Input
          label="标签"
          value={values.tags}
          onChange={(event) => updateField("tags", event.target.value)}
          placeholder="ai, hiring"
          hint="多个标签用英文逗号分隔"
          disabled={submitting}
        />
      </div>

      <Textarea
        label="备注"
        rows={3}
        value={values.notes}
        onChange={(event) => updateField("notes", event.target.value)}
        placeholder="记录沟通背景、共同话题或注意事项"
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
          data-testid="contact-form-submit"
        >
          {initialContact ? "保存修改" : "添加联系人"}
        </Button>
      </div>
    </form>
  );
}
