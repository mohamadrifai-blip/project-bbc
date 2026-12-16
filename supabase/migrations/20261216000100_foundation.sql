-- Milestone 1: foundation and access control.
-- Identity, roles, master lists, companies, documents, notifications, audit log, numbering.
-- Rules: docs/DATABASE_SCHEMA.md (§1, §3.1, §3.2, §3.13) and docs/RLS_PERMISSION_MATRIX.md (§1, §4, §8).

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Default privileges: nothing is reachable through the API unless granted here.
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;

create schema app;
revoke all on schema app from public;
grant usage on schema app to authenticated;
alter default privileges in schema app revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------
create function app.set_updated() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create table public.roles (
  code text primary key,
  name text not null,
  description text,
  sort_order int not null
);

insert into public.roles (code, name, description, sort_order) values
  ('admin',       'Admin',                 'Users, role assignments, master lists, audit review. Reads commercial data.', 1),
  ('procurement', 'Procurement',           'Vendors, sourcing, PR, PO, invoices, payments, licenses.', 2),
  ('rnd',         'R&D',                   'Technical reviews.', 3),
  ('developer',   'Developer',             'Technical reviews.', 4),
  ('project',     'Project',               'Projects, requirements, progress tracking.', 5),
  ('shipping',    'Shipping',              'Shipments and logistics documents.', 6),
  ('warehouse',   'Warehouse',             'Receiving, stock, locations, assets.', 7),
  ('approver',    'Management / Approver', 'Management overview and reports. Reads commercial data.', 8);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index departments_name_key on public.departments (lower(name));

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null check (length(trim(full_name)) > 0),
  email text not null,
  department_id uuid references public.departments (id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index profiles_email_key on public.profiles (lower(email));

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete restrict,
  role_code text not null references public.roles (code),
  granted_by uuid default auth.uid(),
  granted_at timestamptz not null default now(),
  primary key (user_id, role_code)
);

-- A profile for every auth user (invited users included).
create function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS helpers (RLS_PERMISSION_MATRIX §8.1). STABLE, SECURITY DEFINER, empty search_path.
-- ---------------------------------------------------------------------------
create function app.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_active
  )
$$;

create function app.has_any_role(codes text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = auth.uid() and p.is_active and ur.role_code = any (codes)
  )
$$;

