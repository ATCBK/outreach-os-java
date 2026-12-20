"use client";

import * as React from "react";
import { RiLoader4Line, type RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: RemixiconComponentType;
  trailingIcon?: RemixiconComponentType;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-button-primary text-accent-contrast shadow-xs disabled:text-ink-3 disabled:shadow-none",
  secondary:
    "border border-line bg-surface-raised text-ink shadow-xs hover:border-line-strong hover:bg-surface-hover active:bg-surface-2 disabled:border-line disabled:bg-surface-hover disabled:text-ink-3 disabled:shadow-none",
  outline:
    "border border-line bg-surface-raised text-ink hover:border-line-strong hover:bg-surface-hover active:bg-surface-2 disabled:border-line disabled:bg-surface-hover disabled:text-ink-3",
  ghost:
    "bg-transparent text-ink-2 hover:bg-surface-hover hover:text-ink active:bg-surface-2 disabled:bg-transparent disabled:text-ink-3",
  danger:
    "bg-button-danger text-accent-contrast shadow-xs disabled:text-ink-3 disabled:shadow-none",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-[13px]",
  md: "h-9 gap-2 px-3.5 text-sm",
  lg: "h-10 gap-2 px-4 text-[15px]",
};

const iconSizes: Record<ButtonSize, number> = { sm: 16, md: 18, lg: 20 };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      leadingIcon: LeadingIcon,
      trailingIcon: TrailingIcon,
      disabled,
      type = "button",
      children,
      ...props
    },
    ref,
  ) {
    const iconSize = iconSizes[size];
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex shrink-0 select-none items-center justify-center rounded-[10px] font-medium",
          "transition-[background-color,border-color,color,box-shadow] duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
          "disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? (
          <RiLoader4Line
            size={iconSize}
            className="shrink-0 animate-spin"
            aria-hidden
          />
        ) : LeadingIcon ? (
          <LeadingIcon size={iconSize} className="shrink-0" aria-hidden />
        ) : null}
        {children}
        {!loading && TrailingIcon ? (
          <TrailingIcon size={iconSize} className="shrink-0" aria-hidden />
        ) : null}
      </button>
    );
  },
);

export type IconButtonVariant = "ghost" | "secondary" | "danger";
export type IconButtonSize = "sm" | "md";

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: RemixiconComponentType;
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
}

const iconButtonVariants: Record<IconButtonVariant, string> = {
  ghost:
    "bg-transparent text-ink-3 hover:bg-surface-hover hover:text-ink active:bg-surface-2",
  secondary:
    "border border-line bg-surface-raised text-ink-2 shadow-xs hover:bg-surface-hover hover:text-ink active:bg-surface-2 disabled:border-line disabled:shadow-none",
  danger: "bg-transparent text-danger hover:bg-danger-soft active:bg-danger-soft",
};

const iconButtonSizes: Record<IconButtonSize, string> = {
  sm: "h-8 w-8 rounded-[10px]",
  md: "h-9 w-9 rounded-[10px]",
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      className,
      icon: Icon,
      label,
      variant = "ghost",
      size = "sm",
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={props.title ?? label}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center transition-[background-color,border-color,color,box-shadow] duration-150",
          // 32/36px painted size, 44px touch target on coarse pointers.
          "touch-manipulation before:absolute before:-inset-1.5 before:content-[''] pointer-coarse:before:-inset-2",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
          "disabled:cursor-not-allowed disabled:bg-transparent disabled:text-ink-4",
          iconButtonVariants[variant],
          iconButtonSizes[size],
          className,
        )}
        {...props}
      >
        <Icon size={size === "sm" ? 16 : 18} aria-hidden />
      </button>
    );
  },
);
