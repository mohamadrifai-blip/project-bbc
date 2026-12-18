import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { Country } from "@/components/country";
import { CountryField } from "@/components/country-field";
import { EditDialog } from "@/components/edit-dialog";
import { ACTION_ICONS } from "@/components/icons";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { RelatedInitiatives } from "@/components/development/related-initiatives";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { ActiveBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Facts, Section } from "@/components/section";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, canReadCommercial, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { labelOf, LOCATION_TYPES, toOptions, VENDOR_STATUS, VENDOR_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addBankAccount, addContact, addLocation, addOffering, removeContact, removeLocation, removeOffering, setBankAccountActive, updateBankAccount, updateContact, updateVendor } from "../actions";
import { CategoryChecks, VendorFields } from "../vendor-fields";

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
  const [{ data: vendor }, { data: currencies }, { data: categories }, { data: banks }, { data: products }] = await Promise.all([
    supabase
      .from("vendors")
      .select("*, vendor_categories(category_id), vendor_contacts(*), vendor_locations(*), vendor_products(*, products(id, name, sku))")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("currencies").select("code").eq("is_active", true).order("code"),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    canReadCommercial(user.roles)
      ? supabase.from("vendor_bank_accounts").select("*").eq("vendor_id", id).order("created_at")
      : Promise.resolve({ data: null }),
    canEdit ? supabase.from("products").select("id, name, sku").eq("is_active", true).order("name") : Promise.resolve({ data: null }),
  ]);
  if (!vendor) notFound();
  const locations = [...vendor.vendor_locations].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const offerings = [...vendor.vendor_products].sort((a, b) => (a.products?.name ?? "").localeCompare(b.products?.name ?? ""));
  const offered = new Set(offerings.map((o) => o.product_id));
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
                  <CategoryChecks categories={categories ?? []} selected={[...selected]} />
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
          <Section
            title="Locations"
            count={1 + locations.length}
            aside={canEdit && (
              <EditDialog title="Add a location" label="Add location" submitLabel="Add location" icon={<ACTION_ICONS.create />} action={addLocation.bind(null, vendor.id)} resetOnSuccess>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Type" name="location_type" options={LOCATION_TYPES} defaultValue="branch" />
                  <Field label="Name" name="name" required maxLength={120} placeholder="Hong Kong warehouse" />
                  <CountryField />
                  <Field label="Phone" name="phone" maxLength={50} />
                  <TextAreaField label="Address" name="address" maxLength={500} className="sm:col-span-2" />
                </div>
              </EditDialog>
            )}
          >
            <ul className="divide-y border-y text-sm">
              <LocationRow type="Headquarters" name={vendor.name} country={vendor.country_code} address={vendor.address} phone={vendor.phone} note={canEdit ? "From Details" : undefined} />
              {locations.map((l) => (
                <LocationRow
                  key={l.id}
                  type={labelOf(LOCATION_TYPES, l.location_type)}
                  name={l.name}
                  country={l.country_code}
                  address={l.address}
                  phone={l.phone}
                  remove={canEdit ? <form action={removeLocation.bind(null, vendor.id, l.id)}><Button type="submit" variant="ghost" size="sm">Remove</Button></form> : undefined}
                />
              ))}
            </ul>
          </Section>
          <Section
            title="Products offered"
            count={offerings.length}
            aside={canEdit && (
              <EditDialog title="Add a product this vendor offers" label="Add product" submitLabel="Add product" icon={<ACTION_ICONS.create />} action={addOffering.bind(null, vendor.id)} resetOnSuccess>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    label="Product"
                    name="product_id"
                    required
                    placeholder="Choose"
                    className="sm:col-span-2"
                    options={(products ?? []).filter((p) => !offered.has(p.id)).map((p) => ({ value: p.id, label: p.sku ? `${p.name} · ${p.sku}` : p.name }))}
                  />
                  <Field label="Vendor's part number" name="vendor_part_number" maxLength={100} />
                  <Field label="Notes" name="notes" maxLength={500} />
                </div>
              </EditDialog>
            )}
          >
            {offerings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No products listed. Prices stay on quotations; this lists what the vendor can supply from the product catalog.</p>
            ) : (
              <ul className="divide-y border-y text-sm">
                {offerings.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link href={`/products/${o.product_id}`} className="font-medium text-primary hover:underline">{o.products?.name ?? "Product"}</Link>
                      <p className="text-muted-foreground">
                        {o.products?.sku && <><Code>{o.products.sku}</Code> · </>}
                        {o.vendor_part_number ? <>Vendor part no. <Code>{o.vendor_part_number}</Code></> : "No vendor part number"}
                        {o.notes && <> · {o.notes}</>}
                      </p>
                    </div>
                    {canEdit && (
                      <form action={removeOffering.bind(null, vendor.id, o.id)}><Button type="submit" variant="ghost" size="sm">Remove</Button></form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <RelatedInitiatives vendorId={vendor.id} />
          <DocumentsPanel parentType="vendor" parentId={vendor.id} pagePath={path} canAttach={canEdit} />
        </div>
        <div className="grid min-w-0 content-start gap-10">
          <Section
            title="Contacts"
            count={vendor.vendor_contacts.length}
            aside={canEdit && (
              <EditDialog title="Add a contact" label="Add contact" submitLabel="Add contact" icon={<ACTION_ICONS.create />} action={addContact.bind(null, vendor.id)} resetOnSuccess>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" name="name" id="contact-name" required />
                  <Field label="Job title" name="job_title" />
                  <Field label="Email" name="email" id="contact-email" type="email" />
                  <Field label="Phone" name="phone" id="contact-phone" />
                  <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox name="is_primary" /> Primary contact</label>
                </div>
              </EditDialog>
            )}
          >
            {vendor.vendor_contacts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No contacts yet.</p>
            ) : (
              <ul className="divide-y border-y text-sm">
                {vendor.vendor_contacts.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="font-medium">{c.name} {c.is_primary && <span className="text-xs font-normal text-muted-foreground">· primary</span>}</p>
                      <p className="break-words text-muted-foreground">{[c.job_title, c.email, c.phone].filter(Boolean).join(" · ")}</p>
                    </div>
                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-1">
                        <EditDialog title={`Edit ${c.name}`} action={updateContact.bind(null, vendor.id, c.id)}>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Name" name="name" id={`contact-name-${c.id}`} defaultValue={c.name} required />
                            <Field label="Job title" name="job_title" id={`contact-title-${c.id}`} defaultValue={c.job_title ?? ""} />
                            <Field label="Email" name="email" id={`contact-email-${c.id}`} type="email" defaultValue={c.email ?? ""} />
                            <Field label="Phone" name="phone" id={`contact-phone-${c.id}`} defaultValue={c.phone ?? ""} />
                            <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox name="is_primary" defaultChecked={c.is_primary} /> Primary contact</label>
                          </div>
                        </EditDialog>
                        <form action={removeContact.bind(null, vendor.id, c.id)}>
                          <Button type="submit" variant="ghost" size="sm">Remove</Button>
                        </form>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          {banks && (
            <Section
              title="Bank accounts"
              count={banks.length}
              aside={canEdit && (
                <EditDialog title="Add a bank account" label="Add bank account" submitLabel="Add bank account" icon={<ACTION_ICONS.create />} action={addBankAccount.bind(null, vendor.id)} resetOnSuccess>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Bank name" name="bank_name" required className="sm:col-span-2" />
                    <Field label="Account name" name="account_name" required />
                    <Field label="Account number" name="account_number" required />
                    <Field label="SWIFT" name="swift_code" maxLength={11} inputClassName="uppercase" />
                    <SelectField label="Currency" name="currency_code" options={(currencies ?? []).map((c) => ({ value: c.code, label: c.code }))} placeholder="Choose" required />
                    <Field label="Bank address" name="bank_address" className="sm:col-span-2" />
                  </div>
                </EditDialog>
              )}
            >
              <p className="text-xs text-muted-foreground">Visible to Procurement, Management and Admin only. Every change is in the history.</p>
              {banks.length === 0 ? (
                <p className="text-sm text-muted-foreground">None recorded.</p>
              ) : (
                <ul className="divide-y border-y text-sm">
                  {banks.map((b) => (
                    <li key={b.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="font-medium">{b.bank_name} · {b.currency_code}</p>
                        <p className="break-words text-muted-foreground">{b.account_name} · <Code>{b.account_number}</Code>{b.swift_code && <> · SWIFT <Code>{b.swift_code}</Code></>}</p>
                        {b.bank_address && <p className="break-words text-muted-foreground">{b.bank_address}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <ActiveBadge active={b.is_active} />
                        {canEdit && (
                          <EditDialog title={`Edit ${b.bank_name} · ${b.currency_code}`} action={updateBankAccount.bind(null, vendor.id, b.id)}>
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="Bank name" name="bank_name" id={`bank-name-${b.id}`} defaultValue={b.bank_name} required className="sm:col-span-2" />
                              <Field label="Account name" name="account_name" id={`bank-account-name-${b.id}`} defaultValue={b.account_name} required />
                              <Field label="Account number" name="account_number" id={`bank-number-${b.id}`} defaultValue={b.account_number} required />
                              <Field label="SWIFT" name="swift_code" id={`bank-swift-${b.id}`} defaultValue={b.swift_code ?? ""} maxLength={11} inputClassName="uppercase" />
                              <SelectField label="Currency" name="currency_code" id={`bank-currency-${b.id}`} defaultValue={b.currency_code} options={(currencies ?? []).map((c) => ({ value: c.code, label: c.code }))} required />
                              <Field label="Bank address" name="bank_address" id={`bank-address-${b.id}`} defaultValue={b.bank_address ?? ""} className="sm:col-span-2" />
                            </div>
                          </EditDialog>
                        )}
                        {canEdit && (
                          <form action={setBankAccountActive.bind(null, vendor.id, b.id, !b.is_active)}>
                            <Button type="submit" variant="ghost" size="sm">{b.is_active ? "Deactivate" : "Activate"}</Button>
                          </form>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
          <AuditHistory tables={["vendors", "vendor_bank_accounts", "vendor_contacts", "vendor_categories"]} recordId={vendor.id} />
        </div>
      </div>
    </>
  );
}

function LocationRow({
  type,
  name,
  country,
  address,
  phone,
  note,
  remove,
}: {
  type: string;
  name: string;
  country: string | null;
  address: string | null;
  phone: string | null;
  note?: string;
  remove?: ReactNode;
}) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{type}</Badge>
          <span className="font-medium">{name}</span>
          {country && <span className="text-muted-foreground"><Country code={country} /></span>}
          {note && <span className="text-xs text-muted-foreground">{note}</span>}
        </p>
        {(address || phone) && <p className="mt-1 whitespace-pre-line text-muted-foreground">{[address, phone].filter(Boolean).join("\n")}</p>}
      </div>
      {remove}
    </li>
  );
}
