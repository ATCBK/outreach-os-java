"use client";

import * as React from "react";
import {
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiInformationLine,
  RiMailSendLine,
  RiPlugLine,
  RiRobot2Line,
  RiSaveLine,
  RiSendPlaneLine,
  RiShieldKeyholeLine,
  RiTimeLine,
} from "@remixicon/react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { AISettings, EmailSettings } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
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
  Input,
  Select,
  Skeleton,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { getErrorMessage } from "./utils";

type SmtpTestResult = { ok: boolean; message: string };

interface EmailFormState {
  sender: string;
  password: string;
  host: string;
  port: string;
  security: EmailSettings["security"];
  from_name: string;
  daily_limit: string;
  interval_seconds: string;
}

type EmailFormField = keyof EmailFormState;

interface AiFormState {
  base_url: string;
  model: string;
  api_key: string;
}

type AiFormField = keyof AiFormState;

type EmailFormErrors = Partial<Record<EmailFormField, string>>;
type AiFormErrors = Partial<Record<AiFormField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SECURITY_OPTIONS = [
  { value: "ssl", label: "SSL（推荐，QQ 邮箱 465 端口）" },
  { value: "starttls", label: "STARTTLS（通常用于 587 端口）" },
];

const EMAIL_FIELD_IDS: Record<EmailFormField, string> = {
  sender: "smtp-sender",
  password: "smtp-password",
  host: "smtp-host",
  port: "smtp-port",
  security: "smtp-security",
  from_name: "smtp-from-name",
  daily_limit: "smtp-daily-limit",
  interval_seconds: "smtp-interval",
};

const EMAIL_VALIDATED_FIELDS: EmailFormField[] = [
  "sender",
  "host",
  "port",
  "daily_limit",
  "interval_seconds",
];

function toEmailForm(settings: EmailSettings): EmailFormState {
  return {
    sender: settings.sender ?? "",
    password: "",
    host: settings.host || "smtp.qq.com",
    port: String(settings.port ?? 465),
    security: settings.security === "starttls" ? "starttls" : "ssl",
    from_name: settings.from_name ?? "",
    daily_limit: String(settings.daily_limit ?? 20),
    interval_seconds: String(settings.interval_seconds ?? 45),
  };
}

function toAiForm(settings: AISettings): AiFormState {
  return {
    base_url: settings.base_url ?? "",
    model: settings.model ?? "",
    api_key: "",
  };
}

function parseIntegerInRange(
  value: string,
  min: number,
  max: number,
): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function validateEmailForm(form: EmailFormState): EmailFormErrors {
  const errors: EmailFormErrors = {};
  const sender = form.sender.trim();
  if (!sender) {
    errors.sender = "请填写发件邮箱";
  } else if (!EMAIL_PATTERN.test(sender)) {
    errors.sender = "请输入有效的邮箱地址";
  }
  if (!form.host.trim()) {
    errors.host = "请填写 SMTP 服务器";
  }
  if (parseIntegerInRange(form.port, 1, 65535) === null) {
    errors.port = "端口需为 1–65535 的整数";
  }
  if (parseIntegerInRange(form.daily_limit, 1, 100) === null) {
    errors.daily_limit = "每日上限需为 1–100 的整数";
  }
  if (
    parseIntegerInRange(form.interval_seconds, 5, Number.MAX_SAFE_INTEGER) ===
    null
  ) {
    errors.interval_seconds = "发送间隔需为不小于 5 秒的整数";
  }
  return errors;
}

function validateAiForm(form: AiFormState): AiFormErrors {
  const errors: AiFormErrors = {};
  const baseUrl = form.base_url.trim();
  if (baseUrl) {
    try {
      const url = new URL(baseUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        errors.base_url = "请输入以 http:// 或 https:// 开头的有效地址";
      }
    } catch {
      errors.base_url = "请输入以 http:// 或 https:// 开头的有效地址";
    }
  }
  return errors;
}

