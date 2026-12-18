import Link from "next/link";
import { PasswordInput } from "@/components/password-input";
import { STATE_ICONS } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { BrandMark } from "@/components/brand-mark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signIn } from "./actions";

export const metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  inactive: "Your account has been deactivated. Contact an administrator.",
  signedout: "You have been signed out.",
  invite: "The invitation link is invalid or has expired. Ask an administrator for a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, notice } = await searchParams;
  const noticeText = typeof notice === "string" ? NOTICES[notice] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center bg-muted p-6">
      <Card className="w-full max-w-sm shadow-sm">
        <CardHeader>
          <BrandMark className="mb-2 size-8" />
          <CardTitle className="text-lg tracking-tight">Procurement Hub</CardTitle>
          <CardDescription>Sign in with the account your administrator created for you.</CardDescription>
        </CardHeader>
        <CardContent>
          {noticeText && (
            <p className="mb-4 flex items-start gap-2 rounded-md bg-tone-info-bg p-3 text-sm text-tone-info-fg">
              <STATE_ICONS.info className="mt-0.5 size-4 shrink-0" />
              <span>{noticeText}</span>
            </p>
          )}
          <ActionForm action={signIn} submitLabel="Sign in">
            <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput id="password" name="password" autoComplete="current-password" required />
            </div>
          </ActionForm>
          <p className="mt-4 text-sm">
            <Link href="/auth/forgot-password" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Forgot your password?
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
