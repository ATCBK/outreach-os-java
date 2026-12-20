"use client";

import * as React from "react";
import {
  RiErrorWarningLine,
  RiGithubLine,
  RiLinksLine,
  RiSaveLine,
  RiUserStarLine,
} from "@remixicon/react";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { formatRelative } from "@/lib/format";
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Progress,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { getErrorMessage } from "./utils";

type ProfileFieldKey = Exclude<keyof Profile, "updated_at">;
type ProfileForm = Record<ProfileFieldKey, string>;
type FieldErrors = Partial<Record<ProfileFieldKey, string>>;

interface ProfileFieldDef {
  key: ProfileFieldKey;
  label: string;
}

const PROFILE_FIELDS: ProfileFieldDef[] = [
  { key: "full_name", label: "姓名" },
  { key: "headline", label: "一句话介绍" },
  { key: "email", label: "邮箱" },
  { key: "phone", label: "电话" },
  { key: "school", label: "学校" },
  { key: "major", label: "专业" },
  { key: "graduation_year", label: "毕业年份" },
  { key: "github_url", label: "GitHub" },
  { key: "portfolio_url", label: "作品集" },
  { key: "signature", label: "邮件签名" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldId(key: ProfileFieldKey): string {
  return `profile-field-${key}`;
}

function toForm(profile: Profile): ProfileForm {
  return {
    full_name: profile.full_name ?? "",
    headline: profile.headline ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    school: profile.school ?? "",
    major: profile.major ?? "",
    graduation_year: profile.graduation_year ?? "",
    github_url: profile.github_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
    signature: profile.signature ?? "",
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

function validateField(
  key: ProfileFieldKey,
  value: string,
): string | undefined {
  const trimmed = value.trim();
  if (key === "full_name" && !trimmed) {
    return "请填写姓名";
  }
  if (key === "email" && trimmed && !EMAIL_PATTERN.test(trimmed)) {
    return "请输入有效的邮箱地址";
  }
  if (
    (key === "github_url" || key === "portfolio_url") &&
    trimmed &&
    !isHttpUrl(trimmed)
  ) {
    return "请输入以 http:// 或 https:// 开头的有效链接";
  }
  return undefined;
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">正在加载个人档案</span>
      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-[12px]" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-7 w-14" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-3 w-3/4" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-10 w-full rounded-[10px]" />
              </div>
            ))}
            <div className="space-y-2 sm:col-span-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-[112px] w-full rounded-[10px]" />
            </div>
          </div>
          <div className="mt-6 flex justify-end border-t border-line pt-5">
            <Skeleton className="h-10 w-24 rounded-[10px]" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ProfileTab() {
  const toast = useToast();
  const profileState = useAsync<Profile>(() => api.profile.get(), []);
  const [form, setForm] = React.useState<ProfileForm | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!profileState.data) return;
    setForm(toForm(profileState.data));
    setErrors({});
  }, [profileState.data]);

  const dirty = React.useMemo(() => {
    if (!profileState.data || !form) return false;
    return PROFILE_FIELDS.some(
      ({ key }) => form[key] !== (profileState.data?.[key] ?? ""),
    );
  }, [form, profileState.data]);

  const completeness = React.useMemo(() => {
    if (!form) {
      return { filled: 0, total: PROFILE_FIELDS.length, percent: 0, hint: "" };
    }
    const missing = PROFILE_FIELDS.filter(
      ({ key }) => !form[key].trim(),
    ).map(({ label }) => label);
    const filled = PROFILE_FIELDS.length - missing.length;
    const percent = Math.round((filled / PROFILE_FIELDS.length) * 100);
    const hint =
      missing.length === 0
        ? "档案已完整，生成的邮件会自动带上这些信息。"
        : `还差 ${missing.length} 项：${missing.slice(0, 3).join("、")}${
            missing.length > 3 ? "等" : ""
          }。补全后邮件会更可信。`;
    return { filled, total: PROFILE_FIELDS.length, percent, hint };
  }, [form]);

  const signaturePreview =
    form?.signature.trim() ||
    [form?.full_name, form?.github_url].filter(Boolean).join("\n") ||
    "此致";

  function updateField(key: ProfileFieldKey, value: string) {
    setForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleBlur(key: ProfileFieldKey) {
    if (!form) return;
    const message = validateField(key, form[key]);
    setErrors((current) => {
      const next = { ...current };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || saving) return;

    const nextErrors: FieldErrors = {};
    PROFILE_FIELDS.forEach(({ key }) => {
      const message = validateField(key, form[key]);
      if (message) nextErrors[key] = message;
    });
    setErrors(nextErrors);

    const firstInvalid = PROFILE_FIELDS.find(({ key }) => nextErrors[key]);
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid.key))?.focus();
      toast.error("请检查档案信息", "有必填项或格式需要修正。");
      return;
    }

    setSaving(true);
    try {
      const updated = await api.profile.update({ ...form });
      profileState.setData(updated);
      setForm(toForm(updated));
      setErrors({});
      window.dispatchEvent(
        new CustomEvent("outreach:profile-updated", { detail: updated }),
      );
      toast.success("档案已保存");
    } catch (error) {
      toast.error("保存失败", getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  if (profileState.loading && !form) {
    return <ProfileSkeleton />;
  }

  if (profileState.error && !form) {
    return (
      <Card>
        <CardContent className="p-0">
          <EmptyState
            icon={RiErrorWarningLine}
            title="个人档案加载失败"
            description={getErrorMessage(profileState.error)}
            action={
              <Button
                variant="secondary"
                onClick={() => void profileState.reload()}
              >
                重试
              </Button>
            }
          />
        </CardContent>
      </Card>
    );
  }

  if (!form) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent">
                <RiUserStarLine size={19} aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-ink">
                  档案完整度
                </h2>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  已填写 {completeness.filled} / {completeness.total} 项
                </p>
              </div>
            </div>
            <p className="text-2xl font-semibold tabular-nums text-accent">
              {completeness.percent}%
            </p>
          </div>
          <Progress
            value={completeness.percent}
            tone="accent"
            className="mt-4"
            aria-label="档案完整度"
          />
          <p className="mt-2.5 text-xs leading-relaxed text-ink-3">
            {completeness.hint}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              <Input
                id={fieldId("full_name")}
                data-testid="profile-name"
                label={
                  <>
                    姓名 <span className="text-danger">*</span>
                  </>
                }
                value={form.full_name}
                onChange={(event) =>
                  updateField("full_name", event.target.value)
                }
                onBlur={() => handleBlur("full_name")}
                error={errors.full_name}
                placeholder="你的姓名"
                autoComplete="name"
              />
              <Input
                id={fieldId("headline")}
                label="一句话介绍"
                value={form.headline}
                onChange={(event) =>
                  updateField("headline", event.target.value)
                }
                placeholder="例如：AI Agent 研发 · 2028 届"
              />
              <Input
                id={fieldId("email")}
                label="邮箱"
                type="email"
                value={form.email}
                onChange={(event) =>
                  updateField("email", event.target.value)
                }
                onBlur={() => handleBlur("email")}
                error={errors.email}
                placeholder="you@example.com"
                autoComplete="email"
                hint="选填，但建议填写"
              />
              <Input
                id={fieldId("phone")}
                label="电话"
                type="tel"
                value={form.phone}
                onChange={(event) =>
                  updateField("phone", event.target.value)
                }
                placeholder="138 0000 0000"
                autoComplete="tel"
              />
              <Input
                id={fieldId("school")}
                label="学校"
                value={form.school}
                onChange={(event) =>
                  updateField("school", event.target.value)
                }
                placeholder="学校名称"
                autoComplete="organization"
              />
              <Input
                id={fieldId("major")}
                label="专业"
                value={form.major}
                onChange={(event) =>
                  updateField("major", event.target.value)
                }
                placeholder="专业名称"
              />
              <Input
                id={fieldId("graduation_year")}
                label="毕业年份"
                value={form.graduation_year}
                onChange={(event) =>
                  updateField("graduation_year", event.target.value)
                }
                placeholder="2028"
                inputMode="numeric"
                maxLength={4}
              />
              <Input
                id={fieldId("github_url")}
                label="GitHub"
                type="url"
                value={form.github_url}
                onChange={(event) =>
                  updateField("github_url", event.target.value)
                }
                onBlur={() => handleBlur("github_url")}
                error={errors.github_url}
                placeholder="https://github.com/yourname"
                leadingIcon={RiGithubLine}
                autoComplete="url"
              />
              <div className="sm:col-span-2">
                <Input
                  id={fieldId("portfolio_url")}
                  label="作品集"
                  type="url"
                  value={form.portfolio_url}
                  onChange={(event) =>
                    updateField("portfolio_url", event.target.value)
                  }
                  onBlur={() => handleBlur("portfolio_url")}
                  error={errors.portfolio_url}
                  placeholder="https://"
                  leadingIcon={RiLinksLine}
                  autoComplete="url"
                  hint="填写后会作为你对外展示的作品入口"
                />
              </div>
              <div className="min-w-0 sm:col-span-2">
                <Textarea
                  id={fieldId("signature")}
                  label="邮件签名"
                  value={form.signature}
                  onChange={(event) =>
                    updateField("signature", event.target.value)
                  }
                  placeholder="例如：此致\n滕昌保"
                  rows={4}
                  hint="签名可在模板正文中通过 {{ signature }} 使用；默认 A–F 模板已自带落款"
                />
                <div className="mt-2.5 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5">
                  <p className="text-[11px] font-medium text-ink-3">
                    签名预览
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-all text-[13px] leading-relaxed text-ink-2">
                    {signaturePreview}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-h-5 text-xs text-ink-3">
                {profileState.data?.updated_at
                  ? `最近保存：${formatRelative(profileState.data.updated_at)}`
                  : "完善档案后记得保存"}
              </div>
              <div className="flex items-center justify-end gap-3">
                {dirty ? (
                  <span className="text-xs text-warning">
                    有未保存修改
                  </span>
                ) : null}
                <Button
                  type="submit"
                  data-testid="profile-save"
                  loading={saving}
                  leadingIcon={RiSaveLine}
                >
                  保存档案
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
