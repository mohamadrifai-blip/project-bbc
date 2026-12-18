import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { removeUnusedUser, resendInvitation, setTemporaryPassword, updateUser } from "../actions";
import { UserFields } from "../user-fields";

export default async function EditUserPage({ params }: PageProps<"/settings/users/[id]">) {
  const me = await requireRole(["admin"]);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: user }, { data: departments }, { data: roles }, { data: states }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, is_active, department_id, user_roles(role_code)").eq("id", id).maybeSingle(),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("roles").select("code, name, description").order("sort_order"),
    supabase.rpc("user_access_state"),
  ]);
  if (!user) notFound();
  const isSelf = user.id === me.id;
  const access = states?.find((s) => s.user_id === user.id);
  const neverSignedIn = access ? !access.signed_in : false;

  return (
    <>
      <BackLink href="/settings/users">Users & roles</BackLink>
      <PageHeader title={user.full_name} description={user.email} />
      <div className="grid gap-6 xl:grid-cols-[28rem_1fr]">
        <div className="max-w-3xl">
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
          </div>
        <div className="grid min-w-0 content-start gap-10">
          {!isSelf && (
            <Section title="Password">
              <p className="text-sm text-muted-foreground">
                If this person cannot get the email, set a one-time password and share it with them yourself. They must choose their own
                password the next time they sign in.
              </p>
              <ActionForm action={setTemporaryPassword} submitLabel="Set temporary password" submitVariant="outline" className="grid gap-3">
                <input type="hidden" name="id" value={user.id} />
              </ActionForm>
            </Section>
          )}
          {neverSignedIn && !isSelf && (
            <Section title="Invitation">
              <p className="text-sm text-muted-foreground">
                {access?.invite_pending
                  ? "This person has not accepted the invitation yet."
                  : "This person has never signed in."}{" "}
                If the invitation went to the wrong place or expired, send it again. Someone who never signed in can also be deleted; once
                they have signed in they can only be deactivated.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {access?.invite_pending && (
                  <ActionForm action={resendInvitation} submitLabel="Resend invitation" submitVariant="outline" className="flex items-center gap-3">
                    <input type="hidden" name="id" value={user.id} />
                  </ActionForm>
                )}
                <ConfirmAction
                  trigger="Delete user"
                  title={`Delete ${user.full_name}?`}
                  consequence="They have never signed in, so nothing is lost. Their account and roles are removed and cannot be restored; you would need to invite them again."
                  confirmLabel="Delete user"
                  action={removeUnusedUser}
                >
                  <input type="hidden" name="id" value={user.id} />
                </ConfirmAction>
              </div>
            </Section>
          )}
          <AuditHistory tables={["profiles", "user_roles"]} recordId={user.id} />
        </div>
      </div>
    </>
  );
}
