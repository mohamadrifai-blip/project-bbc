-- Milestone 3: RFQs, quotations, technical review, activities, action items.
-- Rules: docs/DATABASE_SCHEMA.md §3.5 and §3.12, docs/RLS_PERMISSION_MATRIX.md rows 8–10, 23–24 and §5.

-- Sourcing happens once Procurement has accepted the requirement.
create function app.is_sourcing(p_requirement_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.requirements r where r.id = p_requirement_id and r.status = 'in_progress')
$$;

-- ---------------------------------------------------------------------------
-- RFQs
-- ---------------------------------------------------------------------------
create table public.rfqs (
  id uuid primary key default gen_random_uuid(),
  rfq_number text unique,
  requirement_id uuid not null references public.requirements (id),
  vendor_id uuid not null references public.vendors (id),
  sent_at timestamptz,
  response_due_at date,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'responded', 'declined', 'no_response', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, requirement_id, vendor_id),
  check (status in ('draft', 'cancelled') or (rfq_number is not null and sent_at is not null))
);
create index rfqs_requirement_idx on public.rfqs (requirement_id);

-- ---------------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------------
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.requirements (id),
  vendor_id uuid not null references public.vendors (id),
  rfq_id uuid,
  vendor_quotation_number text,
  quotation_date date not null,
  valid_until date,
  currency_code char(3) not null references public.currencies (code),
  discount_amount numeric(18, 2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(18, 2) not null default 0 check (tax_amount >= 0),
  shipping_amount numeric(18, 2) not null default 0 check (shipping_amount >= 0),
  other_costs numeric(18, 2) not null default 0 check (other_costs >= 0),
  stated_total_amount numeric(18, 2) check (stated_total_amount >= 0),
  payment_terms text,
  delivery_lead_time text,
  lead_time_days int check (lead_time_days >= 0),
  warranty_terms text,
  incoterm text check (incoterm in ('EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP')),
  incoterm_place text,
  vendor_sales_reference text,
  commercial_notes text,
  revision_number int not null default 1 check (revision_number > 0),
  supersedes_quotation_id uuid unique,
  status text not null default 'active' check (status in ('active', 'superseded', 'withdrawn')),
  withdraw_reason text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, requirement_id, vendor_id),
  unique (id, requirement_id),
  foreign key (rfq_id, requirement_id, vendor_id) references public.rfqs (id, requirement_id, vendor_id),
  foreign key (supersedes_quotation_id, requirement_id, vendor_id) references public.quotations (id, requirement_id, vendor_id),
  check (valid_until is null or valid_until >= quotation_date),
  check (status <> 'withdrawn' or length(trim(coalesce(withdraw_reason, ''))) > 0)
);
create index quotations_requirement_idx on public.quotations (requirement_id, status);
create index quotations_vendor_idx on public.quotations (vendor_id);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  line_no int not null check (line_no > 0),
  requirement_item_id uuid references public.requirement_items (id),
  product_id uuid references public.products (id),
  category_id uuid not null references public.categories (id),
  description text not null check (length(trim(description)) > 0),
  specifications text,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_id uuid not null references public.units (id),
  unit_price numeric(18, 2) not null check (unit_price >= 0),
  discount_amount numeric(18, 2) not null default 0 check (discount_amount >= 0),
  line_total numeric(18, 2) generated always as (round(quantity * unit_price, 2) - discount_amount) stored,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (quotation_id, line_no),
  check (discount_amount <= round(quantity * unit_price, 2))
);
create index quotation_items_requirement_item_idx on public.quotation_items (requirement_item_id);

-- A line answers an item of the quotation's own requirement, and only an active quotation changes.
create function app.guard_quotation_item() returns trigger
language plpgsql set search_path = '' as $$
declare
  q public.quotations;
begin
  select * into q from public.quotations where id = coalesce(new.quotation_id, old.quotation_id);
  if q.status <> 'active' then
    raise exception 'Lines of a % quotation cannot change; create a revision instead', q.status
      using errcode = 'check_violation';
  end if;
  if tg_op <> 'DELETE' and new.requirement_item_id is not null and not exists (
    select 1 from public.requirement_items ri
    where ri.id = new.requirement_item_id and ri.requirement_id = q.requirement_id
  ) then
    raise exception 'The line must answer an item of the same requirement' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger quotation_items_guard before insert or update or delete on public.quotation_items
  for each row execute function app.guard_quotation_item();

