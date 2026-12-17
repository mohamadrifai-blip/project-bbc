-- NDA register for the internal Legal team: incoming NDAs (the other party's paper, received by us) and outgoing
-- NDAs (our paper, sent by us), each between one of our companies and an outside party or person.
-- Legal maintains the register and its files; Procurement, Approver and Admin read it.

insert into public.roles (code, name, description, sort_order)
values ('legal', 'Legal', 'NDA register: incoming and outgoing NDAs, signed copies and expiry.', 9);

create function app.can_read_ndas() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and app.has_any_role(array['legal', 'procurement', 'approver', 'admin'])
$$;

create table public.ndas (
  id uuid primary key default gen_random_uuid(),
  nda_number text not null unique default '',  -- set by app.set_nda_number()
  direction text not null check (direction in ('incoming', 'outgoing')),
  nda_type text not null check (nda_type in ('mutual', 'one_way')),
  company_id uuid not null references public.companies (id),
  counterparty_name text not null check (length(trim(counterparty_name)) > 0),
  vendor_id uuid references public.vendors (id),
  counterparty_contact text,
  purpose text not null check (length(trim(purpose)) > 0),
  project_id uuid references public.projects (id),
  requested_by uuid references public.profiles (id),
  owner_id uuid references public.profiles (id),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'awaiting_signature', 'signed', 'terminated', 'cancelled')),
  signed_date date,
  effective_date date,
  expiry_date date,
  confidentiality_months smallint check (confidentiality_months is null or confidentiality_months > 0),
  governing_law text,
  our_signatory text,
  counterparty_signatory text,
  termination_date date,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  -- A signed (or later terminated) NDA has its signing and effective dates.
  constraint ndas_signed_dates check (status not in ('signed', 'terminated') or (signed_date is not null and effective_date is not null)),
  constraint ndas_termination_date check ((status = 'terminated') = (termination_date is not null)),
  constraint ndas_expiry_after_effective check (expiry_date is null or effective_date is null or expiry_date > effective_date),
  constraint ndas_termination_after_effective check (termination_date is null or termination_date >= effective_date)
);
create index ndas_expiry_idx on public.ndas (expiry_date) where status = 'signed' and expiry_date is not null;
create index ndas_vendor_idx on public.ndas (vendor_id) where vendor_id is not null;

create function app.set_nda_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.nda_number := app.next_document_number('NDA');
  return new;
end $$;
create trigger ndas_number before insert on public.ndas for each row execute function app.set_nda_number();

-- ---------------------------------------------------------------------------
-- Files: the 'legal' access class, read by the register's readers and uploaded only by Legal.
-- ---------------------------------------------------------------------------
alter table public.document_types drop constraint document_types_default_access_class_check;
alter table public.document_types add constraint document_types_default_access_class_check
  check (default_access_class in ('general', 'technical', 'commercial', 'financial', 'logistics', 'legal'));
alter table public.documents drop constraint documents_access_class_check;
alter table public.documents add constraint documents_access_class_check
  check (access_class in ('general', 'technical', 'commercial', 'financial', 'logistics', 'legal'));

insert into public.document_types (code, name, default_access_class) values
  ('nda_draft', 'NDA draft', 'legal'),
  ('nda_signed', 'Signed NDA', 'legal');

