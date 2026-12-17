import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { BackLink } from "@/components/back-link";
import { DocumentsPanel } from "@/components/documents-panel";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, NDA_ROLES } from "@/lib/auth/permissions";
import { formatDate, todayJakarta } from "@/lib/format";
import { ndaExpiry } from "@/lib/ndas";
import { labelOf, NDA_DIRECTIONS, NDA_EXPIRY_STATE, NDA_STATUS, NDA_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { updateNda } from "../actions";
import { NdaFields, ndaOptions } from "../nda-fields";

/** The record's own name in the browser tab; RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/ndas/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("ndas").select("nda_number, counterparty_name").eq("id", id).maybeSingle();
  return { title: data ? `${data.nda_number} · ${data.counterparty_name}` : "NDA" };
}

export default async function NdaPage({ params }: PageProps<"/ndas/[id]">) {
  const user = await requireRole(NDA_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: n } = await supabase
    .from("ndas")
    .select("*, companies(code, legal_name), vendors(id, name), projects(id, project_code, name), owner:profiles!ndas_owner_id_fkey(full_name), requester:profiles!ndas_requested_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!n) notFound();
  const canManage = hasAnyRole(user.roles, CAN.manageNdas);
  const [{ count: signedCopies }, options] = await Promise.all([
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("nda_id", id).eq("document_type", "nda_signed").eq("status", "active"),
    canManage ? ndaOptions(supabase) : Promise.resolve(null),
  ]);
  const expiry = ndaExpiry(n, todayJakarta());
  const inForce = n.status === "signed" || n.status === "terminated";

  return (
    <>
      <BackLink href="/ndas">NDAs</BackLink>
      <PageHeader
        code={n.nda_number}
        title={n.counterparty_name}
        meta={[
          labelOf(NDA_DIRECTIONS, n.direction),
          labelOf(NDA_TYPES, n.nda_type),
          n.companies?.code,
          n.expiry_date ? `expires ${formatDate(n.expiry_date)}` : n.status === "signed" && "no end date",
          expiry.days != null && (expiry.days < 0 ? `${-expiry.days} days ago` : `in ${expiry.days} days`),
        ].filter(Boolean).join(" · ")}
        actions={
          <span className="flex flex-wrap gap-2">
            <Status map={NDA_STATUS} value={n.status} />
            {expiry.state && <Status map={NDA_EXPIRY_STATE} value={expiry.state} />}
          </span>
        }
      />

      {inForce && !signedCopies && (
        <p role="status" className="mb-6 rounded-md bg-tone-warning-bg px-4 py-3 text-sm text-tone-warning-fg">
          No signed copy is attached. {canManage ? "Attach it under Documents as type Signed NDA." : "Ask Legal to attach it."}
        </p>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title={canManage ? "Details" : "Overview"}>
            {canManage && options ? (
              <ActionForm action={updateNda.bind(null, id)} submitLabel="Save">
                <NdaFields value={n} {...options} />
              </ActionForm>
            ) : (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Fact label="Our company">{n.companies ? `${n.companies.code} · ${n.companies.legal_name}` : "—"}</Fact>
                <Fact label="Other party">{n.counterparty_name}{n.counterparty_contact && <span className="block text-muted-foreground">{n.counterparty_contact}</span>}</Fact>
                <Fact label="Vendor record">{n.vendors ? <Link href={`/vendors/${n.vendors.id}`} className="text-primary hover:underline">{n.vendors.name}</Link> : "—"}</Fact>
                <Fact label="Project">{n.projects ? <Link href={`/projects/${n.projects.id}`} className="text-primary hover:underline">{n.projects.project_code} · {n.projects.name}</Link> : "—"}</Fact>
                <Fact label="Purpose" wide><span className="whitespace-pre-line">{n.purpose}</span></Fact>
                <Fact label="Signed on">{formatDate(n.signed_date) || "—"}</Fact>
                <Fact label="Effective from">{formatDate(n.effective_date) || "—"}</Fact>
                <Fact label="Expires on">{formatDate(n.expiry_date) || "—"}</Fact>
                <Fact label="Confidentiality survives">{n.confidentiality_months ? `${n.confidentiality_months} months` : "—"}</Fact>
                {n.termination_date && <Fact label="Terminated on">{formatDate(n.termination_date)}</Fact>}
                <Fact label="Governing law">{n.governing_law ?? "—"}</Fact>
                <Fact label="Signatories">{[n.our_signatory, n.counterparty_signatory].filter(Boolean).join(" · ") || "—"}</Fact>
                <Fact label="Legal owner">{n.owner?.full_name ?? "—"}</Fact>
                <Fact label="Requested by">{n.requester?.full_name ?? "—"}</Fact>
                {n.notes && <Fact label="Notes" wide><span className="whitespace-pre-line">{n.notes}</span></Fact>}
              </dl>
            )}
          </Section>

          <DocumentsPanel parentType="nda" parentId={id} pagePath={`/ndas/${id}`} canAttach={canManage} />
        </div>

        <div className="grid min-w-0 content-start gap-10">
          <AuditHistory tables={["ndas"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
