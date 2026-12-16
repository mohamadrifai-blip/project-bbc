-- Milestone 7: licenses, renewals and stored credentials; spend views; daily due notifications.
-- Rules: docs/DATABASE_SCHEMA.md §3.11, §4, §5; D-23, D-24, D-25, D-44, D-47; RLS matrix rows 20–22, 26–27.
-- Q-6 and Q-8 follow their recommendations until answered: per-currency totals with an IDR figure from recorded
-- rates; Procurement and Admin may reveal credentials.

create extension if not exists supabase_vault with schema vault;
create extension if not exists pg_cron with schema pg_catalog;

-- ---------------------------------------------------------------------------
-- Licenses (matrix row 20): Procurement writes; Admin, R&D, Developer, Project and Approver read.
-- ---------------------------------------------------------------------------
create function app.can_read_licenses() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and app.has_any_role(array['admin', 'procurement', 'rnd', 'developer', 'project', 'approver'])
$$;

create table public.licenses (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id),
  vendor_id uuid references public.vendors (id),
  purchase_order_item_id uuid references public.purchase_order_items (id),
  license_reference text,
  license_type text not null check (license_type in ('subscription', 'perpetual', 'maintenance')),
  quantity_seats int check (quantity_seats is null or quantity_seats > 0),
  start_date date,
  expiry_date date,
  renewal_terms text,
  renewal_period_months smallint check (renewal_period_months is null or renewal_period_months > 0),
  owner_id uuid references public.profiles (id),
  project_id uuid references public.projects (id),
  client_reference text,
  status text not null default 'active' check (status in ('pending_activation', 'active', 'cancelled')),
  credential_reference text,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  -- A perpetual license has no expiry; every other type has one.
  check ((license_type = 'perpetual') = (expiry_date is null)),
  check (expiry_date is null or start_date is null or expiry_date > start_date),
  check (purchase_order_item_id is null or vendor_id is null)
);
create index licenses_expiry_idx on public.licenses (expiry_date) where status <> 'cancelled' and expiry_date is not null;
create index licenses_project_idx on public.licenses (project_id) where project_id is not null;

-- The product must be a license product. After creation the expiry changes only through renew_license().
create function app.guard_license() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.products where id = new.product_id and tracking_type = 'license') then
    raise exception 'Choose a license product' using errcode = 'check_violation';
  end if;
  if new.purchase_order_item_id is not null and not exists (
    select 1 from public.purchase_order_items where id = new.purchase_order_item_id and tracking_type = 'license') then
    raise exception 'Link a license line of a purchase order' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and coalesce(current_setting('app.license_workflow', true), '') <> 'on' then
    if new.expiry_date is distinct from old.expiry_date and old.expiry_date is not null then
      raise exception 'Renew the license to change its expiry' using errcode = 'check_violation';
    end if;
    if new.license_type <> old.license_type and (old.license_type = 'perpetual') <> (new.license_type = 'perpetual') then
      raise exception 'A license cannot change between perpetual and term' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger licenses_guard before insert or update on public.licenses
  for each row execute function app.guard_license();

-- Matrix row 21: renewals carry cost, so only commercial roles read them. Inserted only by renew_license().
create table public.license_renewals (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses (id),
  renewal_date date not null,
  previous_expiry_date date not null,
  new_expiry_date date not null,
  purchase_order_id uuid references public.purchase_orders (id),
  renewal_cost numeric(18, 2) check (renewal_cost is null or renewal_cost >= 0),
  currency_code char(3) references public.currencies (code),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  check (new_expiry_date > previous_expiry_date),
  check ((renewal_cost is null) = (currency_code is null))
);
create index license_renewals_license_idx on public.license_renewals (license_id, renewal_date desc);

create function app.guard_license_renewal() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Renewals are never changed or deleted' using errcode = 'check_violation';
end $$;
create trigger license_renewals_immutable before update or delete on public.license_renewals
  for each row execute function app.guard_license_renewal();

