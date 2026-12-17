import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Section } from "@/components/section";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, canReadCommercial, hasAnyRole, LICENSE_ROLES } from "@/lib/auth/permissions";
import { addDays, formatDate, formatMoney, todayJakarta } from "@/lib/format";
import { EXPIRY_STATE, LICENSE_STATUS, LICENSE_TYPES, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { renewLicense, saveCredential, startRenewal, updateLicense } from "../actions";
import { LicenseFields, licenseOptions } from "../license-fields";
import { RevealSecret } from "../reveal-secret";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/licenses/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("licenses").select("license_reference, products(name)").eq("id", id).maybeSingle();
  return { title: data ? [data.products?.name, data.license_reference].filter(Boolean).join(" · ") || "License" : "License" };
}

export default async function LicensePage({ params }: PageProps<"/licenses/[id]">) {
  const user = await requireRole(LICENSE_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("licenses")
    .select("*, products(id, name, sku), vendors(id, name), projects(id, project_code, name), owner:profiles!licenses_owner_id_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!l) notFound();
  const canManage = hasAnyRole(user.roles, CAN.manageLicenses);
  const canReveal = hasAnyRole(user.roles, CAN.revealCredentials);
  const commercial = canReadCommercial(user.roles);
  const [{ data: overview }, { data: renewals }, { data: credentials }, { data: pos }, { data: currencies }, { data: poLine }, options] = await Promise.all([
    supabase.from("license_overview").select("expiry_state, days_to_expiry").eq("license_id", id).maybeSingle(),
    commercial
      ? supabase.from("license_renewals").select("id, renewal_date, previous_expiry_date, new_expiry_date, renewal_cost, currency_code, notes, purchase_orders(id, po_number)").eq("license_id", id).order("renewal_date", { ascending: false })
      : Promise.resolve({ data: null }),
    canReveal ? supabase.from("license_credentials").select("id, label, username, updated_at").eq("license_id", id).order("label") : Promise.resolve({ data: null }),
    canManage ? supabase.from("purchase_orders").select("id, po_number, po_date").in("status", ["issued", "closed"]).order("po_date", { ascending: false }).limit(200) : Promise.resolve({ data: null }),
    canManage ? supabase.from("currencies").select("code").eq("is_active", true).order("code") : Promise.resolve({ data: null }),
    l.purchase_order_item_id
      ? supabase.from("po_tracking").select("purchase_order_id, po_number").eq("purchase_order_item_id", l.purchase_order_item_id).maybeSingle()
      : Promise.resolve({ data: null }),
    canManage ? licenseOptions(supabase) : Promise.resolve(null),
  ]);
  const renewable = l.license_type !== "perpetual" && l.status !== "cancelled";
  const suggestedExpiry = l.expiry_date && l.renewal_period_months
    ? new Date(Date.UTC(+l.expiry_date.slice(0, 4), +l.expiry_date.slice(5, 7) - 1 + l.renewal_period_months, +l.expiry_date.slice(8, 10))).toISOString().slice(0, 10)
    : "";

  return (
    <>
      <BackLink href="/licenses">Licenses</BackLink>
      <PageHeader
        code={l.license_reference ?? undefined}
        title={l.products?.name ?? "License"}
        meta={[
          labelOf(LICENSE_TYPES, l.license_type),
          l.quantity_seats && `${l.quantity_seats} seats`,
          l.expiry_date ? `expires ${formatDate(l.expiry_date)}` : "no expiry",
          overview?.days_to_expiry != null && l.status !== "cancelled" &&
            (overview.days_to_expiry < 0 ? `${-overview.days_to_expiry} days ago` : `in ${overview.days_to_expiry} days`),
        ].filter(Boolean).join(" · ")}
        actions={
          <span className="flex flex-wrap gap-2">
            <Status map={LICENSE_STATUS} value={l.status} />
            {overview?.expiry_state && l.status !== "cancelled" && <Status map={EXPIRY_STATE} value={overview.expiry_state} />}
          </span>
        }
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title={canManage ? "Details" : "Overview"}>
              {canManage && options ? (
                <ActionForm action={updateLicense.bind(null, id)} submitLabel="Save">
                  <LicenseFields value={l} vendors={options.vendors} owners={options.owners} projects={options.projects} />
                </ActionForm>
              ) : (
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <Fact label="Start">{formatDate(l.start_date) || "—"}</Fact>
                  <Fact label="Expiry">{formatDate(l.expiry_date) || "Perpetual"}</Fact>
                  <Fact label="Owner">{l.owner?.full_name ?? "—"}</Fact>
                  <Fact label="Project">{l.projects ? <Link href={`/projects/${l.projects.id}`} className="text-primary hover:underline">{l.projects.project_code} · {l.projects.name}</Link> : "Internal"}</Fact>
                  <Fact label="Vendor">{l.vendors?.name ?? "—"}</Fact>
                  <Fact label="Client reference">{l.client_reference ?? "—"}</Fact>
                  <Fact label="Renewal terms">{l.renewal_terms ? <span className="whitespace-pre-line">{l.renewal_terms}</span> : "—"}</Fact>
                  <Fact label="Credential location">{l.credential_reference ?? "—"}</Fact>
                  <Fact label="Notes">{l.notes ? <span className="whitespace-pre-line">{l.notes}</span> : "—"}</Fact>
                </dl>
              )}
              {poLine && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Bought on <Link href={`/purchase-orders/${poLine.purchase_order_id}`} className="text-primary hover:underline">{poLine.po_number}</Link>.
                </p>
              )}
            </Section>

          {renewals && (
            <Section title="Renewals">
                {!renewals.length ? <p className="text-sm text-muted-foreground">Not renewed yet.</p> : (
                  <ul className="divide-y border-y text-sm">
                    {renewals.map((r) => (
                      <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                        <span>
                          <span className="tabular">{formatDate(r.previous_expiry_date)} → <span className="font-medium">{formatDate(r.new_expiry_date)}</span></span>
                          {r.purchase_orders && <> · <Link href={`/purchase-orders/${r.purchase_orders.id}`} className="text-primary hover:underline">{r.purchase_orders.po_number}</Link></>}
                          {r.notes && <span className="text-muted-foreground"> · {r.notes}</span>}
                        </span>
                        <span className="tabular text-muted-foreground">
                          {r.renewal_cost != null && `${formatMoney(r.renewal_cost, r.currency_code)} · `}renewed {formatDate(r.renewal_date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
          )}

          {credentials && (
            <Section title="Credentials"><div className="grid gap-4 text-sm">
                <p className="text-muted-foreground">Secrets are encrypted in Supabase Vault. Every reveal is recorded in the audit log.</p>
                {!!credentials.length && (
                  <ul className="divide-y border-y">
                    {credentials.map((c) => (
                      <li key={c.id} className="grid gap-2 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span><span className="font-medium">{c.label}</span>{c.username && <span className="text-muted-foreground"> · {c.username}</span>}</span>
                          <RevealSecret credentialId={c.id} />
                        </div>
                        {canManage && (
                          <details>
                            <summary className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground"><ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />Edit</summary>
                            <ActionForm action={saveCredential.bind(null, id, c.id)} submitLabel="Save credential" className="mt-2 grid gap-3 sm:grid-cols-3">
                              <Field label="Label" name="label" defaultValue={c.label} required maxLength={200} />
                              <Field label="Username" name="username" defaultValue={c.username ?? ""} maxLength={200} />
                              <Field label="New secret" name="secret" type="password" autoComplete="new-password" hint="Leave empty to keep the stored one." />
                            </ActionForm>
                          </details>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {canManage && (
                  <details className="rounded-md border px-4 py-3">
                    <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Store a credential</summary>
                    <ActionForm action={saveCredential.bind(null, id, null)} submitLabel="Store credential" resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-3">
                      <Field label="Label" name="label" required maxLength={200} placeholder="Admin console login" />
                      <Field label="Username" name="username" maxLength={200} />
                      <Field label="Secret" name="secret" type="password" autoComplete="new-password" required hint="License key or password." />
                    </ActionForm>
                  </details>
                )}
              </div></Section>
          )}

          <DocumentsPanel parentType="license" parentId={id} pagePath={`/licenses/${id}`} canAttach={canManage} />
        </div>

        <div className="grid min-w-0 content-start gap-10">
          {canManage && renewable && (
            <Section title="Renewal"><div className="grid gap-4 text-sm">
                <div className="grid gap-2">
                  <p className="text-muted-foreground">A paid renewal goes through a requirement, PR, approval and PO (D-24). This creates a draft requirement for it.</p>
                  <ActionForm action={startRenewal.bind(null, id)} submitLabel="Start renewal" submitVariant="outline" className="flex"><span /></ActionForm>
                </div>
                <details className="rounded-md border px-4 py-3" open={!!overview?.expiry_state?.startsWith("expir")}>
                  <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Record renewal</summary>
                  <ActionForm action={renewLicense.bind(null, id)} submitLabel="Record renewal" className="mt-3 grid gap-3">
                    <Field label="New expiry date" name="new_expiry_date" type="date" required defaultValue={suggestedExpiry}
                      min={l.expiry_date ? addDays(l.expiry_date, 1) : undefined} />
                    <Field label="Renewal date" name="renewal_date" type="date" defaultValue={todayJakarta()} />
                    <SelectField label="Purchase order" name="purchase_order_id" placeholder="None"
                      options={(pos ?? []).map((p) => ({ value: p.id, label: `${p.po_number} · ${formatDate(p.po_date)}` }))} />
                    <div className="grid grid-cols-[1fr_6rem] gap-3">
                      <Field label="Cost" name="renewal_cost" type="number" min={0} step="0.01" />
                      <SelectField label="Currency" name="currency_code" placeholder="—" options={(currencies ?? []).map((c) => ({ value: c.code, label: c.code }))} />
                    </div>
                    <TextAreaField label="Notes" name="notes" rows={2} />
                  </ActionForm>
                </details>
              </div></Section>
          )}
          <AuditHistory tables={["licenses", "license_renewals", "license_credentials"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