-- Recording a quotation against a sent RFQ marks the RFQ responded.
create function app.mark_rfq_responded() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.rfq_id is not null then
    update public.rfqs set status = 'responded' where id = new.rfq_id and status = 'sent';
  end if;
  return new;
end $$;
create trigger quotations_rfq_responded after insert or update of rfq_id on public.quotations
  for each row execute function app.mark_rfq_responded();

-- Sourcing must be under way for new RFQs and quotations.
create function app.guard_sourcing_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not app.is_sourcing(new.requirement_id) then
    raise exception 'Quotations and RFQs can be added only while the requirement is in progress'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger rfqs_sourcing before insert on public.rfqs for each row execute function app.guard_sourcing_insert();
create trigger quotations_sourcing before insert on public.quotations for each row execute function app.guard_sourcing_insert();

-- Totals in the quotation's own currency (never converted). Caller's RLS applies.
create view public.quotation_totals with (security_invoker = true) as
select
  q.id as quotation_id,
  q.currency_code,
  coalesce(sum(qi.line_total), 0)::numeric(18, 2) as subtotal,
  (coalesce(sum(qi.line_total), 0) - q.discount_amount + q.tax_amount + q.shipping_amount + q.other_costs)::numeric(18, 2) as total,
  q.stated_total_amount,
  q.stated_total_amount is not null
    and q.stated_total_amount <> coalesce(sum(qi.line_total), 0) - q.discount_amount + q.tax_amount + q.shipping_amount + q.other_costs
    as total_mismatch,
  q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Jakarta')::date as is_expired,
  count(qi.id)::int as line_count
from public.quotations q
left join public.quotation_items qi on qi.quotation_id = q.id
group by q.id;

-- ---------------------------------------------------------------------------
-- Price-free tracking view for reviewers (D-06, RLS_PERMISSION_MATRIX §5).
-- Owner rights through a dedicated role; the allowed roles are checked in the view.
-- ---------------------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_tracking') then
    create role app_tracking nologin;
  end if;
end $$;
grant app_tracking to postgres;
grant usage on schema public to app_tracking;
grant select on public.quotations, public.quotation_items, public.vendors, public.units, public.products to app_tracking;

create view public.quotation_technical_lines with (security_barrier = true) as
select
  q.id as quotation_id,
  q.requirement_id,
  v.name as vendor_name,
  q.revision_number,
  q.status as quotation_status,
  qi.line_no,
  qi.requirement_item_id,
  qi.description,
  qi.specifications,
  qi.quantity,
  u.code as unit_code,
  p.name as product_name
from public.quotations q
join public.vendors v on v.id = q.vendor_id
join public.quotation_items qi on qi.quotation_id = q.id
join public.units u on u.id = qi.unit_id
left join public.products p on p.id = qi.product_id
where app.is_active_user()
  and app.has_any_role(array['procurement', 'rnd', 'developer', 'admin', 'approver']);
-- Changing the owner needs CREATE on the schema for a moment only.
grant create on schema public to app_tracking;
alter view public.quotation_technical_lines owner to app_tracking;
revoke create on schema public from app_tracking;

