-- Milestone 2: vendors, products, locations, projects, requirements.
-- Rules: docs/DATABASE_SCHEMA.md §3.2–3.5, docs/RLS_PERMISSION_MATRIX.md rows 3–7.

-- ---------------------------------------------------------------------------
-- Vendors
-- ---------------------------------------------------------------------------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  vendor_code text not null check (vendor_code ~ '^[A-Z0-9-]{2,20}$'),
  name text not null check (length(trim(name)) > 0),
  legal_name text,
  vendor_type text not null check (vendor_type in ('principal', 'distributor', 'reseller', 'service_provider', 'logistics')),
  country_code char(2) check (country_code ~ '^[A-Z]{2}$'),
  address text,
  website text,
  email text,
  phone text,
  tax_id text,
  payment_terms text,
  default_currency_code char(3) references public.currencies (code),
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive', 'blocked')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index vendors_code_key on public.vendors (vendor_code);
create unique index vendors_tax_id_key on public.vendors (lower(tax_id)) where tax_id is not null;
create index vendors_name_trgm_idx on public.vendors using gin (lower(name) extensions.gin_trgm_ops);

create table public.vendor_categories (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  category_id uuid not null references public.categories (id),
  primary key (vendor_id, category_id)
);

create table public.vendor_contacts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  job_title text,
  email text,
  phone text,
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index vendor_contacts_primary_key on public.vendor_contacts (vendor_id) where is_primary;

-- D-37 / Q-5: optional. Separate table so only commercial roles can read it.
create table public.vendor_bank_accounts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id),
  bank_name text not null,
  account_name text not null,
  account_number text not null,
  swift_code text check (swift_code is null or swift_code ~ '^[A-Z0-9]{8}([A-Z0-9]{3})?$'),
  bank_address text,
  currency_code char(3) not null references public.currencies (code),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);

-- ---------------------------------------------------------------------------
-- Products and locations
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text,
  name text not null check (length(trim(name)) > 0),
  category_id uuid not null references public.categories (id),
  brand text,
  model text,
  part_number text,
  tracking_type text not null check (tracking_type in ('bulk', 'serial', 'license', 'non_stock')),
  unit_id uuid not null references public.units (id),
  minimum_stock numeric(14, 3) check (minimum_stock is null or minimum_stock >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index products_sku_key on public.products (lower(sku)) where sku is not null;
create index products_name_trgm_idx on public.products using gin (lower(name) extensions.gin_trgm_ops);

create table public.inventory_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9-]{2,20}$'),
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index inventory_locations_code_key on public.inventory_locations (code);

-- ---------------------------------------------------------------------------
-- Projects (D-36: only Procurement creates them; every user can read them, D-26)
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  project_code text not null check (project_code ~ '^[A-Za-z0-9._-]{2,30}$'),
  name text not null check (length(trim(name)) > 0),
  client_name text,
  description text,
  status text not null default 'active' check (status in ('planned', 'active', 'on_hold', 'completed', 'cancelled')),
  start_date date,
  target_end_date date check (target_end_date is null or start_date is null or target_end_date >= start_date),
  project_manager_id uuid references public.profiles (id),
  client_contract_number text,
  client_contract_date date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index projects_code_key on public.projects (lower(project_code));

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  project_role text,
  added_at timestamptz not null default now(),
  added_by uuid default auth.uid(),
  primary key (project_id, user_id)
);

create function app.is_project_lead_or_member(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (p.project_manager_id = auth.uid()
           or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  )
$$;

create function app.is_project_manager(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and exists (
    select 1 from public.projects p where p.id = p_project_id and p.project_manager_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------------
-- Requirements (BR-01, BR-03, D-05)
-- ---------------------------------------------------------------------------
create table public.requirements (
  id uuid primary key default gen_random_uuid(),
  requirement_code text unique,
  project_id uuid references public.projects (id),
  is_internal boolean not null default false,
  title text not null check (length(trim(title)) > 0),
  description text,
  justification text,
  requesting_department_id uuid references public.departments (id),
  requested_by uuid not null default auth.uid() references public.profiles (id),
  procurement_owner_id uuid references public.profiles (id),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  required_by_date date,
  technical_review_policy text check (technical_review_policy in ('rnd', 'developer', 'both')),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'in_progress', 'completed', 'rejected', 'cancelled')),
  decision_comment text,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  check ((project_id is null) = is_internal),
  check (status not in ('rejected', 'cancelled') or length(trim(coalesce(decision_comment, ''))) > 0),
  check (status not in ('in_progress', 'completed') or (technical_review_policy is not null and procurement_owner_id is not null)),
  check (status = 'draft' or requirement_code is not null)
);
create index requirements_status_idx on public.requirements (status, required_by_date);
create index requirements_project_idx on public.requirements (project_id);
create index requirements_requested_by_idx on public.requirements (requested_by);

create table public.requirement_items (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.requirements (id) on delete cascade,
  line_no int not null check (line_no > 0),
  product_id uuid references public.products (id),
  category_id uuid not null references public.categories (id),
  description text not null check (length(trim(description)) > 0),
  specifications text,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_id uuid not null references public.units (id),
  preferred_brand text,
  preferred_model text,
  required_by_date date,
  is_cancelled boolean not null default false,
  cancel_reason text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, requirement_id),
  unique (requirement_id, line_no),
  check (not is_cancelled or length(trim(coalesce(cancel_reason, ''))) > 0)
);

