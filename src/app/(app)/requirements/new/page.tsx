import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createRequirement } from "../actions";
import { RequirementFields } from "../requirement-fields";

export const metadata = { title: "New requirement · Procurement Hub" };

export default async function NewRequirementPage({ searchParams }: PageProps<"/requirements/new">) {
  await requireRole(ROLES);
  const { project } = await searchParams;
  const supabase = await createClient();
  const [{ data: projects }, { data: departments }] = await Promise.all([
    supabase.from("projects").select("id, project_code, name").in("status", ["planned", "active", "on_hold"]).order("project_code"),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
  ]);

  return (
    <>
      <Link href="/requirements" className="text-sm text-muted-foreground hover:underline">← Requirements</Link>
      <PageHeader title="New requirement" description="Save it as a draft, add the items, then submit it to Procurement." />
      <Card className="max-w-3xl">
        <CardContent className="pt-6">
          <ActionForm action={createRequirement} submitLabel="Save draft">
            <SelectField
              label="Project"
              name="project"
              defaultValue={typeof project === "string" ? project : ""}
              placeholder="Choose"
              required
              className="max-w-md"
              options={[
                { value: "internal", label: "Internal — not for a project" },
                ...(projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` })),
              ]}
            />
            <RequirementFields departments={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))} />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
