-- Milestone 5: purchase orders after issue, invoices and payments.
-- Rules: docs/DATABASE_SCHEMA.md §3.7–3.8, §4 and §5; D-10, D-11, D-13, D-14, D-15, D-41, D-47; RLS matrix rows 13–15.
-- purchase_orders and purchase_order_items were created in M4 (record_signed_po issues the PO).

-- ---------------------------------------------------------------------------
-- Purchase orders: details Procurement may fill in after issue; status only through functions
-- ---------------------------------------------------------------------------
alter table public.purchase_orders
  add constraint purchase_orders_rate_positive check (exchange_rate_to_base is null or exchange_rate_to_base > 0);

create view public.purchase_order_totals with (security_invoker = true) as
select
  po.id as purchase_order_id,
  po.currency_code,
  coalesce(sum(i.line_total), 0)::numeric(18, 2) as subtotal,
  (coalesce(sum(i.line_total), 0) - po.discount_amount + po.tax_amount + po.shipping_amount + po.other_costs)::numeric(18, 2) as total,
  case when po.exchange_rate_to_base is not null then
    round((coalesce(sum(i.line_total), 0) - po.discount_amount + po.tax_amount + po.shipping_amount + po.other_costs)
          * po.exchange_rate_to_base, 2) end as total_base,
  count(i.id)::int as line_count
from public.purchase_orders po
left join public.purchase_order_items i on i.purchase_order_id = po.id
group by po.id;

-- Close (short-close) or cancel with a reason (D-41). Receipts arrive in M6; cancel will also check them then.
create function public.close_purchase_order(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  po public.purchase_orders;
begin
  perform app.require_role(array['procurement']);
  select * into po from public.purchase_orders where id = p_id for update;
  if po.status is distinct from 'issued' then
    raise exception 'Only an issued purchase order can be closed' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.purchase_orders set status = 'closed', status_reason = trim(p_reason) where id = p_id;
end $$;

create function public.cancel_purchase_order(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  po public.purchase_orders;
begin
  perform app.require_role(array['procurement']);
  select * into po from public.purchase_orders where id = p_id for update;
  if po.status not in ('draft', 'issued') then
    raise exception 'Only a draft or issued purchase order can be cancelled' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.invoices where purchase_order_id = p_id and status = 'recorded') then
    raise exception 'Cancel its invoices first; a purchase order with invoices cannot be cancelled (D-41)' using errcode = 'check_violation';
  end if;
  update public.purchase_orders set status = 'cancelled', status_reason = trim(p_reason) where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Invoices (vendor invoices on a PO; forwarder invoices on shipments arrive in M6, D-40)
-- ---------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null,
  company_id uuid not null references public.companies (id),
  vendor_id uuid not null references public.vendors (id),
  currency_code char(3) not null references public.currencies (code),
  vendor_invoice_number text not null check (length(trim(vendor_invoice_number)) > 0),
  invoice_type text not null default 'standard' check (invoice_type in ('standard', 'down_payment')),
  invoice_date date not null,
  due_date date,
  subtotal numeric(18, 2) not null check (subtotal >= 0),
  tax_amount numeric(18, 2) not null default 0 check (tax_amount >= 0),
  other_charges numeric(18, 2) not null default 0 check (other_charges >= 0),
  total_amount numeric(18, 2) not null,
  withholding_tax_amount numeric(18, 2) not null default 0 check (withholding_tax_amount >= 0),
  down_payment_deducted numeric(18, 2) not null default 0 check (down_payment_deducted >= 0),
  payable_amount numeric(18, 2) generated always as (total_amount - withholding_tax_amount - down_payment_deducted) stored,
  status text not null default 'recorded' check (status in ('recorded', 'cancelled')),
  status_reason text,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, currency_code),
  foreign key (purchase_order_id, vendor_id, currency_code, company_id)
    references public.purchase_orders (id, vendor_id, currency_code, company_id),
  check (total_amount = subtotal + tax_amount + other_charges),
  check (total_amount - withholding_tax_amount - down_payment_deducted >= 0),
  check (invoice_type = 'standard' or down_payment_deducted = 0),
  check (due_date is null or due_date >= invoice_date),
  check (status <> 'cancelled' or length(trim(coalesce(status_reason, ''))) > 0)
);
-- BR-29: one live invoice per vendor number. A cancelled invoice frees its number for the corrected record.
create unique index invoices_vendor_number_key on public.invoices (vendor_id, lower(vendor_invoice_number)) where status <> 'cancelled';
create index invoices_po_idx on public.invoices (purchase_order_id);
create index invoices_due_idx on public.invoices (due_date) where status = 'recorded';

