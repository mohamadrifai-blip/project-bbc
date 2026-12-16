import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { ActiveBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { inviteUser } from "./actions";
import { UserFields } from "./user-fields";

export const metadata = { title: "Users & roles · Procurement Hub" };

export default async function UsersPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const [{ data: users }, { data: departments }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, is_active, departments(name), user_roles(role_code)").order("full_name"),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("roles").select("code, name, description").order("sort_order"),
  ]);
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));

  return (
    <>
      <PageHeader title="Users & roles" description="Access is by invitation only. Deactivate users instead of deleting them." />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="self-start overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(users ?? []).map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Link href={`/settings/users/${u.id}`} className="font-medium hover:underline">{u.full_name}</Link>
                    <span className="block text-xs text-muted-foreground">{u.email}</span>
                  </TableCell>
                  <TableCell>{u.departments?.name ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {u.user_roles.length === 0 && <span className="text-muted-foreground">None</span>}
                      {u.user_roles.map((r) => (
                        <Badge key={r.role_code} variant="secondary">{roleName.get(r.role_code) ?? r.role_code}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell><ActiveBadge active={u.is_active} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Card className="self-start">
          <CardHeader>
            <CardTitle>Invite a user</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={inviteUser} submitLabel="Send invitation" resetOnSuccess>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <UserFields departments={departments ?? []} roles={roles ?? []} />
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