-- Renewal and new expiry together, or neither (D-24: a paid renewal links its PO).
create function public.renew_license(
  p_license_id uuid, p_new_expiry_date date, p_renewal_date date, p_purchase_order_id uuid, p_renewal_cost numeric,
  p_currency_code char(3), p_notes text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.licenses;
  v_id uuid;
begin
  perform app.require_role(array['procurement']);
  select * into l from public.licenses where id = p_license_id for update;
  if l.id is null or l.status = 'cancelled' then
    raise exception 'Only an open license can be renewed' using errcode = 'check_violation';
  end if;
  if l.license_type = 'perpetual' then
    raise exception 'A perpetual license does not expire' using errcode = 'check_violation';
  end if;
  if p_new_expiry_date is null or p_new_expiry_date <= l.expiry_date then
    raise exception 'The new expiry must be after the current expiry (%)', to_char(l.expiry_date, 'DD Mon YYYY')
      using errcode = 'check_violation';
  end if;
  if p_purchase_order_id is not null and not exists (
    select 1 from public.purchase_orders where id = p_purchase_order_id and status in ('issued', 'closed')) then
    raise exception 'Link an issued purchase order' using errcode = 'check_violation';
  end if;
  insert into public.license_renewals (license_id, renewal_date, previous_expiry_date, new_expiry_date, purchase_order_id,
                                       renewal_cost, currency_code, notes)
  values (l.id, coalesce(p_renewal_date, (now() at time zone 'Asia/Jakarta')::date), l.expiry_date, p_new_expiry_date,
          p_purchase_order_id, p_renewal_cost, p_currency_code, nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_id;
  perform set_config('app.license_workflow', 'on', true);
  update public.licenses set expiry_date = p_new_expiry_date, status = 'active' where id = l.id;
  perform set_config('app.license_workflow', '', true);
  return v_id;
end $$;

-- Expiry state is derived (BR-54), on the Asia/Jakarta calendar.
create view public.license_overview with (security_invoker = true) as
select
  l.id as license_id,
  l.status,
  l.license_type,
  l.expiry_date,
  case when l.expiry_date is not null then l.expiry_date - (now() at time zone 'Asia/Jakarta')::date end as days_to_expiry,
  case
    when l.status = 'cancelled' then 'cancelled'
    when l.license_type = 'perpetual' then 'perpetual'
    when l.expiry_date < (now() at time zone 'Asia/Jakarta')::date then 'expired'
    when l.expiry_date - (now() at time zone 'Asia/Jakarta')::date <= 30 then 'expiring_30'
    when l.expiry_date - (now() at time zone 'Asia/Jakarta')::date <= 60 then 'expiring_60'
    when l.expiry_date - (now() at time zone 'Asia/Jakarta')::date <= 90 then 'expiring_90'
    else 'active'
  end as expiry_state
from public.licenses l;

-- ---------------------------------------------------------------------------
-- Credentials (D-23, matrix row 22): the secret lives in Supabase Vault, never in a table a user can read.
-- ---------------------------------------------------------------------------
create table public.license_credentials (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses (id),
  label text not null check (length(trim(label)) > 0),
  username text,
  vault_secret_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid
);
create index license_credentials_license_idx on public.license_credentials (license_id);

alter table public.audit_logs drop constraint audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (action in ('insert', 'update', 'delete', 'reveal'));

-- Create (p_id null) or replace a credential. An empty secret on replace keeps the stored one.
create function public.save_license_credential(p_id uuid, p_license_id uuid, p_label text, p_username text, p_secret text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c public.license_credentials;
  v_id uuid;
begin
  perform app.require_role(array['procurement']);
  if length(trim(coalesce(p_label, ''))) = 0 then
    raise exception 'Give the credential a label' using errcode = 'check_violation';
  end if;
  if p_id is null then
    if not exists (select 1 from public.licenses where id = p_license_id) then
      raise exception 'The license does not exist' using errcode = 'check_violation';
    end if;
    if length(coalesce(p_secret, '')) = 0 then
      raise exception 'Enter the secret' using errcode = 'check_violation';
    end if;
    insert into public.license_credentials (license_id, label, username, vault_secret_id)
    values (p_license_id, trim(p_label), nullif(trim(coalesce(p_username, '')), ''),
            vault.create_secret(p_secret, 'license-credential-' || gen_random_uuid()::text))
    returning id into v_id;
    return v_id;
  end if;
  select * into c from public.license_credentials where id = p_id for update;
  if c.id is null then
    raise exception 'The credential does not exist' using errcode = 'check_violation';
  end if;
  if length(coalesce(p_secret, '')) > 0 then
    perform vault.update_secret(c.vault_secret_id, p_secret);
  end if;
  update public.license_credentials set label = trim(p_label), username = nullif(trim(coalesce(p_username, '')), '') where id = c.id;
  return c.id;
end $$;

-- Every reveal is written to the audit log (without the secret).
create function public.reveal_license_credential(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  c public.license_credentials;
  v_secret text;
begin
  perform app.require_role(array['procurement', 'admin']);
  select * into c from public.license_credentials where id = p_id;
  if c.id is null then
    raise exception 'The credential does not exist' using errcode = 'check_violation';
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where id = c.vault_secret_id;
  insert into public.audit_logs (actor_user_id, table_name, record_id, action, after_data)
  values (auth.uid(), 'license_credentials', c.license_id::text, 'reveal', jsonb_build_object('credential_id', c.id, 'label', c.label));
  return v_secret;
end $$;

-- ---------------------------------------------------------------------------
-- Documents on licenses (certificate, terms)
-- ---------------------------------------------------------------------------
alter table public.documents add column license_id uuid references public.licenses (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id, license_id) = 1);
create index documents_license_idx on public.documents (license_id) where license_id is not null;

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
                                shipment_id, goods_receipt_id, asset_id, license_id)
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
          case when p_parent_type = 'license' then p_parent_id end);
  return query select v_id, v_path;
end $$;

-- ---------------------------------------------------------------------------
-- Spend facts (D-47): one row per record, in its own currency. amount_base is the IDR figure: the amount itself
-- for IDR, else the recorded rate (PO commitment rate for committed and invoiced, the payment's actual rate for
-- paid), else null (counted as "unconverted"). Never summed across currencies (D-44, Q-6).
-- ---------------------------------------------------------------------------
create view public.spend_committed with (security_invoker = true) as
select
  po.id as purchase_order_id,
  po.po_number,
  po.po_date as spend_date,
  po.status,
  po.company_id,
  po.vendor_id,
  r.project_id,
  po.currency_code,
  t.total as amount,
  case when po.currency_code = 'IDR' then t.total else t.total_base end as amount_base
from public.purchase_orders po
join public.purchase_order_totals t on t.purchase_order_id = po.id
left join public.purchase_requests pr on pr.id = po.purchase_request_id
left join public.requirements r on r.id = pr.requirement_id
where po.status in ('issued', 'closed');

create view public.spend_invoiced with (security_invoker = true) as
select
  i.id as invoice_id,
  i.vendor_invoice_number,
  i.invoice_date as spend_date,
  i.company_id,
  i.vendor_id,
  i.purchase_order_id,
  i.shipment_id,
  r.project_id,
  i.currency_code,
  (i.total_amount - i.down_payment_deducted)::numeric(18, 2) as amount,
  case when i.currency_code = 'IDR' then (i.total_amount - i.down_payment_deducted)
       when po.exchange_rate_to_base is not null then round((i.total_amount - i.down_payment_deducted) * po.exchange_rate_to_base, 2)
  end::numeric(18, 2) as amount_base
from public.invoices i
left join public.purchase_orders po on po.id = i.purchase_order_id
left join public.purchase_requests pr on pr.id = po.purchase_request_id
left join public.requirements r on r.id = pr.requirement_id
where i.status = 'recorded';

create view public.spend_paid with (security_invoker = true) as
select
  p.id as payment_id,
  p.payment_date as spend_date,
  p.payer_company_id as company_id,
  i.vendor_id,
  i.id as invoice_id,
  i.vendor_invoice_number,
  i.purchase_order_id,
  i.shipment_id,
  r.project_id,
  p.currency_code,
  p.amount,
  case when p.currency_code = 'IDR' then p.amount
       when p.exchange_rate_to_base is not null then round(p.amount * p.exchange_rate_to_base, 2)
  end::numeric(18, 2) as amount_base
from public.payments p
join public.invoices i on i.id = p.invoice_id
left join public.purchase_orders po on po.id = i.purchase_order_id
left join public.purchase_requests pr on pr.id = po.purchase_request_id
left join public.requirements r on r.id = pr.requirement_id
where p.status = 'posted';

-- ---------------------------------------------------------------------------
-- Daily notifications (D-25): license thresholds 90/60/30 days to the owner and Procurement; invoices due
-- within 7 days and overdue to Procurement; overdue action items to the assignee. dedupe_key makes each
-- reminder happen once per record, date and threshold, however often the job runs.
-- ---------------------------------------------------------------------------
create function app.generate_due_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_before int := (select count(*) from public.notifications);
  l record;
  i record;
begin
  for l in
    select lc.id, lc.owner_id, lc.expiry_date, p.name as product_name, lc.license_reference,
           case when lc.expiry_date - v_today <= 30 then 30 when lc.expiry_date - v_today <= 60 then 60 else 90 end as threshold
    from public.licenses lc join public.products p on p.id = lc.product_id
    where lc.status <> 'cancelled' and lc.expiry_date between v_today and v_today + 90
  loop
    if l.owner_id is not null then
      perform app.notify(l.owner_id, 'license_expiring',
        l.product_name || coalesce(' (' || l.license_reference || ')', '') || ' expires within ' || l.threshold || ' days',
        '/licenses/' || l.id, 'license:' || l.id || ':' || l.expiry_date || ':' || l.threshold || ':' || l.owner_id);
    end if;
    insert into public.notifications (user_id, type, title, link_path, dedupe_key)
    select ur.user_id, 'license_expiring',
           l.product_name || coalesce(' (' || l.license_reference || ')', '') || ' expires within ' || l.threshold || ' days',
           '/licenses/' || l.id, 'license:' || l.id || ':' || l.expiry_date || ':' || l.threshold || ':' || ur.user_id
    from public.user_roles ur join public.profiles pf on pf.id = ur.user_id
    where ur.role_code = 'procurement' and pf.is_active
    on conflict (dedupe_key) do nothing;
  end loop;

  for i in
    select iv.id, iv.vendor_invoice_number, iv.due_date, v.name as vendor_name,
           case when iv.due_date < v_today then 'overdue' else 'due' end as kind
    from public.invoices iv
    join public.invoice_balances b on b.invoice_id = iv.id
    join public.vendors v on v.id = iv.vendor_id
    where iv.status = 'recorded' and b.outstanding_amount > 0 and iv.due_date <= v_today + 7
  loop
    insert into public.notifications (user_id, type, title, link_path, dedupe_key)
    select ur.user_id, 'invoice_' || i.kind,
           'Invoice ' || i.vendor_invoice_number || ' from ' || i.vendor_name
             || case when i.kind = 'overdue' then ' is overdue' else ' is due ' || to_char(i.due_date, 'DD Mon') end,
           '/invoices/' || i.id, 'invoice-' || i.kind || ':' || i.id || ':' || i.due_date || ':' || ur.user_id
    from public.user_roles ur join public.profiles pf on pf.id = ur.user_id
    where ur.role_code = 'procurement' and pf.is_active
    on conflict (dedupe_key) do nothing;
  end loop;

  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select a.assigned_to, 'action_item_overdue', 'Overdue: ' || a.title, '/action-items/' || a.id,
         'action-overdue:' || a.id || ':' || a.due_date
  from public.action_items a join public.profiles pf on pf.id = a.assigned_to
  where a.status in ('open', 'in_progress') and a.due_date < v_today and pf.is_active
  on conflict (dedupe_key) do nothing;

  return (select count(*) from public.notifications) - v_before;
end $$;

-- 00:00 UTC = 07:00 in Asia/Jakarta.
select cron.schedule('due-notifications', '0 0 * * *', 'select app.generate_due_notifications()');

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.licenses for each row execute function app.set_updated();
create trigger set_updated before update on public.license_credentials for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.licenses for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.license_renewals for each row execute function app.audit_row_change('license_id');
create trigger audit after insert or update or delete on public.license_credentials for each row execute function app.audit_row_change('license_id');

alter table public.licenses enable row level security;
alter table public.license_renewals enable row level security;
alter table public.license_credentials enable row level security;

revoke all on public.licenses, public.license_renewals, public.license_credentials, public.license_overview,
  public.spend_committed, public.spend_invoiced, public.spend_paid from anon, authenticated;
grant select on public.licenses, public.license_renewals, public.license_overview,
  public.spend_committed, public.spend_invoiced, public.spend_paid to authenticated;
-- The Vault id is not secret, but nobody needs it: credentials are listed without it.
grant select (id, license_id, label, username, created_at, created_by, updated_at, updated_by) on public.license_credentials to authenticated;

grant insert (id, product_id, vendor_id, purchase_order_item_id, license_reference, license_type, quantity_seats, start_date, expiry_date,
              renewal_terms, renewal_period_months, owner_id, project_id, client_reference, status, credential_reference, notes),
      update (vendor_id, purchase_order_item_id, license_reference, license_type, quantity_seats, start_date, expiry_date, renewal_terms,
              renewal_period_months, owner_id, project_id, client_reference, status, credential_reference, notes)
on public.licenses to authenticated;
create policy license_read on public.licenses for select to authenticated using ((select app.can_read_licenses()));
create policy procurement_insert on public.licenses for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.licenses for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));

create policy commercial_read on public.license_renewals for select to authenticated using ((select app.can_read_commercial()));
create policy credential_read on public.license_credentials for select to authenticated
  using ((select app.has_any_role(array['procurement', 'admin'])));

grant execute on function app.can_read_licenses() to authenticated;
grant execute on function
  public.renew_license(uuid, date, date, uuid, numeric, char, text),
  public.save_license_credential(uuid, uuid, text, text, text),
  public.reveal_license_credential(uuid)
to authenticated;
revoke execute on function app.guard_license(), app.guard_license_renewal(), app.generate_due_notifications()
from public, anon, authenticated;
