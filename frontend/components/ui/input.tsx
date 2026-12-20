"use client";

import * as React from "react";
import {
  RiArrowDownSLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import { cn } from "@/lib/cn";

const baseField =
  "w-full rounded-[10px] border border-line bg-surface-raised text-sm text-ink shadow-xs placeholder:text-ink-3 " +
  "transition-[border-color,box-shadow,background-color] duration-150 hover:border-line-strong " +
  "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 " +
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-hover disabled:text-ink-3 disabled:shadow-none";

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[13px] font-medium text-ink-2"
    >
      {children}
    </label>
  );
}

function FieldHint({
  id,
  error,
  hint,
}: {
  id: string;
  error?: React.ReactNode;
  hint?: React.ReactNode;
}) {
  if (error) {
    return (
      <p id={id} className="mt-1.5 text-xs text-danger">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-xs text-ink-3">
        {hint}
      </p>
    );
  }
  return null;
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  leadingIcon?: RemixiconComponentType;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      className,
      label,
      hint,
      error,
      leadingIcon: LeadingIcon,
      id,
      ...props
    },
    ref,
  ) {
    const autoId = React.useId();
    const inputId = id ?? autoId;
    const messageId = `${inputId}-message`;
    const describedBy =
      [props["aria-describedby"], hint || error ? messageId : undefined]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className="w-full">
        {label ? <FieldLabel htmlFor={inputId}>{label}</FieldLabel> : null}
        <div className="relative">
          {LeadingIcon ? (
            <LeadingIcon
              size={16}
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
            />
          ) : null}
          <input
            {...props}
            ref={ref}
            id={inputId}
            aria-invalid={error || props["aria-invalid"] ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              baseField,
              "h-10 px-3",
              LeadingIcon && "pl-9",
              error
                ? "border-danger focus:border-danger focus:ring-danger/25"
                : null,
              className,
            )}
          />
        </div>
        <FieldHint id={messageId} error={error} hint={hint} />
      </div>
    );
  },
);

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { className, label, hint, error, id, rows = 5, ...props },
    ref,
  ) {
    const autoId = React.useId();
    const inputId = id ?? autoId;
    const messageId = `${inputId}-message`;
    const describedBy =
      [props["aria-describedby"], hint || error ? messageId : undefined]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className="w-full">
        {label ? <FieldLabel htmlFor={inputId}>{label}</FieldLabel> : null}
        <textarea
          {...props}
          ref={ref}
          id={inputId}
          rows={rows}
          aria-invalid={error || props["aria-invalid"] ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            baseField,
            "min-h-[112px] resize-y px-3 py-2.5 leading-relaxed",
            error
              ? "border-danger focus:border-danger focus:ring-danger/25"
              : null,
            className,
          )}
        />
        <FieldHint id={messageId} error={error} hint={hint} />
      </div>
    );
  },
);

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  options: SelectOption[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      className,
      label,
      hint,
      error,
      options,
      placeholder,
      id,
      children,
      ...props
    },
    ref,
  ) {
    const autoId = React.useId();
    const selectId = id ?? autoId;
    const messageId = `${selectId}-message`;
    const describedBy =
      [props["aria-describedby"], hint || error ? messageId : undefined]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className="w-full">
        {label ? <FieldLabel htmlFor={selectId}>{label}</FieldLabel> : null}
        <div className="relative">
          <select
            {...props}
            ref={ref}
            id={selectId}
            aria-invalid={error || props["aria-invalid"] ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              baseField,
              "h-10 appearance-none px-3 pr-9",
              error
                ? "border-danger focus:border-danger focus:ring-danger/25"
                : null,
              className,
            )}
          >
            {placeholder ? (
              <option value="" disabled>
                {placeholder}
              </option>
            ) : null}
            {options.map((option) => (
              <option key={String(option.value)} value={option.value}>
                {option.label}
              </option>
            ))}
            {children}
          </select>
          <RiArrowDownSLine
            size={16}
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-3"
          />
        </div>
        <FieldHint id={messageId} error={error} hint={hint} />
      </div>
    );
  },
);
