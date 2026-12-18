"use client";

import { Pencil } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/**
 * A button that opens a form in a dialog, closing it once the save succeeds. Edit by default; for an
 * add form pass `label`, `submitLabel` and `icon` (an element, as ActionForm's submitIcon).
 */
export function EditDialog({
  title,
  action,
  children,
  label = "Edit",
  submitLabel = "Save changes",
  icon = <Pencil aria-hidden />,
  resetOnSuccess,
}: {
  title: string;
  action: ComponentProps<typeof ActionForm>["action"];
  children: ReactNode;
  label?: string;
  submitLabel?: string;
  icon?: ReactNode;
  resetOnSuccess?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">{icon}{label}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Fill in the details and save.</DialogDescription>
        </DialogHeader>
        <ActionForm
          action={action}
          submitLabel={submitLabel}
          resetOnSuccess={resetOnSuccess}
          onSuccess={() => setOpen(false)}
          extraActions={<DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>}
        >
          {children}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