-- ---------------------------------------------------------------------------
-- Payments: inserted and voided only through functions; never edited (D-13, D-15)
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null,
  currency_code char(3) not null,
  payment_date date not null,
  amount numeric(18, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('bank_transfer', 'cash', 'card', 'other')),
  payer_company_id uuid not null references public.companies (id),
  payment_reference text,
  remittance_info text,
  charge_bearer text check (charge_bearer in ('OUR', 'SHA', 'BEN')),
  exchange_rate_to_base numeric(18, 6) check (exchange_rate_to_base is null or exchange_rate_to_base > 0),
  exchange_rate_date date,
  notes text,
  status text not null default 'posted' check (status in ('posted', 'voided')),
  voided_at timestamptz,
  voided_by uuid references public.profiles (id),
  void_reason text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  foreign key (invoice_id, currency_code) references public.invoices (id, currency_code),
  check ((exchange_rate_to_base is null) = (exchange_rate_date is null)),
  check ((status = 'posted' and voided_at is null and voided_by is null and void_reason is null)
      or (status = 'voided' and voided_at is not null and voided_by is not null and length(trim(coalesce(void_reason, ''))) > 0))
);
create index payments_invoice_idx on public.payments (invoice_id);
create index payments_date_idx on public.payments (payment_date desc);

-- Invoices change only by cancellation; payments only by voiding. Neither is ever deleted.
create function app.guard_invoice() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or old.status = 'cancelled' then
    raise exception 'Invoices cannot be deleted or changed once cancelled' using errcode = 'check_violation';
  end if;
  -- payable_amount is generated (not yet computed in a BEFORE trigger) and follows the compared columns.
  if (to_jsonb(new) - array['status', 'status_reason', 'notes', 'updated_at', 'updated_by', 'payable_amount'])
     is distinct from (to_jsonb(old) - array['status', 'status_reason', 'notes', 'updated_at', 'updated_by', 'payable_amount']) then
    raise exception 'Invoice amounts cannot change; cancel it and record it again' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger invoices_immutable before update or delete on public.invoices
  for each row execute function app.guard_invoice();

create function app.guard_payment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or old.status = 'voided' then
    raise exception 'Payments cannot be deleted or changed once voided' using errcode = 'check_violation';
  end if;
  if (to_jsonb(new) - array['status', 'voided_at', 'voided_by', 'void_reason'])
     is distinct from (to_jsonb(old) - array['status', 'voided_at', 'voided_by', 'void_reason']) then
    raise exception 'Payments cannot change; void it and record it again' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger payments_immutable before update or delete on public.payments
  for each row execute function app.guard_payment();

-- ---------------------------------------------------------------------------
-- Balances (never summed across currencies: every row carries its own)
-- ---------------------------------------------------------------------------
create view public.invoice_balances with (security_invoker = true) as
select
  i.id as invoice_id,
  i.purchase_order_id,
  i.vendor_id,
  i.currency_code,
  i.status,
  i.payable_amount,
  coalesce(p.paid, 0)::numeric(18, 2) as paid_amount,
  case when i.status = 'cancelled' then 0 else i.payable_amount - coalesce(p.paid, 0) end::numeric(18, 2) as outstanding_amount,
  case
    when i.status = 'cancelled' then 'cancelled'
    when coalesce(p.paid, 0) = 0 and i.payable_amount > 0 then 'unpaid'
    when coalesce(p.paid, 0) < i.payable_amount then 'partially_paid'
    else 'paid'
  end as payment_state,
  (i.status = 'recorded' and i.due_date < (now() at time zone 'Asia/Jakarta')::date
   and i.payable_amount > coalesce(p.paid, 0)) as is_overdue
from public.invoices i
left join (select invoice_id, sum(amount) as paid from public.payments where status = 'posted' group by invoice_id) p
  on p.invoice_id = i.id;

