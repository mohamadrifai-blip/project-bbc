-- Milestone 4: purchase requests and the recorded paper approval (Q-13).
-- Rules: docs/DATABASE_SCHEMA.md §3.6–3.7 and §5, docs/OPEN_DECISIONS.md §0.4b, RLS matrix rows 11–13.
-- record_signed_po creates the issued PO, so the PO tables start here; their screens arrive in M5.

-- ---------------------------------------------------------------------------
-- Purchase requests
-- ---------------------------------------------------------------------------
create table public.purchase_requests (
  id uuid primary key default gen_random_uuid(),
  pr_number text unique,
  requirement_id uuid not null,
  vendor_id uuid not null,
  quotation_id uuid not null,
  currency_code char(3) not null references public.currencies (code),
  company_id uuid not null references public.companies (id),
  discount_amount numeric(18, 2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(18, 2) not null default 0 check (tax_amount >= 0),
  shipping_amount numeric(18, 2) not null default 0 check (shipping_amount >= 0),
  other_costs numeric(18, 2) not null default 0 check (other_costs >= 0),
  justification text,
  selection_rationale text,
  payment_terms text,
  incoterm text check (incoterm in ('EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP')),
  incoterm_place text,
  expired_quote_acknowledged boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected', 'cancelled')),
  revision int not null default 1 check (revision > 0),
  submitted_by uuid references public.profiles (id),
  submitted_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  foreign key (quotation_id, requirement_id, vendor_id) references public.quotations (id, requirement_id, vendor_id),
  foreign key (vendor_id) references public.vendors (id),
  foreign key (requirement_id) references public.requirements (id),
  unique (id, vendor_id, currency_code, company_id),
  check (status = 'draft' or pr_number is not null),
  check (status <> 'cancelled' or length(trim(coalesce(cancel_reason, ''))) > 0)
);
create index purchase_requests_requirement_idx on public.purchase_requests (requirement_id);
create index purchase_requests_status_idx on public.purchase_requests (status);

create table public.purchase_request_items (
  id uuid primary key default gen_random_uuid(),
  purchase_request_id uuid not null references public.purchase_requests (id) on delete cascade,
  line_no int not null check (line_no > 0),
  quotation_item_id uuid not null references public.quotation_items (id),
  requirement_item_id uuid references public.requirement_items (id),
  product_id uuid references public.products (id),
  category_id uuid not null references public.categories (id),
  description text not null,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_id uuid not null references public.units (id),
  unit_price numeric(18, 2) not null check (unit_price >= 0),
  discount_amount numeric(18, 2) not null default 0 check (discount_amount >= 0),
  line_total numeric(18, 2) generated always as (round(quantity * unit_price, 2) - discount_amount) stored,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (purchase_request_id, line_no),
  unique (purchase_request_id, quotation_item_id),
  check (discount_amount <= round(quantity * unit_price, 2))
);

-- Content is editable only while the PR is a draft (header via RLS, lines here, both re-checked here).
create function app.guard_pr_draft() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  if tg_table_name = 'purchase_requests' then
    -- Status and number change only inside workflow functions, which set this flag.
    if old.status <> 'draft' and coalesce(current_setting('app.pr_workflow', true), '') <> 'on' then
      raise exception 'A % purchase request cannot be edited; revise it first', old.status using errcode = 'check_violation';
    end if;
    return new;
  end if;
  select status into v_status from public.purchase_requests
  where id = coalesce(new.purchase_request_id, old.purchase_request_id);
  if v_status is distinct from 'draft' and coalesce(current_setting('app.pr_workflow', true), '') <> 'on' then
    raise exception 'Lines can change only while the purchase request is a draft' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger purchase_requests_draft_only before update on public.purchase_requests
  for each row execute function app.guard_pr_draft();
create trigger purchase_request_items_draft_only before insert or update or delete on public.purchase_request_items
  for each row execute function app.guard_pr_draft();

create function app.guard_pr_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.quotation_items qi join public.purchase_requests pr on pr.quotation_id = qi.quotation_id
    where qi.id = new.quotation_item_id and pr.id = new.purchase_request_id
  ) then
    raise exception 'The line must come from the purchase request''s quotation' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger purchase_request_items_same_quotation before insert or update on public.purchase_request_items
  for each row execute function app.guard_pr_item();

