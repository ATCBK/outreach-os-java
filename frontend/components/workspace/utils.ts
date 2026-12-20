/** Static class map — Tailwind needs literal class names at build time. */
export const SPAN_CLASSES: Record<number, string> = {
  3: "md:col-span-3",
  4: "md:col-span-4",
  6: "md:col-span-6",
  8: "md:col-span-8",
  12: "md:col-span-12",
};

export function spanClass(span: number): string {
  return SPAN_CLASSES[span] ?? SPAN_CLASSES[4];
}

const SPAN_LABELS: Record<number, string> = {
  3: "3 列 · 窄",
  4: "4 列 · 1/3",
  6: "6 列 · 半宽",
  8: "8 列 · 2/3",
  12: "12 列 · 整行",
};

export function spanOptions(
  current: number,
  widgetType?: string,
): Array<{ value: string; label: string }> {
  const all = Array.from(new Set([4, 6, 8, 12, current])).sort((a, b) => a - b);
  // Charts need room for their labels; below 1/3 width the axis text clips.
  const values =
    widgetType === "strategy_mix" || widgetType === "weekly_activity"
      ? all.filter((value) => value >= 6)
      : all;
  return values.map((value) => ({
    value: String(value),
    label: SPAN_LABELS[value] ?? `${value} 列`,
  }));
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return "请稍后重试";
}
