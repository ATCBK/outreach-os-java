"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiFileTextLine,
  RiRefreshLine,
  RiTimeLine,
  RiUploadCloud2Line,
} from "@remixicon/react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Skeleton,
  StatStrip,
  StatTile,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import type { Resume, ResumeListItem } from "@/lib/types";
import { ResumeCard } from "@/components/resumes/resume-card";
import { ResumeDetailDialog } from "@/components/resumes/resume-detail-dialog";
import { ResumeUploadDialog } from "@/components/resumes/resume-upload-dialog";

function ErrorBanner({
  message,
  onRetry,
  loading,
}: {
  message: string;
  onRetry: () => void;
  loading?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-[14px] border border-danger/20 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2 text-[13px] leading-relaxed text-danger">
        <RiErrorWarningLine size={16} aria-hidden className="mt-0.5 shrink-0" />
        <span>{message}</span>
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

export default function ResumesPage() {
  const toast = useToast();
  const [resumes, setResumes] = useState<ResumeListItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<number, Resume>>({});
  const [uploadOpen, setUploadOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResumeListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reparsingId, setReparsingId] = useState<number | null>(null);
  const requestSeq = useRef(0);

  const loadResumes = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    try {
      const data = await api.resumes.list();
      if (seq === requestSeq.current) setResumes(data);
    } catch (err) {
      if (seq === requestSeq.current) {
        setError(
          err instanceof Error ? err.message : "简历加载失败，请稍后重试",
        );
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResumes();
  }, [loadResumes]);

  // Detail records carry file_path, which the list endpoint omits. Fetch them
  // quietly so the reparse action can reflect source availability.
  useEffect(() => {
    if (!resumes || resumes.length === 0) return;
    let cancelled = false;
    const entries = resumes;
    void Promise.allSettled(
      entries.map((item) => api.resumes.get(item.id)),
    ).then((results) => {
      if (cancelled) return;
      setDetails((previous) => {
        const next = { ...previous };
        results.forEach((result, index) => {
          const id = entries[index].id;
          if (result.status === "fulfilled" && !next[id]) {
            next[id] = result.value;
          }
        });
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [resumes]);

  const items = resumes ?? [];
  const parsedCount = useMemo(
    () => (resumes ?? []).filter((item) => item.full_name || item.email).length,
    [resumes],
  );
  const latest = useMemo(
    () =>
      (resumes ?? []).reduce<ResumeListItem | null>((acc, item) => {
        if (!acc) return item;
        return new Date(item.created_at).getTime() >
          new Date(acc.created_at).getTime()
          ? item
          : acc;
      }, null),
    [resumes],
  );

  const handleUploaded = (resume: Resume) => {
    setDetails((previous) => ({ ...previous, [resume.id]: resume }));
    const parsedLabel = resume.full_name?.trim() || resume.email?.trim();
    toast.success(
      "上传成功",
      parsedLabel
        ? `识别到 ${parsedLabel}，已加入简历库`
        : "简历已加入简历库并完成解析",
    );
    void loadResumes();
  };

  const handleReparse = async (resume: ResumeListItem) => {
    if (reparsingId !== null) return;
    setReparsingId(resume.id);
    try {
      let detail = details[resume.id];
      if (!detail) {
        const fetched = await api.resumes.get(resume.id);
        setDetails((previous) => ({ ...previous, [resume.id]: fetched }));
        detail = fetched;
      }
      if (!detail.file_path) {
        toast.error("无法重新解析", "这份简历的源文件已缺失，请重新上传 PDF。");
        return;
      }
      const updated = await api.resumes.reparse(resume.id);
      setDetails((previous) => ({ ...previous, [resume.id]: updated }));
      toast.success(
        "重新解析完成",
        updated.full_name
          ? `识别到姓名：${updated.full_name}`
          : "解析结果已更新",
      );
      await loadResumes();
    } catch (err) {
      toast.error(
        "重新解析失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setReparsingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.resumes.delete(deleteTarget.id);
      toast.success("简历已删除", deleteTarget.filename);
      setDeleteTarget(null);
      await loadResumes();
    } catch (err) {
      toast.error(
        "删除失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setDeleting(false);
    }
  };

  const initialLoading = loading && !resumes;

  return (
    <div className="space-y-6" data-testid="resumes-page">
      <PageHeader
        title="简历库"
        description="集中管理多版本简历，解析出的姓名、经历与技能会作为冷邮件的写作素材。"
        actions={
          <Button
            leadingIcon={RiUploadCloud2Line}
            onClick={() => setUploadOpen(true)}
            data-testid="upload-resume"
          >
            上传简历
          </Button>
        }
      />

      {initialLoading ? (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="space-y-2 bg-surface-2 px-4 py-3.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-2.5 w-24" />
            </div>
          ))}
        </div>
      ) : (
        <StatStrip>
          <StatTile
            label="简历总数"
            value={resumes ? items.length : "—"}
            hint={resumes ? "已上传的全部版本" : "等待加载"}
            icon={RiFileTextLine}
            tone="neutral"
          />
          <StatTile
            label="已解析"
            value={resumes ? parsedCount : "—"}
            hint={
              resumes
                ? items.length === 0
                  ? "上传后自动解析"
                  : parsedCount === items.length
                    ? "姓名或邮箱均已识别"
                    : `${items.length - parsedCount} 份可尝试重新解析`
                : "等待加载"
            }
            icon={RiCheckboxCircleLine}
            tone="success"
          />
          <StatTile
            label="最近更新"
            value={resumes && latest ? formatRelative(latest.created_at) : "—"}
            hint={
              latest ? (
                <span className="line-clamp-1" title={latest.filename}>
                  {latest.filename}
                </span>
              ) : (
                "还没有上传记录"
              )
            }
            icon={RiTimeLine}
            tone="neutral"
          />
        </StatStrip>
      )}

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => void loadResumes()}
          loading={loading}
        />
      ) : null}

      {initialLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="rounded-[16px] border border-line bg-surface p-5 shadow-card"
            >
              <div className="flex items-start gap-3.5">
                <Skeleton className="h-11 w-11 rounded-[12px]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-28" />
              <Skeleton className="mt-5 h-9 w-full" />
            </div>
          ))}
        </div>
      ) : resumes && resumes.length === 0 ? (
        <div className="rounded-[16px] border border-line bg-surface shadow-card">
          <EmptyState
            icon={RiFileTextLine}
            title="还没有简历"
            description="上传一份 PDF 简历，系统会自动解析姓名、经历与技能，让每封冷邮件都有真实素材可引用。"
            action={
              <Button
                leadingIcon={RiUploadCloud2Line}
                onClick={() => setUploadOpen(true)}
              >
                上传简历
              </Button>
            }
          />
        </div>
      ) : resumes ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {resumes.map((resume) => {
            const detail = details[resume.id];
            return (
              <ResumeCard
                key={resume.id}
                resume={resume}
                hasSourceFile={detail ? Boolean(detail.file_path) : null}
                reparsing={reparsingId === resume.id}
                onView={() => setDetailId(resume.id)}
                onReparse={() => void handleReparse(resume)}
                onDelete={() => setDeleteTarget(resume)}
              />
            );
          })}
        </div>
      ) : null}

      <ResumeUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />

      <ResumeDetailDialog
        open={detailId !== null}
        resumeId={detailId}
        onClose={() => setDetailId(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除这份简历？"
        description={
          deleteTarget
            ? `「${deleteTarget.filename}」及其解析结果将被移除，此操作不可撤销。`
            : undefined
        }
        confirmLabel="删除"
        loading={deleting}
      />
    </div>
  );
}