create view public.po_financial_summary with (security_invoker = true) as
select
  t.purchase_order_id,
  t.currency_code,
  t.total,
  coalesce(sum(i.total_amount - i.down_payment_deducted) filter (where i.status = 'recorded'), 0)::numeric(18, 2) as invoiced_net,
  (t.total - coalesce(sum(i.total_amount - i.down_payment_deducted) filter (where i.status = 'recorded'), 0))::numeric(18, 2) as not_invoiced,
  coalesce(sum(b.paid_amount) filter (where i.status = 'recorded'), 0)::numeric(18, 2) as paid,
  coalesce(sum(b.outstanding_amount), 0)::numeric(18, 2) as outstanding,
  count(i.id) filter (where i.status = 'recorded')::int as invoice_count
from public.purchase_order_totals t
left join public.invoices i on i.purchase_order_id = t.purchase_order_id
left join public.invoice_balances b on b.invoice_id = i.id
group by t.purchase_order_id, t.currency_code, t.total;

-- ---------------------------------------------------------------------------
-- Invoice and payment functions. Each locks the header it checks against (D-13).
-- ---------------------------------------------------------------------------
create function public.record_invoice(
  p_purchase_order_id uuid, p_vendor_invoice_number text, p_invoice_type text, p_invoice_date date, p_due_date date,
  p_subtotal numeric, p_tax_amount numeric, p_other_charges numeric, p_total_amount numeric,
  p_withholding_tax_amount numeric, p_down_payment_deducted numeric, p_notes text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  po public.purchase_orders;
  v_po_total numeric;
  v_net numeric;
  v_dp_paid_in numeric;
  v_dp_deducted numeric;
  v_id uuid := gen_random_uuid();
begin
  perform app.require_role(array['procurement']);
  select * into po from public.purchase_orders where id = p_purchase_order_id for update;
  if po.status is null or po.status not in ('issued', 'closed') then
    raise exception 'Invoices can be recorded only on an issued or closed purchase order' using errcode = 'check_violation';
  end if;
  if coalesce(p_total_amount, -1) <> coalesce(p_subtotal, 0) + coalesce(p_tax_amount, 0) + coalesce(p_other_charges, 0) then
    raise exception 'The total must equal subtotal + tax + other charges' using errcode = 'check_violation';
  end if;
  if p_invoice_type = 'down_payment' and coalesce(p_down_payment_deducted, 0) <> 0 then
    raise exception 'A down-payment invoice cannot deduct a down payment' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.invoices where vendor_id = po.vendor_id and status <> 'cancelled'
             and lower(vendor_invoice_number) = lower(trim(p_vendor_invoice_number))) then
    raise exception 'Invoice % from this vendor is already recorded (BR-29)', trim(p_vendor_invoice_number) using errcode = 'unique_violation';
  end if;

  select total into v_po_total from public.purchase_order_totals where purchase_order_id = po.id;
  select coalesce(sum(total_amount - down_payment_deducted), 0),
         coalesce(sum(total_amount) filter (where invoice_type = 'down_payment'), 0),
         coalesce(sum(down_payment_deducted), 0)
    into v_net, v_dp_paid_in, v_dp_deducted
  from public.invoices where purchase_order_id = po.id and status = 'recorded';
  -- D-10: a final invoice can deduct only down payments invoiced on this PO and not yet deducted.
  if coalesce(p_down_payment_deducted, 0) > v_dp_paid_in - v_dp_deducted then
    raise exception 'Only % of down payment is left to deduct on this purchase order', to_char(v_dp_paid_in - v_dp_deducted, 'FM999,999,999,990.00')
      using errcode = 'check_violation';
  end if;
  -- D-13: net invoiced never exceeds the PO total.
  if v_net + p_total_amount - coalesce(p_down_payment_deducted, 0) > v_po_total then
    raise exception 'This invoice would take the invoiced amount over the PO total; % is left to invoice',
      to_char(v_po_total - v_net, 'FM999,999,999,990.00') using errcode = 'check_violation';
  end if;

  insert into public.invoices (id, purchase_order_id, company_id, vendor_id, currency_code, vendor_invoice_number, invoice_type,
    invoice_date, due_date, subtotal, tax_amount, other_charges, total_amount, withholding_tax_amount, down_payment_deducted, notes)
  values (v_id, po.id, po.company_id, po.vendor_id, po.currency_code, trim(p_vendor_invoice_number), coalesce(p_invoice_type, 'standard'),
    p_invoice_date, p_due_date, p_subtotal, coalesce(p_tax_amount, 0), coalesce(p_other_charges, 0), p_total_amount,
    coalesce(p_withholding_tax_amount, 0), coalesce(p_down_payment_deducted, 0), nullif(trim(coalesce(p_notes, '')), ''));
  return v_id;