create function app.has_role(code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_any_role(array[code])
$$;

-- D-26, D-28: who may read cost.
create function app.can_read_commercial() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_any_role(array['procurement', 'approver', 'admin'])
$$;

create function app.require_role(codes text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.has_any_role(codes) then
    raise exception 'This action needs one of the roles: %', array_to_string(codes, ', ')
      using errcode = 'insufficient_privilege';
  end if;
end $$;

grant execute on function
  app.is_active_user(), app.has_any_role(text[]), app.has_role(text),
  app.can_read_commercial(), app.require_role(text[])
to authenticated;

-- Guard against locking everyone out: an Admin cannot deactivate themselves
-- or remove their own admin role.
create function app.guard_profile_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id = auth.uid() and old.is_active and not new.is_active then
    raise exception 'You cannot deactivate your own account' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function app.guard_profile_update();
create trigger profiles_set_updated before update on public.profiles
  for each row execute function app.set_updated();

create function app.guard_user_role_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.user_id = auth.uid() and old.role_code = 'admin' then
    raise exception 'You cannot remove your own admin role' using errcode = 'check_violation';
  end if;
  return old;
end $$;

create trigger user_roles_guard before delete on public.user_roles
  for each row execute function app.guard_user_role_delete();

-- ---------------------------------------------------------------------------
-- Master lists and companies
-- ---------------------------------------------------------------------------
create table public.currencies (
  code char(3) primary key check (code ~ '^[A-Z]{3}$'),
  name text not null,
  minor_unit smallint not null default 2 check (minor_unit between 0 and 4),
  is_active boolean not null default true
);

insert into public.currencies (code, name, minor_unit) values
  ('IDR', 'Indonesian Rupiah', 2),
  ('USD', 'US Dollar', 2),
  ('SGD', 'Singapore Dollar', 2),
  ('EUR', 'Euro', 2);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[a-z0-9_]+$'),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index units_code_key on public.units (code);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index categories_name_key on public.categories (lower(name));

-- Q-10: the group companies that buy, pay and import.
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9-]{2,12}$'),
  legal_name text not null check (length(trim(legal_name)) > 0),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  tax_id text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index companies_code_key on public.companies (code);

create trigger departments_set_updated before update on public.departments
  for each row execute function app.set_updated();
create trigger units_set_updated before update on public.units
  for each row execute function app.set_updated();
create trigger categories_set_updated before update on public.categories
  for each row execute function app.set_updated();
create trigger companies_set_updated before update on public.companies
  for each row execute function app.set_updated();

-- ---------------------------------------------------------------------------
-- Documents (DATABASE_SCHEMA §3.13, RLS_PERMISSION_MATRIX §4)
-- Parent columns (vendor_id, project_id, …) arrive with their modules, together
-- with the "exactly one parent" CHECK and the parent part of can_read_document.
-- ---------------------------------------------------------------------------
create table public.document_types (
  code text primary key,
  name text not null,
  default_access_class text not null
    check (default_access_class in ('general', 'technical', 'commercial', 'financial', 'logistics'))
);

insert into public.document_types (code, name, default_access_class) values
  ('quotation',           'Quotation',                     'commercial'),
  ('technical_proposal',  'Technical proposal',            'technical'),
  ('datasheet',           'Datasheet',                     'technical'),
  ('purchase_order',      'Purchase order',                'commercial'),
  ('po_signed',           'Signed purchase order',         'commercial'),
  ('vendor_confirmation', 'Vendor confirmation',           'commercial'),
  ('invoice',             'Invoice',                       'financial'),
  ('tax_invoice',         'Tax invoice',                   'financial'),
  ('payment_proof',       'Payment proof',                 'financial'),
  ('packing_list',        'Packing list',                  'logistics'),
  ('commercial_invoice',  'Commercial invoice (shipping)', 'logistics'),
  ('awb_draft',           'Draft AWB',                     'logistics'),
  ('awb_bl',              'AWB / bill of lading',          'logistics'),
  ('customs',             'Customs document',              'logistics'),
  ('delivery_note',       'Delivery note',                 'logistics'),
  ('receiving_photo',     'Receiving photo',               'logistics'),
  ('license_certificate', 'License certificate',           'general'),
  ('contract',            'Contract',                      'commercial'),
  ('meeting_minutes',     'Meeting minutes',               'general'),
  ('other',               'Other',                         'general');

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  document_type text not null references public.document_types (code),
  access_class text not null
    check (access_class in ('general', 'technical', 'commercial', 'financial', 'logistics')),
  file_name text not null check (length(file_name) between 1 and 200),
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/msword', 'text/csv', 'application/zip'
  )),
  file_size bigint not null check (file_size > 0 and file_size <= 26214400),
  version int not null default 1 check (version >= 1),
  supersedes_document_id uuid unique references public.documents (id),
  status text not null default 'pending_upload'
    check (status in ('pending_upload', 'active', 'withdrawn')),
  withdrawn_at timestamptz,
  withdrawn_by uuid,
  withdraw_reason text,
  document_number text,
  document_date date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  check ((status = 'withdrawn') = (withdrawn_at is not null and withdraw_reason is not null))
);

