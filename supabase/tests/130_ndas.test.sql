-- NDA register: who reads and writes, numbering, date rules, legal files and expiry reminders.
begin;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'n-legal@example.test', '{"full_name":"N Legal"}'),
  ('00000000-0000-0000-0000-0000000004a2', 'n-proc@example.test',  '{"full_name":"N Procurement"}'),
  ('00000000-0000-0000-0000-0000000004a3', 'n-proj@example.test',  '{"full_name":"N Project"}'),
  ('00000000-0000-0000-0000-0000000004a4', 'n-owner@example.test', '{"full_name":"N Owner"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000004a1', 'legal'),
  ('00000000-0000-0000-0000-0000000004a2', 'procurement'),
  ('00000000-0000-0000-0000-0000000004a3', 'project'),
  ('00000000-0000-0000-0000-0000000004a4', 'project');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000004c1', 'N-ID', 'PT N Indonesia', 'ID');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated"}';

insert into public.ndas (id, direction, nda_type, company_id, counterparty_name, purpose, owner_id) values
  ('00000000-0000-0000-0000-0000000004d1', 'incoming', 'mutual', '00000000-0000-0000-0000-0000000004c1', 'Acme Networks', 'Evaluate a joint bid',
   '00000000-0000-0000-0000-0000000004a4');
select matches((select nda_number from public.ndas where id = '00000000-0000-0000-0000-0000000004d1'),
  '^NDA-[0-9]{4}-[0-9]{4}$', 'legal creates an NDA and it gets a number');
select throws_ok($$update public.ndas set nda_number = 'X' where id = '00000000-0000-0000-0000-0000000004d1'$$,
  '42501', null, 'the number cannot be changed');

select throws_ok($$update public.ndas set status = 'signed' where id = '00000000-0000-0000-0000-0000000004d1'$$,
  '23514', null, 'signed needs the signing and effective dates');
select throws_ok($$update public.ndas set status = 'signed', signed_date = current_date, effective_date = current_date,
    expiry_date = current_date where id = '00000000-0000-0000-0000-0000000004d1'$$,
  '23514', null, 'the expiry is after the effective date');
select throws_ok($$update public.ndas set termination_date = current_date where id = '00000000-0000-0000-0000-0000000004d1'$$,
  '23514', null, 'only a terminated NDA has a termination date');
select lives_ok($$update public.ndas set status = 'signed', signed_date = current_date - 300, effective_date = current_date - 300,
    expiry_date = current_date + 20 where id = '00000000-0000-0000-0000-0000000004d1'$$,
  'legal records the signature');

insert into public.ndas (id, direction, nda_type, company_id, counterparty_name, purpose) values
  ('00000000-0000-0000-0000-0000000004d2', 'outgoing', 'one_way', '00000000-0000-0000-0000-0000000004c1', 'Jane Contractor', 'Site survey');

-- Files: legal class, uploaded only by Legal.
select ok((select count(*) from public.create_document_upload('nda', '00000000-0000-0000-0000-0000000004d1', 'nda_signed', 'signed.pdf', 'application/pdf', 1000)) = 1,
  'legal attaches the signed copy');
reset role;  -- stands in for the storage upload that confirms the file
update public.documents set status = 'active' where nda_id = '00000000-0000-0000-0000-0000000004d1';
select is((select access_class from public.documents where nda_id = '00000000-0000-0000-0000-0000000004d1'), 'legal',
  'an NDA file is in the legal access class');
set local role authenticated;

-- Procurement reads the register and its files, but changes nothing.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a2","role":"authenticated"}';
select is((select count(*)::int from public.ndas where company_id = '00000000-0000-0000-0000-0000000004c1'), 2, 'procurement reads the register');
select is((select count(*)::int from public.documents where nda_id = '00000000-0000-0000-0000-0000000004d1'), 1, 'procurement reads NDA files');
select is_empty($$update public.ndas set notes = 'x' where id = '00000000-0000-0000-0000-0000000004d1' returning id$$,
  'procurement cannot change an NDA');
select throws_ok($$insert into public.ndas (direction, nda_type, company_id, counterparty_name, purpose)
    values ('incoming', 'mutual', '00000000-0000-0000-0000-0000000004c1', 'X', 'Y')$$,
  '42501', null, 'procurement cannot create an NDA');
select throws_ok($$select * from public.create_document_upload('nda', '00000000-0000-0000-0000-0000000004d1', 'nda_draft', 'd.pdf', 'application/pdf', 10)$$,
  '42501', null, 'procurement cannot upload legal files');
select throws_ok($$select public.withdraw_document((select id from public.documents where nda_id = '00000000-0000-0000-0000-0000000004d1'), 'tidy')$$,
  '42501', null, 'procurement cannot withdraw legal files');

-- Other roles see neither the register nor its files.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a3","role":"authenticated"}';
select is((select count(*)::int from public.ndas), 0, 'a project user sees no NDAs');
select is((select count(*)::int from public.documents where nda_id is not null), 0, 'a project user sees no NDA files');

-- Legal withdraws its own files.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated"}';
select lives_ok($$select public.withdraw_document((select id from public.documents where nda_id = '00000000-0000-0000-0000-0000000004d1'), 'wrong file')$$,
  'legal withdraws an NDA file');

-- Reminders: the signed NDA expires in 20 days; owner and Legal hear once.
reset role;
select app.generate_nda_notifications();
select is((select count(*)::int from public.notifications where type = 'nda_expiring'
             and user_id in ('00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-0000000004a4')), 2,
  'reminders go to Legal and the owner');
select is(app.generate_nda_notifications(), 0, 'a reminder is sent once per threshold');
select ok(exists (select 1 from public.audit_logs where table_name = 'ndas' and record_id = '00000000-0000-0000-0000-0000000004d1' and action = 'update'),
  'changes are audited');

select * from finish();
rollback;