-- Who may change a requirement's content: the requester while it is a draft;
-- Procurement while it is a draft or waiting for acceptance.
create function app.can_edit_requirement(p_requirement_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.requirements r
    where r.id = p_requirement_id
      and app.is_active_user()
      and ((r.status = 'draft' and r.requested_by = auth.uid())
           or (r.status in ('draft', 'submitted') and app.has_role('procurement')))
  )
$$;

-- Defense in depth: content is frozen once the requirement leaves draft/submitted.
create function app.guard_requirement_content() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  select r.status into v_status from public.requirements r
  where r.id = coalesce(new.requirement_id, old.requirement_id);
  if v_status not in ('draft', 'submitted') then
    raise exception 'Items cannot change once the requirement is %', replace(v_status, '_', ' ')
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

create trigger requirement_items_guard before insert or update or delete on public.requirement_items
  for each row execute function app.guard_requirement_content();

-- ---------------------------------------------------------------------------
-- Notifications helper (internal)
-- ---------------------------------------------------------------------------
create function app.notify(p_user_id uuid, p_type text, p_title text, p_link text, p_dedupe text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  values (p_user_id, p_type, p_title, p_link, p_dedupe)
  on conflict (dedupe_key) do nothing
$$;

create function app.notify_role(p_role text, p_type text, p_title text, p_link text, p_dedupe text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select ur.user_id, p_type, p_title, p_link, p_dedupe || ':' || ur.user_id
  from public.user_roles ur join public.profiles p on p.id = ur.user_id
  where ur.role_code = p_role and p.is_active and ur.user_id is distinct from auth.uid()
  on conflict (dedupe_key) do nothing
$$;

-- ---------------------------------------------------------------------------
-- Requirement workflow (status changes only here)
-- ---------------------------------------------------------------------------
create function public.submit_requirement(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
begin
  select * into r from public.requirements where id = p_id for update;
  if r.id is null or not app.is_active_user() then
    raise exception 'Requirement not found' using errcode = 'no_data_found';
  end if;
  if r.requested_by <> auth.uid() and not app.has_role('procurement') then
    raise exception 'Only the requester or Procurement can submit this requirement' using errcode = 'insufficient_privilege';
  end if;
  if r.status <> 'draft' then
    raise exception 'Only a draft can be submitted' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.requirement_items i where i.requirement_id = p_id and not i.is_cancelled) then
    raise exception 'Add at least one item before submitting' using errcode = 'check_violation';
  end if;
  update public.requirements
  set status = 'submitted', submitted_at = now(),
      requirement_code = coalesce(requirement_code, app.next_document_number('REQ'))
  where id = p_id
  returning * into r;
  perform app.notify_role('procurement', 'requirement_submitted',
    r.requirement_code || ' is waiting for acceptance: ' || r.title,
    '/requirements/' || r.id, 'req_submitted:' || r.id);
  return r.requirement_code;
end $$;

create function public.accept_requirement(p_id uuid, p_review_policy text, p_owner_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
  v_owner uuid := coalesce(p_owner_id, auth.uid());
begin
  perform app.require_role(array['procurement']);
  select * into r from public.requirements where id = p_id for update;
  if r.status is distinct from 'submitted' then
    raise exception 'Only a submitted requirement can be accepted' using errcode = 'check_violation';
  end if;
  if p_review_policy not in ('rnd', 'developer', 'both') then
    raise exception 'Choose who reviews the quotations technically (R&D, Developer or both)' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
                 where ur.user_id = v_owner and ur.role_code = 'procurement' and p.is_active) then
    raise exception 'The procurement owner must be an active Procurement user' using errcode = 'check_violation';
  end if;
  update public.requirements
  set status = 'in_progress', technical_review_policy = p_review_policy, procurement_owner_id = v_owner
  where id = p_id;
  perform app.notify(r.requested_by, 'requirement_accepted', r.requirement_code || ' was accepted by Procurement',
    '/requirements/' || r.id, 'req_accepted:' || r.id);
end $$;

create function public.reject_requirement(p_id uuid, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
begin
  perform app.require_role(array['procurement']);
  select * into r from public.requirements where id = p_id for update;
  if r.status is distinct from 'submitted' then
    raise exception 'Only a submitted requirement can be rejected' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_comment, ''))) = 0 then
    raise exception 'Give a reason for the rejection' using errcode = 'check_violation';
  end if;
  update public.requirements set status = 'rejected', decision_comment = trim(p_comment) where id = p_id;
  perform app.notify(r.requested_by, 'requirement_rejected', r.requirement_code || ' was rejected: ' || trim(p_comment),
    '/requirements/' || r.id, 'req_rejected:' || r.id);
