import { ChevronRight } from "lucide-react";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createActionItem } from "@/app/(app)/activities/actions";
import { formatDate, todayJakarta } from "@/lib/format";
import { ACTION_STATUS, PRIORITY, toOptions } from "@/lib/status";

export type ActionItemRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  assignee?: { full_name: string } | null;
};

export const ACTION_ITEM_SELECT = "id, title, status, priority, due_date, assignee:profiles!action_items_assigned_to_fkey(full_name)";

export function ActionItemsTable({ rows }: { rows: ActionItemRow[] }) {
  const today = todayJakarta();
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Action</TableHead>
            <TableHead>Assigned to</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Due</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && <EmptyRow colSpan={5}>No action items.</EmptyRow>}
          {rows.map((a) => {
            const overdue = a.due_date && a.due_date < today && ["open", "in_progress"].includes(a.status);
            return (
              <TableRow key={a.id}>
                <TableCell className="max-w-96 truncate"><Link href={`/action-items/${a.id}`} className="font-medium text-primary hover:underline">{a.title}</Link></TableCell>
                <TableCell>{a.assignee?.full_name ?? "—"}</TableCell>
                <TableCell><Status map={PRIORITY} value={a.priority} /></TableCell>
                <TableCell className={`tabular ${overdue ? "text-tone-danger-fg" : ""}`}>{formatDate(a.due_date)}{overdue && " · overdue"}</TableCell>
                <TableCell><Status map={ACTION_STATUS} value={a.status} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function ActionItemFields({
  people,
  value,
  disabled,
}: {
  people: Option[];
  value?: { title: string; description: string | null; assigned_to: string; due_date: string | null; priority: string };
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-3">
      <Field label="What needs doing" name="title" id="action-title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-3" />
      <SelectField label="Assigned to" name="assigned_to" options={people} defaultValue={value?.assigned_to ?? ""} placeholder="Choose" required />
      <Field label="Due" name="due_date" id="action-due" type="date" defaultValue={value?.due_date ?? ""} />
      <SelectField label="Priority" name="priority" id="action-priority" options={toOptions(PRIORITY)} defaultValue={value?.priority ?? "normal"} />
      <TextAreaField label="Details" name="description" id="action-description" defaultValue={value?.description ?? ""} className="sm:col-span-3" />
    </fieldset>
  );
}

export function NewActionItem({
  links,
  backTo,
  people,
}: {
  links: { activity_id?: string; project_id?: string; vendor_id?: string; requirement_id?: string; purchase_order_id?: string };
  backTo: string;
  people: Option[];
}) {
  return (
    <details className="rounded-md border px-4 py-3">
      <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Add an action item</summary>
      <ActionForm action={createActionItem.bind(null, links, backTo)} submitLabel="Add action item" resetOnSuccess className="mt-4 grid gap-4">
        <ActionItemFields people={people} />
      </ActionForm>
    </details>
  );
}
