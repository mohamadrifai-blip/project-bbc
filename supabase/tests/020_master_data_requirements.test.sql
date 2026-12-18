-- Milestone 2: vendors, products, projects, requirements.
begin;
select plan(28);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'm-proc@example.test', '{"full_name":"M Procurement"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'm-proj@example.test', '{"full_name":"M Project"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'm-wh@example.test',   '{"full_name":"M Warehouse"}'),
  ('00000000-0000-0000-0000-0000000000b4', 'm-rnd@example.test',  '{"full_name":"M RnD"}'),
  ('00000000-0000-0000-0000-0000000000b5', 'm-pm@example.test',   '{"full_name":"M Project Manager"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000b1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000b2', 'project'),
  ('00000000-0000-0000-0000-0000000000b3', 'warehouse'),
  ('00000000-0000-0000-0000-0000000000b4', 'rnd'),
  ('00000000-0000-0000-0000-0000000000b5', 'project');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'Test category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'tpcs', 'Test pieces');

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Vendors ----------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
insert into public.vendors (vendor_code, name, vendor_type, tax_id) values ('ACME', 'Acme Portable Corp', 'principal', 'TW-123');
insert into public.vendor_bank_accounts (vendor_id, bank_name, account_name, account_number, currency_code)
  select id, 'Test Bank', 'Acme Portable Corp', '000111', 'USD' from public.vendors where vendor_code = 'ACME';
select throws_ok($$insert into public.vendors (vendor_code, name, vendor_type) values ('ACME', 'Other', 'reseller')$$,
  '23505', null, 'duplicate vendor codes are rejected');
select throws_ok($$insert into public.vendors (vendor_code, name, vendor_type, tax_id) values ('ACME2', 'Other', 'reseller', 'tw-123')$$,
  '23505', null, 'duplicate tax IDs are rejected, whatever the case');
select is((select vendor_code from public.find_similar_vendors('Acme Portabel Corp') limit 1), 'ACME',
  'a similar vendor name is suggested');
select is((select count(*) from public.vendor_bank_accounts), 1::bigint, 'Procurement reads bank details');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b3');
set local role authenticated;
select is((select count(*) from public.vendor_bank_accounts), 0::bigint, 'Warehouse cannot read bank details');
select throws_ok($$insert into public.vendors (vendor_code, name, vendor_type) values ('WH', 'Nope', 'reseller')$$,
  '42501', null, 'Warehouse cannot create vendors');
select lives_ok($$insert into public.products (name, category_id, tracking_type, unit_id)
  values ('Cable', '00000000-0000-0000-0000-0000000000c1', 'bulk', '00000000-0000-0000-0000-0000000000c2')$$,
  'Warehouse creates products');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b4');
set local role authenticated;
select throws_ok($$insert into public.products (name, category_id, tracking_type, unit_id)
  values ('X', '00000000-0000-0000-0000-0000000000c1', 'bulk', '00000000-0000-0000-0000-0000000000c2')$$,
  '42501', null, 'R&D cannot create products');
reset role;

-- Projects (D-36) ----------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
set local role authenticated;
select throws_ok($$insert into public.projects (project_code, name) values ('P-X', 'Nope')$$,
  '42501', null, 'a Project user cannot create a project');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
insert into public.projects (id, project_code, name, project_manager_id)
  values ('00000000-0000-0000-0000-0000000000e1', 'BPH25', 'BPH 2025', '00000000-0000-0000-0000-0000000000b5');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b5');
set local role authenticated;
update public.projects set description = 'Updated by PM' where id = '00000000-0000-0000-0000-0000000000e1';
select is((select description from public.projects where id = '00000000-0000-0000-0000-0000000000e1'), 'Updated by PM',
  'the project manager updates the project');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
set local role authenticated;
update public.projects set description = 'Not allowed' where id = '00000000-0000-0000-0000-0000000000e1';
select is((select description from public.projects where id = '00000000-0000-0000-0000-0000000000e1'), 'Updated by PM',
  'a Project user outside the team cannot update it');
select throws_ok($$select * from public.create_document_upload('vendor', (select id from public.vendors where vendor_code = 'ACME'), 'other', 'x.pdf', 'application/pdf', 10)$$,
  '42501', null, 'a Project user cannot attach files to a vendor');

