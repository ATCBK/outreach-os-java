"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface TableProps
  extends React.TableHTMLAttributes<HTMLTableElement> {}

export function Table({ className, ...props }: TableProps) {
  return (
    <div className="w-full overflow-x-auto rounded-[16px] border border-line bg-surface-raised shadow-card">
      <table
        className={cn(
          "w-full border-collapse text-left text-[13px] text-ink-2",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export interface THeadProps
  extends React.HTMLAttributes<HTMLTableSectionElement> {}

export function THead({ className, ...props }: THeadProps) {
  return <thead className={cn("bg-surface", className)} {...props} />;
}

export interface TBodyProps
  extends React.HTMLAttributes<HTMLTableSectionElement> {}

export function TBody({ className, ...props }: TBodyProps) {
  return (
    <tbody
      className={cn(
        "[&>tr]:transition-colors [&>tr:hover]:bg-surface-subtle [&>tr:last-child]:border-0",
        className,
      )}
      {...props}
    />
  );
}

export interface TRProps extends React.HTMLAttributes<HTMLTableRowElement> {}

export function TR({ className, ...props }: TRProps) {
  return (
    <tr
      className={cn("border-b border-line last:border-0", className)}
      {...props}
    />
  );
}

export interface THProps
  extends React.ThHTMLAttributes<HTMLTableCellElement> {}

export function TH({ className, ...props }: THProps) {
  return (
    <th
      className={cn(
        "whitespace-nowrap px-4 py-2.5 text-[12px] font-medium text-ink-3",
        className,
      )}
      {...props}
    />
  );
}

export interface TDProps
  extends React.TdHTMLAttributes<HTMLTableCellElement> {}

export function TD({ className, ...props }: TDProps) {
  return (
    <td
      className={cn("px-4 py-3 align-middle text-ink-2", className)}
      {...props}
    />
  );
}