create or replace function app.can_read_access_class(access_class text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case access_class
    when 'general'    then app.is_active_user()
    when 'technical'  then app.is_active_user()
    when 'commercial' then app.can_read_commercial()
    when 'financial'  then app.can_read_commercial()
    when 'logistics'  then app.has_any_role(array['procurement', 'shipping', 'warehouse', 'project', 'approver'])
    when 'legal'      then app.can_read_ndas()
    else false
  end
$$;

create or replace function app.can_upload_access_class(access_class text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case access_class
    when 'general'    then app.is_active_user()
    when 'technical'  then app.has_any_role(array['procurement', 'rnd', 'developer'])
    when 'commercial' then app.has_role('procurement')
    when 'financial'  then app.has_role('procurement')
    when 'logistics'  then app.has_any_role(array['procurement', 'shipping', 'warehouse'])
    when 'legal'      then app.has_role('legal')
    else false
  end
$$;

-- Legal withdraws legal files; Procurement keeps withdrawing everything else it can read.
create or replace function public.withdraw_document(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  if d.id is null or d.status <> 'active' or not app.can_read_document(d) then
    raise exception 'Document not found' using errcode = 'no_data_found';
  end if;
  if not ((app.has_role('procurement') and d.access_class <> 'legal')
          or (app.has_role('legal') and d.access_class = 'legal')
          or (d.created_by = auth.uid() and d.access_class in ('general', 'technical', 'logistics'))) then
    raise exception 'Only the uploader, Procurement or Legal can withdraw this document' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.documents
  set status = 'withdrawn', withdrawn_at = now(), withdrawn_by = auth.uid(), withdraw_reason = trim(p_reason)
  where id = p_id;
end $$;

alter table public.documents add column nda_id uuid references public.ndas (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id) = 1);
create index documents_nda_idx on public.documents (nda_id) where nda_id is not null;

create or replace function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
    and (d.quotation_id is null
         or app.can_read_commercial()
         or (d.access_class = 'technical' and app.has_any_role(array['rnd', 'developer'])))
    and (d.activity_id is null
         or app.can_read_commercial()
         or exists (select 1 from public.activities a where a.id = d.activity_id and a.visibility = 'internal'))
    and (d.purchase_request_id is null or app.can_read_commercial())
    and (d.purchase_order_id is null or app.can_read_commercial())
    and (d.invoice_id is null or app.can_read_commercial())
    and (d.payment_id is null or app.can_read_commercial())
    and (d.shipment_id is null or app.can_read_logistics())
    and (d.goods_receipt_id is null or app.can_read_logistics())
    and (d.license_id is null or app.can_read_licenses())
    and (d.nda_id is null or app.can_read_ndas())
$$;

create or replace function app.can_attach_to(p_parent_type text, p_parent_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_parent_type
    when 'vendor' then app.has_role('procurement') and exists (select 1 from public.vendors where id = p_parent_id)
    when 'project' then app.has_role('procurement') or app.is_project_lead_or_member(p_parent_id)
    when 'requirement' then exists (
      select 1 from public.requirements r
      where r.id = p_parent_id and app.is_active_user()
        and (app.has_role('procurement') or r.requested_by = auth.uid())
        and r.status not in ('cancelled', 'rejected'))
    when 'quotation' then app.has_role('procurement') and exists (select 1 from public.quotations where id = p_parent_id)
    when 'activity' then exists (
      select 1 from public.activities a
      where a.id = p_parent_id and a.created_by = auth.uid() and app.is_active_user())
    when 'purchase_request' then app.has_role('procurement') and exists (select 1 from public.purchase_requests where id = p_parent_id)
    when 'purchase_order' then app.has_role('procurement') and exists (select 1 from public.purchase_orders where id = p_parent_id)
    when 'invoice' then app.has_role('procurement') and exists (select 1 from public.invoices where id = p_parent_id)
    when 'payment' then app.has_role('procurement') and exists (select 1 from public.payments where id = p_parent_id)
    when 'shipment' then app.has_any_role(array['procurement', 'shipping', 'warehouse']) and exists (select 1 from public.shipments where id = p_parent_id)
    when 'goods_receipt' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.goods_receipts where id = p_parent_id)
    when 'asset' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.assets where id = p_parent_id)
    when 'license' then app.has_role('procurement') and exists (select 1 from public.licenses where id = p_parent_id)
    when 'product' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.products where id = p_parent_id)
    when 'nda' then app.has_role('legal') and exists (select 1 from public.ndas where id = p_parent_id)
    else false
  end
$$;

create or replace function public.create_document_upload(
  p_parent_type text, p_parent_id uuid,
  p_document_type text, p_file_name text, p_mime_type text, p_file_size bigint
) returns table (document_id uuid, storage_path text)
language plpgsql security definer set search_path = '' as $$
declare
  v_class text;
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  select dt.default_access_class into v_class from public.document_types dt where dt.code = p_document_type;
  if v_class is null then
    raise exception 'Unknown document type %', p_document_type using errcode = 'foreign_key_violation';
  end if;
  if not app.can_upload_access_class(v_class) then
    raise exception 'You cannot upload % documents', v_class using errcode = 'insufficient_privilege';
  end if;
  if not app.can_attach_to(p_parent_type, p_parent_id) then
    raise exception 'You cannot attach files to this record' using errcode = 'insufficient_privilege';
  end if;
  v_path := v_id::text || '/' || left(regexp_replace(p_file_name, '[^A-Za-z0-9._-]+', '_', 'g'), 120);
  insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end,
          case when p_parent_type = 'shipment' then p_parent_id end,
          case when p_parent_type = 'goods_receipt' then p_parent_id end,
          case when p_parent_type = 'asset' then p_parent_id end,
          case when p_parent_type = 'license' then p_parent_id end,
          case when p_parent_type = 'product' then p_parent_id end,
          case when p_parent_type = 'nda' then p_parent_id end);
  return query select v_id, v_path;
