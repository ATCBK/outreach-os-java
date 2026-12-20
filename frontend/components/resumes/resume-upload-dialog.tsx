"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  RiErrorWarningLine,
  RiFilePdf2Line,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { Button, Dialog, Progress } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Resume } from "@/lib/types";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function validateResumeFile(file: File): string | null {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) return "仅支持 PDF 格式的简历文件";
  if (file.size > MAX_FILE_SIZE) {
    return `文件不能超过 10MB（当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）`;
  }
  if (file.size === 0) return "文件内容为空，请重新选择";
  return null;
}

export interface ResumeUploadDialogProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (resume: Resume) => void;
}

export function ResumeUploadDialog({
  open,
  onClose,
  onUploaded,
}: ResumeUploadDialogProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);

  const reset = useCallback(() => {
    setFile(null);
    setError(null);
    setUploading(false);
    setProgress(0);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const startUpload = useCallback(
    async (target: File) => {
      setUploading(true);
      setProgress(0);
      setError(null);
      try {
        const result = await api.resumes.upload(target, (percent) => {
          setProgress(percent);
        });
        setProgress(100);
        onUploaded(result);
        onClose();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "上传失败，请稍后重试";
        setError(message);
        setUploading(false);
        setProgress(0);
        toast.error("上传失败", message);
      }
    },
    [onClose, onUploaded, toast],
  );

  const handleFile = (target: File) => {
    if (uploading) return;
    const validation = validateResumeFile(target);
    if (validation) {
      setFile(null);
      setError(validation);
      return;
    }
    setFile(target);
    setError(null);
    void startUpload(target);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (picked) handleFile(picked);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (uploading) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) handleFile(dropped);
  };

  const handleZoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (uploading) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const handleClose = () => {
    if (uploading) return;
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="上传简历"
      description="支持 PDF 格式，单个文件不超过 10MB；上传后会自动解析姓名、经历与技能。"
      footer={
        <Button variant="secondary" onClick={handleClose} disabled={uploading}>
          取消
        </Button>
      }
      hideCloseButton={uploading}
    >
      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-label="上传简历 PDF"
        aria-disabled={uploading || undefined}
        data-testid="resume-upload-zone"
        onClick={() => {
          if (!uploading) inputRef.current?.click();
        }}
        onKeyDown={handleZoneKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={cn(
          "flex w-full flex-col items-center justify-center rounded-[16px] border-2 border-dashed px-5 py-9 text-center transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
          dragActive
            ? "border-accent bg-accent-soft"
            : "border-line-strong bg-surface-2 hover:bg-surface-hover",
          uploading && "cursor-default opacity-80",
        )}
      >
        {uploading ? (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
              <RiFilePdf2Line size={22} aria-hidden />
            </span>
            <p className="mt-3 max-w-full truncate text-sm font-medium text-ink">
              {file?.name}
            </p>
            <Progress
              value={progress}
              aria-label="上传进度"
              className="mt-4 max-w-xs"
            />
            <p className="mt-2 text-xs text-ink-3">
              {progress < 100
                ? `正在上传… ${progress}%`
                : "正在解析简历，请稍候…"}
            </p>
          </>
        ) : (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
              <RiUploadCloud2Line size={22} aria-hidden />
            </span>
            <p className="mt-3 text-sm font-medium text-ink">
              拖拽 PDF 简历到这里
            </p>
            <p className="mt-1 text-[13px] text-ink-2">或点击选择文件</p>
            <p className="mt-3 text-xs text-ink-3">
              仅支持 PDF 格式，单个文件不超过 10MB
            </p>
          </>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        data-testid="resume-file-input"
        onChange={handleInputChange}
        disabled={uploading}
        tabIndex={-1}
      />

      {error ? (
        <div
          role="alert"
          className="mt-3 flex flex-col gap-2 rounded-[12px] border border-danger/20 bg-danger-soft px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2 text-[13px] leading-relaxed text-danger">
            <RiErrorWarningLine
              size={15}
              aria-hidden
              className="mt-0.5 shrink-0"
            />
            <span>{error}</span>
          </span>
          {file && !uploading ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void startUpload(file)}
            >
              重试上传
            </Button>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
