import type { BadgeTone } from "@/components/ui";
import { priorityLabel } from "@/lib/format";

export interface PriorityMeta {
  label: string;
  tone: BadgeTone;
  hint: string;
}

export function priorityMeta(priority?: number | null): PriorityMeta {
  if (priority === 1) {
    return { label: priorityLabel(priority), tone: "lime", hint: "最高优先级，优先触达" };
  }
  if (priority === 2) {
    return { label: priorityLabel(priority), tone: "sky", hint: "重点关注，合适时跟进" };
  }
  if (priority === 3) {
    return { label: priorityLabel(priority), tone: "purple", hint: "常规候选，按节奏触达" };
  }
  return { label: priorityLabel(priority), tone: "neutral", hint: "尚未分级" };
}

export function websiteHref(website?: string | null): string | null {
  const trimmed = website?.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function websiteLabel(website?: string | null): string {
  return (website ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

/** Clipboard API with the legacy selection fallback for non-secure contexts. */
export async function copyToClipboard(text: string): Promise<void> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to the legacy copy path.
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);

  if (!copied) {
    throw new Error("浏览器未允许复制，请手动选择邮箱复制");
  }
}
