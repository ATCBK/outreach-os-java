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
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiRefreshLine,
  RiShieldCheckLine,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { Button, Dialog } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/format";
import type { CompanyImportResult } from "@/lib/types";

const ACCEPTED_TYPES = ".xlsx,.csv,.tsv,.json";
const EXTENSION_PATTERN = /\.(xlsx|csv|tsv|json)$/i;

function validateImportFile(file: File): string | null {
  if (!EXTENSION_PATTERN.test(file.name)) {
    return "仅支持 .xlsx、.csv、.tsv 或 .json 格式";
  }
  if (file.size === 0) return "文件内容为空，请重新选择";
  return null;
}

export interface CompanyImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImported: (result: CompanyImportResult) => void;
}

export function CompanyImportDialog({
  open,
  onClose,
  onImported,
}: CompanyImportDialogProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<CompanyImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const reset = useCallback(() => {
    setFile(null);
    setResult(null);
    setError(null);
    setImporting(false);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const selectFile = (target: File) => {
    if (importing) return;
    const validation = validateImportFile(target);
    if (validation) {
      setFile(null);
      setResult(null);
      setError(validation);
      return;
    }
    setFile(target);
    setResult(null);
    setError(null);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (picked) selectFile(picked);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (importing) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  };

  const handleZoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (importing) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const startImport = async () => {
    if (!file || importing) return;
    setImporting(true);
    setError(null);
    try {
      const imported = await api.companies.importFile(file);
      setResult(imported);
      onImported(imported);
      toast.success(
        "公司导入完成",
        `导入 ${imported.imported} / 更新 ${imported.updated} / 跳过 ${imported.skipped}`,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "导入失败，请稍后重试";
      setError(message);
      toast.error("导入失败", message);
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    if (importing) return;
    onClose();
  };

  const restart = () => {
    if (importing) return;
    setFile(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="导入公司"
      description="支持从 CLI 导出的表格或 JSON 文件；按公司名去重，已有公司只补充空字段。"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={importing}
          >
            {result ? "关闭" : "取消"}
          </Button>
          {result ? (
            <Button leadingIcon={RiRefreshLine} onClick={restart}>
              继续导入
            </Button>
          ) : (
            <Button
              leadingIcon={RiUploadCloud2Line}
              loading={importing}
              disabled={!file}
              onClick={() => void startImport()}
              data-testid="company-import-submit"
            >
              开始导入
            </Button>
          )}
        </>
      }
      hideCloseButton={importing}
    >
      <div className="space-y-4" aria-busy={importing || undefined}>
        {result ? (
          <div data-testid="company-import-result" className="space-y-4">
            <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface-2 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
                <RiCheckboxCircleLine size={22} aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink">导入完成</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                  共扫描 {result.total} 条记录
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-[12px] border border-line bg-surface p-3 text-center">
                <p className="text-[11px] text-ink-3">导入</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-success">
                  {result.imported}
                </p>
              </div>
              <div className="rounded-[12px] border border-line bg-surface p-3 text-center">
                <p className="text-[11px] text-ink-3">更新</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-accent">
                  {result.updated}
                </p>
              </div>
              <div className="rounded-[12px] border border-line bg-surface p-3 text-center">
                <p className="text-[11px] text-ink-3">跳过</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-ink-2">
                  {result.skipped}
                </p>
              </div>
            </div>

            <p className="text-[13px] text-ink-2">
              导入 {result.imported} / 更新 {result.updated} / 跳过{" "}
              {result.skipped}
            </p>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={importing ? -1 : 0}
            aria-label="选择公司导入文件"
            aria-disabled={importing || undefined}
            data-testid="company-import-zone"
            onClick={() => {
              if (!importing) inputRef.current?.click();
            }}
            onKeyDown={handleZoneKeyDown}
            onDragOver={(event) => {
              event.preventDefault();
              if (!importing) setDragActive(true);
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              if (!importing) setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={cn(
              "flex w-full flex-col items-center justify-center rounded-[16px] border-2 border-dashed px-5 py-9 text-center transition-colors duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              dragActive
                ? "border-accent bg-accent-soft"
                : "border-line-strong bg-surface-2 hover:bg-surface-hover",
              importing && "cursor-default opacity-80",
            )}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
              <RiFileExcel2Line size={22} aria-hidden />
            </span>
            {file ? (
              <>
                <p className="mt-3 max-w-full truncate text-sm font-medium text-ink">
                  {file.name}
                </p>
                <p className="mt-1 text-xs text-ink-3">
                  {formatFileSize(file.size)} · 点击可重新选择
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm font-medium text-ink">
                  拖拽表格文件到这里
                </p>
                <p className="mt-1 text-[13px] text-ink-2">或点击选择文件</p>
                <p className="mt-3 text-xs text-ink-3">
                  支持 .xlsx / .csv / .tsv / .json
                </p>
              </>
            )}
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          className="hidden"
          data-testid="company-import-file"
          onChange={handleInputChange}
          disabled={importing}
          tabIndex={-1}
        />

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13px] leading-relaxed text-danger"
          >
            <RiErrorWarningLine
              size={15}
              aria-hidden
              className="mt-0.5 shrink-0"
            />
            <span className="break-words">{error}</span>
          </div>
        ) : null}

        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink-3">
          <RiShieldCheckLine
            size={14}
            aria-hidden
            className="mt-0.5 shrink-0"
          />
          <span>仅用于本人求职，请控制发送频率</span>
        </p>
      </div>
    </Dialog>
  );
}
