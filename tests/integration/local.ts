import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

// Integration tests run against the LOCAL Supabase only (seeded users, supabase/seed.sql); skipped anywhere else.
const env = Object.fromEntries(
  (() => {
    try {
      return readFileSync(".env.local", "utf8").split("\n");
    } catch {
      return [];
    }
  })()
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => [m[1], m[2].trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const isLocal = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url);
const SEED_PASSWORD = "LocalDev-Only-1";

/** The local service role, for test setup only. */
export const serviceClient = () => createClient<Database>(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

export async function signedIn(role: string) {
  const client = createClient<Database>(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email: `${role}@example.test`, password: SEED_PASSWORD });
  if (error) throw error;
  return client;
}
