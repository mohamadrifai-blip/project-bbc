import Link from "next/link";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { requireUser } from "@/lib/auth/current-user";
import { DEV_ROLES, hasAnyRole } from "@/lib/auth/permissions";
import { dev } from "@/lib/development-data";
import { INITIATIVE_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

/**
 * Technology initiatives linked to a project or carried out with a vendor, for that record's page.
 * Shows nothing to roles outside Development, or when none of the linked initiatives is visible (RLS).
 */
export async function RelatedInitiatives({ projectId, vendorId }: { projectId?: string; vendorId?: string }) {
  const user = await requireUser();
  if (!hasAnyRole(user.roles, DEV_ROLES)) return null;
  const supabase = await createClient();
  const ids = projectId
    ? (await supabase.from("initiative_links").select("initiative_id").eq("project_id", projectId)).data?.map((l) => l.initiative_id)
    : (await supabase.from("initiative_vendors").select("initiative_id").eq("vendor_id", vendorId!)).data?.map((l) => l.initiative_id);
  if (!ids?.length) return null;
  const { data: rows } = await supabase
    .from("initiatives")
    .select("id, initiative_number, title, status, dev_stages(name)")
    .in("id", ids)
    .order("created_at", { ascending: false });
  if (!rows?.length) return null;
  return (
    <Section title="Development" count={rows.length}>
      <ul className="grid gap-2 text-sm">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3">
            <Link href={dev(r.id)} className="min-w-0 hover:underline">
              <span className="mr-1.5 font-mono text-xs text-muted-foreground">{r.initiative_number}</span>
              {r.title}
              {r.status === "active" && r.dev_stages && <span className="block text-xs text-muted-foreground">{r.dev_stages.name}</span>}
            </Link>
            <Status map={INITIATIVE_STATUS} value={r.status} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
