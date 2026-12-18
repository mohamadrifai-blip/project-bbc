-- Vendor locations and offerings, and the rules that keep company codes stable.
begin;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'vl-proc@example.test',  '{"full_name":"VL Procurement"}'),
  ('00000000-0000-0000-0000-0000000004a2', 'vl-wh@example.test',    '{"full_name":"VL Warehouse"}'),
  ('00000000-0000-0000-0000-0000000004a3', 'vl-admin@example.test', '{"full_name":"VL Admin"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000004a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000004a2', 'warehouse'),
  ('00000000-0000-0000-0000-0000000004a3', 'admin');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000004f1', 'VLV1', 'VL Vendor', 'principal');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000004c1', 'VLC', 'VL Company', 'ID');
insert into public.products (id, name, category_id, tracking_type, unit_id) values
  ('00000000-0000-0000-0000-0000000004b1', 'VL Switch', (select id from public.categories limit 1), 'bulk', (select id from public.units limit 1));

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated"}';
select lives_ok(
  $$insert into public.vendor_locations (vendor_id, location_type, name, country_code, address)
    values ('00000000-0000-0000-0000-0000000004f1', 'warehouse', 'Hong Kong warehouse', 'HK', 'Kwai Chung')$$,
  'procurement adds a vendor location');
select throws_ok(
  $$insert into public.vendor_locations (vendor_id, location_type, name)
    values ('00000000-0000-0000-0000-0000000004f1', 'moon base', 'Nowhere')$$,
  '23514', null, 'the location type must be one of the known types');
select lives_ok(
  $$insert into public.vendor_products (vendor_id, product_id, vendor_part_number)
    values ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1', 'HK-SW-24')$$,
  'procurement lists a product a vendor offers');
select throws_ok(
  $$insert into public.vendor_products (vendor_id, product_id)
    values ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1')$$,
  '23505', null, 'the same product is not listed twice for one vendor');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a2","role":"authenticated"}';
select results_eq($$select count(*)::int from public.vendor_locations$$, array[1], 'the warehouse can read locations');
select throws_ok(
  $$insert into public.vendor_locations (vendor_id, location_type, name)
    values ('00000000-0000-0000-0000-0000000004f1', 'office', 'Nope')$$,
  '42501', null, 'the warehouse cannot add a location');

-- Company codes: admin only, never changed, never deleted.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a3","role":"authenticated"}';
select ok(
  exists (select 1 from public.audit_logs where table_name = 'vendor_locations' and record_id = '00000000-0000-0000-0000-0000000004f1'::text),
  'a location change is in the vendor''s history, which admins can read');

select throws_ok(
  $$update public.companies set code = 'NEWCODE' where id = '00000000-0000-0000-0000-0000000004c1'$$,
  '42501', null, 'a company code cannot be changed, even by an admin');
select throws_ok(
  $$delete from public.companies where id = '00000000-0000-0000-0000-0000000004c1'$$,
  '42501', null, 'a company cannot be deleted, even by an admin');
select lives_ok(
  $$update public.companies set is_active = false where id = '00000000-0000-0000-0000-0000000004c1'$$,
  'a company can be deactivated instead');

select * from finish();
rollback;