function InlineResult({ result }: { result: SmtpTestResult }) {
  const Icon = result.ok ? RiCheckboxCircleLine : RiCloseCircleLine;
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-[10px] border border-line px-3 py-2.5 text-[13px] leading-relaxed text-ink-2",
        result.ok ? "bg-success-soft" : "bg-danger-soft",
      )}
    >
      <Icon
        size={16}
        aria-hidden
        className={cn(
          "mt-0.5 shrink-0",
          result.ok ? "text-success" : "text-danger",
        )}
      />
      <p className="min-w-0 break-words">
        {result.message || (result.ok ? "操作成功。" : "操作失败。")}
      </p>
    </div>
  );
}

function LoadErrorCard({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <CardContent className="p-0">
        <EmptyState
          icon={RiErrorWarningLine}
          title={title}
          description={description}
          action={
            <Button variant="secondary" onClick={onRetry}>
              重试
            </Button>
          }
        />
      </CardContent>
    </Card>
  );
}

function EmailSettingsSkeleton() {
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2"
      aria-busy="true"
    >
      <span className="sr-only">正在加载发信配置</span>
      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-[12px]" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-52" />
              </div>
            </div>
            <Skeleton className="h-[22px] w-16 rounded-full" />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-10 w-full rounded-[10px]" />
              </div>
            ))}
          </div>
          <Skeleton className="h-20 w-full rounded-[12px]" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-[12px]" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-10 w-full rounded-[10px]" />
              </div>
            ))}
          </div>
          <Skeleton className="h-11 w-full rounded-[12px]" />
          <Skeleton className="h-20 w-full rounded-[12px]" />
        </CardContent>
      </Card>
    </div>
  );
}

function AiSettingsSkeleton() {
  return (
    <Card aria-busy="true">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <span className="sr-only">正在加载 AI 配置</span>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-[12px]" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-56" />
            </div>
          </div>
          <Skeleton className="h-[22px] w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-10 w-full rounded-[10px]" />
            </div>
          ))}
          <div className="space-y-2 sm:col-span-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-10 w-full rounded-[10px]" />
          </div>
        </div>
        <Skeleton className="h-16 w-full rounded-[12px]" />
      </CardContent>
    </Card>
  );
}