-- ---------------------------------------------------------------------------
-- Technical reviews (D-05): a decided review is immutable; a re-review is a new row.
-- ---------------------------------------------------------------------------
create table public.technical_reviews (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.requirements (id),
  quotation_id uuid,
  department text not null check (department in ('rnd', 'developer')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'accepted_with_changes', 'rejected')),
  reviewer_id uuid references public.profiles (id),
  technical_notes text,
  specification_gaps text,
  required_changes text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  foreign key (quotation_id, requirement_id) references public.quotations (id, requirement_id),
  check ((status = 'pending') = (decided_at is null and reviewer_id is null)),
  check (status not in ('accepted_with_changes', 'rejected') or length(trim(coalesce(required_changes, ''))) > 0)
);
create index technical_reviews_requirement_idx on public.technical_reviews (requirement_id);
create unique index technical_reviews_one_pending on public.technical_reviews
  (requirement_id, department, coalesce(quotation_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'pending';

create function app.guard_decided_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status <> 'pending' then
    raise exception 'A decided technical review cannot change; request a new review' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger technical_reviews_immutable before update or delete on public.technical_reviews
  for each row execute function app.guard_decided_review();

-- ---------------------------------------------------------------------------
-- Activities and action items (§3.12; BR-60 visibility)
-- ---------------------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  activity_type text not null check (activity_type in ('meeting', 'call', 'email', 'site_visit', 'vendor_visit', 'note', 'other')),
  title text not null check (length(trim(title)) > 0),
  occurred_at timestamptz not null,
  project_id uuid references public.projects (id),
  vendor_id uuid references public.vendors (id),
  requirement_id uuid references public.requirements (id),
  visibility text not null default 'internal' check (visibility in ('internal', 'commercial')),
  agenda text,
  notes text,
  decisions text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid
);
create index activities_occurred_idx on public.activities (occurred_at desc);
create index activities_project_idx on public.activities (project_id) where project_id is not null;
create index activities_vendor_idx on public.activities (vendor_id) where vendor_id is not null;
create index activities_requirement_idx on public.activities (requirement_id) where requirement_id is not null;

create table public.activity_participants (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid references public.profiles (id),
  vendor_contact_id uuid references public.vendor_contacts (id),
  external_name text check (length(trim(external_name)) > 0),
  external_organization text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  check (num_nonnulls(user_id, vendor_contact_id, external_name) = 1)
);
create index activity_participants_activity_idx on public.activity_participants (activity_id);

create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid references public.activities (id),
  project_id uuid references public.projects (id),
  vendor_id uuid references public.vendors (id),
  requirement_id uuid references public.requirements (id),
  title text not null check (length(trim(title)) > 0),
  description text,
  assigned_to uuid not null references public.profiles (id),
  due_date date,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  completed_at timestamptz,
  completion_notes text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  check ((status = 'done') = (completed_at is not null))
);
create index action_items_assigned_idx on public.action_items (assigned_to, status);
create index action_items_activity_idx on public.action_items (activity_id) where activity_id is not null;

create function app.notify_action_item_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    perform app.notify(new.assigned_to, 'action_item_assigned', 'Action item: ' || new.title,
      '/action-items/' || new.id, 'action_assigned:' || new.id || ':' || new.assigned_to);
  end if;
  return new;
end $$;
create trigger action_items_notify after insert or update of assigned_to on public.action_items
  for each row execute function app.notify_action_item_assignee();

