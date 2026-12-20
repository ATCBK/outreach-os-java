"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBuilding2Line,
  RiCloseCircleLine,
  RiErrorWarningLine,
  RiMailLine,
  RiMapPinLine,
  RiRefreshLine,
  RiSearchEyeLine,
  RiSearchLine,
  RiStarLine,
  RiUploadCloud2Line,
} from "@remixicon/react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatStrip,
  StatTile,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import type { Company } from "@/lib/types";
import { useAsync, useDebouncedValue } from "@/lib/use-async";
import {
  CompanyForm,
  type CompanyFormValues,
} from "@/components/companies/company-form";
import { CompanyTable } from "@/components/companies/company-table";
import { CompanyCard } from "@/components/companies/company-card";
import { CompanyImportDialog } from "@/components/companies/company-import-dialog";
import { CompanyAnalyzeDialog } from "@/components/companies/company-analyze-dialog";
import { copyToClipboard } from "@/components/companies/company-utils";

const PAGE_SIZE = 20;

interface CompanyPayload {
  name: string;
  email?: string;
  website?: string;
  city?: string;
  description?: string;
  funding_stage?: string;
  company_size?: string;
  notes?: string;
}

function buildCompanyPayload(values: CompanyFormValues): CompanyPayload {
  const payload: CompanyPayload = { name: values.name };
  if (values.email) payload.email = values.email;
  if (values.website) payload.website = values.website;
  if (values.city) payload.city = values.city;
  if (values.description) payload.description = values.description;
  if (values.funding_stage) payload.funding_stage = values.funding_stage;
  if (values.company_size) payload.company_size = values.company_size;
  if (values.notes) payload.notes = values.notes;
  return payload;
}

function ErrorBanner({
  title,
  message,
  onRetry,
  loading,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  loading?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-[14px] border border-danger/20 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-2">
        <RiErrorWarningLine
          size={16}
          aria-hidden
          className="mt-0.5 shrink-0 text-danger"
        />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-danger">{title}</p>
          <p className="mt-0.5 break-words text-xs leading-relaxed text-danger">
            {message}
          </p>
        </div>
      </div>
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={RiRefreshLine}
        loading={loading}
        onClick={onRetry}
      >
        重试
      </Button>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-4">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="space-y-2 bg-surface-2 px-4 py-3.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-6 w-12" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      ))}
    </div>
  );
}

function CompanyListSkeleton() {
  return (
    <>
      <div className="hidden md:block">
        <div className="overflow-hidden rounded-[16px] border border-line bg-surface">
          <div className="flex items-center gap-6 border-b border-line bg-surface-2 px-4 py-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="ml-auto h-3 w-14" />
          </div>
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-0"
            >
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-2.5 w-24" />
              </div>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 md:hidden">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[196px] w-full rounded-[16px]" />
        ))}
      </div>
    </>
  );
}

