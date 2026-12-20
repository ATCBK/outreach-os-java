"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBriefcaseLine,
  RiBuilding2Line,
  RiCloseCircleLine,
  RiContactsBookLine,
  RiFileCopyLine,
  RiErrorWarningLine,
  RiGroupLine,
  RiRefreshLine,
  RiSearchEyeLine,
  RiSearchLine,
  RiUpload2Line,
  RiUserStarLine,
} from "@remixicon/react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ExportMenu,
  Input,
  PageHeader,
  Skeleton,
  Spinner,
  StatStrip,
  StatTile,
  Tabs,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/format";
import type { Contact, ContactCategory, Paginated } from "@/lib/types";
import { useAsync, useDebouncedValue } from "@/lib/use-async";
import {
  ContactForm,
  type ContactFormValues,
} from "@/components/contacts/contact-form";
import { ContactTable } from "@/components/contacts/contact-table";
import { ContactCard } from "@/components/contacts/contact-card";
import { StrategyDialog } from "@/components/contacts/strategy-dialog";
import { ContactImportDialog } from "@/components/contacts/contact-import-dialog";
import { ContactDuplicatesDialog } from "@/components/contacts/contact-duplicates-dialog";

const PAGE_SIZE = 20;

type CategoryFilter = ContactCategory | "";

interface ListQuery {
  page: number;
  search: string;
  category: CategoryFilter;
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

function ContactListSkeleton() {
  return (
    <>
      <div className="hidden md:block">
        <div className="overflow-hidden rounded-[16px] border border-line bg-surface">
          <div className="flex items-center gap-6 border-b border-line bg-surface-2 px-4 py-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="ml-auto h-3 w-14" />
          </div>
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-0"
            >
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-2.5 w-20" />
              </div>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 md:hidden">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[164px] w-full rounded-[16px]" />
        ))}
      </div>
    </>
  );
}

