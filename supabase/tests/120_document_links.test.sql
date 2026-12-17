-- External links: same parent and access-class rules as files, http(s) only.
begin;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000003a1', 'ln-proc@example.test', '{"full_name":"LN Procurement"}'),
  ('00000000-0000-0000-0000-0000000003a2', 'ln-wh@example.test',   '{"full_name":"LN Warehouse"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000003a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000003a2', 'warehouse');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000003f1', 'LNV1', 'LN Vendor', 'principal');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a1","role":"authenticated"}';
select lives_ok(
  $$select public.create_document_link('vendor', '00000000-0000-0000-0000-0000000003f1', 'general', 'Website', 'https://example.com')$$,
  'procurement adds a general link');
select lives_ok(
  $$select public.create_document_link('vendor', '00000000-0000-0000-0000-0000000003f1', 'commercial', 'Price sheet', 'https://docs.google.com/spreadsheets/d/x')$$,
  'procurement adds a commercial link');
select throws_ok(
  $$select public.create_document_link('vendor', '00000000-0000-0000-0000-0000000003f1', 'general', 'Bad', 'javascript:alert(1)')$$,
  '23514', null, 'only http and https links are stored');
select throws_ok(
  $$select * from public.create_document_upload('vendor', '00000000-0000-0000-0000-0000000003f1', 'link', 'x.pdf', 'application/pdf', 100)$$,
  '23514', null, 'a file cannot use the link type');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a2","role":"authenticated"}';
select throws_ok(
  $$select public.create_document_link('vendor', '00000000-0000-0000-0000-0000000003f1', 'general', 'Nope', 'https://example.com')$$,
  '42501', null, 'a role that cannot write the vendor cannot add a link');
select results_eq(
  $$select file_name from public.documents where vendor_id = '00000000-0000-0000-0000-0000000003f1'$$,
  array['Website'], 'the warehouse sees the general link and not the commercial one');

select * from finish();
rollback;
