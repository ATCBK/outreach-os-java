"use client";

import { useState } from "react";
import { RiDownloadLine } from "@remixicon/react";
import { Button, DropdownMenu, type DropdownMenuItem } from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import type { ExportType } from "@/lib/types";

const EXPORT_LABELS: Record<ExportType, string> = {
  emails: "邮件记录",
  contacts: "联系人",
  companies: "公司库",
  resumes: "简历",
};

export interface ExportMenuProps {
  types?: ExportType[];
  includeDemo?: boolean;
  label?: string;
  size?: "sm" | "md";
}

export function ExportMenu({
  types = ["emails", "contacts", "companies", "resumes"],
  includeDemo = false,
  label = "导出",
  size = "sm",
}: ExportMenuProps) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const items: DropdownMenuItem[] = types.flatMap((type) => [
    {
      label: `${EXPORT_LABELS[type]} · CSV`,
      onClick: () => void download(type, "csv"),
    },
    {
      label: `${EXPORT_LABELS[type]} · JSON`,
      onClick: () => void download(type, "json"),
    },
  ]);

  const download = async (type: ExportType, format: "csv" | "json") => {
    setBusy(true);
    try {
      const filename = await api.download(type, format, includeDemo);
      toast.success("导出完成", filename);
    } catch (err) {
      toast.error("导出失败", err instanceof Error ? err.message : "请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu
      items={items}
      trigger={
        <Button
          variant="secondary"
          size={size}
          leadingIcon={RiDownloadLine}
          loading={busy}
          data-testid="export-menu"
        >
          {label}
        </Button>
      }
    />
  );
}