create view public.purchase_request_totals with (security_invoker = true) as
select
  pr.id as purchase_request_id,
  pr.currency_code,
  coalesce(sum(i.line_total), 0)::numeric(18, 2) as subtotal,
  (coalesce(sum(i.line_total), 0) - pr.discount_amount + pr.tax_amount + pr.shipping_amount + pr.other_costs)::numeric(18, 2) as total,
  count(i.id)::int as line_count
from public.purchase_requests pr
left join public.purchase_request_items i on i.purchase_request_id = pr.id
group by pr.id;

-- ---------------------------------------------------------------------------
-- Approvals: one row per submitted revision, decided once (Q-13)
-- ---------------------------------------------------------------------------
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  purchase_request_id uuid not null references public.purchase_requests (id),
  pr_revision int not null,
  step_no smallint not null default 1,
  decision text not null default 'pending' check (decision in ('pending', 'approved', 'rejected', 'withdrawn')),
  snapshot jsonb not null,
  snapshot_total numeric(18, 2) not null,
  currency_code char(3) not null references public.currencies (code),
  submitted_by uuid not null references public.profiles (id),
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_on date,
  recorded_by uuid references public.profiles (id),
  evidence_document_id uuid references public.documents (id),
  decided_at timestamptz,
  comment text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  unique (purchase_request_id, pr_revision, step_no),
  check (decided_by <> submitted_by),
  check (decision <> 'rejected' or length(trim(coalesce(comment, ''))) > 0),
  check (decision <> 'approved' or evidence_document_id is not null),
  check (decision not in ('approved', 'rejected') or (decided_by is not null and decided_on is not null and recorded_by is not null))
);
create unique index approvals_one_pending on public.approvals (purchase_request_id) where decision = 'pending';

create function app.guard_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or old.decision <> 'pending' then
    raise exception 'A decided approval cannot change' using errcode = 'check_violation';
  end if;
  if new.snapshot is distinct from old.snapshot or new.snapshot_total is distinct from old.snapshot_total
     or new.purchase_request_id is distinct from old.purchase_request_id or new.pr_revision is distinct from old.pr_revision then
    raise exception 'The approval snapshot cannot change' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger approvals_immutable before update or delete on public.approvals
  for each row execute function app.guard_approval();

-- ---------------------------------------------------------------------------
-- Purchase orders (created by record_signed_po; module screens in M5)
-- ---------------------------------------------------------------------------
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  po_number text not null check (length(trim(po_number)) > 0),
  purchase_request_id uuid unique,
  company_id uuid not null references public.companies (id),
  vendor_id uuid not null references public.vendors (id),
  currency_code char(3) not null references public.currencies (code),
  po_date date not null,
  expected_delivery_date date,
  discount_amount numeric(18, 2) not null default 0,
  tax_amount numeric(18, 2) not null default 0,
  shipping_amount numeric(18, 2) not null default 0,
  other_costs numeric(18, 2) not null default 0,
  exchange_rate_to_base numeric(18, 6),
  exchange_rate_date date,
  vendor_reference text,
  payment_terms text,
  incoterm text,
  incoterm_place text,
  ship_via text,
  ship_to text,
  notes text,
  status text not null default 'issued' check (status in ('draft', 'issued', 'closed', 'cancelled')),
  issued_at timestamptz,
  issued_by uuid references public.profiles (id),
  status_reason text,
  is_legacy boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, vendor_id, currency_code, company_id),
  foreign key (purchase_request_id, vendor_id, currency_code, company_id)
    references public.purchase_requests (id, vendor_id, currency_code, company_id),
  check (purchase_request_id is not null or is_legacy),
  check ((exchange_rate_to_base is null) = (exchange_rate_date is null)),
  check (status not in ('closed', 'cancelled') or length(trim(coalesce(status_reason, ''))) > 0)
);
create unique index purchase_orders_number_key on public.purchase_orders (lower(po_number));

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  line_no int not null check (line_no > 0),
  purchase_request_item_id uuid unique references public.purchase_request_items (id),
  requirement_item_id uuid references public.requirement_items (id),
  product_id uuid references public.products (id),
  category_id uuid not null references public.categories (id),
  tracking_type text not null check (tracking_type in ('bulk', 'serial', 'license', 'non_stock')),
  description text not null,
  quantity_ordered numeric(14, 3) not null check (quantity_ordered > 0),
  unit_id uuid not null references public.units (id),
  unit_price numeric(18, 2) not null check (unit_price >= 0),
  discount_amount numeric(18, 2) not null default 0 check (discount_amount >= 0),
  line_total numeric(18, 2) generated always as (round(quantity_ordered * unit_price, 2) - discount_amount) stored,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  unique (id, purchase_order_id),
  unique (purchase_order_id, line_no)
);