-- ---------------------------------------------------------------------------
-- Workflow functions (status changes only here)
-- ---------------------------------------------------------------------------
create function public.send_rfq(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  r public.rfqs;
  v_number text;
begin
  perform app.require_role(array['procurement']);
  select * into r from public.rfqs where id = p_id for update;
  if r.status is distinct from 'draft' then
    raise exception 'Only a draft RFQ can be marked sent' using errcode = 'check_violation';
  end if;
  v_number := app.next_document_number('RFQ');
  update public.rfqs set status = 'sent', rfq_number = v_number, sent_at = now() where id = p_id;
  return v_number;
end $$;

create function public.set_rfq_outcome(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.rfqs;
begin
  perform app.require_role(array['procurement']);
  select * into r from public.rfqs where id = p_id for update;
  if r.id is null then
    raise exception 'RFQ not found' using errcode = 'no_data_found';
  end if;
  if not (p_status in ('responded', 'declined', 'no_response') and r.status in ('sent', 'responded', 'declined', 'no_response')
          or p_status = 'cancelled' and r.status in ('draft', 'sent')) then
    raise exception 'An RFQ that is % cannot become %', r.status, p_status using errcode = 'check_violation';
  end if;
  update public.rfqs set status = p_status where id = p_id;
end $$;

-- Copy header and lines into a new active revision; the old one is superseded.
create function public.create_quotation_revision(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  q public.quotations;
  v_new uuid := gen_random_uuid();
begin
  perform app.require_role(array['procurement']);
  select * into q from public.quotations where id = p_id for update;
  if q.status is distinct from 'active' then
    raise exception 'Only the active quotation can be revised' using errcode = 'check_violation';
  end if;
  update public.quotations set status = 'superseded' where id = p_id;
  insert into public.quotations (
    id, requirement_id, vendor_id, rfq_id, vendor_quotation_number, quotation_date, valid_until, currency_code,
    discount_amount, tax_amount, shipping_amount, other_costs, stated_total_amount, payment_terms, delivery_lead_time,
    lead_time_days, warranty_terms, incoterm, incoterm_place, vendor_sales_reference, commercial_notes,
    revision_number, supersedes_quotation_id)
  select v_new, requirement_id, vendor_id, rfq_id, vendor_quotation_number, quotation_date, valid_until, currency_code,
    discount_amount, tax_amount, shipping_amount, other_costs, stated_total_amount, payment_terms, delivery_lead_time,
    lead_time_days, warranty_terms, incoterm, incoterm_place, vendor_sales_reference, commercial_notes,
    revision_number + 1, id
  from public.quotations where id = p_id;
  insert into public.quotation_items (quotation_id, line_no, requirement_item_id, product_id, category_id, description,
    specifications, quantity, unit_id, unit_price, discount_amount)
  select v_new, line_no, requirement_item_id, product_id, category_id, description,
    specifications, quantity, unit_id, unit_price, discount_amount
  from public.quotation_items where quotation_id = p_id;
  return v_new;
end $$;

create function public.withdraw_quotation(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  q public.quotations;
begin
  perform app.require_role(array['procurement']);
  select * into q from public.quotations where id = p_id for update;
  if q.status is distinct from 'active' then
    raise exception 'Only the active quotation can be withdrawn' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.quotations set status = 'withdrawn', withdraw_reason = trim(p_reason) where id = p_id;
end $$;

create function public.request_technical_review(p_requirement_id uuid, p_department text, p_quotation_id uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
  v_id uuid;
begin
  perform app.require_role(array['procurement']);
  select * into r from public.requirements where id = p_requirement_id for update;
  if r.status is distinct from 'in_progress' then
    raise exception 'Reviews can be requested only while the requirement is in progress' using errcode = 'check_violation';
  end if;
  if p_department not in ('rnd', 'developer')
     or not (r.technical_review_policy = p_department or r.technical_review_policy = 'both') then
    raise exception 'This requirement''s review policy does not include %', p_department using errcode = 'check_violation';
  end if;
  if p_quotation_id is not null and not exists (
    select 1 from public.quotations q where q.id = p_quotation_id and q.requirement_id = p_requirement_id and q.status = 'active'
  ) then
    raise exception 'Choose an active quotation of this requirement' using errcode = 'check_violation';
  end if;
  insert into public.technical_reviews (requirement_id, quotation_id, department)
  values (p_requirement_id, p_quotation_id, p_department)
  returning id into v_id;
  perform app.notify_role(p_department, 'technical_review_requested',
    'Technical review requested for ' || r.requirement_code, '/requirements/' || r.id, 'review_req:' || v_id);
  return v_id;
exception when unique_violation then
  raise exception 'A review by this department is already pending' using errcode = 'unique_violation';
end $$;

create function public.decide_technical_review(
  p_id uuid, p_decision text, p_technical_notes text default null,
  p_specification_gaps text default null, p_required_changes text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.technical_reviews;
  r public.requirements;
begin
  select * into t from public.technical_reviews where id = p_id for update;
  if t.id is null then
    raise exception 'Review not found' using errcode = 'no_data_found';
  end if;
  perform app.require_role(array[t.department]);
  if t.status <> 'pending' then
    raise exception 'This review is already decided' using errcode = 'check_violation';
  end if;
  if p_decision not in ('accepted', 'accepted_with_changes', 'rejected') then
    raise exception 'Choose accepted, accepted with changes or rejected' using errcode = 'check_violation';
  end if;
  if p_decision <> 'accepted' and length(trim(coalesce(p_required_changes, ''))) = 0 then
    raise exception 'Describe the required changes' using errcode = 'check_violation';
  end if;
  update public.technical_reviews
  set status = p_decision, reviewer_id = auth.uid(), decided_at = now(),
      technical_notes = nullif(trim(p_technical_notes), ''),
      specification_gaps = nullif(trim(p_specification_gaps), ''),
      required_changes = nullif(trim(p_required_changes), '')
  where id = p_id;
  select * into r from public.requirements where id = t.requirement_id;
  if r.procurement_owner_id is not null then
    perform app.notify(r.procurement_owner_id, 'technical_review_decided',
      'Technical review of ' || r.requirement_code || ': ' || replace(p_decision, '_', ' '),
      '/requirements/' || r.id, 'review_done:' || p_id);
  end if;
end $$;

create function public.set_action_item_status(p_id uuid, p_status text, p_notes text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.action_items;
begin
  select * into a from public.action_items where id = p_id for update;
  if a.id is null or not app.is_active_user() or auth.uid() not in (a.assigned_to, a.created_by) then
    raise exception 'Only the assignee or the creator can change this action item' using errcode = 'insufficient_privilege';
  end if;
  if p_status not in ('open', 'in_progress', 'done', 'cancelled') then
    raise exception 'Unknown status %', p_status using errcode = 'check_violation';
  end if;
  update public.action_items
  set status = p_status,
      completed_at = case when p_status = 'done' then now() end,
      completion_notes = coalesce(nullif(trim(p_notes), ''), completion_notes)
  where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Documents on quotations and activities
-- ---------------------------------------------------------------------------
alter table public.documents
  add column quotation_id uuid references public.quotations (id),
  add column activity_id uuid references public.activities (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id) = 1);
create index documents_quotation_idx on public.documents (quotation_id) where quotation_id is not null;
create index documents_activity_idx on public.documents (activity_id) where activity_id is not null;

-- The parent must be readable too (§4): quotation files are commercial, except technical
-- files that reviewers need (D-06); commercial activities are for commercial readers.
create or replace function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
    and (d.quotation_id is null
         or app.can_read_commercial()
         or (d.access_class = 'technical' and app.has_any_role(array['rnd', 'developer'])))
    and (d.activity_id is null
         or app.can_read_commercial()
         or exists (select 1 from public.activities a where a.id = d.activity_id and a.visibility = 'internal'))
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
                                vendor_id, project_id, requirement_id, quotation_id, activity_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end);
  return query select v_id, v_path;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers: updated_at/by and audit
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.rfqs for each row execute function app.set_updated();
create trigger set_updated before update on public.quotations for each row execute function app.set_updated();
create trigger set_updated before update on public.quotation_items for each row execute function app.set_updated();
create trigger set_updated before update on public.technical_reviews for each row execute function app.set_updated();
create trigger set_updated before update on public.activities for each row execute function app.set_updated();
create trigger set_updated before update on public.action_items for each row execute function app.set_updated();

create trigger audit after insert or update or delete on public.rfqs for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.quotations for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.quotation_items for each row execute function app.audit_row_change('quotation_id');
create trigger audit after insert or update or delete on public.technical_reviews for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.activities for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.activity_participants for each row execute function app.audit_row_change('activity_id');
create trigger audit after insert or update or delete on public.action_items for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.rfqs enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.technical_reviews enable row level security;
alter table public.activities enable row level security;
alter table public.activity_participants enable row level security;
alter table public.action_items enable row level security;

revoke all on public.rfqs, public.quotations, public.quotation_items, public.technical_reviews,
  public.activities, public.activity_participants, public.action_items,
  public.quotation_totals, public.quotation_technical_lines
from anon, authenticated;

-- Row 8: RFQs. Procurement writes; commercial roles read.
grant select on public.rfqs to authenticated;
grant insert (id, requirement_id, vendor_id, response_due_at, notes), update (response_due_at, notes), delete
on public.rfqs to authenticated;
create policy commercial_read on public.rfqs for select to authenticated using ((select app.can_read_commercial()));
create policy procurement_insert on public.rfqs for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.rfqs for update to authenticated
  using ((select app.has_role('procurement')) and status <> 'cancelled') with check ((select app.has_role('procurement')));
create policy procurement_delete_draft on public.rfqs for delete to authenticated
  using ((select app.has_role('procurement')) and status = 'draft');

-- Row 9: quotations. Commercial roles read; Procurement writes while active. Reviewers use the tracking view.
grant select on public.quotations, public.quotation_items, public.quotation_totals to authenticated;
grant insert (id, requirement_id, vendor_id, rfq_id, vendor_quotation_number, quotation_date, valid_until, currency_code,
              discount_amount, tax_amount, shipping_amount, other_costs, stated_total_amount, payment_terms,
              delivery_lead_time, lead_time_days, warranty_terms, incoterm, incoterm_place, vendor_sales_reference,
              commercial_notes),
      update (rfq_id, vendor_quotation_number, quotation_date, valid_until, currency_code,
              discount_amount, tax_amount, shipping_amount, other_costs, stated_total_amount, payment_terms,
              delivery_lead_time, lead_time_days, warranty_terms, incoterm, incoterm_place, vendor_sales_reference,
              commercial_notes)
on public.quotations to authenticated;
create policy commercial_read on public.quotations for select to authenticated using ((select app.can_read_commercial()));
create policy procurement_insert on public.quotations for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update_active on public.quotations for update to authenticated
  using ((select app.has_role('procurement')) and status = 'active') with check ((select app.has_role('procurement')) and status = 'active');

grant insert (quotation_id, line_no, requirement_item_id, product_id, category_id, description, specifications,
              quantity, unit_id, unit_price, discount_amount),
      update (requirement_item_id, product_id, category_id, description, specifications, quantity, unit_id,
              unit_price, discount_amount),
      delete
on public.quotation_items to authenticated;
create policy commercial_read on public.quotation_items for select to authenticated using ((select app.can_read_commercial()));
create policy procurement_insert on public.quotation_items for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.quotation_items for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));
create policy procurement_delete on public.quotation_items for delete to authenticated using ((select app.has_role('procurement')));

grant select on public.quotation_technical_lines to authenticated;
create policy tracking_read on public.quotations for select to app_tracking using (true);
create policy tracking_read on public.quotation_items for select to app_tracking using (true);
create policy tracking_read on public.vendors for select to app_tracking using (true);
create policy tracking_read on public.units for select to app_tracking using (true);
create policy tracking_read on public.products for select to app_tracking using (true);

-- Row 10: technical reviews. Read by all but Shipping and Warehouse; written only through functions.
grant select on public.technical_reviews to authenticated;
create policy reviewer_read on public.technical_reviews for select to authenticated
  using ((select app.has_any_role(array['admin', 'procurement', 'rnd', 'developer', 'project', 'approver'])));

-- Row 23: activities. Internal ones for every active user; commercial ones for commercial roles.
grant select on public.activities, public.activity_participants to authenticated;
grant insert (id, activity_type, title, occurred_at, project_id, vendor_id, requirement_id, visibility, agenda, notes, decisions),
      update (activity_type, title, occurred_at, project_id, vendor_id, requirement_id, visibility, agenda, notes, decisions)
on public.activities to authenticated;
create policy visible_read on public.activities for select to authenticated
  using ((select app.is_active_user()) and (visibility = 'internal' or (select app.can_read_commercial())));
create policy own_insert on public.activities for insert to authenticated
  with check ((select app.is_active_user()) and created_by = (select auth.uid())
              and (visibility = 'internal' or (select app.has_any_role(array['procurement', 'approver']))));
create policy own_update on public.activities for update to authenticated
  using (created_by = (select auth.uid()) and (select app.is_active_user()))
  with check (visibility = 'internal' or (select app.has_any_role(array['procurement', 'approver'])));

grant insert (activity_id, user_id, vendor_contact_id, external_name, external_organization), delete
on public.activity_participants to authenticated;
create policy visible_read on public.activity_participants for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id));
create policy creator_insert on public.activity_participants for insert to authenticated
  with check (exists (select 1 from public.activities a where a.id = activity_id and a.created_by = (select auth.uid())));
create policy creator_delete on public.activity_participants for delete to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id and a.created_by = (select auth.uid())));

