"use client";

import * as React from "react";
import Link from "next/link";
import {
  RiCheckLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiFileTextLine,
  RiInformationLine,
  RiMagicLine,
  RiMailOpenLine,
  RiQuillPenLine,
  RiRefreshLine,
  RiSave3Line,
  RiSendPlaneLine,
  RiShieldCheckLine,
  RiSparkling2Line,
  RiTimeLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/api";
import { statusMeta, STRATEGY_META, STRATEGY_ORDER } from "@/lib/format";
import type {
  Contact,
  EmailRecordListItem,
  EmailTemplateSummary,
  Profile,
  ResumeListItem,
  StrategyType,
} from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { EmailPreviewPanel } from "./email-preview-panel";

interface ComposeData {
  contacts: Contact[];
  templates: EmailTemplateSummary[];
  resumes: ResumeListItem[];
  profile: Profile | null;
  aiConfigured: boolean;
  aiProviderName: string | null;
}

interface StrategyField {
  key: string;
  label: string;
  placeholder: string;
  type: "text" | "textarea" | "url";
  required?: boolean;
  hint?: string;
}

/**
 * C/D/E reference concrete, verifiable material. Without these variables the
 * seeded templates produce broken claims ("体验了贵团队的，对其中的…"), so the
 * compose flow must collect them before it can generate.
 */
const STRATEGY_EXTRA_FIELDS: Partial<Record<StrategyType, StrategyField[]>> = {
  C: [
    {
      key: "specific_article",
      label: "对方文章 / 项目 / 演讲",
      placeholder: "例如：《从 0 到 1 构建 Agent 执行链路》",
      type: "text",
      required: true,
      hint: "只写真实存在且你确实看过的内容。",
    },
    {
      key: "specific_view",
      label: "你关注的具体观点",
      placeholder: "例如：关于 Failure Recovery 的分层设计",
      type: "text",
      required: true,
    },
    {
      key: "specific_question",
      label: "想请教的一个具体问题",
      placeholder: "写一个对方容易回答、与你的实践相关的问题。",
      type: "textarea",
      required: true,
    },
  ],
  D: [
    {
      key: "product",
      label: "对方产品 / 功能",
      placeholder: "例如：你们的 Agent 工作流编排功能",
      type: "text",
      required: true,
    },
    {
      key: "specific_scenario",
      label: "你关注的具体场景",
      placeholder: "例如：多工具调用失败后的恢复策略",
      type: "text",
      required: true,
    },
    {
      key: "specific_problem",
      label: "Demo 尝试解决的问题",
      placeholder: "具体说明你独立完成的小型 Demo 解决了什么。",
      type: "textarea",
      required: true,
    },
    {
      key: "demo_link",
      label: "Demo 链接",
      placeholder: "https://…",
      type: "url",
      required: true,
      hint: "必须真实可访问；没有 Demo 请改用其他策略。",
    },
  ],
  E: [
    {
      key: "article",
      label: "对方分享的文章 / 演讲 / 开源项目",
      placeholder: "例如：某篇关于 Agent Memory 的文章",
      type: "text",
      required: true,
      hint: "只引用你真实读过的内容。",
    },
    {
      key: "specific_view",
      label: "其中让你感兴趣的观点",
      placeholder: "具体到某个判断、方法或数据。",
      type: "text",
      required: true,
    },
    {
      key: "my_project",
      label: "你对应的项目 / 实践",
      placeholder: "例如：SparkLearn 的 Memory 模块",
      type: "text",
      required: true,
    },
  ],
};

const STRATEGY_ATTESTATION: Partial<Record<StrategyType, string>> = {
  D: "我确认已完成一个真实可演示的 Demo，上面的链接真实可访问。",
  E: "我确认已真实阅读上述内容，引用不是编造的。",
};

interface FieldErrors {
  contact?: string;
  subject?: string;
  body?: string;
}

const strategyOptions = STRATEGY_ORDER.map((code) => ({
  value: code,
  label: `${code} · ${STRATEGY_META[code].name}`,
}));

function buildSignature(
  contactId: string,
  strategy: string,
  templateId: string,
  resumeId: string,
  subject: string,
  body: string,
) {
  return [contactId, strategy, templateId, resumeId, subject, body].join(
    "\u0000",
  );
}

async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall back to the legacy selection-based copy path.
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);

  if (!copied) {
    throw new Error("浏览器未允许复制，请手动选择正文复制");
  }
}