export default function ContactsPage() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [category, setCategory] = useState<CategoryFilter>("");
  const [query, setQuery] = useState<ListQuery>({
    page: 1,
    search: "",
    category: "",
  });
  const [data, setData] = useState<Paginated<Contact> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestSeq = useRef(0);

  const statsAsync = useAsync(() => api.contacts.stats(), []);

  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [strategyTarget, setStrategyTarget] = useState<Contact | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  // Category changes apply immediately and reset pagination.
  useEffect(() => {
    setQuery((previous) =>
      previous.category === category && previous.page === 1
        ? previous
        : { ...previous, category, page: 1 },
    );
  }, [category]);

  // Search commits after the debounce and also resets pagination.
  useEffect(() => {
    const nextSearch = debouncedSearch.trim();
    setQuery((previous) =>
      previous.search === nextSearch
        ? previous
        : { ...previous, search: nextSearch, page: 1 },
    );
  }, [debouncedSearch]);

  useEffect(() => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    api.contacts
      .list({
        page: query.page,
        page_size: PAGE_SIZE,
        search: query.search || undefined,
        category: query.category || undefined,
      })
      .then((result) => {
        if (seq !== requestSeq.current) return;
        setData(result);
        if (result.total > 0 && result.page > Math.max(1, result.total_pages)) {
          setQuery((previous) => ({
            ...previous,
            page: Math.max(1, result.total_pages),
          }));
        }
      })
      .catch((err) => {
        if (seq !== requestSeq.current) return;
        setError(
          err instanceof Error ? err.message : "联系人加载失败，请稍后重试",
        );
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false);
      });
  }, [query, refreshKey]);

  const stats = statsAsync.data;

  const openAddForm = () => {
    setEditingContact(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (contact: Contact) => {
    setEditingContact(contact);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingContact(null);
    setFormError(null);
  };

  const requestCloseForm = () => {
    if (!saving) closeForm();
  };

  const handleSave = async (values: ContactFormValues) => {
    const editing = editingContact;
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.contacts.update(editing.id, values);
        toast.success("联系人已更新", values.name);
      } else {
        await api.contacts.create(values);
        toast.success("联系人已添加", values.name);
      }
      closeForm();
      if (!editing && query.page !== 1) {
        setQuery((previous) => ({ ...previous, page: 1 }));
      } else {
        refresh();
      }
      void statsAsync.reload();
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
      await api.contacts.delete(deleteTarget.id);
      toast.success("联系人已删除", deleteTarget.name);
      setDeleteTarget(null);
      if (data && data.items.length === 1 && query.page > 1) {
        setQuery((previous) => ({
          ...previous,
          page: Math.max(1, previous.page - 1),
        }));
      } else {
        refresh();
      }
      void statsAsync.reload();
    } catch (err) {
      toast.error(
        "删除失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCategoryChange = (next: string) => {
    setCategory(next === "all" ? "" : (next as ContactCategory));
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setQuery({ page: 1, search: "", category: "" });
  };

  const goToPage = (next: number) => {
    if (loading) return;
    setQuery((previous) => ({
      ...previous,
      page: Math.max(1, next),
    }));
  };

  const categoryTabs = [
    { value: "all", label: "全部" },
    ...CATEGORY_ORDER.map((item) => ({
      value: item,
      label: CATEGORY_META[item].label,
    })),
  ];

  const hasFilters = Boolean(query.search || query.category);
  const showListSkeleton = loading && (!data || data.items.length === 0);

  return (
    <div className="space-y-6" data-testid="contacts-page">
      <PageHeader
        title="联系人"
        description="管理招聘方、用人经理与内推人脉，写邮件时就能直接选择对象并匹配策略。"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportMenu types={["contacts"]} />
            <Button
              variant="secondary"
              leadingIcon={RiUpload2Line}
              onClick={() => setImportOpen(true)}
              data-testid="import-contact"
            >
              导入
            </Button>
            <Button
              variant="secondary"
              leadingIcon={RiFileCopyLine}
              onClick={() => setDuplicatesOpen(true)}
              data-testid="find-duplicates"
            >
              查重
            </Button>
            <Button
              leadingIcon={RiAddLine}
              onClick={openAddForm}
              data-testid="add-contact"
            >
              添加联系人
            </Button>
          </div>
        }
      />

      {statsAsync.loading && !stats ? (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-3 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="space-y-2 bg-surface-2 px-4 py-3.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <StatStrip>
          <StatTile
            label="联系人总数"
            value={stats ? stats.total : "—"}
            hint={
              stats
                ? `覆盖 ${stats.companies ?? stats.top_companies.length} 家公司`
                : undefined
            }
            icon={RiContactsBookLine}
            tone="neutral"
          />
          <StatTile
            label="招聘方"
            value={stats ? (stats.by_category.recruiter ?? 0) : "—"}
            hint="HR / 招聘负责人"
            icon={RiBriefcaseLine}
          />
          <StatTile
            label="用人经理"
            value={stats ? (stats.by_category.hiring_manager ?? 0) : "—"}
            hint="技术负责人 / 研发经理"
            icon={RiUserStarLine}
          />
          <StatTile
            label="内推人脉"
            value={stats ? (stats.by_category.referral ?? 0) : "—"}
            hint="可引荐的联系人"
            icon={RiGroupLine}
          />
          <StatTile
            label="覆盖公司数"
            value={
              stats ? (stats.companies ?? stats.top_companies.length) : "—"
            }
            hint="按公司去重统计"
            icon={RiBuilding2Line}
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

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-[320px]">
          <Input
            aria-label="搜索联系人"
            type="search"
            leadingIcon={RiSearchLine}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索姓名、公司或邮箱"
            data-testid="contact-search"
          />
        </div>
        <div className="min-w-0 sm:shrink-0">
          <Tabs
            value={category || "all"}
            onChange={handleCategoryChange}
            items={categoryTabs}
            aria-label="按分类筛选"
            className="max-w-full"
          />
        </div>
      </div>

      {error ? (
        <ErrorBanner
          title="联系人加载失败"
          message={error}
          onRetry={refresh}
          loading={loading}
        />
      ) : null}

      {showListSkeleton ? (
        <ContactListSkeleton />
      ) : !data ? null : data.total === 0 ? (
        <div
          data-testid="contact-empty"
          className="rounded-[16px] border border-line bg-surface shadow-card"
        >
          {hasFilters ? (
            <EmptyState
              icon={RiSearchEyeLine}
              title="没有匹配的联系人"
              description="没有找到符合当前关键词或分类的联系人，试试调整筛选条件。"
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
              icon={RiContactsBookLine}
              title="还没有联系人"
              description="添加招聘方、用人经理或内推人脉，写邮件时就能直接选择对象并匹配策略。"
              action={
                <Button leadingIcon={RiAddLine} onClick={openAddForm}>
                  添加联系人
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="hidden md:block">
            <ContactTable
              contacts={data.items}
              onEdit={openEditForm}
              onRecommendStrategy={setStrategyTarget}
              onDelete={setDeleteTarget}
            />
          </div>
          <div className="space-y-3 md:hidden">
            {data.items.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                onEdit={() => openEditForm(contact)}
                onRecommendStrategy={() => setStrategyTarget(contact)}
                onDelete={() => setDeleteTarget(contact)}
              />
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-ink-3">
              第 {data.page} / {Math.max(1, data.total_pages)} 页 · 共{" "}
              {data.total} 位
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={RiArrowLeftSLine}
                disabled={!data.has_prev || loading}
                onClick={() => goToPage(data.page - 1)}
              >
                上一页
              </Button>
              <Button
                variant="secondary"
                size="sm"
                trailingIcon={RiArrowRightSLine}
                disabled={!data.has_next || loading}
                onClick={() => goToPage(data.page + 1)}
              >
                下一页
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog
        open={formOpen}
        onClose={requestCloseForm}
        title={editingContact ? "编辑联系人" : "添加联系人"}
        description={
          editingContact
            ? "更新联系人信息，推荐策略会结合分类与职位重新匹配。"
            : "补全联系人信息，后续写邮件时可以快速选择匹配策略。"
        }
        size="lg"
        hideCloseButton={saving}
      >
        <ContactForm
          key={editingContact?.id ?? "new"}
          initialContact={editingContact}
          submitting={saving}
          serverError={formError}
          onSubmit={handleSave}
          onCancel={requestCloseForm}
        />
      </Dialog>

      <StrategyDialog
        open={strategyTarget !== null}
        contact={strategyTarget}
        onClose={() => setStrategyTarget(null)}
      />

      <ContactImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          refresh();
          void statsAsync.reload();
        }}
      />

      <ContactDuplicatesDialog
        open={duplicatesOpen}
        onClose={() => setDuplicatesOpen(false)}
        onMerged={() => {
          refresh();
          void statsAsync.reload();
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除联系人"
        description={
          deleteTarget
            ? `「${deleteTarget.name}」的联系人信息及关联邮件记录将被永久删除，此操作不可撤销。`
            : undefined
        }
        confirmLabel="删除"
        loading={deleting}
      />
    </div>
  );
}
