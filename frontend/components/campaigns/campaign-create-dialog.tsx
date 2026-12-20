"use client";

import * as React from "react";
import {
  RiFileList3Line,
  RiInformationLine,
  RiRefreshLine,
  RiSearchLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  Input,
  Select,
  Skeleton,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/api";
import {
  AB_MODE_LABELS,
  STRATEGY_META,
  STRATEGY_ORDER,
  priorityLabel,
} from "@/lib/format";
import type {
  AbMode,
  Campaign,
  Company,
  EmailSettings,
  EmailTemplateSummary,
  Paginated,
  ResumeListItem,
} from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { cn } from "@/lib/cn";
import {
  STRATEGY_BADGE_TONES,
  errorMessage,
} from "@/components/campaigns/campaign-utils";

interface CampaignCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (campaign: Campaign) => void;
}

interface CampaignForm {
  name: string;
  templateIds: number[];
  abMode: AbMode;
  dailyLimit: string;
  intervalSeconds: string;
  dryRun: boolean;
  resumeId: string;
  companyIds: number[];
}

interface FormErrors {
  name?: string;
  templates?: string;
  companies?: string;
  dailyLimit?: string;
  interval?: string;
  smtp?: string;
}

const AB_MODES: AbMode[] = ["random", "round_robin", "weighted", "explore"];

const AB_MODE_HINTS: Record<AbMode, string> = {
  random: "每封邮件随机选择一个可用模板。",
  round_robin: "优先使用历史发送数最少的模板，保持版本均衡。",
  weighted: "按历史回复率加权，表现更好的模板获得更多发送。",
  explore: "70% 发给当前最佳模板，30% 用于探索其他版本。",
};

function createInitialForm(): CampaignForm {
  return {
    name: "",
    templateIds: [],
    abMode: "random",
    dailyLimit: "20",
    intervalSeconds: "45",
    dryRun: true,
    resumeId: "",
    companyIds: [],
  };
}

function priorityTone(priority?: number | null) {
  if (priority === 1) return "accent" as const;
  if (priority === 2) return "info" as const;
  return "neutral" as const;
}

