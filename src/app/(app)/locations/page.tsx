import { ActionForm } from "@/components/action-form";
import { Code } from "@/components/code";
import { Field } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { ActiveBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createLocation, setLocationActive } from "./actions";

export const metadata = { title: "Locations · Procurement Hub" };

export default async function LocationsPage() {
  const user = await requireRole(ROLES);
  const canEdit = hasAnyRole(user.roles, CAN.manageLocations);
  const supabase = await createClient();
  const { data: locations } = await supabase.from("inventory_locations").select("*").order("code");

  return (
    <>
      <PageHeader title="Locations" description="Warehouses and storage places where stock is kept." />
      <div className={canEdit ? "grid gap-6 xl:grid-cols-[1fr_22rem]" : ""}>
        <div className="self-start overflow-hidden rounded-lg border">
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
              {!locations?.length && <TableRow><TableCell colSpan={5} className="text-muted-foreground">No locations yet.</TableCell></TableRow>}
              {(locations ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell><Code>{l.code}</Code></TableCell>
                  <TableCell className="font-medium">{l.name}</TableCell>
                  <TableCell className="text-muted-foreground">{l.description ?? "—"}</TableCell>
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
        {canEdit && (
          <Card className="self-start">
            <CardHeader><CardTitle>Add a location</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={createLocation} submitLabel="Add location" resetOnSuccess>
                <Field label="Code" name="code" required maxLength={20} placeholder="WH-JKT" className="uppercase" />
                <Field label="Name" name="name" required maxLength={100} />
                <Field label="Description" name="description" maxLength={500} />
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