export default function CompaniesPage() {
  const toast = useToast();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const searchTerm = debouncedSearch.trim();
  const [city, setCity] = useState("");
  const [priority, setPriority] = useState<number | null>(null);
  const [hasEmail, setHasEmail] = useState(false);
  const [page, setPage] = useState(1);

  const statsAsync = useAsync(() => api.companies.stats(), []);
  const listAsync = useAsync(
    () =>
      api.companies.list({
        page,
        page_size: PAGE_SIZE,
        search: searchTerm || undefined,
        city: city || undefined,
        priority: priority ?? undefined,
        has_email: hasEmail || undefined,
      }),
    [page, searchTerm, city, priority, hasEmail],
  );

  const { data, loading, error, reload } = listAsync;
  const stats = statsAsync.data;

  const [importOpen, setImportOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [analyzeTarget, setAnalyzeTarget] = useState<Company | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Any filter change restarts from the first page.
  useEffect(() => {
    setPage(1);
  }, [searchTerm, city, priority, hasEmail]);

  // Deleting the last row of the final page can leave us past the last page.
  useEffect(() => {
    if (!data) return;
    const lastPage = Math.max(1, data.total_pages);
    if (data.page > lastPage) setPage(lastPage);
  }, [data]);

  const hasFilters = Boolean(
    searchTerm || city || priority !== null || hasEmail,
  );

  const cityOptions = [
    { value: "", label: "全部城市" },
    ...(stats?.cities ?? [])
      .filter((entry) => entry.city)
      .map((entry) => ({
        value: entry.city,
        label: `${entry.city} · ${entry.count}`,
      })),
  ];

  const priorityOptions = [
    { value: "", label: "全部优先级" },
    { value: "1", label: "Tier 1" },
    { value: "2", label: "Tier 2" },
    { value: "3", label: "Tier 3" },
  ];

  const tierOne =
    stats?.priorities.find((entry) => entry.priority === 1)?.count ?? 0;

  const openAddForm = () => {
    setEditingCompany(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (company: Company) => {
    setEditingCompany(company);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingCompany(null);
    setFormError(null);
  };

  const requestCloseForm = () => {
    if (!saving) closeForm();
  };

  const refreshAfterMutation = (resetPage: boolean) => {
    void statsAsync.reload();
    if (resetPage && page !== 1) {
      setPage(1);
      return;
    }
    void reload();
  };

  const handleSave = async (values: CompanyFormValues) => {
    const editing = editingCompany;
    setSaving(true);
    setFormError(null);
    try {
      const payload = buildCompanyPayload(values);
      if (editing) {
        await api.companies.update(editing.id, {
          ...payload,
          priority: values.priority,
        });
        toast.success("公司已更新", values.name);
      } else {
        await api.companies.create({
          ...payload,
          priority: values.priority ?? undefined,
        });
        toast.success("公司已添加", values.name);
      }
      closeForm();
      refreshAfterMutation(!editing);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "保存失败，请稍后重试";
      setFormError(message);
      toast.error("保存失败", message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.companies.remove(deleteTarget.id);
      toast.success("公司已删除", deleteTarget.name);
      setDeleteTarget(null);
      void statsAsync.reload();
      if (data && data.items.length === 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        void reload();
      }
    } catch (err) {
      toast.error(
        "删除失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyEmail = async (company: Company) => {
    const email = company.email?.trim();
    if (!email) return;
    try {
      await copyToClipboard(email);
      toast.success("已复制邮箱", email);
    } catch (err) {
      toast.error(
        "复制失败",
        err instanceof Error ? err.message : "请手动选择邮箱复制",
      );
    }
  };

  const handleUseForCampaign = (company: Company) => {
    router.push(`/campaigns?company=${company.id}`);
  };

  const clearFilters = () => {
    setSearch("");
    setCity("");
    setPriority(null);
    setHasEmail(false);
    setPage(1);
  };

  const showListSkeleton = loading && !data;

  return (
    <div className="space-y-6" data-testid="companies-page">
      <PageHeader
        title="公司库"
        description="从 CLI 导入的 AI 公司线索；筛选、评估，再送入发信活动。"
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={RiAddLine}
              onClick={openAddForm}
              data-testid="add-company"
            >
              添加公司
            </Button>
            <Button
              leadingIcon={RiUploadCloud2Line}
              onClick={() => setImportOpen(true)}
              data-testid="import-companies"
            >
              导入公司
            </Button>
          </>
        }
      />

      {statsAsync.loading && !stats ? (
        <StatsSkeleton />
      ) : (
        <StatStrip>
          <StatTile
            label="公司总数"
            value={stats ? stats.total : "—"}
            hint="全部已导入线索"
            icon={RiBuilding2Line}
          />
          <StatTile
            label="有邮箱"
            value={stats ? stats.with_email : "—"}
            hint="可进入发信活动"
            icon={RiMailLine}
          />
          <StatTile
            label="覆盖城市"
            value={stats ? stats.cities.length : "—"}
            hint="来源城市去重"
            icon={RiMapPinLine}
          />
          <StatTile
            label="Tier 1"
            value={stats ? tierOne : "—"}
            hint="最高优先级线索"
            icon={RiStarLine}
          />
        </StatStrip>
      )}

      {statsAsync.error ? (
        <ErrorBanner
          title="统计信息加载失败"
          message={statsAsync.error}
          onRetry={() => void statsAsync.reload()}
          loading={statsAsync.loading}
        />
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 sm:max-w-[360px]">
          <Input
            aria-label="搜索公司"
            type="search"
            leadingIcon={RiSearchLine}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索公司名称、城市或邮箱"
            className="h-9"
            data-testid="company-search"
          />
        </div>
        {/* One row, one baseline: every control is h-9 and the controls keep
            their grid slots (no wrap) so nothing drops under the search box. */}
        <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-nowrap">
          <Select
            aria-label="按城市筛选"
            options={cityOptions}
            value={city}
            onChange={(event) => setCity(event.target.value)}
            className="h-9 min-w-0 sm:w-[168px] sm:flex-none"
            data-testid="company-city-filter"
          />
          <Select
            aria-label="按优先级筛选"
            options={priorityOptions}
            value={priority === null ? "" : String(priority)}
            onChange={(event) =>
              setPriority(
                event.target.value === "" ? null : Number(event.target.value),
              )
            }
            className="h-9 min-w-0 sm:w-[150px] sm:flex-none"
            data-testid="company-priority-filter"
          />
          <Switch
            label="仅有邮箱"
            checked={hasEmail}
            onChange={setHasEmail}
            data-testid="company-email-only"
            className="w-full items-center whitespace-nowrap sm:w-auto"
          />
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={RiCloseCircleLine}
              onClick={clearFilters}
              className="whitespace-nowrap"
            >
              清除筛选
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <ErrorBanner
          title="公司加载失败"
          message={error}
          onRetry={() => void reload()}
          loading={loading}
        />
      ) : null}

      {showListSkeleton ? (
        <CompanyListSkeleton />
      ) : !data ? null : data.total === 0 ? (
        <div className="rounded-[16px] border border-line bg-surface shadow-card">
          {hasFilters ? (
            <EmptyState
              icon={RiSearchEyeLine}
              title="没有匹配的公司"
              description="没有找到符合当前关键词或筛选条件的公司，试试调整条件后再看。"
              action={
                <Button
                  variant="secondary"
                  leadingIcon={RiCloseCircleLine}
                  onClick={clearFilters}
                >
                  清除筛选
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={RiBuilding2Line}
              title="公司库还是空的"
              description="从 CLI 导出的表格导入公司线索，或手动添加第一家公司，再开始评估与发信。"
              action={
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="secondary"
                    leadingIcon={RiAddLine}
                    onClick={openAddForm}
                  >
                    添加公司
                  </Button>
                  <Button
                    leadingIcon={RiUploadCloud2Line}
                    onClick={() => setImportOpen(true)}
                  >
                    导入公司
                  </Button>
                </div>
              }
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="hidden md:block">
            <CompanyTable
              companies={data.items}
              onAnalyze={setAnalyzeTarget}
              onEdit={openEditForm}
              onDelete={setDeleteTarget}
              onUseForCampaign={handleUseForCampaign}
              onCopyEmail={(company) => void handleCopyEmail(company)}
            />
          </div>
          <div className="space-y-3 md:hidden">
            {data.items.map((company) => (
              <CompanyCard
                key={company.id}
                company={company}
                onAnalyze={() => setAnalyzeTarget(company)}
                onEdit={() => openEditForm(company)}
                onDelete={() => setDeleteTarget(company)}
                onUseForCampaign={() => handleUseForCampaign(company)}
                onCopyEmail={() => void handleCopyEmail(company)}
              />
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-ink-3">
              共 {data.total} 家公司 · 第 {data.page} /{" "}
              {Math.max(1, data.total_pages)} 页
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={RiArrowLeftSLine}
                disabled={!data.has_prev || loading}
                onClick={() => setPage((previous) => Math.max(1, previous - 1))}
              >
                上一页
              </Button>
              <Button
                variant="secondary"
                size="sm"
                trailingIcon={RiArrowRightSLine}
                disabled={!data.has_next || loading}
                onClick={() => setPage((previous) => previous + 1)}
              >
                下一页
              </Button>
            </div>
          </div>
        </div>
      )}

      <CompanyImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => refreshAfterMutation(true)}
      />

      <Dialog
        open={formOpen}
        onClose={requestCloseForm}
        title={editingCompany ? "编辑公司" : "添加公司"}
        description={
          editingCompany
            ? "更新公司信息与优先级，已有 AI 评估结果会保留。"
            : "手动补充公司线索；只有填写合法邮箱的公司才能进入发信活动。"
        }
        size="lg"
        hideCloseButton={saving}
      >
        <CompanyForm
          key={editingCompany?.id ?? "new"}
          initialCompany={editingCompany}
          submitting={saving}
          serverError={formError}
          onSubmit={handleSave}
          onCancel={requestCloseForm}
        />
      </Dialog>

      <CompanyAnalyzeDialog
        open={analyzeTarget !== null}
        company={analyzeTarget}
        onClose={() => setAnalyzeTarget(null)}
        onAnalyzed={() => void reload()}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除公司"
        description={
          deleteTarget
            ? `「${deleteTarget.name}」及其 AI 评估结果将被永久删除，此操作不可撤销。`
            : undefined
        }
        confirmLabel="删除"
        loading={deleting}
      />
    </div>
  );
}
