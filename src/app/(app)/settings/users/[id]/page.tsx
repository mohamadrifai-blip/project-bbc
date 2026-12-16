import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { updateUser } from "../actions";
import { UserFields } from "../user-fields";

export default async function EditUserPage({ params }: PageProps<"/settings/users/[id]">) {
  const me = await requireRole(["admin"]);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: user }, { data: departments }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, is_active, department_id, user_roles(role_code)").eq("id", id).maybeSingle(),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("roles").select("code, name, description").order("sort_order"),
  ]);
  if (!user) notFound();
  const isSelf = user.id === me.id;

  return (
    <>
      <Link href="/settings/users" className="text-sm text-muted-foreground hover:underline">← Users & roles</Link>
      <PageHeader title={user.full_name} description={user.email} />
      <div className="grid gap-6 xl:grid-cols-[28rem_1fr]">
        <Card className="self-start">
          <CardContent className="pt-6">
            <ActionForm action={updateUser} submitLabel="Save changes">
              <input type="hidden" name="id" value={user.id} />
              <UserFields
                departments={departments ?? []}
                roles={roles ?? []}
                value={{ full_name: user.full_name, department_id: user.department_id, roles: user.user_roles.map((r) => r.role_code) }}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="is_active" defaultChecked={user.is_active} disabled={isSelf} />
                Active (can sign in and see data)
              </label>
              {isSelf && (
                <>
                  <input type="hidden" name="is_active" value="on" />
                  <p className="text-xs text-muted-foreground">You cannot deactivate yourself or remove your own Admin role.</p>
                </>
              )}
            </ActionForm>
          </CardContent>
        </Card>
        <AuditHistory tables={["profiles", "user_roles"]} recordId={user.id} />
      </div>
    </>
  );
}
