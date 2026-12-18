"use client";

import { Pencil } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** An Edit button that opens the record's form in a dialog; the dialog closes once the save succeeds. */
export function EditDialog({
  title,
  action,
  children,
}: {
  title: string;
  action: ComponentProps<typeof ActionForm>["action"];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Pencil aria-hidden />Edit</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Change the details and save.</DialogDescription>
        </DialogHeader>
        <ActionForm
          action={action}
          submitLabel="Save changes"
          onSuccess={() => setOpen(false)}
          extraActions={<DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>}
        >
          {children}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
