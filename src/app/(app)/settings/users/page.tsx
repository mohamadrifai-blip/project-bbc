import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ActiveBadge, StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { InviteDialog } from "./invite-dialog";

export const metadata = { title: "Users & roles" };

export default async function UsersPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const [{ data: users }, { data: departments }, { data: roles }, { data: states }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, is_active, departments(name), user_roles(role_code)").order("full_name"),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("roles").select("code, name, description").order("sort_order"),
    supabase.rpc("user_access_state"),
  ]);
  const notSignedIn = new Set((states ?? []).filter((s) => !s.signed_in).map((s) => s.user_id));
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));

  return (
    <>
      <PageHeader title="Users & roles" description="Access is by invitation only. Deactivate users instead of deleting them." actions={<InviteDialog departments={departments ?? []} roles={roles ?? []} />} />
      <div className="overflow-hidden rounded-lg border">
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
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ActiveBadge active={u.is_active} />
                      {notSignedIn.has(u.id) && <StatusBadge tone="warning">Not signed in yet</StatusBadge>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
    </>
  );
}