end $$;

create function public.cancel_invoice(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invoices;
begin
  perform app.require_role(array['procurement']);
  select * into inv from public.invoices where id = p_id;
  -- Lock the PO first, as record_invoice does, then the invoice.
  perform 1 from public.purchase_orders where id = inv.purchase_order_id for update;
  select * into inv from public.invoices where id = p_id for update;
  if inv.status is distinct from 'recorded' then
    raise exception 'Only a recorded invoice can be cancelled' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.payments where invoice_id = p_id and status = 'posted') then
    raise exception 'Void its payments first; an invoice with payments cannot be cancelled' using errcode = 'check_violation';
  end if;
  if inv.invoice_type = 'down_payment' and (
       select coalesce(sum(down_payment_deducted), 0) from public.invoices
       where purchase_order_id = inv.purchase_order_id and status = 'recorded')
     > (select coalesce(sum(total_amount), 0) from public.invoices
        where purchase_order_id = inv.purchase_order_id and status = 'recorded' and invoice_type = 'down_payment' and id <> p_id) then
    raise exception 'A later invoice deducts this down payment; cancel that invoice first' using errcode = 'check_violation';
  end if;
  update public.invoices set status = 'cancelled', status_reason = trim(p_reason) where id = p_id;
end $$;

create function public.record_payment(
  p_invoice_id uuid, p_payment_date date, p_amount numeric, p_payment_method text, p_payer_company_id uuid,
  p_payment_reference text, p_remittance_info text, p_charge_bearer text,
  p_exchange_rate_to_base numeric, p_exchange_rate_date date, p_notes text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invoices;
  v_outstanding numeric;
  v_id uuid := gen_random_uuid();
begin
  perform app.require_role(array['procurement']);
  select * into inv from public.invoices where id = p_invoice_id for update;
  if inv.status is distinct from 'recorded' then
    raise exception 'Payments can be recorded only on a recorded invoice' using errcode = 'check_violation';
  end if;
  if p_payment_date is null or p_payment_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'The payment date cannot be in the future' using errcode = 'check_violation';
  end if;
  if p_payer_company_id is not null and not exists (select 1 from public.companies where id = p_payer_company_id and is_active) then
    raise exception 'Choose an active paying company' using errcode = 'check_violation';
  end if;
  select outstanding_amount into v_outstanding from public.invoice_balances where invoice_id = inv.id;
  if coalesce(p_amount, 0) <= 0 then
    raise exception 'The amount must be more than 0' using errcode = 'check_violation';
  end if;
  if p_amount > v_outstanding then
    raise exception 'The amount is more than the outstanding % % (D-13)', inv.currency_code, to_char(v_outstanding, 'FM999,999,999,990.00')
      using errcode = 'check_violation';
  end if;
  insert into public.payments (id, invoice_id, currency_code, payment_date, amount, payment_method, payer_company_id,
    payment_reference, remittance_info, charge_bearer, exchange_rate_to_base, exchange_rate_date, notes)
  values (v_id, inv.id, inv.currency_code, p_payment_date, p_amount, p_payment_method, coalesce(p_payer_company_id, inv.company_id),
    nullif(trim(coalesce(p_payment_reference, '')), ''), nullif(trim(coalesce(p_remittance_info, '')), ''), p_charge_bearer,
    p_exchange_rate_to_base, p_exchange_rate_date, nullif(trim(coalesce(p_notes, '')), ''));
  return v_id;
end $$;

create function public.void_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pay public.payments;
begin
  perform app.require_role(array['procurement']);
  select * into pay from public.payments where id = p_id;
  perform 1 from public.invoices where id = pay.invoice_id for update;
  select * into pay from public.payments where id = p_id for update;
  if pay.status is distinct from 'posted' then
    raise exception 'Only a posted payment can be voided' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.payments set status = 'voided', voided_at = now(), voided_by = auth.uid(), void_reason = trim(p_reason)
  where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- po_tracking: PO header and lines without amounts, for Project, Shipping and Warehouse (D-26, matrix §5)
-- ---------------------------------------------------------------------------
grant select on public.purchase_orders, public.purchase_order_items, public.purchase_requests,
  public.requirements, public.projects to app_tracking;
create policy tracking_read on public.purchase_orders for select to app_tracking using (true);
create policy tracking_read on public.purchase_order_items for select to app_tracking using (true);
create policy tracking_read on public.purchase_requests for select to app_tracking using (true);
create policy tracking_read on public.requirements for select to app_tracking using (true);
create policy tracking_read on public.projects for select to app_tracking using (true);

create view public.po_tracking with (security_barrier = true) as
select
  po.id as purchase_order_id,
  po.po_number,
  po.status,
  po.po_date,
  po.expected_delivery_date,
  po.issued_at,
  v.name as vendor_name,
  pr.requirement_id,
  r.requirement_code,
  r.title as requirement_title,
  r.project_id,
  pj.project_code,
  pj.name as project_name,
  i.id as purchase_order_item_id,
  i.line_no,
  i.description,
  i.tracking_type,
  i.quantity_ordered,
  u.code as unit_code
from public.purchase_orders po
join public.vendors v on v.id = po.vendor_id
join public.purchase_order_items i on i.purchase_order_id = po.id
join public.units u on u.id = i.unit_id
left join public.purchase_requests pr on pr.id = po.purchase_request_id
left join public.requirements r on r.id = pr.requirement_id
left join public.projects pj on pj.id = r.project_id
where app.is_active_user()
  and app.has_any_role(array['procurement', 'project', 'shipping', 'warehouse', 'admin', 'approver']);
grant create on schema public to app_tracking;
alter view public.po_tracking owner to app_tracking;
revoke create on schema public from app_tracking;
grant select on public.po_tracking to authenticated;

-- ---------------------------------------------------------------------------
-- Activities and action items can link to a PO (deferred from M3)
-- ---------------------------------------------------------------------------
alter table public.activities add column purchase_order_id uuid references public.purchase_orders (id);
alter table public.action_items add column purchase_order_id uuid references public.purchase_orders (id);
create index activities_purchase_order_idx on public.activities (purchase_order_id) where purchase_order_id is not null;
grant insert (purchase_order_id), update (purchase_order_id) on public.activities to authenticated;
grant insert (purchase_order_id) on public.action_items to authenticated;

-- ---------------------------------------------------------------------------
-- Documents on invoices (invoice PDF, tax invoice) and payments (proof)
-- ---------------------------------------------------------------------------
alter table public.documents
  add column invoice_id uuid references public.invoices (id),
  add column payment_id uuid references public.payments (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id) = 1);
