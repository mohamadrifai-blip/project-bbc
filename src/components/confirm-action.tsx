"use client";

import { useState, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ACTION_ICONS } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/errors";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/**
 * A destructive action behind a confirmation that names the record and the consequence.
 * Replaces the <details> reveal (docs/design/03_DESIGN_SYSTEM.md §8). The form inside keeps
 * its fields (e.g. a required reason) and shows the server's error in place.
 */
export function ConfirmAction({
  trigger,
  title,
  consequence,
  confirmLabel,
  action,
  children,
  size = "default",
}: {
  trigger: string;
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  action: Action;
  children?: ReactNode;
  /** "sm" for a row action, e.g. withdrawing one document. */
  size?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size={size}>{trigger}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{consequence}</AlertDialogDescription>
        </AlertDialogHeader>
        <ActionForm
          action={action}
          submitLabel={confirmLabel}
          submitVariant="destructive"
          onSuccess={() => setOpen(false)}
          extraActions={<AlertDialogCancel>Keep it</AlertDialogCancel>}
          className="grid gap-4"
        >
          {children}
        </ActionForm>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * The same confirmation for a plain server action that redirects (e.g. deleting a draft), where
 * there is no inline result to show.
 */
export function ConfirmForm({
  trigger,
  title,
  consequence,
  confirmLabel,
  action,
}: {
  trigger: string;
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  action: () => Promise<void>;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline"><ACTION_ICONS.delete />{trigger}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{consequence}</AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="flex items-center gap-3">
          <Button type="submit" variant="destructive"><ACTION_ICONS.delete />{confirmLabel}</Button>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
