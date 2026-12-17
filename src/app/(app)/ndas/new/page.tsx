import { ActionForm } from "@/components/action-form";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createNda } from "../actions";
import { NdaFields, ndaOptions } from "../nda-fields";

export const metadata = { title: "New NDA" };

export default async function NewNdaPage() {
  const user = await requireRole(CAN.manageNdas);
  const options = await ndaOptions(await createClient());
  return (
    <>
      <BackLink href="/ndas">NDAs</BackLink>
      <PageHeader title="New NDA" description="Record it when the request arrives; attach drafts and the signed copy on the next page." />
      <div className="max-w-3xl">
        <ActionForm action={createNda} submitLabel="Create NDA">
          <NdaFields {...options} defaultOwner={user.id} />
        </ActionForm>
      </div>
    </>
  );
}
