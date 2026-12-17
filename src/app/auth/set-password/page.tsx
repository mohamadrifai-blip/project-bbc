import { PasswordInput } from "@/components/password-input";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { setPassword } from "./actions";

export const metadata = { title: "Set your password" };

export default async function SetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?notice=invite");

  return (
    <main className="flex flex-1 items-center justify-center bg-muted p-6">
      <Card className="w-full max-w-sm shadow-sm">
        <CardHeader>
          <CardTitle>Set your password</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={setPassword} submitLabel="Save password">
            <div className="grid gap-2">
              <Label htmlFor="password">New password</Label>
              <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm">Repeat password</Label>
              <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={10} required />
            </div>
          </ActionForm>
        </CardContent>
      </Card>
    </main>
  );
}