create function app.can_read_access_class(access_class text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case access_class
    when 'general'    then app.is_active_user()
    when 'technical'  then app.is_active_user()
    when 'commercial' then app.can_read_commercial()
    when 'financial'  then app.can_read_commercial()
    when 'logistics'  then app.has_any_role(array['procurement', 'shipping', 'warehouse', 'project', 'approver'])
    else false
  end
$$;

create function app.can_upload_access_class(access_class text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case access_class
    when 'general'    then app.is_active_user()
    when 'technical'  then app.has_any_role(array['procurement', 'rnd', 'developer'])
    when 'commercial' then app.has_role('procurement')
    when 'financial'  then app.has_role('procurement')
    when 'logistics'  then app.has_any_role(array['procurement', 'shipping', 'warehouse'])
    else false
  end
$$;

-- Access class first; parent visibility is added as parent modules arrive.
create function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
$$;

grant execute on function
  app.can_read_access_class(text), app.can_upload_access_class(text), app.can_read_document(public.documents)
to authenticated;

-- Step 1 of an upload: reserve a path. The browser then uploads the file to that path
-- (allowed by the storage policy only for the caller's own pending row).
create function public.create_document_upload(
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
  v_path := v_id::text || '/' || left(regexp_replace(p_file_name, '[^A-Za-z0-9._-]+', '_', 'g'), 120);
  insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size);
  return query select v_id, v_path;
end $$;

-- Step 2: confirm once the object exists in storage.
create function public.confirm_document_upload(p_document_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_doc public.documents;
begin
  select * into v_doc from public.documents d where d.id = p_document_id for update;
  if v_doc.id is null or v_doc.created_by is distinct from auth.uid() or v_doc.status <> 'pending_upload' then
    raise exception 'No pending upload found' using errcode = 'no_data_found';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'documents' and o.name = v_doc.storage_path) then
    raise exception 'The file has not been uploaded yet' using errcode = 'no_data_found';
  end if;
  update public.documents set status = 'active' where id = p_document_id;
end $$;

grant execute on function
  public.create_document_upload(text, text, text, bigint), public.confirm_document_upload(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  type text not null,
  title text not null,
  body text,
  link_path text check (link_path is null or link_path like '/%'),
  dedupe_key text unique,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;

-- ---------------------------------------------------------------------------
-- Audit log (append-only, written only by the trigger)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_user_id uuid references public.profiles (id),
  table_name text not null,
  record_id text,
  action text not null check (action in ('insert', 'update', 'delete')),
  before_data jsonb,
  after_data jsonb,
  changed_columns text[]
);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id, occurred_at desc);
create index audit_logs_occurred_idx on public.audit_logs (occurred_at desc);

-- TG_ARGV[0]: the key column (default 'id').
create function app.audit_row_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := coalesce(tg_argv[0], 'id');
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_changed
    from jsonb_each(v_new) n
    where n.value is distinct from v_old -> n.key
      and n.key not in ('updated_at', 'updated_by');
    if v_changed is null then
      return new;  -- nothing but bookkeeping changed
    end if;
  end if;
  insert into public.audit_logs (actor_user_id, table_name, record_id, action, before_data, after_data, changed_columns)
  values (auth.uid(), tg_table_name, coalesce(v_new, v_old) ->> v_key, lower(tg_op), v_old, v_new, v_changed);
  return coalesce(new, old);
end $$;

create trigger audit after insert or update or delete on public.profiles
  for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.user_roles
  for each row execute function app.audit_row_change('user_id');
create trigger audit after insert or update or delete on public.departments
  for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.companies
  for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.currencies
  for each row execute function app.audit_row_change('code');
create trigger audit after insert or update or delete on public.units
  for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.categories
  for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.document_types
  for each row execute function app.audit_row_change('code');
create trigger audit after insert or update or delete on public.documents
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------------------
-- Numbering: PREFIX-YYYY-NNNN, year in Asia/Jakarta. The upsert takes a row lock,
-- so concurrent callers never get the same number. Called by workflow functions only.
-- ---------------------------------------------------------------------------
create table public.document_sequences (
  sequence_key text primary key,
  last_value int not null check (last_value >= 0)
);

create function app.next_document_number(p_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_year text := to_char(now() at time zone 'Asia/Jakarta', 'YYYY');
  v_key text := upper(p_prefix) || '-' || v_year;
  v_value int;
begin
  if p_prefix !~ '^[A-Za-z]{2,6}$' then
    raise exception 'Invalid number prefix %', p_prefix using errcode = 'invalid_parameter_value';
  end if;
  insert into public.document_sequences as s (sequence_key, last_value) values (v_key, 1)
  on conflict (sequence_key) do update set last_value = s.last_value + 1
  returning s.last_value into v_value;
  return v_key || '-' || lpad(v_value::text, 4, '0');
end $$;

-- ---------------------------------------------------------------------------
-- Row level security and grants
-- ---------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.currencies enable row level security;
alter table public.units enable row level security;
alter table public.categories enable row level security;
alter table public.companies enable row level security;
alter table public.document_types enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.document_sequences enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- Readable by every active user
grant select on public.roles, public.departments, public.profiles, public.user_roles,
  public.currencies, public.units, public.categories, public.companies, public.document_types
to authenticated;

create policy read_active on public.roles for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.departments for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.profiles for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.user_roles for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.currencies for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.units for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.categories for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.companies for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.document_types for select to authenticated using ((select app.is_active_user()));

-- Admin maintains users, roles and master lists. No deletes: deactivate instead.
grant update (full_name, department_id, is_active) on public.profiles to authenticated;
create policy admin_update on public.profiles for update to authenticated
  using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));

grant insert (user_id, role_code), delete on public.user_roles to authenticated;
create policy admin_insert on public.user_roles for insert to authenticated
  with check ((select app.has_role('admin')));
create policy admin_delete on public.user_roles for delete to authenticated
  using ((select app.has_role('admin')));

grant insert (name, is_active), update (name, is_active) on public.departments to authenticated;
grant insert (code, name, is_active), update (name, is_active) on public.units to authenticated;
grant insert (name, is_active), update (name, is_active) on public.categories to authenticated;
grant insert (code, name, minor_unit, is_active), update (name, minor_unit, is_active) on public.currencies to authenticated;
grant insert (code, legal_name, country_code, tax_id, address, is_active),
      update (legal_name, country_code, tax_id, address, is_active) on public.companies to authenticated;

create policy admin_insert on public.departments for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.departments for update to authenticated using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy admin_insert on public.units for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.units for update to authenticated using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy admin_insert on public.categories for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.categories for update to authenticated using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy admin_insert on public.currencies for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.currencies for update to authenticated using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy admin_insert on public.companies for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.companies for update to authenticated using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));

