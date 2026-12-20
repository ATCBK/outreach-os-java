"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { RiCloseLine } from "@remixicon/react";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";

export type DialogSize = "sm" | "md" | "lg";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  size?: DialogSize;
  children?: React.ReactNode;
  className?: string;
  hideCloseButton?: boolean;
}

const sizeClasses: Record<DialogSize, string> = {
  sm: "sm:max-w-[400px]",
  md: "sm:max-w-[520px]",
  lg: "sm:max-w-[680px]",
};

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

// Only the topmost dialog may trap focus or answer Escape. Without this,
// a ConfirmDialog nested inside another Dialog fights the parent for focus
// and a single Escape closes both.
const dialogStack: symbol[] = [];

export function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  size = "md",
  children,
  className,
  hideCloseButton = false,
}: DialogProps) {
  const [mounted, setMounted] = React.useState(false);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  const dialogIdRef = React.useRef(Symbol("dialog"));
  onCloseRef.current = onClose;
  const titleId = React.useId();
  const descriptionId = React.useId();

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const dialogId = dialogIdRef.current;
    dialogStack.push(dialogId);
    const isTopmost = () => dialogStack[dialogStack.length - 1] === dialogId;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    if (dialogStack.length === 1) {
      document.body.style.overflow = "hidden";
    }

    const frame = window.requestAnimationFrame(() => {
      if (!isTopmost()) return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = getFocusable(panel);
      (focusable[0] ?? panel).focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmost()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = getFocusable(panel);
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      const index = dialogStack.lastIndexOf(dialogId);
      if (index >= 0) dialogStack.splice(index, 1);
      if (dialogStack.length === 0) {
        document.body.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus?.();
    };
    // ``mounted`` is in the deps because the first commit with open=true
    // renders nothing (portal gate); focus must run again once the panel
    // actually exists, otherwise focus stays on the background trigger.
  }, [open, mounted]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 animate-fade-in sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[20px] border border-line bg-surface-raised shadow-float animate-dialog-in",
          "focus:outline-none sm:rounded-[20px]",
          sizeClasses[size],
          className,
        )}
      >
        {title || description || !hideCloseButton ? (
          <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5">
            <div className="min-w-0">
              {title ? (
                <h2
                  id={titleId}
                  className="text-[16px] font-semibold leading-snug text-ink"
                >
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p
                  id={descriptionId}
                  className="mt-1 text-[13px] leading-relaxed text-ink-3"
                >
                  {description}
                </p>
              ) : null}
            </div>
            {hideCloseButton ? null : (
              <IconButton
                icon={RiCloseLine}
                label="关闭"
                variant="ghost"
                size="sm"
                className="-mr-1 -mt-1"
                onClick={onClose}
              />
            )}
          </div>
        ) : null}
        {children ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-2 text-sm text-ink-2">
            {children}
          </div>
        ) : (
          <div className="pb-2" />
        )}
        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-5 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  tone = "danger",
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