end $$;

create or replace function public.create_document_link(
  p_parent_type text, p_parent_id uuid, p_access_class text, p_title text, p_url text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
begin
  if not coalesce(app.can_upload_access_class(p_access_class), false) then
    raise exception 'You cannot add % links', p_access_class using errcode = 'insufficient_privilege';
  end if;
  if not coalesce(app.can_attach_to(p_parent_type, p_parent_id), false) then
    raise exception 'You cannot attach links to this record' using errcode = 'insufficient_privilege';
  end if;
  if p_url is null then
    raise exception 'Enter a link' using errcode = 'check_violation';
  end if;
  insert into public.documents (id, document_type, access_class, file_name, url, status,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id)
  values (v_id, 'link', p_access_class, p_title, p_url, 'active',
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end,
          case when p_parent_type = 'shipment' then p_parent_id end,
          case when p_parent_type = 'goods_receipt' then p_parent_id end,
          case when p_parent_type = 'asset' then p_parent_id end,
          case when p_parent_type = 'license' then p_parent_id end,
          case when p_parent_type = 'product' then p_parent_id end,
          case when p_parent_type = 'nda' then p_parent_id end);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Daily reminders: a signed NDA expiring within 90, 60 and 30 days, to its owner and to Legal, once per threshold.
-- ---------------------------------------------------------------------------
create function app.generate_nda_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_before int := (select count(*) from public.notifications);
  n record;
begin
  for n in
    select x.id, x.nda_number, x.counterparty_name, x.expiry_date, x.owner_id,
           case when x.expiry_date - v_today <= 30 then 30 when x.expiry_date - v_today <= 60 then 60 else 90 end as threshold
    from public.ndas x
    where x.status = 'signed' and x.expiry_date between v_today and v_today + 90
  loop
    insert into public.notifications (user_id, type, title, link_path, dedupe_key)
    select u.user_id, 'nda_expiring',
           n.nda_number || ' with ' || n.counterparty_name || ' expires within ' || n.threshold || ' days',
           '/ndas/' || n.id, 'nda:' || n.id || ':' || n.expiry_date || ':' || n.threshold || ':' || u.user_id
    from (
      select ur.user_id from public.user_roles ur where ur.role_code = 'legal'
      union
      select n.owner_id where n.owner_id is not null
    ) u
    join public.profiles pf on pf.id = u.user_id
    where pf.is_active
    on conflict (dedupe_key) do nothing;
  end loop;
  return (select count(*) from public.notifications) - v_before;
end $$;

-- 00:00 UTC = 07:00 in Asia/Jakarta, as the other daily reminders.
select cron.schedule('nda-notifications', '0 0 * * *', 'select app.generate_nda_notifications()');

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.ndas for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.ndas for each row execute function app.audit_row_change();

alter table public.ndas enable row level security;
revoke all on public.ndas from anon, authenticated;
grant select on public.ndas to authenticated;
grant insert (id, direction, nda_type, company_id, counterparty_name, vendor_id, counterparty_contact, purpose, project_id,
              requested_by, owner_id, status, signed_date, effective_date, expiry_date, confidentiality_months, governing_law,
              our_signatory, counterparty_signatory, termination_date, notes),
      update (direction, nda_type, company_id, counterparty_name, vendor_id, counterparty_contact, purpose, project_id,
              requested_by, owner_id, status, signed_date, effective_date, expiry_date, confidentiality_months, governing_law,
              our_signatory, counterparty_signatory, termination_date, notes)
on public.ndas to authenticated;

create policy nda_read on public.ndas for select to authenticated using ((select app.can_read_ndas()));
create policy legal_insert on public.ndas for insert to authenticated with check ((select app.has_role('legal')));
create policy legal_update on public.ndas for update to authenticated
  using ((select app.has_role('legal'))) with check ((select app.has_role('legal')));

grant execute on function app.can_read_ndas() to authenticated;
revoke execute on function app.set_nda_number(), app.generate_nda_notifications() from public, anon, authenticated;
