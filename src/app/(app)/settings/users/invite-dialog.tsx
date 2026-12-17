"use client";

import { UserPlus } from "lucide-react";
import type { ComponentProps } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteUser } from "./actions";
import { UserFields } from "./user-fields";

export function InviteDialog(props: Pick<ComponentProps<typeof UserFields>, "departments" | "roles">) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button><UserPlus aria-hidden />Invite user</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Invite a user</DialogTitle>
          <DialogDescription>They get an email with a link to set their password.</DialogDescription>
        </DialogHeader>
        <ActionForm
          action={inviteUser}
          submitLabel="Send invitation"
          resetOnSuccess
          extraActions={<DialogClose asChild><Button type="button" variant="outline">Close</Button></DialogClose>}
          className="grid gap-4 sm:grid-cols-2 [&>:nth-child(3)]:col-span-full [&>:nth-child(n+4)]:col-span-full"
        >
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required placeholder="name@company.com" />
          </div>
          <UserFields {...props} roleCards />
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
