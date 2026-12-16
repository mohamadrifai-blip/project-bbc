import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signIn } from "./actions";

export const metadata = { title: "Sign in · Procurement Hub" };

const NOTICES: Record<string, string> = {
  inactive: "Your account has been deactivated. Contact an administrator.",
  signedout: "You have been signed out.",
  invite: "The invitation link is invalid or has expired. Ask an administrator for a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, notice } = await searchParams;
  const noticeText = typeof notice === "string" ? NOTICES[notice] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Procurement Hub</CardTitle>
          <CardDescription>Sign in with the account your administrator created for you.</CardDescription>
        </CardHeader>
        <CardContent>
          {noticeText && <p className="mb-4 rounded-md bg-muted p-3 text-sm">{noticeText}</p>}
          <ActionForm action={signIn} submitLabel="Sign in">
            <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
          </ActionForm>
        </CardContent>
      </Card>
    </main>
  );
}
