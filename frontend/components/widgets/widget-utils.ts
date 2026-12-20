/** Defensive helpers for reading arbitrary widget config JSON. */

export function configString(
  config: Record<string, unknown> | undefined,
  key: string,
  fallback = "",
): string {
  const value = config?.[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string") return value;
  return String(value);
}

export function configNumber(
  config: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
): number {
  const value = config?.[key];
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function configLimit(
  config: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
  max = 20,
): number {
  const parsed = Math.floor(configNumber(config, key, fallback));
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}