export function CampaignCreateDialog({
  open,
  onClose,
  onCreated,
}: CampaignCreateDialogProps) {
  const toast = useToast();
  const [form, setForm] = React.useState<CampaignForm>(createInitialForm);
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [companySearch, setCompanySearch] = React.useState("");
  const [companyCity, setCompanyCity] = React.useState("");
  const [companyPriority, setCompanyPriority] = React.useState("");

  const templatesAsync = useAsync<EmailTemplateSummary[]>(
    () => api.templates.list(),
    [],
  );
  const companiesAsync = useAsync<Paginated<Company>>(
    () =>
      api.companies.list({ page: 1, page_size: 200, has_email: true }),
    [],
  );
  const resumesAsync = useAsync<ResumeListItem[]>(async () => {
    try {
      return await api.resumes.list();
    } catch {
      return [];
    }
  }, []);
  const emailSettingsAsync = useAsync<EmailSettings | null>(async () => {
    try {
      return await api.settings.email.get();
    } catch {
      return null;
    }
  }, []);
  const smtpConfigured = emailSettingsAsync.data?.configured === true;

  // /campaigns?company=ID preselects that lead without useSearchParams.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("company");
    if (!raw) return;
    const companyId = Number(raw);
    if (!Number.isInteger(companyId) || companyId <= 0) return;
    setForm((current) =>
      current.companyIds.includes(companyId)
        ? current
        : { ...current, companyIds: [...current.companyIds, companyId] },
    );
  }, []);

  const activeTemplates = React.useMemo(() => {
    return [...(templatesAsync.data ?? [])]
      .filter((template) => template.is_active)
      .sort((a, b) => {
        const order =
          STRATEGY_ORDER.indexOf(a.strategy_type) -
          STRATEGY_ORDER.indexOf(b.strategy_type);
        return order !== 0 ? order : a.id - b.id;
      });
  }, [templatesAsync.data]);

  const companies = React.useMemo(() => {
    return (companiesAsync.data?.items ?? []).filter(
      (company) => (company.email ?? "").trim() !== "",
    );
  }, [companiesAsync.data]);

  const cityOptions = React.useMemo(() => {
    const cities = new Set<string>();
    companies.forEach((company) => {
      const city = company.city?.trim();
      if (city) cities.add(city);
    });
    return Array.from(cities).sort((a, b) => a.localeCompare(b, "zh-CN"));
  }, [companies]);

  const filteredCompanies = React.useMemo(() => {
    const query = companySearch.trim().toLowerCase();
    return companies.filter((company) => {
      if (query) {
        const haystack =
          `${company.name} ${company.city ?? ""} ${company.email ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (companyCity && (company.city ?? "").trim() !== companyCity) {
        return false;
      }
      if (companyPriority) {
        const key =
          company.priority === null || company.priority === undefined
            ? "none"
            : String(company.priority);
        if (key !== companyPriority) return false;
      }
      return true;
    });
  }, [companies, companySearch, companyCity, companyPriority]);

  const selectedCompanyIds = React.useMemo(
    () => new Set(form.companyIds),
    [form.companyIds],
  );

  const toggleTemplate = (templateId: number) => {
    setForm((current) => ({
      ...current,
      templateIds: current.templateIds.includes(templateId)
        ? current.templateIds.filter((id) => id !== templateId)
        : [...current.templateIds, templateId],
    }));
  };

  const toggleCompany = (companyId: number) => {
    setForm((current) => ({
      ...current,
      companyIds: current.companyIds.includes(companyId)
        ? current.companyIds.filter((id) => id !== companyId)
        : [...current.companyIds, companyId],
    }));
  };

  const selectAllFiltered = () => {
    const ids = filteredCompanies.map((company) => company.id);
    setForm((current) => ({
      ...current,
      companyIds: Array.from(new Set([...current.companyIds, ...ids])),
    }));
  };

  const clearCompanies = () => {
    setForm((current) => ({ ...current, companyIds: [] }));
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleSubmit = async () => {
    const readyTemplateIds = new Set(
      activeTemplates
        .filter((template) => template.bulk_ready !== false)
        .map((template) => template.id),
    );
    const templateIds = form.templateIds.filter((id) =>
      readyTemplateIds.has(id),
    );
    const companyIds = Array.from(
      new Set(
        form.companyIds.filter((id) => Number.isInteger(id) && id > 0),
      ),
    );
    const dailyLimit = Number.parseInt(form.dailyLimit, 10);
    const intervalSeconds = Number.parseInt(form.intervalSeconds, 10);

    const next: FormErrors = {};
    if (!form.name.trim()) next.name = "请填写活动名称";
    if (templateIds.length < 2) {
      next.templates = "A/B 活动至少选择 2 个可批量使用的模板";
    }
    if (companyIds.length < 1) {
      next.companies = "请至少选择 1 家带邮箱的公司";
    }
    if (
      !Number.isFinite(dailyLimit) ||
      dailyLimit < 1 ||
      dailyLimit > 100
    ) {
      next.dailyLimit = "每日限额需在 1–100 之间";
    }
    if (!Number.isFinite(intervalSeconds) || intervalSeconds < 5) {
      next.interval = "发送间隔至少 5 秒";
    }
    if (
      !form.dryRun &&
      emailSettingsAsync.data &&
      !emailSettingsAsync.data.configured
    ) {
      next.smtp = "SMTP 尚未配置，无法创建真实发送活动；请先到设置配置，或保持 dry-run。";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const campaign = await api.campaigns.create({
        name: form.name.trim(),
        company_ids: companyIds,
        template_ids: templateIds,
        ab_mode: form.abMode,
        daily_limit: dailyLimit,
        interval_seconds: intervalSeconds,
        dry_run: form.dryRun,
        ...(form.resumeId ? { resume_id: Number(form.resumeId) } : {}),
      });
      toast.success(
        "发信活动已创建",
        "尚未发送；请在详情页准备名单后再启动。",
      );
      onCreated(campaign);
    } catch (error) {
      const message = errorMessage(error, "创建失败，请稍后重试");
      setSubmitError(message);
      toast.error("创建活动失败", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      size="lg"
      className="sm:max-w-[780px]"
      title="新建发信活动"
      description="选择可批量使用的模板和有邮箱的公司；创建后还需准备名单，启动才会生成或发送邮件。"
      footer={
        <>
          <span className="mr-auto hidden text-xs text-ink-3 sm:inline">
            已选 {form.companyIds.length} 家公司 · {form.templateIds.length} 个模板
          </span>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            取消
          </Button>
          <Button
            data-testid="campaign-submit"
            onClick={() => void handleSubmit()}
            loading={submitting}
          >
            创建活动
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <section className="space-y-4">
          <Input
            label="活动名称"
            data-testid="campaign-name"
            placeholder="例如：AI Agent 实习 · 第一轮 30 家"
            value={form.name}
            onChange={(event) => {
              const value = event.target.value;
              setForm((current) => ({ ...current, name: value }));
            }}
            error={errors.name}
          />

          <div
            data-testid="campaign-dry-run"
            className="cursor-pointer rounded-[12px] border border-line bg-surface-raised px-3.5 py-3 shadow-xs"
            onClick={(event) => {
              const target = event.target as Element;
              if (target.closest('[role="switch"], label')) return;
              setForm((current) => ({
                ...current,
                dryRun: !current.dryRun,
              }));
            }}
          >
            <Switch
              label="dry-run 模式（默认开启）"
              description={
                form.dryRun
                  ? "只生成邮件记录，不会真实发送；准备后可在详情页查看正文，再切换为真实发送。"
                  : "关闭后将按限额与间隔真实发送，请在设置中配置好 SMTP。"
              }
              checked={form.dryRun}
              onChange={(checked) =>
                setForm((current) => ({ ...current, dryRun: checked }))
              }
            />
            {errors.smtp ? (
              <p className="mt-1.5 text-xs text-danger">{errors.smtp}</p>
            ) : null}
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h3 className="text-[13px] font-medium text-ink-2">
              模板与 A/B 分配
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
              只显示已启用模板；未就绪的模板不能用于批量发送。
            </p>
          </div>

          {templatesAsync.loading && !templatesAsync.data ? (
            <div className="grid gap-2 sm:grid-cols-2" aria-busy="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="rounded-[12px] border border-line bg-surface-raised p-3"
                >
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="mt-2 h-3 w-40" />
                </div>
              ))}
            </div>
          ) : templatesAsync.error && !templatesAsync.data ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs text-danger">
              <span>模板加载失败：{templatesAsync.error}</span>
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RiRefreshLine}
                onClick={() => void templatesAsync.reload()}
              >
                重试
              </Button>
            </div>
          ) : activeTemplates.length === 0 ? (
            <p className="rounded-[10px] border border-line bg-surface px-3 py-3 text-xs leading-relaxed text-ink-3">
              模板库还没有启用的模板。请先到模板库初始化或新建模板。
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {activeTemplates.map((template) => {
                const ready = template.bulk_ready !== false;
                const selected = form.templateIds.includes(template.id);
                const isPersonalized = ["C", "D", "E"].includes(
                  template.strategy_type,
                );
                return (
                  <div
                    key={template.id}
                    data-testid="campaign-template"
                    className={cn(
                      "rounded-[12px] border p-3 transition-colors duration-150",
                      selected
                        ? "border-accent bg-accent-soft/50"
                        : "border-line bg-surface-raised",
                      !ready && "opacity-70",
                    )}
                  >
                    <Checkbox
                      checked={selected}
                      onChange={() => toggleTemplate(template.id)}
                      disabled={!ready}
                      label={
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="max-w-full truncate">
                            {template.name}
                          </span>
                          <Badge
                            tone={
                              STRATEGY_BADGE_TONES[template.strategy_type] ??
                              "neutral"
                            }
                            title={STRATEGY_META[template.strategy_type].name}
                          >
                            策略 {template.strategy_type}
                          </Badge>
                          {!ready ? (
                            <Badge tone="danger">未就绪</Badge>
                          ) : null}
                        </span>
                      }
                      description={
                        ready
                          ? template.usage_count > 0
                            ? `已用于 ${template.usage_count} 次 · 反馈率 ${template.success_rate}%`
                            : "尚未发送 · 暂无样本"
                          : isPersonalized
                            ? "暂不可批量使用：C/D/E 需人工个性化"
                            : "暂不可批量使用：模板含未填写变量"
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
          {errors.templates ? (
            <p className="text-xs text-danger">{errors.templates}</p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="A/B 分配模式"
              data-testid="campaign-ab-mode"
              value={form.abMode}
              options={AB_MODES.map((mode) => ({
                value: mode,
                label: AB_MODE_LABELS[mode] ?? mode,
              }))}
              onChange={(event) => {
                const value = event.target.value as AbMode;
                setForm((current) => ({ ...current, abMode: value }));
              }}
              hint={AB_MODE_HINTS[form.abMode]}
            />
            <Select
              label="简历附件（可选）"
              data-testid="campaign-resume-file"
              value={form.resumeId}
              options={[
                { value: "", label: "不附加简历" },
                ...(resumesAsync.data ?? []).map((resume) => ({
                  value: String(resume.id),
                  label:
                    resume.filename ||
                    `简历 #${resume.id}`,
                })),
              ]}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({ ...current, resumeId: value }));
              }}
              hint="真实发送时若 PDF 存在会作为附件。"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="每日发送上限"
              data-testid="campaign-daily-limit"
              type="number"
              min={1}
              max={100}
              step={1}
              value={form.dailyLimit}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({
                  ...current,
                  dailyLimit: value,
                }));
              }}
              hint="默认 20，最多 100；QQ 邮箱建议每日不超过 30 封。"
              error={errors.dailyLimit}
            />
            <Input
              label="发送间隔（秒）"
              data-testid="campaign-interval"
              type="number"
              min={5}
              step={1}
              value={form.intervalSeconds}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({
                  ...current,
                  intervalSeconds: value,
                }));
              }}
              hint="默认 45 秒，至少 5 秒。"
              error={errors.interval}
            />
          </div>

        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[13px] font-medium text-ink-2">
                公司线索
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                只列出有邮箱的公司；发送时自动创建招聘团队联系人。
              </p>
            </div>
            <Badge tone="accent">已选 {form.companyIds.length} 家</Badge>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
            <Input
              aria-label="搜索公司"
              placeholder="搜索公司名 / 城市 / 邮箱"
              leadingIcon={RiSearchLine}
              value={companySearch}
              onChange={(event) => setCompanySearch(event.target.value)}
            />
            <Select
              aria-label="按城市筛选"
              value={companyCity}
              options={[
                { value: "", label: "全部城市" },
                ...cityOptions.map((city) => ({
                  value: city,
                  label: city,
                })),
              ]}
              onChange={(event) => setCompanyCity(event.target.value)}
            />
            <Select
              aria-label="按优先级筛选"
              value={companyPriority}
              options={[
                { value: "", label: "全部优先级" },
                { value: "1", label: "Tier 1" },
                { value: "2", label: "Tier 2" },
                { value: "3", label: "Tier 3" },
                { value: "none", label: "未分级" },
              ]}
              onChange={(event) => setCompanyPriority(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={selectAllFiltered}
              disabled={filteredCompanies.length === 0}
            >
              全选当前筛选（{filteredCompanies.length}）
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearCompanies}
              disabled={form.companyIds.length === 0}
            >
              清空已选
            </Button>
            <span className="text-xs text-ink-3">
              共 {companies.length} 家带邮箱公司
            </span>
          </div>

          {companiesAsync.error && !companiesAsync.data ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs text-danger">
              <span>公司加载失败：{companiesAsync.error}</span>
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RiRefreshLine}
                onClick={() => void companiesAsync.reload()}
              >
                重试
              </Button>
            </div>
          ) : null}

          <div className="max-h-[300px] overflow-y-auto rounded-[12px] border border-line bg-surface-raised">
            {companiesAsync.loading && !companiesAsync.data ? (
              <div className="divide-y divide-line" aria-busy="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="px-3 py-2.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-1.5 h-3 w-56" />
                  </div>
                ))}
              </div>
            ) : filteredCompanies.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-[13px] font-medium text-ink-2">
                  {companies.length === 0
                    ? "公司库还没有带邮箱的线索"
                    : "当前筛选下没有带邮箱的公司"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-3">
                  {companies.length === 0
                    ? "先到公司库导入公司并补全邮箱，再回来创建活动。"
                    : "调整搜索或筛选条件，或到公司库补充邮箱。"}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {filteredCompanies.map((company) => (
                  <div
                    key={company.id}
                    data-testid="campaign-company-row"
                    className="px-3 py-2.5 transition-colors duration-150 hover:bg-surface-subtle"
                  >
                    <Checkbox
                      checked={selectedCompanyIds.has(company.id)}
                      onChange={() => toggleCompany(company.id)}
                      label={
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="max-w-full truncate">
                            {company.name}
                          </span>
                          <Badge tone={priorityTone(company.priority)}>
                            {priorityLabel(company.priority)}
                          </Badge>
                        </span>
                      }
                      description={
                        <span className="block truncate">
                          {company.city?.trim() || "城市未知"} ·{" "}
                          {company.email}
                        </span>
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          {errors.companies ? (
            <p className="text-xs text-danger">{errors.companies}</p>
          ) : null}
        </section>

        <div className="flex items-start gap-2 rounded-[10px] border border-line bg-info-soft px-3 py-2.5 text-xs leading-relaxed text-info">
          <RiInformationLine size={15} aria-hidden className="mt-0.5 shrink-0" />
          <p>
            创建活动不会发送邮件。默认 dry-run，启动后只生成记录；关闭
            dry-run 才会使用设置中的 SMTP 真实发送。
          </p>
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-ink-3">
          <RiFileList3Line size={13} aria-hidden className="shrink-0" />
          每人一封，由后端按 A/B 模式分配模板。
        </p>

        {submitError ? (
          <p className="break-words rounded-[10px] border border-line bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
            {submitError}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
