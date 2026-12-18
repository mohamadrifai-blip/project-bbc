-- Vendor locations and vendor offerings.
--
-- Locations: a vendor's own address and country stay on the vendor and are its headquarters; this
-- table holds the other places (branch, warehouse, office, other) so nothing is stored twice.
-- Offerings: which catalog products a vendor supplies, with the vendor's own part number. The catalog
-- (public.products) stays one row per thing we buy; prices stay on quotations.

create table public.vendor_locations (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  location_type text not null check (location_type in ('branch', 'warehouse', 'office', 'other')),
  name text not null check (length(trim(name)) > 0),
  country_code char(2) check (country_code ~ '^[A-Z]{2}$'),
  address text,
  phone text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create index vendor_locations_vendor_idx on public.vendor_locations (vendor_id);

create table public.vendor_products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  product_id uuid not null references public.products (id),
  vendor_part_number text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid
);
create unique index vendor_products_key on public.vendor_products (vendor_id, product_id);
create index vendor_products_product_idx on public.vendor_products (product_id);

create trigger set_updated before update on public.vendor_locations for each row execute function app.set_updated();
create trigger set_updated before update on public.vendor_products for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.vendor_locations for each row execute function app.audit_row_change('vendor_id');
create trigger audit after insert or update or delete on public.vendor_products for each row execute function app.audit_row_change('vendor_id');

alter table public.vendor_locations enable row level security;
alter table public.vendor_products enable row level security;
revoke all on public.vendor_locations, public.vendor_products from public, anon, authenticated;
grant select on public.vendor_locations, public.vendor_products to authenticated;
create policy read_active on public.vendor_locations for select to authenticated using ((select app.is_active_user()));
create policy read_active on public.vendor_products for select to authenticated using ((select app.is_active_user()));

-- Same people as vendor contacts: Procurement.
grant insert (vendor_id, location_type, name, country_code, address, phone),
      update (location_type, name, country_code, address, phone), delete
on public.vendor_locations to authenticated;
create policy procurement_insert on public.vendor_locations for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.vendor_locations for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));
create policy procurement_delete on public.vendor_locations for delete to authenticated using ((select app.has_role('procurement')));

grant insert (vendor_id, product_id, vendor_part_number, notes),
      update (vendor_part_number, notes, is_active), delete
on public.vendor_products to authenticated;
create policy procurement_insert on public.vendor_products for insert to authenticated with check ((select app.has_role('procurement')));
create policy procurement_update on public.vendor_products for update to authenticated
  using ((select app.has_role('procurement'))) with check ((select app.has_role('procurement')));
create policy procurement_delete on public.vendor_products for delete to authenticated using ((select app.has_role('procurement')));
