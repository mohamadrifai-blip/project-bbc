import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLES, hasAnyRole, type Role } from "./permissions";

export type CurrentUser = { id: string; fullName: string; email: string; roles: Role[]; mustChangePassword: boolean };

/**
 * The verified user, their profile and roles, read once per request.
 * Roles are read on every request, so a role change applies without signing in again.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | "inactive" | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS hides every row from an inactive user, including their own profile.
  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role_code").eq("user_id", user.id),
  ]);
  if (!profile) return "inactive";

  const roles = (roleRows ?? [])
    .map((r) => r.role_code)
    .filter((r): r is Role => (ROLES as readonly string[]).includes(r));
  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    roles,
    mustChangePassword: user.app_metadata?.must_change_password === true,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user === null) redirect("/login");
  if (user === "inactive") redirect("/auth/signout?reason=inactive");
  // An admin set a temporary password: nothing else is reachable until the user chooses their own.
  if (user.mustChangePassword) redirect("/auth/set-password");
  return user;
}

/** Pages and actions a role may not use answer "not found", as if they did not exist. */
export async function requireRole(allowed: readonly Role[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!hasAnyRole(user.roles, allowed)) notFound();
  return user;
}