-- Requirements ------------------------------------------------------------------
select throws_ok($$insert into public.requirements (title, is_internal) values ('No project', false)$$,
  '23514', null, 'a requirement must have a project or be internal');
insert into public.requirements (id, project_id, title)
  values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000e1', 'Fingerprint kits');
select throws_ok($$select public.submit_requirement('00000000-0000-0000-0000-0000000000a9')$$,
  '23514', null, 'a requirement without items cannot be submitted');
insert into public.requirement_items (requirement_id, line_no, category_id, description, quantity, unit_id) values
  ('00000000-0000-0000-0000-0000000000a9', 1, '00000000-0000-0000-0000-0000000000c1', 'Reagent A', 925, '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000a9', 2, '00000000-0000-0000-0000-0000000000c1', 'Reagent B', 92, '00000000-0000-0000-0000-0000000000c2');
select ok(public.submit_requirement('00000000-0000-0000-0000-0000000000a9') ~ '^REQ-[0-9]{4}-[0-9]{4}$',
  'submitting assigns a REQ number');
select throws_ok($$select public.accept_requirement('00000000-0000-0000-0000-0000000000a9', '{rnd}')$$,
  '42501', null, 'the requester cannot accept their own requirement');
reset role;

select is((select count(*) from public.notifications
  where user_id = '00000000-0000-0000-0000-0000000000b1' and type = 'requirement_submitted'), 1::bigint,
  'Procurement is notified of the submission');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select throws_ok($$select public.accept_requirement('00000000-0000-0000-0000-0000000000a9', '{}')$$,
  '23514', null, 'reviewers or a no-review reason are mandatory (D-05)');
select lives_ok($$select public.accept_requirement('00000000-0000-0000-0000-0000000000a9', '{rnd,developer}')$$,
  'Procurement accepts with a review policy');
select is((select status from public.requirements where id = '00000000-0000-0000-0000-0000000000a9'), 'in_progress',
  'the requirement is in progress');
update public.requirement_items set quantity = 1 where requirement_id = '00000000-0000-0000-0000-0000000000a9';
select is((select sum(quantity) from public.requirement_items where requirement_id = '00000000-0000-0000-0000-0000000000a9'),
  1017.000, 'items are frozen once the requirement is in progress');
select throws_ok($$update public.requirements set status = 'completed' where id = '00000000-0000-0000-0000-0000000000a9'$$,
  '42501', null, 'status cannot be changed directly');
reset role;

select is((select count(*) from public.notifications
  where user_id = '00000000-0000-0000-0000-0000000000b2' and type = 'requirement_accepted'), 1::bigint,
  'the requester is notified of the acceptance');

-- Reject and cancel ---------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b4');
set local role authenticated;
insert into public.requirements (id, is_internal, title) values ('00000000-0000-0000-0000-0000000000aa', true, 'Lab supplies');
insert into public.requirement_items (requirement_id, line_no, category_id, description, quantity, unit_id) values
  ('00000000-0000-0000-0000-0000000000aa', 1, '00000000-0000-0000-0000-0000000000c1', 'Gloves', 10, '00000000-0000-0000-0000-0000000000c2');
select public.submit_requirement('00000000-0000-0000-0000-0000000000aa');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
set local role authenticated;
select throws_ok($$select public.cancel_requirement('00000000-0000-0000-0000-0000000000aa', 'not mine')$$,
  '42501', null, 'another user cannot cancel someone else''s requirement');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select throws_ok($$select public.reject_requirement('00000000-0000-0000-0000-0000000000aa', '  ')$$,
  '23514', null, 'a rejection needs a reason');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b4');
set local role authenticated;
select throws_ok($$select public.cancel_requirement('00000000-0000-0000-0000-0000000000aa', '')$$,
  '23514', null, 'a cancellation needs a reason');
select lives_ok($$select public.cancel_requirement('00000000-0000-0000-0000-0000000000aa', 'Bought locally')$$,
  'the requester cancels their submitted requirement');
reset role;

select is(
  (select count(*) from public.audit_logs where table_name = 'requirements' and record_id = '00000000-0000-0000-0000-0000000000a9'),
  (select count(*) from public.audit_logs where table_name = 'requirements' and record_id = '00000000-0000-0000-0000-0000000000a9' and actor_user_id is not null),
  'every requirement change records who made it');

select * from finish();
rollback;
