import { EmptyRow } from "@/components/empty-state";
import { EditDialog } from "@/components/edit-dialog";
import { ACTION_ICONS } from "@/components/icons";
import { Code } from "@/components/code";
import { Field, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { ActiveBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createLocation, setLocationActive } from "./actions";

export const metadata = { title: "Locations" };

export default async function LocationsPage() {
  const user = await requireRole(ROLES);
  const canEdit = hasAnyRole(user.roles, CAN.manageLocations);
  const supabase = await createClient();
  const { data: locations } = await supabase.from("inventory_locations").select("*").order("code");

  return (
    <>
      <PageHeader
        title="Locations"
        description="Warehouses and storage places where stock is kept."
        actions={canEdit && (
          <EditDialog title="Add a location" label="Add location" submitLabel="Add location" icon={<ACTION_ICONS.create />} action={createLocation} resetOnSuccess>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field label="Code" name="code" required maxLength={20} placeholder="WH-JKT" inputClassName="uppercase" />
              <Field label="Name" name="name" required maxLength={100} />
              <TextAreaField label="Description" name="description" maxLength={500} className="sm:col-span-2" />
            </div>
          </EditDialog>
        )}
      />
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              {canEdit && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!locations?.length && <EmptyRow colSpan={5}>No locations yet.</EmptyRow>}
            {(locations ?? []).map((l) => (
              <TableRow key={l.id}>
                <TableCell><Code>{l.code}</Code></TableCell>
                <TableCell className="font-medium">{l.name}</TableCell>
                <TableCell className="max-w-md text-muted-foreground">
                  {l.description ? <p className="line-clamp-2 break-words whitespace-normal" title={l.description}>{l.description}</p> : "—"}
                </TableCell>
                <TableCell><ActiveBadge active={l.is_active} /></TableCell>
                {canEdit && (
                  <TableCell className="text-right">
                    <form action={setLocationActive.bind(null, l.id, !l.is_active)}>
                      <Button type="submit" variant="ghost" size="sm">{l.is_active ? "Deactivate" : "Activate"}</Button>
                    </form>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
