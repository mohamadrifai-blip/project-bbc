-- Technology Development, Phase 5 QA: what a signed-in user can reach by calling the API directly,
-- past the app's forms. Restricted initiatives, definer functions, direct writes, files, deactivated users, assignees.
begin;
select plan(48);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000006a1', 'q-owner@example.test', '{"full_name":"Q Owner"}'),
  ('00000000-0000-0000-0000-0000000006a2', 'q-member@example.test', '{"full_name":"Q Member"}'),
  ('00000000-0000-0000-0000-0000000006a3', 'q-out@example.test', '{"full_name":"Q Outsider"}'),
  ('00000000-0000-0000-0000-0000000006a4', 'q-wh@example.test', '{"full_name":"Q Warehouse"}'),
  ('00000000-0000-0000-0000-0000000006a5', 'q-appr@example.test', '{"full_name":"Q Approver"}'),
  ('00000000-0000-0000-0000-0000000006a6', 'q-proc@example.test', '{"full_name":"Q Procurement"}'),
  ('00000000-0000-0000-0000-0000000006a7', 'q-gone@example.test', '{"full_name":"Q Gone"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000006a1', 'rnd'),
  ('00000000-0000-0000-0000-0000000006a2', 'developer'),
  ('00000000-0000-0000-0000-0000000006a3', 'developer'),
  ('00000000-0000-0000-0000-0000000006a4', 'warehouse'),
  ('00000000-0000-0000-0000-0000000006a5', 'approver'),
  ('00000000-0000-0000-0000-0000000006a6', 'procurement'),
  ('00000000-0000-0000-0000-0000000006a7', 'developer');

