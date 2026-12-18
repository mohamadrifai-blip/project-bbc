import { DocumentsPanel } from "@/components/documents-panel";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { createClient } from "@/lib/supabase/server";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Documents" };

export default async function InitiativeDocumentsPage({ params }: PageProps<"/development/initiatives/[id]/documents">) {
  const { id } = await params;
  const data = await getInitiative(id);
  const { isTeam, isOwner, isProcurement, open } = data;
  const supabase = await createClient();
  const attention = await loadAttention(supabase, [id]);

  return (
    <>
      <InitiativeHeader data={data} current="documents" attention={attention} />
      <div className="max-w-4xl">
        <DocumentsPanel
          parentType="initiative"
          parentId={id}
          pagePath={`${dev(id)}/documents`}
          canAttach={open && (isTeam || isProcurement)}
          addClasses={isTeam ? ["general", "technical"] : []}
          withdrawClasses={isOwner && open ? ["general", "technical"] : []}
        />
        <p className="mt-4 text-xs text-muted-foreground">
          Everyone who can open this initiative sees its general and technical files; commercial ones stay with Procurement and management. To use a file as a milestone&apos;s evidence, choose it when marking the milestone done.
        </p>
      </div>
    </>
  );
}