end $$;

-- The "no open PR or PO" rule (BR-70) is added to this function in Milestone 4.
create function public.cancel_requirement(p_id uuid, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
  v_is_proc boolean := app.has_role('procurement');
begin
  select * into r from public.requirements where id = p_id for update;
  if r.id is null or not app.is_active_user() then
    raise exception 'Requirement not found' using errcode = 'no_data_found';
  end if;
  if not (v_is_proc and r.status in ('draft', 'submitted', 'in_progress'))
     and not (r.requested_by = auth.uid() and r.status in ('draft', 'submitted')) then
    raise exception 'This requirement cannot be cancelled by you in its current status' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_comment, ''))) = 0 then
    raise exception 'Give a reason for the cancellation' using errcode = 'check_violation';
  end if;
  update public.requirements
  set status = 'cancelled', decision_comment = trim(p_comment),
      requirement_code = coalesce(requirement_code, app.next_document_number('REQ'))
  where id = p_id;
end $$;

create function public.complete_requirement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role(array['procurement']);
  update public.requirements set status = 'completed' where id = p_id and status = 'in_progress';
  if not found then
    raise exception 'Only a requirement in progress can be completed' using errcode = 'check_violation';
  end if;
end $$;

grant execute on function
  public.submit_requirement(uuid), public.accept_requirement(uuid, text, uuid), public.reject_requirement(uuid, text),
  public.cancel_requirement(uuid, text), public.complete_requirement(uuid)
to authenticated;

