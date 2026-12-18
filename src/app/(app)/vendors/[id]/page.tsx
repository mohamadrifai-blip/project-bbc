import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Country } from "@/components/country";
import { EditDialog } from "@/components/edit-dialog";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { RelatedInitiatives } from "@/components/development/related-initiatives";
import { Field, SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { ActiveBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Facts, Section } from "@/components/section";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, canReadCommercial, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { labelOf, toOptions, VENDOR_STATUS, VENDOR_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addBankAccount, addContact, removeContact, setBankAccountActive, updateVendor } from "../actions";
import { VendorFields } from "../vendor-fields";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/vendors/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("vendors").select("vendor_code, name").eq("id", id).maybeSingle();
  return { title: data ? data.vendor_code ? `${data.vendor_code} · ${data.name}` : data.name : "Vendor" };
}

export default async function VendorPage({ params }: PageProps<"/vendors/[id]">) {
  const user = await requireRole(ROLES);
  const { id } = await params;
  const canEdit = hasAnyRole(user.roles, CAN.manageVendors);
  const supabase = await createClient();
  const [{ data: vendor }, { data: currencies }, { data: categories }, { data: banks }] = await Promise.all([
    supabase.from("vendors").select("*, vendor_categories(category_id), vendor_contacts(*)").eq("id", id).maybeSingle(),
    supabase.from("currencies").select("code").eq("is_active", true).order("code"),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    canReadCommercial(user.roles)
      ? supabase.from("vendor_bank_accounts").select("*").eq("vendor_id", id).order("created_at")
      : Promise.resolve({ data: null }),
  ]);
  if (!vendor) notFound();
  const selected = new Set(vendor.vendor_categories.map((c) => c.category_id));
  const path = `/vendors/${id}`;

  return (
    <>
      <BackLink href="/vendors">Vendors</BackLink>
      <PageHeader code={vendor.vendor_code} title={vendor.name} meta={vendor.legal_name ?? undefined} actions={<Status map={VENDOR_STATUS} value={vendor.status} />} />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section
            title="Details"
            aside={canEdit && (
              <EditDialog title="Edit vendor" action={updateVendor}>
                <input type="hidden" name="id" value={vendor.id} />
                <VendorFields value={vendor} currencies={(currencies ?? []).map((c) => c.code)} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Status" name="status" defaultValue={vendor.status} options={toOptions(VENDOR_STATUS)} />
                  <div className="grid gap-2 sm:col-span-2">
                    <p className="text-sm font-medium">Categories supplied</p>
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      {(categories ?? []).map((c) => (
                        <label key={c.id} className="flex items-center gap-2 text-sm">
                          <Checkbox name="category_ids" value={c.id} defaultChecked={selected.has(c.id)} /> {c.name}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </EditDialog>
            )}
          >
            <Facts
              items={[
                { label: "Type", value: labelOf(VENDOR_TYPES, vendor.vendor_type) },
                { label: "Country", value: vendor.country_code && <Country code={vendor.country_code} /> },
                { label: "Email", value: vendor.email && <a href={`mailto:${vendor.email}`} className="text-primary hover:underline">{vendor.email}</a> },
                { label: "Phone", value: vendor.phone },
                { label: "Website", value: vendor.website && (/^https?:\/\//i.test(vendor.website)
                  ? <a href={vendor.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{vendor.website}</a>
                  : vendor.website) },
                { label: "Tax ID", value: vendor.tax_id && <Code>{vendor.tax_id}</Code> },
                { label: "Payment terms", value: vendor.payment_terms },
                { label: "Default currency", value: vendor.default_currency_code },
                { label: "Categories supplied", value: (categories ?? []).filter((c) => selected.has(c.id)).map((c) => c.name).join(", ") },
                { label: "Address", value: vendor.address },
                { label: "Notes", value: vendor.notes },
              ]}
            />
          </Section>
          <RelatedInitiatives vendorId={vendor.id} />
          <DocumentsPanel parentType="vendor" parentId={vendor.id} pagePath={path} canAttach={canEdit} />
        </div>
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Contacts"><div className="grid gap-4">
              {vendor.vendor_contacts.length === 0 && <p className="text-sm text-muted-foreground">No contacts yet.</p>}
              <ul className="grid gap-3 text-sm">
                {vendor.vendor_contacts.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{c.name} {c.is_primary && <span className="text-xs text-muted-foreground">· primary</span>}</p>
                      <p className="text-muted-foreground">{[c.job_title, c.email, c.phone].filter(Boolean).join(" · ")}</p>
                    </div>
                    {canEdit && (
                      <form action={removeContact.bind(null, vendor.id, c.id)}>
                        <Button type="submit" variant="ghost" size="sm">Remove</Button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {canEdit && (
                <ActionForm action={addContact.bind(null, vendor.id)} submitLabel="Add contact" resetOnSuccess className="grid gap-3 border-t pt-4">
                  <Field label="Name" name="name" id="contact-name" required />
                  <Field label="Job title" name="job_title" />
                  <Field label="Email" name="email" id="contact-email" type="email" />
                  <Field label="Phone" name="phone" id="contact-phone" />
                  <label className="flex items-center gap-2 text-sm"><Checkbox name="is_primary" /> Primary contact</label>
                </ActionForm>
              )}
            </div></Section>
          {banks && (
            <Section title="Bank accounts"><div className="grid gap-4">
                <p className="text-xs text-muted-foreground">Visible to Procurement, Management and Admin only. Every change is in the history.</p>
                {banks.length === 0 && <p className="text-sm text-muted-foreground">None recorded.</p>}
                <ul className="grid gap-3 text-sm">
                  {banks.map((b) => (
                    <li key={b.id} className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{b.bank_name} · {b.currency_code}</p>
                        <p className="text-muted-foreground">{b.account_name} · <Code>{b.account_number}</Code>{b.swift_code && <> · SWIFT <Code>{b.swift_code}</Code></>}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <ActiveBadge active={b.is_active} />
                        {canEdit && (
                          <form action={setBankAccountActive.bind(null, vendor.id, b.id, !b.is_active)}>
                            <Button type="submit" variant="ghost" size="sm">{b.is_active ? "Deactivate" : "Activate"}</Button>
                          </form>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <ActionForm action={addBankAccount.bind(null, vendor.id)} submitLabel="Add bank account" resetOnSuccess className="grid gap-3 border-t pt-4">
                    <Field label="Bank name" name="bank_name" required />
                    <Field label="Account name" name="account_name" required />
                    <Field label="Account number" name="account_number" required />
                    <Field label="SWIFT" name="swift_code" maxLength={11} className="uppercase" />
                    <SelectField label="Currency" name="currency_code" options={(currencies ?? []).map((c) => ({ value: c.code, label: c.code }))} placeholder="Choose" required />
                  </ActionForm>
                )}
              </div></Section>
          )}
          <AuditHistory tables={["vendors", "vendor_bank_accounts", "vendor_contacts", "vendor_categories"]} recordId={vendor.id} />
        </div>
      </div>
    </>
  );
}
