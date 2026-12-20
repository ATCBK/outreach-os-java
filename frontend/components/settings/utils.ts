export function getErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message.trim()
      : typeof error === "string"
        ? error.trim()
        : "";
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "无法连接本地后端，请确认服务已启动后重试。";
  }
  return message || "操作未完成，请稍后重试。";
}

const DEMO_COUNT_LABELS: Record<string, string> = {
  contacts: "联系人",
  resumes: "简历",
  emails: "邮件",
};

const DEMO_COUNT_ORDER = ["contacts", "resumes", "emails"];

export function formatDemoCounts(
  counts?: Record<string, number> | null,
): string | undefined {
  if (!counts) return undefined;
  const keys = [
    ...DEMO_COUNT_ORDER.filter((key) => counts[key] !== undefined),
    ...Object.keys(counts).filter((key) => !DEMO_COUNT_ORDER.includes(key)),
  ];
  if (keys.length === 0) return undefined;
  return keys
    .map((key) => `${DEMO_COUNT_LABELS[key] ?? key} ${counts[key] ?? 0}`)
    .join(" · ");
}

export function sumCounts(counts?: Record<string, number> | null): number {
  if (!counts) return 0;
  return Object.values(counts).reduce(
    (total, value) => total + (Number.isFinite(value) ? value : 0),
    0,
  );
}