-- Similar vendor names, to warn about duplicates before creating one (runs with the caller's rights).
create function public.find_similar_vendors(p_name text)
returns table (id uuid, vendor_code text, name text, score real)
language sql stable set search_path = '' as $$
  select v.id, v.vendor_code, v.name, extensions.similarity(lower(v.name), lower(p_name))
  from public.vendors v
  where lower(v.name) operator(extensions.%) lower(p_name) or lower(v.name) = lower(p_name)
  order by 4 desc
  limit 5
$$;
grant execute on function public.find_similar_vendors(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Documents can now belong to vendors, projects and requirements.
-- ---------------------------------------------------------------------------
alter table public.documents
  add column vendor_id uuid references public.vendors (id),
  add column project_id uuid references public.projects (id),
  add column requirement_id uuid references public.requirements (id);
alter table public.documents
  add constraint documents_one_parent check (num_nonnulls(vendor_id, project_id, requirement_id) = 1);
create index documents_vendor_idx on public.documents (vendor_id) where vendor_id is not null;
create index documents_project_idx on public.documents (project_id) where project_id is not null;
create index documents_requirement_idx on public.documents (requirement_id) where requirement_id is not null;

-- Who may attach files to a parent record (RLS_PERMISSION_MATRIX §4: "on parents the role can write").
create function app.can_attach_to(p_parent_type text, p_parent_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_parent_type
    when 'vendor' then app.has_role('procurement') and exists (select 1 from public.vendors where id = p_parent_id)
    when 'project' then app.has_role('procurement') or app.is_project_lead_or_member(p_parent_id)
    when 'requirement' then exists (
      select 1 from public.requirements r
      where r.id = p_parent_id and app.is_active_user()
        and (app.has_role('procurement') or r.requested_by = auth.uid())
        and r.status not in ('cancelled', 'rejected'))
    else false
  end
$$;

drop function public.create_document_upload(text, text, text, bigint);

create function public.create_document_upload(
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
                                vendor_id, project_id, requirement_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end);
  return query select v_id, v_path;
end $$;

grant execute on function public.create_document_upload(text, uuid, text, text, text, bigint) to authenticated;

-- Withdraw (never delete, D-33): the uploader or Procurement.
create function public.withdraw_document(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  if d.id is null or d.status <> 'active' or not app.can_read_document(d) then
    raise exception 'Document not found' using errcode = 'no_data_found';
  end if;
  if not (app.has_role('procurement')
          or (d.created_by = auth.uid() and d.access_class in ('general', 'technical', 'logistics'))) then
    raise exception 'Only the uploader or Procurement can withdraw this document' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.documents
  set status = 'withdrawn', withdrawn_at = now(), withdrawn_by = auth.uid(), withdraw_reason = trim(p_reason)
  where id = p_id;
end $$;
grant execute on function public.withdraw_document(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers: updated_at/by and audit
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.vendors for each row execute function app.set_updated();
create trigger set_updated before update on public.vendor_contacts for each row execute function app.set_updated();
create trigger set_updated before update on public.vendor_bank_accounts for each row execute function app.set_updated();
create trigger set_updated before update on public.products for each row execute function app.set_updated();
create trigger set_updated before update on public.inventory_locations for each row execute function app.set_updated();
create trigger set_updated before update on public.projects for each row execute function app.set_updated();
create trigger set_updated before update on public.requirements for each row execute function app.set_updated();
create trigger set_updated before update on public.requirement_items for each row execute function app.set_updated();

create trigger audit after insert or update or delete on public.vendors for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.vendor_categories for each row execute function app.audit_row_change('vendor_id');
create trigger audit after insert or update or delete on public.vendor_contacts for each row execute function app.audit_row_change('vendor_id');
create trigger audit after insert or update or delete on public.vendor_bank_accounts for each row execute function app.audit_row_change('vendor_id');
create trigger audit after insert or update or delete on public.products for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.inventory_locations for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.projects for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.project_members for each row execute function app.audit_row_change('project_id');
create trigger audit after insert or update or delete on public.requirements for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.requirement_items for each row execute function app.audit_row_change('requirement_id');

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.vendors enable row level security;
alter table public.vendor_categories enable row level security;
alter table public.vendor_contacts enable row level security;
alter table public.vendor_bank_accounts enable row level security;
alter table public.products enable row level security;
alter table public.inventory_locations enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.requirements enable row level security;
alter table public.requirement_items enable row level security;

revoke all on public.vendors, public.vendor_categories, public.vendor_contacts, public.vendor_bank_accounts,
  public.products, public.inventory_locations, public.projects, public.project_members,
  public.requirements, public.requirement_items
from anon, authenticated;

grant select on public.vendors, public.vendor_categories, public.vendor_contacts, public.products,
  public.inventory_locations, public.projects, public.project_members, public.requirements, public.requirement_items
to authenticated;

create policy read_active on public.vendors for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.vendor_categories for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.vendor_contacts for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.products for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.inventory_locations for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.projects for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.project_members for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.requirements for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.requirement_items for select to authenticated using ((select app.is_active_user()));

-- Vendors: Procurement maintains them (no deletes; deactivate or block).
grant insert (vendor_code, name, legal_name, vendor_type, country_code, address, website, email, phone, tax_id,
              payment_terms, default_currency_code, notes),
      update (name, legal_name, vendor_type, country_code, address, website, email, phone, tax_id,
              payment_terms, default_currency_code, notes, status)
on public.vendors to authenticated;
create policy procurement_insert on public.vendors for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.vendors for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));

grant insert, delete on public.vendor_categories to authenticated;
create policy procurement_insert on public.vendor_categories for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_delete on public.vendor_categories for delete to authenticated using ((select app.has_role('procurement')));

grant insert (vendor_id, name, job_title, email, phone, is_primary, notes),
      update (name, job_title, email, phone, is_primary, notes), delete
on public.vendor_contacts to authenticated;
create policy procurement_insert on public.vendor_contacts for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.vendor_contacts for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));
create policy procurement_delete on public.vendor_contacts for delete to authenticated using ((select app.has_role('procurement')));

grant select,
      insert (vendor_id, bank_name, account_name, account_number, swift_code, bank_address, currency_code),
      update (bank_name, account_name, account_number, swift_code, bank_address, currency_code, is_active)
on public.vendor_bank_accounts to authenticated;
create policy commercial_read on public.vendor_bank_accounts for select to authenticated using ((select app.can_read_commercial()));
create policy procurement_insert on public.vendor_bank_accounts for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.vendor_bank_accounts for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));