create function app.guard_po_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Purchase order lines cannot change (D-09)' using errcode = 'check_violation';
end $$;
create trigger purchase_order_items_immutable before update or delete on public.purchase_order_items
  for each row execute function app.guard_po_item();

-- Quotation lines lock once a submitted PR uses the quotation (§3.5).
create or replace function app.guard_quotation_item() returns trigger
language plpgsql set search_path = '' as $$
declare
  q public.quotations;
begin
  select * into q from public.quotations where id = coalesce(new.quotation_id, old.quotation_id);
  if q.status <> 'active' then
    raise exception 'Lines of a % quotation cannot change; create a revision instead', q.status
      using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.purchase_requests pr where pr.quotation_id = q.id and pr.status <> 'draft' and pr.status <> 'cancelled') then
    raise exception 'A purchase request uses this quotation; create a revision instead' using errcode = 'check_violation';
  end if;
  if tg_op <> 'DELETE' and new.requirement_item_id is not null and not exists (
    select 1 from public.requirement_items ri
    where ri.id = new.requirement_item_id and ri.requirement_id = q.requirement_id
  ) then
    raise exception 'The line must answer an item of the same requirement' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------------
-- Documents on purchase requests (signed PO scans) and purchase orders
-- ---------------------------------------------------------------------------
alter table public.documents
  add column purchase_request_id uuid references public.purchase_requests (id),
  add column purchase_order_id uuid references public.purchase_orders (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id) = 1);
create index documents_purchase_request_idx on public.documents (purchase_request_id) where purchase_request_id is not null;
create index documents_purchase_order_idx on public.documents (purchase_order_id) where purchase_order_id is not null;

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
                                purchase_request_id, purchase_order_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end);
  return query select v_id, v_path;
end $$;

-- ---------------------------------------------------------------------------
-- Workflow functions
-- ---------------------------------------------------------------------------

-- Create a draft PR from one quotation: header and charges copied, chosen lines at chosen quantities.
-- p_lines: [{"quotation_item_id": uuid, "quantity": number}, …]
create function public.create_purchase_request(p_quotation_id uuid, p_company_id uuid, p_lines jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  q public.quotations;
  v_id uuid := gen_random_uuid();
  v_line jsonb;
  v_no int := 0;
begin
  perform app.require_role(array['procurement']);
  select * into q from public.quotations where id = p_quotation_id;
  if q.status is distinct from 'active' then
    raise exception 'Choose an active quotation' using errcode = 'check_violation';
  end if;
  if not app.is_sourcing(q.requirement_id) then
    raise exception 'The requirement is not in progress' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.companies c where c.id = p_company_id and c.is_active) then
    raise exception 'Choose an active company' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Choose at least one line' using errcode = 'check_violation';
  end if;
  insert into public.purchase_requests (id, requirement_id, vendor_id, quotation_id, currency_code, company_id,
    discount_amount, tax_amount, shipping_amount, other_costs, payment_terms, incoterm, incoterm_place)
  values (v_id, q.requirement_id, q.vendor_id, q.id, q.currency_code, p_company_id,
    q.discount_amount, q.tax_amount, q.shipping_amount, q.other_costs, q.payment_terms, q.incoterm, q.incoterm_place);
  for v_line in select * from jsonb_array_elements(p_lines) loop
    v_no := v_no + 1;
    perform app.put_pr_line(v_id, (v_line ->> 'quotation_item_id')::uuid, (v_line ->> 'quantity')::numeric, v_no);
  end loop;
  return v_id;
end $$;

