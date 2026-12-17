import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { PasswordInput } from "@/components/password-input";
import { Section } from "@/components/section";
import { Label } from "@/components/ui/label";
import { requireUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { changePassword, updateName } from "./actions";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("code, name");
  const roleNames = (roles ?? []).filter((r) => (user.roles as string[]).includes(r.code)).map((r) => r.name);

  return (
    <>
      <PageHeader title="Profile" description="Your name and password. An admin manages your email and roles." />
      <div className="grid max-w-md gap-10">
        <Section title="Details">
          <ActionForm action={updateName} submitLabel="Save changes">
            <Field label="Name" name="full_name" defaultValue={user.fullName} required maxLength={120} autoComplete="name" />
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="break-all">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Roles</dt>
                <dd>{roleNames.join(", ") || "—"}</dd>
              </div>
            </dl>
          </ActionForm>
        </Section>
        <Section title="Password">
          <ActionForm action={changePassword} submitLabel="Change password" resetOnSuccess>
            <div className="grid gap-1.5">
              <Label htmlFor="current">Current password</Label>
              <PasswordInput id="current" name="current" autoComplete="current-password" required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password">New password</Label>
              <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
              <p className="text-xs text-muted-foreground">At least 10 characters.</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="confirm">Repeat new password</Label>
              <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={10} required />
            </div>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
