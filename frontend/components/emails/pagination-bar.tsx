"use client";

import { RiArrowLeftSLine, RiArrowRightSLine } from "@remixicon/react";
import { Button } from "@/components/ui";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  loading?: boolean;
  unit?: string;
  onChange: (page: number) => void;
}

export function PaginationBar({
  page,
  totalPages,
  total,
  loading = false,
  unit = "封邮件",
  onChange,
}: PaginationBarProps) {
  const safeTotalPages = Math.max(totalPages, 1);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-ink-3">
        共 {total} {unit} · 第 {Math.min(page, safeTotalPages)} / {safeTotalPages} 页
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          leadingIcon={RiArrowLeftSLine}
          disabled={loading || page <= 1}
          onClick={() => onChange(page - 1)}
        >
          上一页
        </Button>
        <Button
          variant="outline"
          size="sm"
          trailingIcon={RiArrowRightSLine}
          disabled={loading || page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          下一页
        </Button>
      </div>
    </div>
  );
}