-- Insert or change one line. The discount follows the quantity, prorated from the quotation line.
create function app.put_pr_line(p_pr_id uuid, p_quotation_item_id uuid, p_quantity numeric, p_line_no int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  qi public.quotation_items;
  v_discount numeric(18, 2);
begin
  select * into qi from public.quotation_items where id = p_quotation_item_id;
  if qi.id is null then
    raise exception 'Unknown quotation line' using errcode = 'foreign_key_violation';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantities must be more than 0' using errcode = 'check_violation';
  end if;
  v_discount := round(qi.discount_amount * p_quantity / qi.quantity, 2);
  insert into public.purchase_request_items (purchase_request_id, line_no, quotation_item_id, requirement_item_id, product_id,
    category_id, description, quantity, unit_id, unit_price, discount_amount)
  values (p_pr_id,
    coalesce(p_line_no, (select coalesce(max(line_no), 0) + 1 from public.purchase_request_items where purchase_request_id = p_pr_id)),
    qi.id, qi.requirement_item_id, qi.product_id, qi.category_id, qi.description, p_quantity, qi.unit_id, qi.unit_price,
    least(v_discount, round(p_quantity * qi.unit_price, 2)))
  on conflict (purchase_request_id, quotation_item_id) do update
    set quantity = excluded.quantity, discount_amount = excluded.discount_amount;
end $$;

create function public.set_purchase_request_line(p_pr_id uuid, p_quotation_item_id uuid, p_quantity numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_pr_id for update;
  if pr.status is distinct from 'draft' then
    raise exception 'Lines can change only while the purchase request is a draft' using errcode = 'check_violation';
  end if;
  if coalesce(p_quantity, 0) = 0 then
    delete from public.purchase_request_items where purchase_request_id = p_pr_id and quotation_item_id = p_quotation_item_id;
  else
    perform app.put_pr_line(p_pr_id, p_quotation_item_id, p_quantity);
  end if;
end $$;

-- Everything the approver signs for, frozen at submit.
create function app.pr_snapshot(p_pr_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'pr_number', pr.pr_number, 'revision', pr.revision,
    'requirement_code', r.requirement_code,
    'company', jsonb_build_object('code', c.code, 'legal_name', c.legal_name),
    'vendor', jsonb_build_object('code', v.vendor_code, 'name', v.name),
    'quotation', jsonb_build_object('id', q.id, 'vendor_quotation_number', q.vendor_quotation_number,
      'revision_number', q.revision_number, 'quotation_date', q.quotation_date, 'valid_until', q.valid_until),
    'currency_code', pr.currency_code,
    'discount_amount', pr.discount_amount, 'tax_amount', pr.tax_amount,
    'shipping_amount', pr.shipping_amount, 'other_costs', pr.other_costs,
    'subtotal', t.subtotal, 'total', t.total,
    'payment_terms', pr.payment_terms, 'incoterm', pr.incoterm, 'incoterm_place', pr.incoterm_place,
    'justification', pr.justification, 'selection_rationale', pr.selection_rationale,
    'expired_quote', q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Jakarta')::date,
    'expired_quote_acknowledged', pr.expired_quote_acknowledged,
    'technical_reviews', coalesce((
      select jsonb_agg(jsonb_build_object('department', tr.department, 'status', tr.status,
                                          'required_changes', tr.required_changes) order by tr.department)
      from (select distinct on (department) department, status, required_changes
            from public.technical_reviews
            where requirement_id = pr.requirement_id and status <> 'pending'
              and (quotation_id is null or quotation_id = pr.quotation_id)
            order by department, decided_at desc) tr), '[]'::jsonb),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object('line_no', i.line_no, 'description', i.description, 'quantity', i.quantity,
        'unit', u.code, 'unit_price', i.unit_price, 'discount_amount', i.discount_amount, 'line_total', i.line_total)
        order by i.line_no)
      from public.purchase_request_items i join public.units u on u.id = i.unit_id
      where i.purchase_request_id = pr.id), '[]'::jsonb))
  from public.purchase_requests pr
  join public.requirements r on r.id = pr.requirement_id
  join public.companies c on c.id = pr.company_id
  join public.vendors v on v.id = pr.vendor_id
  join public.quotations q on q.id = pr.quotation_id
  join public.purchase_request_totals t on t.purchase_request_id = pr.id
  where pr.id = p_pr_id
$$;

