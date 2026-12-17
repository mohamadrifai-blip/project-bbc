-- Milestone 1 access rules. Self-contained: creates its own users and rolls back.
begin;
select plan(30);

-- Test users ------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 't-admin@example.test',   '{"full_name":"T Admin"}'),
  ('00000000-0000-0000-0000-0000000000a2', 't-proc@example.test',    '{"full_name":"T Procurement"}'),
  ('00000000-0000-0000-0000-0000000000a3', 't-wh@example.test',      '{"full_name":"T Warehouse"}'),
  ('00000000-0000-0000-0000-0000000000a4', 't-appr@example.test',    '{"full_name":"T Approver"}'),
  ('00000000-0000-0000-0000-0000000000a5', 't-rnd@example.test',     '{"full_name":"T RnD"}'),
  ('00000000-0000-0000-0000-0000000000a6', 't-gone@example.test',    '{"full_name":"T Inactive"}'),
  ('00000000-0000-0000-0000-0000000000a7', 't-norole@example.test',  '{"full_name":"T No Role"}');

insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'),
  ('00000000-0000-0000-0000-0000000000a2', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a3', 'warehouse'),
  ('00000000-0000-0000-0000-0000000000a4', 'approver'),
  ('00000000-0000-0000-0000-0000000000a5', 'rnd'),
  ('00000000-0000-0000-0000-0000000000a6', 'procurement');
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a6';

insert into public.notifications (user_id, type, title) values
  ('00000000-0000-0000-0000-0000000000a3', 'test', 'For warehouse'),
  ('00000000-0000-0000-0000-0000000000a4', 'test', 'For approver');

insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000000f1', 'T-VENDOR', 'Test Vendor', 'principal');
insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size, status, vendor_id) values
  ('00000000-0000-0000-0000-0000000000d1', 'po_signed',    'commercial', 'po.pdf',  'd1/po.pdf',  'application/pdf', 10, 'active', '00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000d2', 'packing_list', 'logistics',  'pl.pdf',  'd2/pl.pdf',  'application/pdf', 10, 'active', '00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000d3', 'datasheet',    'technical',  'ds.pdf',  'd3/ds.pdf',  'application/pdf', 10, 'active', '00000000-0000-0000-0000-0000000000f1');

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Structure -------------------------------------------------------------------
select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0::bigint,
  'every public table has RLS enabled');
select is(
  (select count(*) from public.profiles where id::text like '00000000-0000-0000-0000-0000000000a%'), 7::bigint,
  'a profile is created for each new auth user');

-- anon ------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.companies', '42501', null, 'anon cannot read companies');
reset role;

-- Active and inactive users ----------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
select is((select count(*) from public.roles), 9::bigint, 'an active user reads the roles');
select is((select count(*) from public.audit_logs), 0::bigint, 'warehouse cannot read the audit log');
select is((select count(*) from public.notifications), 1::bigint, 'a user sees only their own notifications');
select throws_ok(
  $$insert into public.companies (code, legal_name, country_code) values ('XX', 'Nope', 'ID')$$,
  '42501', null, 'non-admin cannot create a company');
select is((select app.can_read_commercial()), false, 'warehouse cannot read commercial data');
select is((select count(*) from public.documents where access_class = 'commercial'), 0::bigint,
  'warehouse cannot see a commercial document');
select is((select count(*) from public.documents where access_class = 'logistics'), 1::bigint,
  'warehouse sees a logistics document');
select throws_ok($$select * from public.create_document_upload('vendor', '00000000-0000-0000-0000-0000000000f1', 'quotation', 'q.pdf', 'application/pdf', 100)$$,
  '42501', null, 'warehouse cannot upload a commercial document');
select throws_ok($$select app.next_document_number('PO')$$, '42501', null,
  'users cannot call the numbering function directly');
select throws_ok($$select * from public.document_sequences$$, '42501', null,
  'users cannot read the sequences table');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a6');
set local role authenticated;
select is((select count(*) from public.profiles), 0::bigint, 'an inactive user reads nothing');
select is((select app.has_role('procurement')), false, 'an inactive user holds no role');
reset role;

-- Role changes apply without signing in again ---------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a7');
set local role authenticated;
select is((select app.has_role('shipping')), false, 'no role before the grant');
reset role;
insert into public.user_roles (user_id, role_code) values ('00000000-0000-0000-0000-0000000000a7', 'shipping');
set local role authenticated;
select is((select app.has_role('shipping')), true, 'the role applies on the next request');
reset role;

-- R&D and approver document access ---------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a5');
set local role authenticated;
select is((select count(*) from public.documents), 1::bigint, 'R&D sees only the technical document');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select is((select count(*) from public.documents), 3::bigint, 'the approver sees all three documents');
reset role;

-- Procurement upload flow -------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
create temp table up on commit drop as
  select * from public.create_document_upload('vendor', '00000000-0000-0000-0000-0000000000f1', 'quotation', 'Vendor Quote (v2).pdf', 'application/pdf', 1000);
select ok((select storage_path from up) ~ '^[0-9a-f-]{36}/Vendor_Quote_v2_.pdf$', 'the storage path is sanitized');
select is((select app.can_upload_object((select storage_path from up))), true,
  'the uploader may put the file at the reserved path');
select throws_ok($$select public.confirm_document_upload((select document_id from up))$$, 'P0002', null,
  'confirm fails before the file exists');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
select is((select app.can_upload_object((select storage_path from up))), false,
  'another user cannot use the reserved path');
reset role;

-- Admin, audit and guards -------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into public.companies (code, legal_name, country_code) values ('T-ID', 'PT Test', 'ID');
select is(
  (select actor_user_id::text from public.audit_logs where table_name = 'companies' and after_data ->> 'code' = 'T-ID'),
  '00000000-0000-0000-0000-0000000000a1', 'the audit row records the acting admin');
select throws_ok($$update public.audit_logs set table_name = 'x'$$, '42501', null, 'admin cannot change the audit log');
select throws_ok($$delete from public.audit_logs$$, '42501', null, 'admin cannot delete audit rows');
select throws_ok(
  $$update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'admin cannot deactivate themselves');
select throws_ok(
  $$delete from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000a1' and role_code = 'admin'$$,
  '23514', null, 'admin cannot remove their own admin role');
reset role;

-- Numbering ---------------------------------------------------------------------
select ok(
  app.next_document_number('TST') <> app.next_document_number('TST')
  and app.next_document_number('TST') ~ '^TST-[0-9]{4}-[0-9]{4}$',
  'numbers are unique and formatted PREFIX-YYYY-NNNN');

select * from finish();
rollback;
