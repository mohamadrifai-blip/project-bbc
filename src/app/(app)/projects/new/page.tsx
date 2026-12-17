import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createProject } from "../actions";
import { ProjectFields } from "../project-fields";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireRole(CAN.createProjects);
  const supabase = await createClient();
  const { data: people } = await supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name");

  return (
    <>
      <Link href="/projects" className="text-sm text-muted-foreground hover:underline">← Projects</Link>
      <PageHeader title="New project" description="Use the project ID the company already uses, e.g. BPH25." />
      <div className="max-w-3xl">
          <ActionForm action={createProject} submitLabel="Create project">
            <Field label="Project code" name="project_code" required maxLength={30} className="max-w-48" />
            <ProjectFields people={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} />
          </ActionForm>
        </div>
    </>
  );
}