create function public.submit_purchase_request(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
  q public.quotations;
  r public.requirements;
  v_number text;
  v_snapshot jsonb;
  v_dept text;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_id for update;
  if pr.status is distinct from 'draft' then
    raise exception 'Only a draft purchase request can be submitted' using errcode = 'check_violation';
  end if;
  select * into q from public.quotations where id = pr.quotation_id;
  select * into r from public.requirements where id = pr.requirement_id;
  if r.status <> 'in_progress' then
    raise exception 'The requirement is not in progress' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.purchase_request_items where purchase_request_id = p_id) then
    raise exception 'Add at least one line' using errcode = 'check_violation';
  end if;
  if q.status <> 'active' then
    raise exception 'The quotation is no longer active; create the PR from the current revision' using errcode = 'check_violation';
  end if;
  if pr.currency_code <> q.currency_code then
    raise exception 'The currency must be the quotation''s' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.vendors where id = pr.vendor_id and status = 'blocked') then
    raise exception 'The vendor is blocked' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.companies where id = pr.company_id and is_active) then
    raise exception 'The buying company is inactive' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(pr.justification, ''))) = 0 or length(trim(coalesce(pr.selection_rationale, ''))) = 0 then
    raise exception 'Give the justification and why this vendor was selected' using errcode = 'check_violation';
  end if;
  -- D-05: each department in the policy has a latest decision that passes, for this quotation or for all.
  foreach v_dept in array case r.technical_review_policy when 'both' then array['rnd', 'developer'] else array[r.technical_review_policy] end loop
    if coalesce((
      select tr.status from public.technical_reviews tr
      where tr.requirement_id = pr.requirement_id and tr.department = v_dept and tr.status <> 'pending'
        and (tr.quotation_id is null or tr.quotation_id = pr.quotation_id)
      order by tr.decided_at desc limit 1), 'none') not in ('accepted', 'accepted_with_changes') then
      raise exception 'Technical review by % has not accepted this quotation', case v_dept when 'rnd' then 'R&D' else 'Developer' end
        using errcode = 'check_violation';
    end if;
  end loop;
  if q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Jakarta')::date and not pr.expired_quote_acknowledged then
    raise exception 'The quotation has expired; acknowledge it to submit (D-38)' using errcode = 'check_violation';
  end if;

  v_number := coalesce(pr.pr_number, app.next_document_number('PR'));
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests
  set status = 'submitted', pr_number = v_number, submitted_by = auth.uid(), submitted_at = now()
  where id = p_id;
  perform set_config('app.pr_workflow', '', true);
  v_snapshot := app.pr_snapshot(p_id);
  insert into public.approvals (purchase_request_id, pr_revision, snapshot, snapshot_total, currency_code, submitted_by)
  values (p_id, pr.revision, v_snapshot, (v_snapshot ->> 'total')::numeric, pr.currency_code, auth.uid());
  return v_number;
end $$;

-- Locks the PR row first, so recall and recording a decision cannot both succeed.
-- The recalled submission keeps its withdrawn approval; the draft continues as the next revision.
create function public.recall_purchase_request(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_id for update;
  if pr.status is distinct from 'submitted' then
    raise exception 'Only a submitted purchase request can be recalled' using errcode = 'check_violation';
  end if;
  update public.approvals set decision = 'withdrawn', decided_at = now()
  where purchase_request_id = p_id and decision = 'pending';
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests set status = 'draft', revision = revision + 1 where id = p_id;
  perform set_config('app.pr_workflow', '', true);
end $$;

create function app.check_approver(pr public.purchase_requests, p_approver_id uuid, p_decided_on date) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
                 where ur.user_id = p_approver_id and ur.role_code = 'approver' and p.is_active) then
    raise exception 'The approver must be an active user with the Approver role' using errcode = 'check_violation';
  end if;
  if p_approver_id in (pr.created_by, pr.submitted_by) then
    raise exception 'The approver cannot be the person who created or submitted the purchase request (BR-18)'
      using errcode = 'check_violation';
  end if;
  if p_decided_on is null or p_decided_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'The signing date cannot be in the future' using errcode = 'check_violation';
  end if;
end $$;