create temp table q (k text primary key, id uuid) on commit drop;
grant all on q to authenticated;
create function pg_temp.q(text) returns uuid language sql as $$ select id from q where k = $1 $$;
create function pg_temp.as_user(text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000006' || $1, 'role', 'authenticated')::text, true) $$;

set local role authenticated;

-- ------------------------------------------------------------------ setup, as the owner
select pg_temp.as_user('a1');
insert into q values
  ('U', public.create_initiative('Open study', 'Learn', 'internal', p_technical_pic_id => '00000000-0000-0000-0000-0000000006a1')),
  ('R', public.create_initiative('Secret study', 'Learn quietly', 'internal', p_technical_pic_id => '00000000-0000-0000-0000-0000000006a1', p_is_restricted => true));
insert into public.initiative_members (initiative_id, user_id) values
  (pg_temp.q('U'), '00000000-0000-0000-0000-0000000006a2'),
  (pg_temp.q('R'), '00000000-0000-0000-0000-0000000006a2'),
  (pg_temp.q('U'), '00000000-0000-0000-0000-0000000006a7');
insert into public.milestones (initiative_id, title, owner_id, planned_end) values
  (pg_temp.q('R'), 'Secret milestone', '00000000-0000-0000-0000-0000000006a1', '2026-12-31');
insert into q select 'RM', id from public.milestones where title = 'Secret milestone';
insert into public.test_scenarios (initiative_id, title, expected_result) values (pg_temp.q('R'), 'Secret criterion', 'Works');
insert into q select 'RC', id from public.test_scenarios where initiative_id = pg_temp.q('R');
insert into q values ('RS', public.create_dev_session(pg_temp.q('R'), 'Secret session', now() - interval '1 day', 'poc'));
insert into public.dev_issues (initiative_id, kind, title, category, severity, owner_id, responsible_party)
  values (pg_temp.q('R'), 'risk', 'Secret risk', 'technical', 'high', '00000000-0000-0000-0000-0000000006a1', 'internal');
insert into q select 'RI', id from public.dev_issues where initiative_id = pg_temp.q('R');
insert into public.activities (initiative_id, activity_type, title, notes, occurred_at)
  values (pg_temp.q('R'), 'progress_update', 'Secret log', 'n', now());
insert into public.action_items (initiative_id, title, assigned_to) values
  (pg_temp.q('U'), 'Make rack space', '00000000-0000-0000-0000-0000000006a4'),
  (pg_temp.q('R'), 'Quiet favour', '00000000-0000-0000-0000-0000000006a3');
insert into q select 'UT', id from public.action_items where title = 'Make rack space';
insert into q select 'RT', id from public.action_items where title = 'Quiet favour';

reset role;
insert into public.documents (id, initiative_id, document_type, access_class, file_name, storage_path, mime_type, file_size, status)
  values ('00000000-0000-0000-0000-0000000006d1', pg_temp.q('R'), 'other', 'technical', 'secret.pdf', 'qa/secret.pdf', 'application/pdf', 10, 'active');
insert into storage.objects (bucket_id, name) values ('documents', 'qa/secret.pdf');
-- Existing records to link, as the other modules create them.
insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000006c1', 'Q category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000006c2', 'qpcs', 'Q pieces');
insert into public.companies (id, code, legal_name, country_code) values ('00000000-0000-0000-0000-0000000006c3', 'Q-ID', 'PT Q Indonesia', 'ID');
insert into public.vendors (id, vendor_code, name, vendor_type) values ('00000000-0000-0000-0000-0000000006f1', 'QV1', 'Q Vendor', 'principal');
insert into public.products (id, name, category_id, tracking_type, unit_id) values
  ('00000000-0000-0000-0000-0000000006d2', 'Q Gateway', '00000000-0000-0000-0000-0000000006c1', 'serial', '00000000-0000-0000-0000-0000000006c2');
insert into public.inventory_locations (id, code, name) values ('00000000-0000-0000-0000-0000000006e1', 'Q-WH', 'Q Warehouse');
insert into public.projects (id, project_code, name) values ('00000000-0000-0000-0000-000000000611', 'Q-P1', 'Q Project');
insert into public.requirements (id, project_id, title) values ('00000000-0000-0000-0000-000000000612', '00000000-0000-0000-0000-000000000611', 'Q Requirement');
insert into public.assets (id, product_id, serial_number, serial_source, status, location_id) values
  ('00000000-0000-0000-0000-000000000613', '00000000-0000-0000-0000-0000000006d2', 'Q-SN-1', 'vendor', 'in_stock', '00000000-0000-0000-0000-0000000006e1');
insert into public.purchase_orders (id, po_number, company_id, vendor_id, currency_code, po_date, status, is_legacy, issued_at) values
  ('00000000-0000-0000-0000-000000000614', 'Q-PO-1', '00000000-0000-0000-0000-0000000006c3', '00000000-0000-0000-0000-0000000006f1', 'USD', current_date, 'issued', true, now());
insert into q values ('PO', '00000000-0000-0000-0000-000000000614');
set local role authenticated;

-- ------------------------------------------------------------------ a restricted initiative is invisible outside its team
select pg_temp.as_user('a3');
select is((select count(*)::int from public.initiatives where id = pg_temp.q('R')), 0, 'outsider: restricted initiative hidden');
select is((select count(*)::int from public.milestones where initiative_id = pg_temp.q('R')), 0, 'outsider: its milestones hidden');
select is((select count(*)::int from public.milestone_overview where initiative_id = pg_temp.q('R')), 0, 'outsider: milestone view hidden');
select is((select count(*)::int from public.initiative_progress where initiative_id = pg_temp.q('R')), 0, 'outsider: progress view hidden');
select is((select count(*)::int from public.test_scenarios where initiative_id = pg_temp.q('R')), 0, 'outsider: criteria hidden');
select is((select count(*)::int from public.dev_sessions where initiative_id = pg_temp.q('R')), 0, 'outsider: sessions hidden');
select is((select count(*)::int from public.activities a join public.dev_sessions s on s.activity_id = a.id where s.id = pg_temp.q('RS')), 0,
  'outsider: the session''s activity hidden');
select is((select count(*)::int from public.activities where initiative_id = pg_temp.q('R')), 0, 'outsider: logs hidden');
select is((select count(*)::int from public.dev_issues where initiative_id = pg_temp.q('R')), 0, 'outsider: issues and risks hidden');
select is((select count(*)::int from public.initiative_events where initiative_id = pg_temp.q('R')), 0, 'outsider: history hidden');
select is((select count(*)::int from public.initiative_members where initiative_id = pg_temp.q('R')), 0, 'outsider: team hidden');
select is((select count(*)::int from public.documents where id = '00000000-0000-0000-0000-0000000006d1'), 0, 'outsider: file record hidden');
select is((select count(*)::int from storage.objects where name = 'qa/secret.pdf'), 0, 'outsider: stored file unreachable');
select throws_ok(format($$select public.initiative_readiness(%L)$$, pg_temp.q('R')), 'P0002', null,
  'outsider: readiness check refuses');
select throws_ok(format($$select public.create_dev_session(%L, 'x', now(), 'poc')$$, pg_temp.q('R')), null, null,
  'outsider: cannot plan a session on it');
select is((select count(*)::int from public.action_items where id = pg_temp.q('RT')), 1,
  'but the outsider it was assigned to sees that one task');

select pg_temp.as_user('a6');
select is((select count(*)::int from public.initiatives where id = pg_temp.q('R')), 0, 'procurement outside the team: hidden');
select pg_temp.as_user('a5');
select is((select count(*)::int from public.initiatives where id = pg_temp.q('R')), 1, 'management (approver) reads it');
select is((select count(*)::int from storage.objects where name = 'qa/secret.pdf'), 1, 'and its stored file');

-- ------------------------------------------------------------------ roles outside Development
select pg_temp.as_user('a4');
select is((select count(*)::int from public.initiatives), 0, 'warehouse reads no initiative');
select is((select count(*)::int from public.action_items where id = pg_temp.q('UT')), 1, 'but sees the initiative task assigned to them');
select lives_ok(format($$select public.set_action_item_status(%L, 'in_progress')$$, pg_temp.q('UT')), 'and can move it along');

-- ------------------------------------------------------------------ definer functions check the caller
select pg_temp.as_user('a2');
select throws_ok(format($$select public.move_initiative_stage(%L, 'requirements')$$, pg_temp.q('U')), '42501', null,
  'a member cannot move the stage');
select throws_ok(format($$select public.set_initiative_status(%L, 'cancelled', 'x')$$, pg_temp.q('U')), '42501', null,
  'a member cannot cancel');
select throws_ok(format($$select public.request_acceptance(%L)$$, pg_temp.q('U')), '42501', null,
  'a member cannot request acceptance');
select pg_temp.as_user('a1');
select throws_ok(format($$select public.decide_acceptance(%L, 'accepted')$$, pg_temp.q('U')), '42501', null,
  'an owner cannot record the acceptance decision');

-- ------------------------------------------------------------------ direct writes past the app
select throws_ok(format($$insert into public.initiative_events (initiative_id, event_type) values (%L, 'stage_changed')$$, pg_temp.q('U')),
  '42501', null, 'history cannot be written directly');
select throws_ok(format($$insert into public.acceptance_decisions (initiative_id, decision) values (%L, 'accepted')$$, pg_temp.q('U')),
  '42501', null, 'an acceptance decision cannot be inserted directly');
select throws_ok(format($$update public.initiatives set status = 'completed' where id = %L$$, pg_temp.q('U')), '42501', null,
  'status changes only through the workflow function');
select throws_ok(format($$update public.initiatives set stage_code = 'handover' where id = %L$$, pg_temp.q('U')), '42501', null,
  'stage changes only through the workflow function');
select throws_ok(format($$update public.milestones set planned_end = '2027-03-01' where id = %L$$, pg_temp.q('RM')), '23514', null,
  'a planned end moves only by re-plan, with a reason');
select throws_ok(format($$update public.dev_issues set status = 'occurred' where id = %L$$, pg_temp.q('RI')), '23514', null,
  'a risk becomes "occurred" only by raising the issue');

select pg_temp.as_user('a2');
select is_empty(format($$update public.initiatives set technical_pic_id = '00000000-0000-0000-0000-0000000006a2' where id = %L returning id$$, pg_temp.q('U')),
  'a member cannot make themselves an owner');
insert into public.scenario_results (session_id, scenario_id, verdict) values (pg_temp.q('RS'), pg_temp.q('RC'), 'pass');
select public.evaluate_session(pg_temp.q('RS'), 'Done');
select throws_ok(format($$insert into public.scenario_results (session_id, scenario_id, verdict) values (%L, %L, 'fail')$$, pg_temp.q('RS'), pg_temp.q('RC')),
  null, null, 'an evaluated session takes no new results');
select throws_ok(format($$update public.test_scenarios set expected_result = 'Anything' where id = %L$$, pg_temp.q('RC')), '23514', null,
  'a judged criterion cannot be reworded');
select throws_ok(format($$update public.test_scenarios set is_mandatory = false where id = %L$$, pg_temp.q('RC')), '23514', null,
  'nor made optional');
select lives_ok(format($$update public.test_scenarios set status = 'retired', retired_reason = 'Superseded' where id = %L$$, pg_temp.q('RC')),
  'but it can be retired');

select pg_temp.as_user('a3');
select throws_ok(format($$insert into public.activities (initiative_id, activity_type, title, notes, occurred_at) values (%L, 'progress_update', 'x', 'y', now())$$, pg_temp.q('U')),
  '42501', null, 'an outsider cannot log on an initiative');
select throws_ok(format($$insert into public.action_items (initiative_id, title, assigned_to) values (%L, 'x', %L)$$, pg_temp.q('U'), '00000000-0000-0000-0000-0000000006a3'),
  '42501', null, 'an outsider cannot add a task to it');
select throws_ok(format($$insert into public.milestones (initiative_id, title, owner_id) values (%L, 'x', %L)$$, pg_temp.q('U'), '00000000-0000-0000-0000-0000000006a3'),
  '42501', null, 'nor a milestone');

-- ------------------------------------------------------------------ links to existing records (integration)
select pg_temp.as_user('a2');
select lives_ok(format($$insert into public.initiative_links (initiative_id, project_id) values (%L, '00000000-0000-0000-0000-000000000611')$$, pg_temp.q('U')),
  'a team member links an existing project');
select lives_ok(format($$insert into public.initiative_links (initiative_id, requirement_id) values (%L, '00000000-0000-0000-0000-000000000612')$$, pg_temp.q('U')),
  'and an existing requirement');
select lives_ok(format($$insert into public.initiative_links (initiative_id, asset_id) values (%L, '00000000-0000-0000-0000-000000000613')$$, pg_temp.q('U')),
  'and an existing asset');
select throws_ok(format($$insert into public.initiative_links (initiative_id, purchase_order_id) values (%L, %L)$$, pg_temp.q('U'), pg_temp.q('PO')),
  '42501', null, 'but not a purchase order: that is Procurement''s');
select pg_temp.as_user('a6');
select lives_ok(format($$insert into public.initiative_links (initiative_id, purchase_order_id) values (%L, %L)$$, pg_temp.q('U'), pg_temp.q('PO')),
  'Procurement links the purchase order');
select pg_temp.as_user('a3');
select is((select count(*)::int from public.initiative_links where initiative_id = pg_temp.q('U')), 4,
  'any Development reader sees the links (the linked records keep their own access rules)');

-- ------------------------------------------------------------------ a deactivated member loses access
reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000006a7';
set local role authenticated;
select pg_temp.as_user('a7');
select is((select count(*)::int from public.initiatives where id = pg_temp.q('U')), 0, 'a deactivated member reads nothing');
select throws_ok(format($$insert into public.activities (initiative_id, activity_type, title, notes, occurred_at) values (%L, 'progress_update', 'x', 'y', now())$$, pg_temp.q('U')),
  '42501', null, 'and cannot write');

select * from finish();
rollback;