-- Products: Procurement and Warehouse.
grant insert (sku, name, category_id, brand, model, part_number, tracking_type, unit_id, minimum_stock, description),
      update (sku, name, category_id, brand, model, part_number, unit_id, minimum_stock, description, is_active)
on public.products to authenticated;
create policy maintain_insert on public.products for insert to authenticated
  with check ((select app.has_any_role(array['procurement', 'warehouse'])));
create policy maintain_update on public.products for update to authenticated
  using ((select app.has_any_role(array['procurement', 'warehouse'])))
  with check ((select app.has_any_role(array['procurement', 'warehouse'])));

-- Locations: Admin and Warehouse.
grant insert (code, name, description), update (name, description, is_active) on public.inventory_locations to authenticated;
create policy maintain_insert on public.inventory_locations for insert to authenticated
  with check ((select app.has_any_role(array['admin', 'warehouse'])));
create policy maintain_update on public.inventory_locations for update to authenticated
  using ((select app.has_any_role(array['admin', 'warehouse'])))
  with check ((select app.has_any_role(array['admin', 'warehouse'])));

-- Projects: Procurement creates (D-36); Procurement, the PM and members update.
grant insert (id, project_code, name, client_name, description, status, start_date, target_end_date, project_manager_id,
              client_contract_number, client_contract_date),
      update (name, client_name, description, status, start_date, target_end_date, project_manager_id,
              client_contract_number, client_contract_date)
on public.projects to authenticated;
create policy procurement_insert on public.projects for insert to authenticated with check ((select app.has_role('procurement')));
create policy team_update on public.projects for update to authenticated
  using ((select app.has_role('procurement')) or app.is_project_lead_or_member(id))
  with check ((select app.has_role('procurement')) or app.is_project_lead_or_member(id));

grant insert (project_id, user_id, project_role), delete on public.project_members to authenticated;
create policy lead_insert on public.project_members for insert to authenticated
  with check ((select app.has_role('procurement')) or app.is_project_manager(project_id));
create policy lead_delete on public.project_members for delete to authenticated
  using ((select app.has_role('procurement')) or app.is_project_manager(project_id));

-- Requirements: any active user creates; content changes per app.can_edit_requirement; status only via functions.
grant insert (id, project_id, is_internal, title, description, justification, requesting_department_id, priority, required_by_date),
      update (project_id, is_internal, title, description, justification, requesting_department_id, priority, required_by_date),
      delete
on public.requirements to authenticated;
create policy any_active_insert on public.requirements for insert to authenticated
  with check ((select app.is_active_user()) and requested_by = (select auth.uid()) and status = 'draft');
create policy editor_update on public.requirements for update to authenticated
  using (app.can_edit_requirement(id)) with check (app.can_edit_requirement(id));
create policy requester_delete_draft on public.requirements for delete to authenticated
  using (status = 'draft' and requested_by = (select auth.uid()) and (select app.is_active_user()));

grant insert (requirement_id, line_no, product_id, category_id, description, specifications, quantity, unit_id,
              preferred_brand, preferred_model, required_by_date),
      update (product_id, category_id, description, specifications, quantity, unit_id,
              preferred_brand, preferred_model, required_by_date, is_cancelled, cancel_reason),
      delete
on public.requirement_items to authenticated;
create policy editor_insert on public.requirement_items for insert to authenticated with check (app.can_edit_requirement(requirement_id));
create policy editor_update on public.requirement_items for update to authenticated
  using (app.can_edit_requirement(requirement_id)) with check (app.can_edit_requirement(requirement_id));
create policy editor_delete on public.requirement_items for delete to authenticated using (app.can_edit_requirement(requirement_id));

grant execute on function
  app.is_project_lead_or_member(uuid), app.is_project_manager(uuid), app.can_edit_requirement(uuid), app.can_attach_to(text, uuid)
to authenticated;
revoke execute on function
  app.notify(uuid, text, text, text, text), app.notify_role(text, text, text, text, text), app.guard_requirement_content()
from public, anon, authenticated;

-- Uploader name on document lists.
alter table public.documents
  add constraint documents_created_by_fkey foreign key (created_by) references public.profiles (id);
