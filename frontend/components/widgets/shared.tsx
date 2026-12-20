"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/lib/cn";

type LinkButtonVariant = "primary" | "secondary" | "ghost";
type LinkButtonSize = "sm" | "md";

const variantClasses: Record<LinkButtonVariant, string> = {
  primary:
    "bg-linear-to-b from-accent to-accent-hover text-accent-contrast shadow-xs hover:from-accent-hover hover:to-accent-hover active:from-accent-hover active:to-accent-hover",
  secondary:
    "border border-line bg-surface text-ink hover:bg-surface-hover active:bg-surface-2",
  ghost:
    "text-ink-2 hover:bg-surface-hover hover:text-ink active:bg-surface-2",
};

const sizeClasses: Record<LinkButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-xs",
  md: "h-9 gap-2 px-3 text-[13px]",
};

interface WidgetLinkButtonProps {
  href: string;
  children: ReactNode;
  leadingIcon?: RemixiconComponentType;
  trailingIcon?: RemixiconComponentType;
  variant?: LinkButtonVariant;
  size?: LinkButtonSize;
  className?: string;
}

/** A next/link styled with the design-system button surface. */
export function WidgetLinkButton({
  href,
  children,
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  variant = "secondary",
  size = "md",
  className,
}: WidgetLinkButtonProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[9px] font-medium transition-colors duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {LeadingIcon ? <LeadingIcon size={14} aria-hidden className="shrink-0" /> : null}
      {children}
      {TrailingIcon ? <TrailingIcon size={14} aria-hidden className="shrink-0" /> : null}
    </Link>
  );
}

interface WidgetEmptyProps {
  icon?: RemixiconComponentType;
  children: ReactNode;
  action?: ReactNode;
}

/** Compact empty state used inside small widget cards. */
export function WidgetEmpty({ icon: Icon, children, action }: WidgetEmptyProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 py-6 text-center">
      {Icon ? (
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface-2 text-ink-3">
          <Icon size={16} aria-hidden />
        </span>
      ) : null}
      <p className="max-w-[280px] text-[13px] leading-relaxed text-ink-3">
        {children}
      </p>
      {action ? <div className="mt-0.5">{action}</div> : null}
    </div>
  );
}