function ComposeSkeleton() {
  return (
    <div
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
      aria-busy="true"
    >
      <div className="overflow-hidden rounded-[16px] border border-line bg-surface-raised shadow-card">
        <div className="space-y-2 border-b border-line px-5 py-4">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-56" />
        </div>
        <div className="space-y-5 px-5 py-5">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-56 w-full" />
          <div className="flex justify-between gap-3">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-32" />
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="overflow-hidden rounded-[16px] border border-line bg-surface-raised shadow-card">
          <div className="px-5 py-4">
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="space-y-3 px-5 pb-5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface EmailComposeProps {
  onSent: () => void;
}

export function EmailCompose({ onSent }: EmailComposeProps) {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync<ComposeData>(async () => {
    const [contactsPage, templates, resumes, profile, providers] =
      await Promise.all([
        api.contacts.list({ page: 1, page_size: 100 }),
        api.templates.list(),
        api.resumes.list(),
        api.profile.get().catch(() => null),
        api.ai.providers().catch(() => null),
      ]);
    const configured = (providers?.providers ?? []).find(
      (provider) => provider.configured,
    );
    return {
      contacts: contactsPage.items,
      templates: [...templates]
        .filter((template) => template.is_active)
        .sort((a, b) => {
          const order =
            STRATEGY_ORDER.indexOf(a.strategy_type) -
            STRATEGY_ORDER.indexOf(b.strategy_type);
          return order !== 0 ? order : a.id - b.id;
        }),
      resumes,
      profile,
      aiConfigured: Boolean(configured),
      aiProviderName: configured?.name ?? null,
    };
  }, []);

  const [contactId, setContactId] = React.useState("");
  const [strategy, setStrategy] = React.useState<StrategyType | "">("");
  const [templateId, setTemplateId] = React.useState("");
  const [resumeId, setResumeId] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [savingSent, setSavingSent] = React.useState(false);
  const [savedSignature, setSavedSignature] = React.useState<string | null>(
    null,
  );
  const [savedDraftId, setSavedDraftId] = React.useState<number | null>(null);
  const [extraValues, setExtraValues] = React.useState<Record<string, string>>(
    {},
  );
  const [attested, setAttested] = React.useState(false);
  const [useAi, setUseAi] = React.useState(false);
  const [priorRecords, setPriorRecords] = React.useState<EmailRecordListItem[]>(
    [],
  );
  const aiDefaultApplied = React.useRef(false);

  const contacts = data?.contacts ?? [];
  const templates = data?.templates ?? [];
  const resumes = data?.resumes ?? [];

  const selectedContact =
    contacts.find((contact) => String(contact.id) === contactId) ?? null;
  const selectedStrategyMeta =
    strategy && strategy in STRATEGY_META ? STRATEGY_META[strategy] : null;

  const strategyTemplates = React.useMemo(
    () =>
      templates.filter(
        (template) => Boolean(strategy) && template.strategy_type === strategy,
      ),
    [templates, strategy],
  );

  React.useEffect(() => {
    setTemplateId((current) => {
      if (!strategy) return "";
      if (
        current &&
        strategyTemplates.some((template) => String(template.id) === current)
      ) {
        return current;
      }
      return strategyTemplates[0] ? String(strategyTemplates[0].id) : "";
    });
    setFieldErrors((current) => ({ ...current, contact: undefined }));
  }, [strategy, strategyTemplates]);

  const selectedTemplate =
    templates.find((template) => String(template.id) === templateId) ?? null;

  const strategyFields = strategy
    ? (STRATEGY_EXTRA_FIELDS[strategy] ?? [])
    : [];
  const attestationText = strategy ? STRATEGY_ATTESTATION[strategy] : undefined;
  const missingExtraFields = strategyFields.filter(
    (field) => field.required && !(extraValues[field.key] ?? "").trim(),
  );
  const priorOutreach = priorRecords.filter(
    (record) => record.status === "sent" || record.status === "replied",
  );

  React.useEffect(() => {
    if (!data || aiDefaultApplied.current) return;
    aiDefaultApplied.current = true;
    // AI is opt-in: a configured key should not silently delay every
    // generation when the provider is slow or temporarily unavailable.
    setUseAi(false);
  }, [data]);

  const queryApplied = React.useRef(false);
  React.useEffect(() => {
    if (queryApplied.current) return;
    queryApplied.current = true;
    const params = new URLSearchParams(window.location.search);
    const contactParam = params.get("contact");
    const strategyParam = params.get("strategy");
    if (contactParam && /^\d+$/.test(contactParam)) {
      setContactId(contactParam);
    }
    if (
      strategyParam &&
      STRATEGY_ORDER.includes(strategyParam as StrategyType)
    ) {
      setStrategy(strategyParam as StrategyType);
    }
  }, []);

  React.useEffect(() => {
    if (!contactId) {
      setPriorRecords([]);
      return;
    }
    let alive = true;
    api.emails
      .records({ contact_id: Number(contactId), page_size: 100 })
      .then((result) => {
        if (alive) setPriorRecords(result.items);
      })
      .catch(() => {
        if (alive) setPriorRecords([]);
      });
    return () => {
      alive = false;
    };
  }, [contactId]);

  const currentSignature = buildSignature(
    contactId,
    strategy,
    templateId,
    resumeId,
    subject,
    body,
  );
  const isSaved =
    savedSignature !== null && savedSignature === currentSignature;
  const canGenerate = Boolean(
    contactId &&
    strategy &&
    templateId &&
    selectedTemplate &&
    selectedTemplate.strategy_type === strategy,
  );
  const canSave = Boolean(contactId && subject.trim() && body.trim());
  const saving = savingDraft || savingSent;

  const validate = () => {
    const nextErrors: FieldErrors = {};
    if (!contactId) nextErrors.contact = "请选择一位收件人";
    if (!subject.trim()) nextErrors.subject = "请填写邮件主题";
    if (!body.trim()) nextErrors.body = "请填写邮件正文";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return false;
    if (missingExtraFields.length > 0) {
      setActionError(
        `请先补充策略信息：${missingExtraFields.map((field) => field.label).join("、")}`,
      );
      return false;
    }
    if (attestationText && !attested) {
      setActionError("请先确认策略所需的真实性声明。");
      return false;
    }
    return true;
  };

  const handleGenerate = async () => {
    if (!contactId || !strategy || !templateId) {
      setActionError("请先选择收件人、策略与模板。");
      return;
    }
    if (missingExtraFields.length > 0) {
      const message = `请先填写：${missingExtraFields
        .map((field) => field.label)
        .join("、")}`;
      setActionError(message);
      toast.error("策略信息不完整", message);
      return;
    }
    if (attestationText && !attested) {
      setActionError("请先确认策略所需的真实性声明。");
      toast.error("需要确认", "D/E 类策略必须确认内容真实后才能生成。");
      return;
    }
    setGenerating(true);
    setActionError(null);
    setFieldErrors({});
    try {
      const result = await api.emails.generate({
        contact_id: Number(contactId),
        template_id: Number(templateId),
        resume_id: resumeId ? Number(resumeId) : undefined,
        strategy_type: strategy,
        custom_variables: extraValues,
        use_ai_enhancement: useAi && Boolean(data?.aiConfigured),
      });
      setSubject(result.subject);
      setBody(result.body);
      setSavedDraftId(null);
      setSavedSignature(null);
      toast.success(
        result.ai_enhanced ? "已生成并完成 AI 润色" : "已生成模板邮件",
        result.template_used
          ? `使用模板：${result.template_used}`
          : "可直接编辑后再保存。",
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "生成失败，请稍后重试";
      setActionError(message);
      toast.error("生成失败", message);
    } finally {
      setGenerating(false);
    }
  };

  const saveRecord = async () => {
    if (savedDraftId) {
      const updated = await api.emails.updateRecord(savedDraftId, {
        subject: subject.trim(),
        body,
      });
      setSavedSignature(currentSignature);
      return updated;
    }
    const record = await api.emails.createRecord({
      contact_id: Number(contactId),
      template_id: templateId ? Number(templateId) : undefined,
      resume_id: resumeId ? Number(resumeId) : undefined,
      subject: subject.trim(),
      body,
    });
    setSavedDraftId(record.id);
    setSavedSignature(currentSignature);
    return record;
  };

  const handleSaveDraft = async () => {
    if (!validate()) return;
    setSavingDraft(true);
    setActionError(null);
    try {
      await saveRecord();
      toast.success("草稿已保存", "可以在「发件箱」继续处理。");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "保存失败，请稍后重试";
      setActionError(message);
      toast.error("保存草稿失败", message);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveSent = async () => {
    if (!validate()) return;
    setSavingSent(true);
    setActionError(null);
    try {
      let recordId = savedDraftId;
      if (recordId) {
        if (!isSaved) {
          await api.emails.updateRecord(recordId, {
            subject: subject.trim(),
            body,
          });
          setSavedSignature(currentSignature);
        }
        await api.emails.markSent(recordId);
      } else {
        const record = await saveRecord();
        recordId = record.id;
        await api.emails.markSent(recordId);
      }
      setSavedDraftId(null);
      setSavedSignature(null);
      toast.success("已标记为已发送", "可在「跟进」中记录回复与跟进节奏。");
      onSent();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "保存失败，请稍后重试";
      setActionError(
        savedDraftId ? `草稿已保留，可直接重试标记发送：${message}` : message,
      );
      toast.error("标记已发送失败", message);
    } finally {
      setSavingSent(false);
    }
  };

  const handleCopy = async () => {
    if (!body.trim()) {
      toast.info("正文为空", "生成或填写正文后再复制。");
      return;
    }
    try {
      await copyText(body);
      toast.success("正文已复制");
    } catch {
      toast.error("复制失败", "请手动选中正文后复制。");
    }
  };

  if (loading && !data) return <ComposeSkeleton />;

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={RiErrorWarningLine}
          title="写信数据加载失败"
          description={error}
          action={
            <Button
              variant="outline"
              leadingIcon={RiRefreshLine}
              onClick={() => void reload()}
            >
              重试
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <Card className="min-w-0">
        <div className="divide-y divide-line">
          <CardHeader>
            <div className="flex items-start gap-2.5">
              <RiMailOpenLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0 text-ink-3"
              />
              <div className="min-w-0">
                <CardTitle>邮件设置</CardTitle>
                <CardDescription className="mt-0.5">
                  先确定收件人与策略，再选择这一版要使用的模板。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              label="收件人"
              data-testid="compose-contact"
              placeholder="选择联系人"
              value={contactId}
              options={contacts.map((contact) => ({
                value: contact.id,
                label: contact.company
                  ? `${contact.name} · ${contact.company}`
                  : contact.name,
              }))}
              onChange={(event) => {
                setContactId(event.target.value);
                setSubject("");
                setBody("");
                setSavedDraftId(null);
                setSavedSignature(null);
                setActionError(null);
                setFieldErrors((current) => ({
                  ...current,
                  contact: undefined,
                }));
              }}
              disabled={contacts.length === 0}
              error={fieldErrors.contact}
              hint={
                selectedContact
                  ? selectedContact.email
                  : contacts.length === 0
                    ? "还没有联系人，先到联系人页添加。"
                    : "一人一版本，先想清楚这封信写给谁。"
              }
            />

            <Select
              label="策略"
              data-testid="compose-strategy"
              placeholder="选择 A–F 策略"
              value={strategy}
              options={strategyOptions}
              onChange={(event) => {
                setStrategy(event.target.value as StrategyType | "");
                setExtraValues({});
                setAttested(false);
                setSubject("");
                setBody("");
                setSavedDraftId(null);
                setSavedSignature(null);
                setActionError(null);
              }}
              hint={
                selectedStrategyMeta ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: selectedStrategyMeta.color }}
                    />
                    {selectedStrategyMeta.name} · 适用对象：
                    {selectedStrategyMeta.audience}
                  </span>
                ) : (
                  "不同角色用不同策略，一次只写一个版本。"
                )
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="简历（可选）"
                value={resumeId}
                options={[
                  { value: "", label: "不附简历" },
                  ...resumes.map((resume) => ({
                    value: resume.id,
                    label: resume.filename,
                  })),
                ]}
                onChange={(event) => setResumeId(event.target.value)}
                disabled={resumes.length === 0}
                hint={
                  resumes.length === 0
                    ? "简历库为空，可稍后再附。"
                    : "仅记录本次投递使用的简历版本，不会自动改写正文。"
                }
              />

              <Select
                label="模板"
                data-testid="compose-template"
                placeholder={strategy ? "选择模板" : "先选择策略"}
                value={templateId}
                options={strategyTemplates.map((template) => ({
                  value: template.id,
                  label: template.name,
                }))}
                onChange={(event) => {
                  setTemplateId(event.target.value);
                  setSubject("");
                  setBody("");
                  setSavedDraftId(null);
                  setSavedSignature(null);
                }}
                disabled={!strategy || strategyTemplates.length === 0}
                hint={
                  !strategy ? (
                    "模板会按所选策略自动筛选。"
                  ) : strategyTemplates.length === 0 ? (
                    <>
                      该策略暂无模板，请前往{" "}
                      <Link
                        href="/templates"
                        className="font-medium text-accent underline-offset-2 hover:underline"
                      >
                        模板库
                      </Link>{" "}
                      初始化。
                    </>
                  ) : (
                    "只显示当前策略下的模板。"
                  )
                }
              />
            </div>

            {priorOutreach.length > 0 ? (
              <div className="rounded-[12px] border border-warning/25 bg-warning-soft p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-raised text-warning">
                    <RiTimeLine size={13} aria-hidden />
                  </span>
                  <div className="min-w-0 text-xs leading-relaxed">
                    <p className="font-semibold text-ink">
                      该联系人已有 {priorOutreach.length} 封发送或回复记录
                    </p>
                    <p className="mt-1 text-ink-2">
                      一人一版本：重复标记发送会被拒绝。如果这是新的沟通阶段，请先在
                      「跟进」中处理原有记录。
                    </p>
                    <ul className="mt-2 space-y-1 text-ink-2">
                      {priorOutreach.slice(0, 3).map((record) => (
                        <li key={record.id} className="truncate">
                          · {statusMeta(record.status).label}：{record.subject}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : null}

            {strategyFields.length > 0 ? (
              <div className="space-y-3 rounded-[14px] border border-line bg-surface-2 p-4">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-accent-soft text-accent">
                    <RiFileTextLine size={15} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-ink">
                        策略所需信息
                      </p>
                      <Badge
                        tone="accent"
                        className="h-[18px] px-2 text-[10px]"
                      >
                        必填
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                      这些内容会填入模板变量。缺项会生成残缺、甚至不真实的邮件，
                      因此生成前必填。
                    </p>
                  </div>
                </div>
                {strategyFields.map((field) => {
                  const value = extraValues[field.key] ?? "";
                  const handleChange = (next: string) =>
                    setExtraValues((current) => ({
                      ...current,
                      [field.key]: next,
                    }));
                  return field.type === "textarea" ? (
                    <Textarea
                      key={field.key}
                      label={field.label}
                      rows={3}
                      placeholder={field.placeholder}
                      hint={field.hint}
                      value={value}
                      onChange={(event) => handleChange(event.target.value)}
                    />
                  ) : (
                    <Input
                      key={field.key}
                      label={field.label}
                      type={field.type === "url" ? "url" : "text"}
                      placeholder={field.placeholder}
                      hint={field.hint}
                      value={value}
                      onChange={(event) => handleChange(event.target.value)}
                    />
                  );
                })}
                {attestationText ? (
                  <div className="rounded-[10px] border border-line bg-surface-raised p-3">
                    <Checkbox
                      label={attestationText}
                      checked={attested}
                      onChange={(event) => setAttested(event.target.checked)}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-start gap-3 rounded-[14px] border border-line bg-surface-2 p-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-accent-soft text-accent">
                <RiSparkling2Line size={15} aria-hidden />
              </span>
              <Switch
                className="flex-1"
                label="使用 AI 润色"
                description={
                  data?.aiConfigured
                    ? `已检测到 ${data.aiProviderName ?? "AI"} 密钥；生成后会在模板基础上润色。`
                    : "未配置 AI 密钥；将直接使用模板生成，不影响保存与发送。"
                }
                checked={useAi}
                onChange={(checked) => setUseAi(checked)}
                disabled={!data?.aiConfigured}
              />
            </div>

            <Button
              fullWidth
              leadingIcon={RiMagicLine}
              loading={generating}
              disabled={!canGenerate || saving}
              onClick={() => void handleGenerate()}
              data-testid="generate-email"
            >
              生成邮件
            </Button>

            {contacts.length === 0 ? (
              <p className="rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-ink-2">
                还没有收件人。先前往{" "}
                <Link
                  href="/contacts"
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  联系人
                </Link>{" "}
                添加一位，再回来写信。
              </p>
            ) : null}

            <div className="flex items-start gap-2 rounded-[10px] border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-3">
              <RiInformationLine
                size={15}
                aria-hidden
                className="mt-0.5 shrink-0 text-ink-3"
              />
              <p>一人一版本；D 类需真实 Demo，E 类需真实读过对方内容。</p>
            </div>
          </CardContent>
          <CardHeader>
            <div className="flex items-start gap-2.5">
              <RiQuillPenLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0 text-ink-3"
              />
              <div className="min-w-0">
                <CardTitle>邮件内容</CardTitle>
                <CardDescription className="mt-0.5">
                  生成后可直接修改；发送前请确认称呼、事实与落款。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                label="主题"
                data-testid="email-subject"
                placeholder="写一个具体、克制的邮件主题"
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    subject: undefined,
                  }));
                }}
                error={fieldErrors.subject}
              />
              <Textarea
                label="正文"
                data-testid="email-body"
                rows={10}
                placeholder="生成邮件后，可在这里继续修改正文。"
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    body: undefined,
                  }));
                }}
                error={fieldErrors.body}
                hint={`${body.length} 个字符`}
              />
            </div>

            {actionError ? (
              <p className="mt-4 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
                {actionError}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  variant="outline"
                  size="sm"
                  leadingIcon={RiFileCopyLine}
                  onClick={() => void handleCopy()}
                  data-testid="copy-email"
                  className="w-full sm:w-auto"
                >
                  复制正文
                </Button>
                <div className="flex flex-col gap-2 sm:ml-auto sm:flex-row">
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={RiSave3Line}
                    loading={savingDraft}
                    disabled={!canSave || isSaved || savingSent || generating}
                    onClick={() => void handleSaveDraft()}
                    data-testid="save-draft"
                    className="w-full sm:w-auto"
                  >
                    保存草稿
                  </Button>
                  <Button
                    size="sm"
                    leadingIcon={RiSendPlaneLine}
                    loading={savingSent}
                    disabled={!canSave || savingDraft || generating}
                    onClick={() => void handleSaveSent()}
                    data-testid="save-sent"
                    className="w-full sm:w-auto"
                  >
                    {savedDraftId ? "标记已发送" : "保存并标记已发送"}
                  </Button>
                </div>
              </div>
              {isSaved ? (
                <p className="flex items-center gap-1.5 text-xs text-success">
                  <RiCheckLine size={14} aria-hidden />
                  草稿已保存；修改后可更新草稿，或直接标记已发送。
                </p>
              ) : null}
            </div>
          </CardContent>
        </div>
      </Card>

      <div className="space-y-4 lg:sticky lg:top-6">
        <EmailPreviewPanel
          contact={selectedContact}
          strategy={strategy}
          templateName={selectedTemplate?.name}
          senderName={data?.profile?.full_name}
          subject={subject}
          body={body}
        />
        <Card>
          <CardHeader>
            <div className="flex items-start gap-2.5">
              <RiShieldCheckLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0 text-ink-3"
              />
              <div className="min-w-0">
                <CardTitle className="text-sm">发送前检查</CardTitle>
                <CardDescription className="mt-0.5">
                  这封信应该像你亲手写的，而不是模板生成器。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5 text-[13px] leading-relaxed text-ink-2">
              {[
                "称呼、公司名与联系人信息一致",
                "只引用真实读过的文章、真实完成的 Demo",
                "没有虚构经历、成果或共同关系",
                "同一收件人只发送一个版本",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <RiCheckLine size={12} aria-hidden />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
