import type { BadgeTone } from "@/components/ui";
import type { CampaignCounts } from "@/lib/types";

/** Pastel chip tones aligned with STRATEGY_META colors (A–F). */
export const STRATEGY_BADGE_TONES: Record<string, BadgeTone> = {
  A: "teal",
  B: "lime",
  C: "pink",
  D: "sky",
  E: "purple",
  F: "accent",
};

/** Emails that actually left the outbox (replied/interview were sent too). */
export function campaignDelivered(counts?: CampaignCounts | null): number {
  if (!counts) return 0;
  return counts.sent + counts.replied + counts.interview;
}

export function campaignReplies(counts?: CampaignCounts | null): number {
  if (!counts) return 0;
  return counts.replied + counts.interview;
}

/**
 * Progress numerator: real sends for a live campaign, generated records for a
 * dry-run campaign (dry-run "sends" stop at generated and never leave).
 */
export function campaignProgress(
  counts: CampaignCounts | undefined | null,
  dryRun: boolean,
): { done: number; total: number; percent: number } {
  const total = counts?.total ?? 0;
  const done = dryRun
    ? Math.max(counts?.generated ?? 0, campaignDelivered(counts))
    : campaignDelivered(counts);
  const percent =
    total > 0 ? Math.min(100, Math.max(0, Math.round((done / total) * 100))) : 0;
  return { done, total, percent };
}

export function ratioPercent(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return (numerator / denominator) * 100;
}

export function campaignReplyPercent(
  counts?: CampaignCounts | null,
): number {
  return ratioPercent(campaignReplies(counts), campaignDelivered(counts));
}

/**
 * Backend variant rates may come as a 0–1 fraction or an already scaled
 * percent. Values at or below 1 are treated as fractions; computed ratios
 * should go through formatPercentValue instead.
 */
export function normalizeRate(value?: number | null): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return value <= 1 ? value * 100 : value;
}

export function formatPercentValue(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatRate(value?: number | null): string {
  return formatPercentValue(normalizeRate(value));
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