create index documents_invoice_idx on public.documents (invoice_id) where invoice_id is not null;
create index documents_payment_idx on public.documents (payment_id) where payment_id is not null;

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
                                purchase_request_id, purchase_order_id, invoice_id, payment_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end);
  return query select v_id, v_path;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants (rows 13–15)
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.invoices for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.invoices for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.payments for each row execute function app.audit_row_change('invoice_id');

alter table public.invoices enable row level security;
alter table public.payments enable row level security;
revoke all on public.invoices, public.payments, public.invoice_balances, public.po_financial_summary, public.purchase_order_totals
from anon, authenticated;
grant select on public.invoices, public.payments, public.invoice_balances, public.po_financial_summary, public.purchase_order_totals
to authenticated;
create policy commercial_read on public.invoices for select to authenticated using ((select app.can_read_commercial()));
create policy commercial_read on public.payments for select to authenticated using ((select app.can_read_commercial()));

grant update (expected_delivery_date, vendor_reference, ship_via, ship_to, notes, exchange_rate_to_base, exchange_rate_date)
on public.purchase_orders to authenticated;
create policy procurement_update_open on public.purchase_orders for update to authenticated
  using ((select app.has_role('procurement')) and status in ('draft', 'issued'))
  with check ((select app.has_role('procurement')) and status in ('draft', 'issued'));

grant execute on function
  public.close_purchase_order(uuid, text), public.cancel_purchase_order(uuid, text),
  public.record_invoice(uuid, text, text, date, date, numeric, numeric, numeric, numeric, numeric, numeric, text),
  public.cancel_invoice(uuid, text),
  public.record_payment(uuid, date, numeric, text, uuid, text, text, text, numeric, date, text),
  public.void_payment(uuid, text)
to authenticated;
revoke execute on function app.guard_invoice(), app.guard_payment() from public, anon, authenticated;
