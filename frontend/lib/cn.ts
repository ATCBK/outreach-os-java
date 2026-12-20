import { twMerge } from "tailwind-merge";

export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[];

function flatten(value: ClassValue, out: string[]) {
  if (!value && value !== 0) return;
  if (Array.isArray(value)) {
    for (const item of value) flatten(item, out);
    return;
  }
  if (typeof value === "string" || typeof value === "number") {
    out.push(String(value));
  }
}

/** Merge conditional class names, then resolve Tailwind conflicts. */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];
  for (const input of inputs) flatten(input, out);
  return twMerge(out.join(" "));
}