-- Row 24: action items. Everyone reads and creates; the assignee or creator updates.
grant select on public.action_items to authenticated;
grant insert (activity_id, project_id, vendor_id, requirement_id, title, description, assigned_to, due_date, priority),
      update (title, description, assigned_to, due_date, priority)
on public.action_items to authenticated;
create policy visible_read on public.action_items for select to authenticated
  using ((select app.is_active_user())
         and (activity_id is null or exists (select 1 from public.activities a where a.id = activity_id)));
create policy active_insert on public.action_items for insert to authenticated
  with check ((select app.is_active_user()) and created_by = (select auth.uid())
              and (activity_id is null or exists (select 1 from public.activities a where a.id = activity_id)));
create policy owner_update on public.action_items for update to authenticated
  using ((select app.is_active_user()) and (select auth.uid()) in (assigned_to, created_by))
  with check ((select app.is_active_user()));

grant execute on function
  public.send_rfq(uuid), public.set_rfq_outcome(uuid, text), public.create_quotation_revision(uuid),
  public.withdraw_quotation(uuid, text), public.request_technical_review(uuid, text, uuid),
  public.decide_technical_review(uuid, text, text, text, text), public.set_action_item_status(uuid, text, text)
to authenticated;
grant execute on function app.is_sourcing(uuid) to authenticated;
revoke execute on function
  app.guard_quotation_item(), app.mark_rfq_responded(), app.guard_sourcing_insert(), app.guard_decided_review(),
  app.notify_action_item_assignee()
from public, anon, authenticated;
