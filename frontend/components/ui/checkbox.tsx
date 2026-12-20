"use client";

import * as React from "react";
import { RiCheckLine } from "@remixicon/react";
import { cn } from "@/lib/cn";

export interface CheckboxProps {
  label?: React.ReactNode;
  description?: React.ReactNode;
  checked?: boolean;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  value?: string;
}

export function Checkbox({
  label,
  description,
  checked,
  onChange,
  disabled,
  className,
  id,
  name,
  value,
}: CheckboxProps) {
  const autoId = React.useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "group flex select-none items-start gap-2.5",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className,
      )}
    >
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        name={name}
        value={value}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border border-line-strong bg-surface-raised text-white",
          "transition-colors duration-150",
          "peer-checked:border-accent peer-checked:bg-accent peer-checked:bg-linear-to-b peer-checked:from-accent-500 peer-checked:to-accent-600",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-canvas",
          "peer-checked:[&>svg]:opacity-100",
        )}
      >
        <RiCheckLine size={13} aria-hidden className="opacity-0" />
      </span>
      {label || description ? (
        <span className="min-w-0">
          {label ? (
            <span className="block text-[13px] font-medium leading-[18px] text-ink">
              {label}
            </span>
          ) : null}
          {description ? (
            <span className="mt-0.5 block text-xs leading-relaxed text-ink-3">
              {description}
            </span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}

export interface SwitchProps {
  label?: React.ReactNode;
  description?: React.ReactNode;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  /** Passed to the switch button (the clickable control). */
  "data-testid"?: string;
}

export function Switch({
  label,
  description,
  checked = false,
  onChange,
  disabled,
  className,
  id,
  "data-testid": dataTestId,
}: SwitchProps) {
  const autoId = React.useId();
  const switchId = id ?? autoId;
  const labelId = label ? `${switchId}-label` : undefined;
  const descriptionId = description ? `${switchId}-description` : undefined;

  return (
    <div
      className={cn(
        // A bare control is still a 22px target — pad the hit area to 44px
        // without shifting the switch itself.
        "flex items-start justify-between gap-4",
        label || description ? null : "-m-2.5 p-2.5",
        className,
      )}
    >
      {label || description ? (
        <div className="min-w-0">
          {label ? (
            <label
              htmlFor={switchId}
              id={labelId}
              className={cn(
                "block text-[13px] font-medium text-ink",
                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
              )}
            >
              {label}
            </label>
          ) : null}
          {description ? (
            <p
              id={descriptionId}
              className="mt-0.5 text-xs leading-relaxed text-ink-3"
            >
              {description}
            </p>
          ) : null}
        </div>
      ) : null}
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        data-testid={dataTestId}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          "relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border border-transparent",
          // Enlarge the touch target to 44px on touch-sized screens without
          // moving the painted switch.
          "before:absolute before:-inset-x-3 before:-inset-y-3 before:content-['']",
          "touch-manipulation",
          "transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
          "disabled:cursor-not-allowed disabled:opacity-50",
          checked
            ? "bg-linear-to-b from-accent-500 to-accent-600"
            : "bg-line-strong",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "pointer-events-none block h-[18px] w-[18px] rounded-full bg-surface-raised shadow-card transition-transform duration-150",
            checked ? "translate-x-[17px]" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}
