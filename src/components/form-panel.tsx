"use client";

import { Ellipsis } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ActionResult } from "@/lib/errors";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export type PanelForm = {
  title: string;
  description?: ReactNode;
  action: Action;
  submitLabel: string;
  submitVariant?: "default" | "outline" | "destructive";
  /** The form's fields; rendered on the server and passed in. */
  children: ReactNode;
  /** "sheet" for edit forms (design system: edit forms in Sheets), "dialog" for a short workflow step. */
  kind?: "sheet" | "dialog";
};

/** The open panel itself: a Sheet from the right or a Dialog, closing once the action succeeds. */
function Panel({ form, open, onOpenChange }: { form: PanelForm; open: boolean; onOpenChange: (open: boolean) => void }) {
  const body = (
    <ActionForm
      action={form.action}
      submitLabel={form.submitLabel}
      submitVariant={form.submitVariant}
      onSuccess={() => onOpenChange(false)}
      extraActions={
        form.kind === "sheet" ? (
          <SheetClose asChild><Button type="button" variant="outline">Cancel</Button></SheetClose>
        ) : (
          <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        )
      }
      className="grid gap-4"
    >
      {form.children}
    </ActionForm>
  );
  if (form.kind === "sheet") {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="pr-10">
            <SheetTitle>{form.title}</SheetTitle>
            {form.description && <SheetDescription>{form.description}</SheetDescription>}
          </SheetHeader>
          <div className="px-4 pb-6">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.title}</DialogTitle>
          {form.description && <DialogDescription>{form.description}</DialogDescription>}
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

/** A button that opens a form in a Sheet or Dialog. */
export function FormPanel({
  trigger,
  icon,
  variant = "outline",
  size = "default",
  ...form
}: PanelForm & { trigger: string; icon?: ReactNode; variant?: "default" | "outline" | "ghost"; size?: "default" | "sm" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)}>{icon}{trigger}</Button>
      <Panel form={form} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Secondary actions behind one "More" button; each item opens its own form. */
export function ActionsMenu({ label = "More actions", items, size = "default" }: { label?: string; items: (PanelForm & { key: string; label: string })[]; size?: "default" | "sm" }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (!items.length) return null;
  const current = items.find((i) => i.key === openKey);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size={size === "sm" ? "icon-sm" : "icon"} aria-label={label} title={label}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {items.map((i) => (
            <DropdownMenuItem key={i.key} onSelect={() => setOpenKey(i.key)}>{i.label}</DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {current && <Panel key={current.key} form={current} open onOpenChange={(o) => !o && setOpenKey(null)} />}
    </>
  );
}