export function EmailSettingsTab() {
  const toast = useToast();
  const emailState = useAsync<EmailSettings>(
    () => api.settings.email.get(),
    [],
  );
  const aiState = useAsync<AISettings>(() => api.settings.ai.get(), []);

  const [emailForm, setEmailForm] = React.useState<EmailFormState | null>(
    null,
  );
  const [emailErrors, setEmailErrors] = React.useState<EmailFormErrors>({});
  const [aiForm, setAiForm] = React.useState<AiFormState | null>(null);
  const [aiErrors, setAiErrors] = React.useState<AiFormErrors>({});

  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testSendOpen, setTestSendOpen] = React.useState(false);
  const [testSending, setTestSending] = React.useState(false);
  const [testResult, setTestResult] = React.useState<SmtpTestResult | null>(
    null,
  );
  const [testSendResult, setTestSendResult] =
    React.useState<SmtpTestResult | null>(null);
  const [aiSaving, setAiSaving] = React.useState(false);

  React.useEffect(() => {
    if (!emailState.data) return;
    setEmailForm(toEmailForm(emailState.data));
    setEmailErrors({});
  }, [emailState.data]);

  React.useEffect(() => {
    if (!aiState.data) return;
    setAiForm(toAiForm(aiState.data));
    setAiErrors({});
  }, [aiState.data]);

  const configured = Boolean(emailState.data?.configured);
  const hasPassword = Boolean(emailState.data?.has_password);

  const emailDirty = React.useMemo(() => {
    if (!emailForm || !emailState.data) return false;
    const baseline = toEmailForm(emailState.data);
    return (
      emailForm.sender !== baseline.sender ||
      emailForm.host !== baseline.host ||
      emailForm.port !== baseline.port ||
      emailForm.security !== baseline.security ||
      emailForm.from_name !== baseline.from_name ||
      emailForm.daily_limit !== baseline.daily_limit ||
      emailForm.interval_seconds !== baseline.interval_seconds ||
      emailForm.password.length > 0
    );
  }, [emailForm, emailState.data]);

  const aiDirty = React.useMemo(() => {
    if (!aiForm || !aiState.data) return false;
    const baseline = toAiForm(aiState.data);
    return (
      aiForm.base_url !== baseline.base_url ||
      aiForm.model !== baseline.model ||
      aiForm.api_key.length > 0
    );
  }, [aiForm, aiState.data]);

  function updateEmailField<K extends EmailFormField>(
    key: K,
    value: EmailFormState[K],
  ) {
    setEmailForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
    setEmailErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleEmailBlur(field: EmailFormField) {
    if (!emailForm) return;
    const message = validateEmailForm(emailForm)[field];
    setEmailErrors((current) => {
      const next = { ...current };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  }

  function updateAiField<K extends AiFormField>(
    key: K,
    value: AiFormState[K],
  ) {
    setAiForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
    setAiErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleAiBlur(field: AiFormField) {
    if (!aiForm) return;
    const message = validateAiForm(aiForm)[field];
    setAiErrors((current) => {
      const next = { ...current };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  }

  async function handleEmailSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailForm || saving) return;

    const nextErrors = validateEmailForm(emailForm);
    setEmailErrors(nextErrors);
    const firstInvalid = EMAIL_VALIDATED_FIELDS.find(
      (field) => nextErrors[field],
    );
    if (firstInvalid) {
      document.getElementById(EMAIL_FIELD_IDS[firstInvalid])?.focus();
      toast.error("请检查发信配置", "有字段需要修正后才能保存。");
      return;
    }

    setSaving(true);
    try {
      const passwordUpdated = emailForm.password.length > 0;
      const payload: Partial<EmailSettings> & { password?: string } = {
        sender: emailForm.sender.trim(),
        host: emailForm.host.trim(),
        port: Number(emailForm.port),
        security: emailForm.security,
        from_name: emailForm.from_name.trim(),
        daily_limit: Number(emailForm.daily_limit),
        interval_seconds: Number(emailForm.interval_seconds),
      };
      if (passwordUpdated) payload.password = emailForm.password;

      await api.settings.email.update(payload);
      setEmailForm((current) =>
        current ? { ...current, password: "" } : current,
      );
      setTestResult(null);
      setTestSendResult(null);
      await emailState.reload();
      toast.success(
        "发信配置已保存",
        passwordUpdated
          ? "SMTP 与发送限额已更新，授权码已保存。"
          : hasPassword
            ? "SMTP 与发送限额已更新。"
            : "已保存基础配置；尚未设置授权码，真实发送暂不可用。",
      );
    } catch (error) {
      toast.error("保存发信配置失败", getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    if (testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await api.settings.email.test();
      setTestResult(result);
      if (result.ok) toast.success("SMTP 连接成功", result.message);
      else toast.error("SMTP 连接失败", result.message);
    } catch (error) {
      const message = getErrorMessage(error);
      setTestResult({ ok: false, message });
      toast.error("SMTP 连接失败", message);
    } finally {
      setTesting(false);
    }
  }

  async function handleTestSend() {
    if (testSending) return;
    setTestSending(true);
    setTestSendResult(null);
    try {
      const result = await api.settings.email.testSend();
      setTestSendResult(result);
      setTestSendOpen(false);
      if (result.ok) toast.success("测试邮件已发送", result.message);
      else toast.error("测试邮件发送失败", result.message);
    } catch (error) {
      const message = getErrorMessage(error);
      setTestSendResult({ ok: false, message });
      setTestSendOpen(false);
      toast.error("测试邮件发送失败", message);
    } finally {
      setTestSending(false);
    }
  }

  async function handleAiSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!aiForm || aiSaving) return;

    const nextErrors = validateAiForm(aiForm);
    setAiErrors(nextErrors);
    if (nextErrors.base_url) {
      document.getElementById("ai-base-url")?.focus();
      toast.error("请检查 AI 配置", "接口地址格式需要修正。");
      return;
    }

    setAiSaving(true);
    try {
      const keyUpdated = aiForm.api_key.length > 0;
      const payload: Partial<AISettings> & { api_key?: string } = {
        base_url: aiForm.base_url.trim(),
        model: aiForm.model.trim(),
      };
      if (keyUpdated) payload.api_key = aiForm.api_key;

      await api.settings.ai.update(payload);
      setAiForm((current) =>
        current ? { ...current, api_key: "" } : current,
      );
      await aiState.reload();
      toast.success(
        "AI 配置已保存",
        keyUpdated
          ? "接口地址、模型与 API Key 已更新。"
          : aiState.data?.has_api_key
            ? "接口地址与模型已更新。"
            : "接口地址与模型已更新；尚未保存 API Key。",
      );
    } catch (error) {
      toast.error("保存 AI 配置失败", getErrorMessage(error));
    } finally {
      setAiSaving(false);
    }
  }

  const emailSection = emailForm ? (
    <form onSubmit={handleEmailSave} noValidate className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <Card id="smtp-settings-card">
          <CardHeader className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent">
                  <RiMailSendLine size={19} aria-hidden />
                </span>
                <div className="min-w-0">
                  <CardTitle>SMTP / QQ 邮箱</CardTitle>
                  <CardDescription>
                    通过 QQ 邮箱 SMTP 发送真实求职邮件。授权码只保存在本地后端，页面不会回显。
                  </CardDescription>
                </div>
              </div>
              <Badge
                tone={configured ? "success" : "neutral"}
                dot
                className="shrink-0"
              >
                {configured ? "已配置" : "未配置"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              <Input
                id={EMAIL_FIELD_IDS.sender}
                data-testid="smtp-sender"
                label="发件邮箱"
                type="email"
                value={emailForm.sender}
                onChange={(event) =>
                  updateEmailField("sender", event.target.value)
                }
                onBlur={() => handleEmailBlur("sender")}
                error={emailErrors.sender}
                placeholder="you@qq.com"
                autoComplete="email"
              />
              <Input
                id={EMAIL_FIELD_IDS.password}
                data-testid="smtp-password"
                label={
                  <>
                    授权码{" "}
                    <RiShieldKeyholeLine
                      size={13}
                      aria-hidden
                      className="inline text-ink-3"
                    />
                  </>
                }
                type="password"
                value={emailForm.password}
                onChange={(event) =>
                  updateEmailField("password", event.target.value)
                }
                placeholder={
                  hasPassword
                    ? "已保存，留空不修改"
                    : "QQ 邮箱授权码，不是登录密码"
                }
                autoComplete="new-password"
                spellCheck={false}
                hint={
                  hasPassword
                    ? "已保存授权码，留空则保持不变"
                    : "授权码只保存在本地后端，不会回显"
                }
              />
              <Input
                id={EMAIL_FIELD_IDS.host}
                data-testid="smtp-host"
                label="SMTP 服务器"
                value={emailForm.host}
                onChange={(event) =>
                  updateEmailField("host", event.target.value)
                }
                onBlur={() => handleEmailBlur("host")}
                error={emailErrors.host}
                placeholder="smtp.qq.com"
                autoComplete="off"
                spellCheck={false}
              />
              <Input
                id={EMAIL_FIELD_IDS.port}
                data-testid="smtp-port"
                label="端口"
                type="number"
                min={1}
                max={65535}
                inputMode="numeric"
                value={emailForm.port}
                onChange={(event) =>
                  updateEmailField("port", event.target.value)
                }
                onBlur={() => handleEmailBlur("port")}
                error={emailErrors.port}
                placeholder="465"
                hint="QQ 邮箱 SSL 通常使用 465"
              />
              <Select
                id={EMAIL_FIELD_IDS.security}
                data-testid="smtp-security"
                label="安全方式"
                options={SECURITY_OPTIONS}
                value={emailForm.security}
                onChange={(event) =>
                  updateEmailField(
                    "security",
                    event.target.value as EmailSettings["security"],
                  )
                }
              />
              <Input
                id={EMAIL_FIELD_IDS.from_name}
                data-testid="smtp-from-name"
                label="发件人名称"
                value={emailForm.from_name}
                onChange={(event) =>
                  updateEmailField("from_name", event.target.value)
                }
                placeholder="你的名字"
                hint={'展示为「发件人名称 <发件邮箱>」'}
                autoComplete="name"
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-warning-soft p-3.5">
              <RiInformationLine
                size={17}
                aria-hidden
                className="mt-0.5 shrink-0 text-warning"
              />
              <div className="space-y-1 text-[13px] leading-relaxed text-ink-2">
                <p>
                  QQ 邮箱请使用{" "}
                  <span className="font-medium text-ink">465 端口 + SSL</span>
                  ；授权码在 QQ 邮箱「设置 → 账户 → POP3/IMAP/SMTP 服务」中生成，
                  <span className="font-medium text-ink">
                    不是 QQ 登录密码
                  </span>
                  。
                </p>
                <p>
                  为避免账号受限，建议每日不超过 30 封、发送间隔不少于 30 秒。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-warning-soft text-warning">
                  <RiTimeLine size={19} aria-hidden />
                </span>
                <div className="min-w-0">
                  <CardTitle>发送限额</CardTitle>
                  <CardDescription>
                    控制真实发送的节奏，与 SMTP 配置一起保存。
                  </CardDescription>
                </div>
              </div>
              <Badge
                tone={configured ? "success" : "neutral"}
                dot
                className="shrink-0"
              >
                {configured ? "已配置" : "未配置"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              <Input
                id={EMAIL_FIELD_IDS.daily_limit}
                data-testid="smtp-daily-limit"
                label="每日发送上限"
                type="number"
                min={1}
                max={100}
                inputMode="numeric"
                value={emailForm.daily_limit}
                onChange={(event) =>
                  updateEmailField("daily_limit", event.target.value)
                }
                onBlur={() => handleEmailBlur("daily_limit")}
                error={emailErrors.daily_limit}
                placeholder="20"
                hint="默认 20，最多 100 封"
              />
              <Input
                id={EMAIL_FIELD_IDS.interval_seconds}
                data-testid="smtp-interval"
                label="发送间隔（秒）"
                type="number"
                min={5}
                inputMode="numeric"
                value={emailForm.interval_seconds}
                onChange={(event) =>
                  updateEmailField("interval_seconds", event.target.value)
                }
                onBlur={() => handleEmailBlur("interval_seconds")}
                error={emailErrors.interval_seconds}
                placeholder="45"
                hint="默认 45 秒，最少 5 秒"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-[12px] border border-line bg-surface-2 p-3.5">
              <span className="text-xs text-ink-3">当前状态</span>
              <Badge tone={configured ? "success" : "neutral"} dot>
                {configured ? "已配置" : "未配置"}
              </Badge>
              {configured ? (
                <span className="text-xs text-ink-3">
                  SMTP 已就绪，可在发信活动中启动真实发送。
                </span>
              ) : (
                <span className="text-xs text-ink-3">
                  尚未配置发件邮箱与授权码。{" "}
                  <a
                    href="#smtp-settings-card"
                    className="font-medium text-accent underline-offset-2 hover:underline"
                  >
                    查看 SMTP 配置说明
                  </a>
                </span>
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-warning-soft p-3.5">
              <RiInformationLine
                size={17}
                aria-hidden
                className="mt-0.5 shrink-0 text-warning"
              />
              <p className="text-[13px] leading-relaxed text-ink-2">
                保存限额不会自动发出任何邮件。真实发送必须由你在发信活动中显式点击启动，
                并经过二次确认。
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3 rounded-[16px] border border-line bg-surface p-4 shadow-card sm:p-5">
        {testResult ? <InlineResult result={testResult} /> : null}
        {testSendResult ? <InlineResult result={testSendResult} /> : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-ink-3">
            {emailDirty
              ? "有未保存修改；测试连接与发送测试邮件会使用已保存的配置。"
              : "测试连接只做 SMTP 登录校验，不会发送邮件。"}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              data-testid="smtp-save"
              loading={saving}
              leadingIcon={RiSaveLine}
              className="w-full sm:w-auto"
            >
              保存配置
            </Button>
            <Button
              type="button"
              data-testid="smtp-test"
              variant="secondary"
              leadingIcon={RiPlugLine}
              loading={testing}
              disabled={saving || testSending}
              onClick={() => void handleTestConnection()}
              className="w-full sm:w-auto"
            >
              测试连接
            </Button>
            <Button
              type="button"
              data-testid="smtp-test-send"
              variant="outline"
              leadingIcon={RiSendPlaneLine}
              disabled={!configured || saving || testing || testSending}
              onClick={() => setTestSendOpen(true)}
              className="w-full sm:w-auto"
            >
              发送测试邮件
            </Button>
          </div>
        </div>
      </div>
    </form>
  ) : emailState.error ? (
    <LoadErrorCard
      title="发信配置加载失败"
      description={getErrorMessage(emailState.error)}
      onRetry={() => void emailState.reload()}
    />
  ) : (
    <EmailSettingsSkeleton />
  );

  const aiSection = aiForm ? (
    <form onSubmit={handleAiSave} noValidate>
      <Card>
        <CardHeader className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-info-soft text-info">
                <RiRobot2Line size={19} aria-hidden />
              </span>
              <div className="min-w-0">
                <CardTitle>AI 配置</CardTitle>
                <CardDescription>
                  用于公司 AI 评估与邮件润色。接口需兼容 OpenAI Chat
                  Completions，密钥只保存在本地后端。
                </CardDescription>
              </div>
            </div>
            <Badge
              tone={aiState.data?.has_api_key ? "success" : "neutral"}
              dot
              className="shrink-0"
            >
              {aiState.data?.has_api_key ? "已保存密钥" : "未保存密钥"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
            <Input
              id="ai-base-url"
              data-testid="ai-base-url"
              label="API 地址"
              type="url"
              value={aiForm.base_url}
              onChange={(event) =>
                updateAiField("base_url", event.target.value)
              }
              onBlur={() => handleAiBlur("base_url")}
              error={aiErrors.base_url}
              placeholder="https://api.deepseek.com"
              autoComplete="url"
              spellCheck={false}
            />
            <Input
              id="ai-model"
              data-testid="ai-model"
              label="模型"
              value={aiForm.model}
              onChange={(event) => updateAiField("model", event.target.value)}
              placeholder="deepseek-chat"
              hint="例如 deepseek-chat"
              autoComplete="off"
              spellCheck={false}
            />
            <div className="min-w-0 sm:col-span-2">
              <Input
                id="ai-key"
                data-testid="ai-key"
                label="API Key"
                type="password"
                value={aiForm.api_key}
                onChange={(event) =>
                  updateAiField("api_key", event.target.value)
                }
                placeholder={
                  aiState.data?.has_api_key
                    ? "已保存，留空不修改"
                    : "输入 API Key"
                }
                autoComplete="new-password"
                spellCheck={false}
                hint={
                  aiState.data?.has_api_key
                    ? "已保存 API Key，留空则保持不变"
                    : "密钥只保存在本地后端，不会回显"
                }
              />
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-line bg-surface-2 p-3.5">
            <RiInformationLine
              size={17}
              aria-hidden
              className="mt-0.5 shrink-0 text-ink-3"
            />
            <p className="text-[13px] leading-relaxed text-ink-2">
              未配置时，公司评估与邮件润色会走规则兜底。接口地址示例与部署说明见项目根目录
              README 的「AI 配置」章节；{" "}
              <a
                href="https://api-docs.deepseek.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent underline-offset-2 hover:underline"
              >
                DeepSeek API 文档
                <RiExternalLinkLine size={12} aria-hidden />
              </a>
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-h-5 text-xs text-ink-3">
              {aiDirty
                ? "有未保存修改"
                : aiState.data?.has_api_key
                  ? "已保存 API Key，留空不会修改。"
                  : "尚未保存 API Key，AI 能力可能不可用。"}
            </div>
            <Button
              type="submit"
              data-testid="ai-save"
              loading={aiSaving}
              leadingIcon={RiSaveLine}
              className="w-full sm:w-auto"
            >
              保存 AI 配置
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  ) : aiState.error ? (
    <LoadErrorCard
      title="AI 配置加载失败"
      description={getErrorMessage(aiState.error)}
      onRetry={() => void aiState.reload()}
    />
  ) : (
    <AiSettingsSkeleton />
  );

  return (
    <div className="space-y-6">
      {emailSection}
      {aiSection}
      <ConfirmDialog
        open={testSendOpen}
        onClose={() => {
          if (!testSending) setTestSendOpen(false);
        }}
        onConfirm={() => void handleTestSend()}
        title="发送测试邮件？"
        description={`会向你自己的发件邮箱发送一封测试邮件，用于验证 SMTP 配置是否可用。${
          emailState.data?.sender
            ? `测试邮件将发往：${emailState.data.sender}。`
            : ""
        }`}
        confirmLabel="确认发送"
        tone="primary"
        loading={testSending}
      />
    </div>
  );
}
