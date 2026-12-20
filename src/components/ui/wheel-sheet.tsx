"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WHEEL_ITEM_HEIGHT } from "@/components/ui/wheel-column";

/**
 * Bottom sheet on phones (centred dialog from `sm` up) that hosts the wheel
 * columns of a date or time picker. Nothing is saved until "Listo".
 */
export function WheelSheet({
  open,
  onOpenChange,
  title,
  preview,
  onConfirm,
  onClear,
  clearLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  preview: string;
  onConfirm: () => void;
  onClear?: () => void;
  clearLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="wheel-sheet gap-5 p-5 max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:data-open:slide-in-from-bottom max-sm:data-open:zoom-in-100"
      >
        <div className="flex flex-col gap-1 text-center">
          <DialogTitle className="text-base font-medium">{title}</DialogTitle>
          <DialogDescription aria-live="polite" className="min-h-5 text-sm text-muted-foreground first-letter:uppercase">
            {preview}
          </DialogDescription>
        </div>
        <div className="relative flex gap-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-lg bg-muted"
            style={{ height: WHEEL_ITEM_HEIGHT }}
          />
          {children}
        </div>
        <div className="flex gap-2">
          {onClear && (
            <Button type="button" variant="ghost" className="h-11 flex-1" onClick={onClear}>
              {clearLabel}
            </Button>
          )}
          <Button type="button" className="h-11 flex-1" onClick={onConfirm}>
            Listo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