-- Documents: read by access class; written only through the functions above.
grant select on public.documents to authenticated;
create policy read_by_class on public.documents for select to authenticated
  using (app.can_read_document(documents));

-- Notifications: own rows; only read_at can change.
grant select, update (read_at) on public.notifications to authenticated;
create policy own_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and (select app.is_active_user()));
create policy own_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and (select app.is_active_user()))
  with check (user_id = (select auth.uid()));

-- Audit log: Admin and Approver read; nobody writes directly.
grant select on public.audit_logs to authenticated;
create policy admin_approver_read on public.audit_logs for select to authenticated
  using ((select app.has_any_role(array['admin', 'approver'])));

-- document_sequences: no grants at all.

-- ---------------------------------------------------------------------------
-- Storage: one private bucket. Access follows the documents row, never the path.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 26214400, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/msword', 'text/csv', 'application/zip'
]);

create policy documents_read on storage.objects for select to authenticated
  using (
    bucket_id = 'documents'
    and exists (
      select 1 from public.documents d
      where d.storage_path = storage.objects.name and app.can_read_document(d)
    )
  );

-- Pending rows are not readable through RLS, so the check runs as definer.
create function app.can_upload_object(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and exists (
    select 1 from public.documents d
    where d.storage_path = p_name and d.status = 'pending_upload' and d.created_by = auth.uid()
  )
$$;
grant execute on function app.can_upload_object(text) to authenticated;

create policy documents_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and app.can_upload_object(name));

-- Internal functions: callable only by triggers and other definer functions.
revoke execute on function
  app.next_document_number(text), app.handle_new_user(), app.audit_row_change(),
  app.set_updated(), app.guard_profile_update(), app.guard_user_role_delete()
from public, anon, authenticated;