-- Q-13: record management's signature and create the issued PO, in one transaction.
create function public.record_signed_po(
  p_pr_id uuid, p_approver_id uuid, p_decided_on date, p_po_number text, p_po_date date, p_document_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
  a public.approvals;
  v_po uuid := gen_random_uuid();
  v_requester uuid;
  v_code text;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_pr_id for update;
  if pr.status is distinct from 'submitted' then
    raise exception 'Only a submitted purchase request can be approved' using errcode = 'check_violation';
  end if;
  perform app.check_approver(pr, p_approver_id, p_decided_on);
  if length(trim(coalesce(p_po_number, ''))) = 0 or p_po_date is null then
    raise exception 'Enter the PO number and date from the signed PO' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.documents d where d.id = p_document_id and d.status = 'active'
                 and d.document_type = 'po_signed' and d.purchase_request_id = p_pr_id) then
    raise exception 'Attach the scanned signed PO to this purchase request' using errcode = 'check_violation';
  end if;
  select * into a from public.approvals where purchase_request_id = p_pr_id and decision = 'pending' for update;
  -- Defense in depth: the content still matches what was submitted.
  -- (The expiry flag and review list depend on the day and later reviews, so they are left out of the comparison.)
  if a.id is null or a.pr_revision <> pr.revision
     or a.snapshot - array['expired_quote', 'technical_reviews'] <> app.pr_snapshot(p_pr_id) - array['expired_quote', 'technical_reviews'] then
    raise exception 'The purchase request changed after submission; recall and submit it again' using errcode = 'check_violation';
  end if;

  update public.approvals
  set decision = 'approved', decided_by = p_approver_id, decided_on = p_decided_on, recorded_by = auth.uid(),
      evidence_document_id = p_document_id, decided_at = now()
  where id = a.id;
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests set status = 'approved' where id = p_pr_id;
  perform set_config('app.pr_workflow', '', true);

  insert into public.purchase_orders (id, po_number, purchase_request_id, company_id, vendor_id, currency_code, po_date,
    discount_amount, tax_amount, shipping_amount, other_costs, payment_terms, incoterm, incoterm_place,
    status, issued_at, issued_by)
  values (v_po, trim(p_po_number), pr.id, pr.company_id, pr.vendor_id, pr.currency_code, p_po_date,
    pr.discount_amount, pr.tax_amount, pr.shipping_amount, pr.other_costs, pr.payment_terms, pr.incoterm, pr.incoterm_place,
    'issued', now(), auth.uid());
  insert into public.purchase_order_items (purchase_order_id, line_no, purchase_request_item_id, requirement_item_id,
    product_id, category_id, tracking_type, description, quantity_ordered, unit_id, unit_price, discount_amount)
  select v_po, i.line_no, i.id, i.requirement_item_id, i.product_id, i.category_id,
    coalesce(p.tracking_type, 'non_stock'), i.description, i.quantity, i.unit_id, i.unit_price, i.discount_amount
  from public.purchase_request_items i left join public.products p on p.id = i.product_id
  where i.purchase_request_id = p_pr_id;
  -- The scan of the signed PO also belongs to the PO.
  update public.documents set purchase_request_id = null, purchase_order_id = v_po where id = p_document_id;

  select requested_by, requirement_code into v_requester, v_code from public.requirements where id = pr.requirement_id;
  perform app.notify(v_requester, 'purchase_order_issued', 'PO ' || trim(p_po_number) || ' issued for ' || v_code,
    '/requirements/' || pr.requirement_id, 'po_issued:' || v_po);
  return v_po;
exception when unique_violation then
  raise exception 'PO number % is already used', trim(p_po_number) using errcode = 'unique_violation';
end $$;

