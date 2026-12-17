import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { toJakartaInput } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { createActivity } from "../actions";
import { ActivityFields, linkOptions } from "../activity-fields";

export const metadata = { title: "Log activity" };

export default async function NewActivityPage({ searchParams }: PageProps<"/activities/new">) {
  const user = await requireRole(ROLES);
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const supabase = await createClient();
  const options = await linkOptions(supabase);

  return (
    <>
      <Link href="/activities" className="text-sm text-muted-foreground hover:underline">← Activities</Link>
      <PageHeader title="Log activity" description="Participants and action items are added after saving." />
      <div className="max-w-3xl">
          <ActionForm action={createActivity} submitLabel="Save activity">
            <ActivityFields
              value={{ project_id: pick("project"), vendor_id: pick("vendor"), requirement_id: pick("requirement"), purchase_order_id: pick("purchase_order") }}
              occurredAt={toJakartaInput()}
              canCommercial={hasAnyRole(user.roles, ["procurement", "approver"])}
              {...options}
            />
          </ActionForm>
        </div>
    </>
  );
}
