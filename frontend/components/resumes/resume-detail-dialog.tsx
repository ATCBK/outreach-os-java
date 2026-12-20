"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  RiErrorWarningLine,
  RiFileTextLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Badge, Button, Dialog, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatFileSize } from "@/lib/format";
import type { Resume } from "@/lib/types";

type ResumeRecord = Record<string, unknown>;

const RECORD_LABELS: Record<string, string> = {
  company: "公司",
  organization: "机构",
  employer: "公司",
  title: "职位",
  position: "职位",
  role: "角色",
  start_date: "开始",
  end_date: "结束",
  start: "开始",
  end: "结束",
  description: "描述",
  summary: "描述",
  details: "描述",
  school: "学校",
  institution: "学校",
  university: "学校",
  degree: "学位",
  major: "专业",
  field: "方向",
  gpa: "GPA",
  location: "地点",
};

function formatRecordValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function stringifyParsed(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? "";
  } catch {
    return "";
  }
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink">
        <span
          aria-hidden
          className="h-3.5 w-[3px] shrink-0 rounded-full bg-accent"
        />
        {title}
      </h3>
      {children}
    </section>
  );
}

function RecordBlock({ item }: { item: ResumeRecord }) {
  const entries = Object.entries(item).filter(
    ([key, value]) => key !== "raw_text" && formatRecordValue(value) !== "",
  );
  if (entries.length === 0) return null;
  return (
    <div className="rounded-[12px] border border-line bg-surface-2 p-3">
      {entries.map(([key, value]) => (
        <p
          key={key}
          className="mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-2 first:mt-0"
        >
          <span className="mr-1.5 text-ink-3">{RECORD_LABELS[key] ?? key}</span>
          {formatRecordValue(value)}
        </p>
      ))}
    </div>
  );
}

function RecordList({ items }: { items: ResumeRecord[] }) {
  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <RecordBlock key={index} item={item} />
      ))}
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-ink-3">{label}</p>
      <p className="mt-0.5 break-words text-[13px] font-medium text-ink">
        {value?.trim() || "—"}
      </p>
    </div>
  );
}

export interface ResumeDetailDialogProps {
  open: boolean;
  resumeId: number | null;
  onClose: () => void;
}

export function ResumeDetailDialog({
  open,
  resumeId,
  onClose,
}: ResumeDetailDialogProps) {
  const [resume, setResume] = useState<Resume | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) {
      setResume(null);
      setError(null);
      setLoading(false);
      return;
    }
    if (resumeId == null) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    setResume(null);
    api.resumes
      .get(resumeId)
      .then((data) => {
        if (!cancelled) setResume(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "简历详情加载失败，请稍后重试",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, resumeId, attempt]);

  const summary = resume?.summary?.trim() || "";
  const skills = Array.isArray(resume?.skills)
    ? resume.skills.filter((skill) => Boolean(skill?.trim()))
    : [];
  const experience = Array.isArray(resume?.experience) ? resume.experience : [];
  const education = Array.isArray(resume?.education) ? resume.education : [];
  const parsedData = resume?.parsed_data ?? null;
  const hasParsedData =
    parsedData !== null &&
    typeof parsedData === "object" &&
    Object.keys(parsedData).length > 0;
  const hasStructuredContent = Boolean(
    summary || skills.length || experience.length || education.length,
  );
  const parsed = Boolean(
    resume?.full_name ||
    resume?.email ||
    summary ||
    skills.length ||
    experience.length ||
    education.length,
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="简历详情"
      description={resume?.filename || "查看解析出的个人信息、经历与技能"}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          关闭
        </Button>
      }
    >
      <div data-testid="resume-detail">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-24 w-full rounded-[14px]" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-28 w-full rounded-[14px]" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[14px] border border-danger/20 bg-danger-soft p-4"
          >
            <span className="flex items-start gap-2 text-[13px] leading-relaxed text-danger">
              <RiErrorWarningLine
                size={16}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={RiRefreshLine}
              className="self-start"
              onClick={() => setAttempt((value) => value + 1)}
            >
              重试
            </Button>
          </div>
        ) : resume ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface-2 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
                <RiFileTextLine size={19} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <Badge tone={parsed ? "success" : "warning"} dot>
                  {parsed ? "已解析" : "尚未解析出结构化信息"}
                </Badge>
                <p className="mt-1.5 text-xs text-ink-3">
                  上传于 {formatDate(resume.created_at)} · 文件大小{" "}
                  {formatFileSize(resume.file_size)}
                </p>
              </div>
            </div>

            <div className="rounded-[14px] border border-line bg-surface-2 p-4">
              {resume.full_name || resume.email || resume.phone ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <InfoItem label="姓名" value={resume.full_name} />
                  <InfoItem label="邮箱" value={resume.email} />
                  <InfoItem label="电话" value={resume.phone} />
                </div>
              ) : (
                <p className="text-[13px] text-ink-3">
                  尚未解析出姓名、邮箱与电话，可尝试重新解析或重新上传。
                </p>
              )}
            </div>

            {summary ? (
              <DetailSection title="个人简介">
                <p className="whitespace-pre-line break-words rounded-[12px] border border-line bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
                  {summary}
                </p>
              </DetailSection>
            ) : null}

            {skills.length > 0 ? (
              <DetailSection title="技能">
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill, index) => (
                    <Badge key={`${skill}-${index}`} tone="neutral">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </DetailSection>
            ) : null}

            {experience.length > 0 ? (
              <DetailSection title="工作经历">
                <RecordList items={experience} />
              </DetailSection>
            ) : null}

            {education.length > 0 ? (
              <DetailSection title="教育经历">
                <RecordList items={education} />
              </DetailSection>
            ) : null}

            {!hasStructuredContent ? (
              hasParsedData ? (
                <DetailSection title="解析结果">
                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-[12px] border border-line bg-surface-2 p-3 font-mono text-[12px] leading-relaxed text-ink-2">
                    {stringifyParsed(parsedData)}
                  </pre>
                </DetailSection>
              ) : (
                <div className="rounded-[14px] border border-dashed border-line-strong px-4 py-6 text-center text-[13px] leading-relaxed text-ink-3">
                  这份简历还没有解析出结构化内容。可以回到列表尝试「重新解析」，或重新上传
                  PDF。
                </div>
              )
            ) : null}

            {hasParsedData && hasStructuredContent ? (
              <details className="rounded-[12px] border border-line bg-surface-2 px-3.5 py-2.5">
                <summary className="cursor-pointer text-[13px] font-medium text-ink-2">
                  查看原始解析数据
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-ink-3">
                  {stringifyParsed(parsedData)}
                </pre>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