create function public.record_rejection(p_pr_id uuid, p_approver_id uuid, p_decided_on date, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_pr_id for update;
  if pr.status is distinct from 'submitted' then
    raise exception 'Only a submitted purchase request can be rejected' using errcode = 'check_violation';
  end if;
  perform app.check_approver(pr, p_approver_id, p_decided_on);
  if length(trim(coalesce(p_comment, ''))) = 0 then
    raise exception 'Give the reason management gave' using errcode = 'check_violation';
  end if;
  update public.approvals
  set decision = 'rejected', decided_by = p_approver_id, decided_on = p_decided_on, recorded_by = auth.uid(),
      decided_at = now(), comment = trim(p_comment)
  where purchase_request_id = p_pr_id and decision = 'pending';
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests set status = 'rejected' where id = p_pr_id;
  perform set_config('app.pr_workflow', '', true);
  if pr.created_by is distinct from auth.uid() then
    perform app.notify(pr.created_by, 'purchase_request_rejected', pr.pr_number || ' was rejected',
      '/purchase-requests/' || pr.id, 'pr_rejected:' || pr.id || ':' || pr.revision);
  end if;
end $$;

-- A rejected PR goes back to draft as a new revision; its earlier approvals stay as history.
create function public.revise_purchase_request(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_id for update;
  if pr.status is distinct from 'rejected' then
    raise exception 'Only a rejected purchase request can be revised' using errcode = 'check_violation';
  end if;
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests set status = 'draft', revision = revision + 1 where id = p_id;
  perform set_config('app.pr_workflow', '', true);
end $$;

create function public.cancel_purchase_request(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_id for update;
  if pr.status not in ('draft', 'rejected') then
    raise exception 'Only a draft or rejected purchase request can be cancelled; recall a submitted one first'
      using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests set status = 'cancelled', cancel_reason = trim(p_reason) where id = p_id;
  perform set_config('app.pr_workflow', '', true);
end $$;

-- BR-70: a requirement with an open PR or PO cannot be cancelled.
create or replace function public.cancel_requirement(p_id uuid, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
begin
  select * into r from public.requirements where id = p_id for update;
  if r.id is null then
    raise exception 'Requirement not found' using errcode = 'no_data_found';
  end if;
  if not ((r.requested_by = auth.uid() and app.is_active_user() and r.status in ('draft', 'submitted'))
          or (app.has_role('procurement') and r.status in ('draft', 'submitted', 'in_progress'))) then
    raise exception 'You cannot cancel this requirement' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_comment, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.purchase_requests where requirement_id = p_id and status in ('draft', 'submitted'))
     or exists (select 1 from public.purchase_orders po join public.purchase_requests pr on pr.id = po.purchase_request_id
                where pr.requirement_id = p_id and po.status in ('draft', 'issued')) then
    raise exception 'Cancel its open purchase requests and orders first (BR-70)' using errcode = 'check_violation';
  end if;
  update public.requirements set status = 'cancelled', decision_comment = trim(p_comment) where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers: updated_at/by and audit
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.purchase_requests for each row execute function app.set_updated();
create trigger set_updated before update on public.purchase_request_items for each row execute function app.set_updated();
create trigger set_updated before update on public.purchase_orders for each row execute function app.set_updated();

create trigger audit after insert or update or delete on public.purchase_requests for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.purchase_request_items for each row execute function app.audit_row_change('purchase_request_id');
create trigger audit after insert or update or delete on public.approvals for each row execute function app.audit_row_change('purchase_request_id');
create trigger audit after insert or update or delete on public.purchase_orders for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.purchase_order_items for each row execute function app.audit_row_change('purchase_order_id');

-- ---------------------------------------------------------------------------
-- RLS and grants (rows 11–13). Commercial roles read; Procurement writes drafts; the rest is functions.
-- ---------------------------------------------------------------------------
alter table public.purchase_requests enable row level security;
alter table public.purchase_request_items enable row level security;
alter table public.approvals enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;

revoke all on public.purchase_requests, public.purchase_request_items, public.approvals, public.purchase_orders,
  public.purchase_order_items, public.purchase_request_totals
from anon, authenticated;

grant select on public.purchase_requests, public.purchase_request_items, public.approvals, public.purchase_orders,
  public.purchase_order_items, public.purchase_request_totals
to authenticated;
grant update (company_id, discount_amount, tax_amount, shipping_amount, other_costs, justification, selection_rationale,
              payment_terms, incoterm, incoterm_place, expired_quote_acknowledged)
on public.purchase_requests to authenticated;

create policy commercial_read on public.purchase_requests for select to authenticated using ((select app.can_read_commercial()));
create policy procurement_update_draft on public.purchase_requests for update to authenticated
  using ((select app.has_role('procurement')) and status = 'draft')
  with check ((select app.has_role('procurement')) and status = 'draft'
              and exists (select 1 from public.companies c where c.id = company_id and c.is_active));
create policy commercial_read on public.purchase_request_items for select to authenticated using ((select app.can_read_commercial()));
create policy commercial_read on public.approvals for select to authenticated using ((select app.can_read_commercial()));
create policy commercial_read on public.purchase_orders for select to authenticated using ((select app.can_read_commercial()));
create policy commercial_read on public.purchase_order_items for select to authenticated using ((select app.can_read_commercial()));

grant execute on function
  public.create_purchase_request(uuid, uuid, jsonb), public.set_purchase_request_line(uuid, uuid, numeric),
  public.submit_purchase_request(uuid), public.recall_purchase_request(uuid),
  public.record_signed_po(uuid, uuid, date, text, date, uuid), public.record_rejection(uuid, uuid, date, text),
  public.revise_purchase_request(uuid), public.cancel_purchase_request(uuid, text)
to authenticated;
revoke execute on function
  app.guard_pr_draft(), app.guard_pr_item(), app.guard_approval(), app.guard_po_item(),
  app.put_pr_line(uuid, uuid, numeric, int), app.pr_snapshot(uuid),
  app.check_approver(public.purchase_requests, uuid, date)
from public, anon, authenticated;
