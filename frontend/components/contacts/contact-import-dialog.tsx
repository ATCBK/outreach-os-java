"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiFileTextLine,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { Button, Dialog } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { ContactImportResult } from "@/lib/types";

const ACCEPTED_TYPES = ".csv,.tsv,.json,.xlsx";
const EXTENSION_PATTERN = /\.(csv|tsv|json|xlsx|xlsm)$/i;

function validate(file: File): string | null {
  if (!EXTENSION_PATTERN.test(file.name)) {
    return "仅支持 .csv、.json 或 .xlsx 格式";
  }
  if (file.size === 0) return "文件内容为空，请重新选择";
  if (file.size > 5 * 1024 * 1024) return "文件不能超过 5MB";
  return null;
}

export interface ContactImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

export function ContactImportDialog({
  open,
  onClose,
  onImported,
}: ContactImportDialogProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ContactImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setImporting(false);
  };

  const handleClose = () => {
    if (importing) return;
    reset();
    onClose();
  };

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!next) return;
    const problem = validate(next);
    setError(problem);
    setResult(null);
    setFile(problem ? null : next);
  };

  const runImport = async () => {
    if (!file) return;
    setImporting(true);
    setError(null);
    try {
      const data = await api.contacts.importFile(file);
      setResult(data);
      if (data.created + data.updated > 0) {
        toast.success(
          "导入完成",
          `新增 ${data.created} / 更新 ${data.updated} / 跳过 ${data.skipped}`,
        );
        onImported();
      } else {
        toast.info("没有新增联系人", `跳过 ${data.skipped} 条`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "导入失败，请稍后重试";
      setError(message);
      toast.error("导入失败", message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="导入联系人"
      description="支持 CSV / JSON / XLSX。表头使用 name、email、company、title、category 等字段；已存在的邮箱只补充空字段。"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={importing}>
            关闭
          </Button>
          <Button
            data-testid="contact-import-submit"
            loading={importing}
            disabled={!file}
            onClick={() => void runImport()}
          >
            开始导入
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {result ? (
          <div className="space-y-3" data-testid="contact-import-result">
            <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
              <RiCheckboxCircleLine size={16} aria-hidden className="text-success" />
              导入完成
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["新增", result.created],
                ["更新", result.updated],
                ["跳过", result.skipped],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-[12px] border border-line bg-surface-2 p-3 text-center"
                >
                  <p className="text-[11px] text-ink-3">{label}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-ink">
                    {value}
                  </p>
                </div>
              ))}
            </div>
            {result.errors.length > 0 ? (
              <div className="rounded-[12px] border border-line bg-surface-2 p-3">
                <p className="text-xs font-medium text-ink-2">
                  有 {result.error_count} 行未能导入
                </p>
                <ul className="mt-2 space-y-1 text-xs text-ink-3">
                  {result.errors.slice(0, 5).map((item) => (
                    <li key={`${item.row}-${item.reason}`}>
                      第 {item.row} 行：{item.reason}
                      {item.email ? `（${item.email}）` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            aria-label="选择联系人导入文件"
            data-testid="contact-import-zone"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={cn(
              "flex w-full flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-line-strong bg-surface-2 px-5 py-9 text-center transition-colors",
              "hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
              {file ? (
                <RiFileTextLine size={22} aria-hidden />
              ) : (
                <RiUploadCloud2Line size={22} aria-hidden />
              )}
            </span>
            <p className="mt-3 max-w-full truncate text-sm font-medium text-ink">
              {file ? file.name : "点击选择文件"}
            </p>
            <p className="mt-1 text-xs text-ink-3">
              {file ? "点击可重新选择" : "支持 .csv / .json / .xlsx"}
            </p>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          className="hidden"
          data-testid="contact-import-file"
          onChange={pick}
          disabled={importing}
          tabIndex={-1}
        />

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13px] leading-relaxed text-danger"
          >
            <RiErrorWarningLine size={15} aria-hidden className="mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
