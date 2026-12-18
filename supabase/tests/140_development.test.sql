-- Technology Development: who reads and writes, stage and status rules, milestones, tasks, sessions, acceptance and files.
begin;
select plan(63);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000005a1', 't-rnd@example.test',   '{"full_name":"T R&D"}'),
  ('00000000-0000-0000-0000-0000000005a2', 't-proj@example.test',  '{"full_name":"T Project"}'),
  ('00000000-0000-0000-0000-0000000005a3', 't-dev@example.test',   '{"full_name":"T Developer"}'),
  ('00000000-0000-0000-0000-0000000005a4', 't-appr@example.test',  '{"full_name":"T Approver"}'),
  ('00000000-0000-0000-0000-0000000005a5', 't-proc@example.test',  '{"full_name":"T Procurement"}'),
  ('00000000-0000-0000-0000-0000000005a6', 't-wh@example.test',    '{"full_name":"T Warehouse"}'),
  ('00000000-0000-0000-0000-0000000005a7', 't-member@example.test', '{"full_name":"T Member"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000005a1', 'rnd'),
  ('00000000-0000-0000-0000-0000000005a2', 'project'),
  ('00000000-0000-0000-0000-0000000005a3', 'developer'),
  ('00000000-0000-0000-0000-0000000005a4', 'approver'),
  ('00000000-0000-0000-0000-0000000005a5', 'procurement'),
  ('00000000-0000-0000-0000-0000000005a6', 'warehouse'),
  ('00000000-0000-0000-0000-0000000005a7', 'developer');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000005b1', 'T-DELTA', 'Delta Systems', 'principal');
insert into public.vendor_contacts (id, vendor_id, name) values
  ('00000000-0000-0000-0000-0000000005b2', '00000000-0000-0000-0000-0000000005b1', 'Dina Delta');

set local role authenticated;

-- ---------------------------------------------------------------- create
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select throws_ok($$select public.create_initiative('Gateway', '', 'vendor_poc')$$, '23514', null,
  'an initiative needs a business objective');
create temp table t_ids (k text primary key, id uuid) on commit drop;
grant all on t_ids to authenticated;
insert into t_ids values ('i', public.create_initiative('Edge gateway', 'Cut cold-chain losses', 'vendor_poc', 'high',
  p_project_owner_id => '00000000-0000-0000-0000-0000000005a2', p_technical_pic_id => '00000000-0000-0000-0000-0000000005a1'));
select matches((select initiative_number from public.initiatives where id = (select id from t_ids where k = 'i')),
  '^TD-[0-9]{4}-[0-9]{4}$', 'R&D creates an initiative and it gets a number');
select is((select count(*)::int from public.milestones where initiative_id = (select id from t_ids where k = 'i')), 6,
  'the vendor POC milestone template is copied in');
select is((select event_type from public.initiative_events where initiative_id = (select id from t_ids where k = 'i')), 'created',
  'creation is on the history');
select is((select stage_code || '/' || status from public.initiatives where id = (select id from t_ids where k = 'i')), 'idea/active',
  'a new initiative starts active at Idea');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a6","role":"authenticated"}';
select throws_ok($$select public.create_initiative('X', 'Y', 'internal', p_rnd_owner_id => '00000000-0000-0000-0000-0000000005a6')$$,
  '42501', null, 'warehouse cannot create initiatives');

-- ---------------------------------------------------------------- read rules
select is((select count(*)::int from public.initiatives where id = (select id from t_ids where k = 'i')), 0,
  'warehouse cannot read initiatives');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a3","role":"authenticated"}';
select is((select count(*)::int from public.initiatives where id = (select id from t_ids where k = 'i')), 1,
  'a developer outside the team reads an unrestricted initiative');
select is_empty($$update public.initiatives set title = 'x' where id = (select id from t_ids where k = 'i') returning id$$,
  'but cannot change it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
insert into public.initiative_members (initiative_id, user_id, member_role)
  values ((select id from t_ids where k = 'i'), '00000000-0000-0000-0000-0000000005a7', 'Tester');
update public.initiatives set is_restricted = true where id = (select id from t_ids where k = 'i');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a3","role":"authenticated"}';
select is((select count(*)::int from public.initiatives where id = (select id from t_ids where k = 'i')), 0,
  'a restricted initiative is hidden from non-members');
select is((select count(*)::int from public.milestones where initiative_id = (select id from t_ids where k = 'i')), 0,
  'and so are its milestones');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a7","role":"authenticated"}';
select is((select count(*)::int from public.initiatives where id = (select id from t_ids where k = 'i')), 1,
  'a member reads a restricted initiative');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a4","role":"authenticated"}';
select is((select count(*)::int from public.initiatives where id = (select id from t_ids where k = 'i')), 1,
  'management reads a restricted initiative');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
update public.initiatives set is_restricted = false where id = (select id from t_ids where k = 'i');

-- ---------------------------------------------------------------- stage and vendors
select throws_ok($$select public.move_initiative_stage((select id from t_ids where k = 'i'), 'development')$$, '23514', null,
  'a vendor initiative cannot pass Planning without a vendor');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a7","role":"authenticated"}';
select throws_ok($$select public.move_initiative_stage((select id from t_ids where k = 'i'), 'requirements')$$, '42501', null,
  'a member cannot move the stage');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a5","role":"authenticated"}';
select lives_ok($$insert into public.initiative_vendors (initiative_id, vendor_id, vendor_role, vendor_contact_id)
    values ((select id from t_ids where k = 'i'), '00000000-0000-0000-0000-0000000005b1', 'poc_supplier', '00000000-0000-0000-0000-0000000005b2')$$,
  'procurement adds the vendor');
select throws_ok($$insert into public.initiative_links (initiative_id, project_id) values ((select id from t_ids where k = 'i'),
    (select id from public.projects limit 1))$$, '42501', null, 'procurement does not link projects');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select lives_ok($$select public.move_initiative_stage((select id from t_ids where k = 'i'), 'development')$$,
  'with the vendor in place the stage moves forward');
select throws_ok($$select public.move_initiative_stage((select id from t_ids where k = 'i'), 'planning')$$, '23514', null,
  'moving back needs a reason');
select lives_ok($$select public.move_initiative_stage((select id from t_ids where k = 'i'), 'testing', 'Build done early')$$,
  'stage moves forward again');
select is((select count(*)::int from public.initiative_events where initiative_id = (select id from t_ids where k = 'i')
    and event_type = 'stage_changed'), 2, 'each stage move is on the history');

-- ---------------------------------------------------------------- milestones
insert into t_ids select 'm1', id from public.milestones where initiative_id = (select id from t_ids where k = 'i') and sort_order = 1;
insert into t_ids select 'm4', id from public.milestones where initiative_id = (select id from t_ids where k = 'i') and sort_order = 4;
update public.milestones set planned_end = current_date - 10 where id = (select id from t_ids where k = 'm1');
select is((select baseline_end from public.milestones where id = (select id from t_ids where k = 'm1')), current_date - 10,
  'the first planned end becomes the baseline');
select throws_ok($$update public.milestones set planned_end = current_date where id = (select id from t_ids where k = 'm1')$$,
  '23514', null, 'a planned end cannot be edited directly');
select throws_ok($$select public.replan_milestone((select id from t_ids where k = 'm1'), null, current_date + 5)$$, '23514', null,
  're-planning needs a reason');
select lives_ok($$select public.replan_milestone((select id from t_ids where k = 'm1'), null, current_date + 5, 'Vendor late')$$,
  're-plan with a reason');
select is((select baseline_end from public.milestones where id = (select id from t_ids where k = 'm1')), current_date - 10,
  'the baseline is kept');
select is((select slip_days from public.milestone_overview where id = (select id from t_ids where k = 'm1')), 10,
  'slip counts from the baseline');
select throws_ok($$select public.set_milestone_status((select id from t_ids where k = 'm4'), 'done')$$, '23514', null,
  'a milestone that needs evidence cannot be done without it');
insert into public.milestone_dependencies (milestone_id, depends_on_id)
  values ((select id from t_ids where k = 'm4'), (select id from t_ids where k = 'm1'));
select throws_ok($$insert into public.milestone_dependencies (milestone_id, depends_on_id)
    values ((select id from t_ids where k = 'm1'), (select id from t_ids where k = 'm4'))$$, '23514', null,
  'dependency loops are refused');
select lives_ok($$select public.set_milestone_status((select id from t_ids where k = 'm1'), 'done')$$, 'the first milestone is done');

-- ---------------------------------------------------------------- tasks (existing action items, extended)
select lives_ok($$insert into public.action_items (initiative_id, milestone_id, title, assigned_to, responsible_party, vendor_contact_id)
    values ((select id from t_ids where k = 'i'), (select id from t_ids where k = 'm4'), 'Ship test units',
            '00000000-0000-0000-0000-0000000005a1', 'vendor', '00000000-0000-0000-0000-0000000005b2')$$,
  'the team adds a vendor task');
select is((select vendor_id from public.action_items where title = 'Ship test units'), '00000000-0000-0000-0000-0000000005b1'::uuid,
  'the vendor is taken from the contact');
insert into t_ids select 't', id from public.action_items where title = 'Ship test units';
select throws_ok($$select public.set_action_item_status((select id from t_ids where k = 't'), 'blocked')$$, '23514', null,
  'blocked needs a note');
select lives_ok($$select public.set_action_item_status((select id from t_ids where k = 't'), 'blocked', 'Customs hold')$$,
  'blocked with a note');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a3","role":"authenticated"}';
select throws_ok($$insert into public.action_items (initiative_id, title, assigned_to)
    values ((select id from t_ids where k = 'i'), 'Sneaky', '00000000-0000-0000-0000-0000000005a3')$$, '42501', null,
  'someone outside the team cannot add initiative tasks');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a6","role":"authenticated"}';
select lives_ok($$insert into public.action_items (title, assigned_to) values ('Plain task', '00000000-0000-0000-0000-0000000005a6')$$,
  'action items without an initiative work as before');
select is((select count(*)::int from public.action_items where id = (select id from t_ids where k = 't')), 0,
  'initiative tasks follow the initiative read rule');

-- ---------------------------------------------------------------- criteria, sessions, results
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a7","role":"authenticated"}';
insert into public.test_scenarios (initiative_id, title, expected_result) values
  ((select id from t_ids where k = 'i'), 'Reads 50 sensors', 'All 50 report within 5 s');
insert into public.test_scenarios (initiative_id, title, expected_result, is_mandatory) values
  ((select id from t_ids where k = 'i'), 'Battery life', '72 h on battery', false);
select is((select string_agg(ref, ',' order by ref) from public.test_scenarios where initiative_id = (select id from t_ids where k = 'i')),
  'C1,C2', 'criteria are numbered within the initiative');
insert into t_ids values ('s', public.create_dev_session((select id from t_ids where k = 'i'), 'POC round 1', now(), 'poc',
  '00000000-0000-0000-0000-0000000005b1', p_milestone_id => (select id from t_ids where k = 'm4')));
select matches((select session_number from public.dev_sessions where id = (select id from t_ids where k = 's')), '^POC-[0-9]{4}-[0-9]{4}$',
  'a member plans a session and it gets a number');
insert into public.scenario_results (session_id, scenario_id, verdict)
  select (select id from t_ids where k = 's'), id, 'not_tested' from public.test_scenarios where ref = 'C2'
    and initiative_id = (select id from t_ids where k = 'i');
select throws_ok($$select public.evaluate_session((select id from t_ids where k = 's'), 'Done')$$, '23514', null,
  'every required criterion needs a verdict before evaluation');
select throws_ok($$insert into public.scenario_results (session_id, scenario_id, verdict)
    select (select id from t_ids where k = 's'), id, 'fail' from public.test_scenarios where ref = 'C1'
      and initiative_id = (select id from t_ids where k = 'i')$$, '23514', null, 'a fail says what happened');
insert into public.scenario_results (session_id, scenario_id, verdict, actual_result)
  select (select id from t_ids where k = 's'), id, 'partial', '44 of 50' from public.test_scenarios where ref = 'C1'
    and initiative_id = (select id from t_ids where k = 'i');
select lives_ok($$select public.evaluate_session((select id from t_ids where k = 's'), 'Mostly working')$$, 'the session is evaluated');
select throws_ok($$update public.scenario_results set verdict = 'pass' where session_id = (select id from t_ids where k = 's')$$,
  '23514', null, 'results lock after evaluation');
select lives_ok($$select public.amend_scenario_result((select r.id from public.scenario_results r join public.test_scenarios t on t.id = r.scenario_id
    where r.session_id = (select id from t_ids where k = 's') and t.ref = 'C1'), 'pass', '50 of 50 on recount', 'Log re-read')$$,
  'an evaluated result is amended with a reason');
select is((select mandatory_passed || '/' || mandatory_total from public.initiative_progress where initiative_id = (select id from t_ids where k = 'i')),
  '1/1', 'progress counts required criteria passed');
select throws_ok($$select public.set_milestone_status((select id from t_ids where k = 'm4'), 'done')$$, '42501', null,
  'a member who does not own the milestone cannot close it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select lives_ok($$select public.set_milestone_status((select id from t_ids where k = 'm4'), 'done')$$,
  'an evaluated session for the milestone counts as evidence');

-- ---------------------------------------------------------------- files on an initiative
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a2","role":"authenticated"}';
select ok((select count(*) from public.create_document_upload('initiative', (select id from t_ids where k = 'i'), 'test_report',
    'poc-report.pdf', 'application/pdf', 1000)) = 1, 'a project owner on the team files a technical report');
reset role;  -- stands in for the storage upload that confirms the file
update public.documents set status = 'active' where initiative_id = (select id from t_ids where k = 'i');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a3","role":"authenticated"}';
select is((select count(*)::int from public.documents where initiative_id = (select id from t_ids where k = 'i')), 1,
  'a developer reads the files of an unrestricted initiative');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
update public.initiatives set is_restricted = true where id = (select id from t_ids where k = 'i');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a3","role":"authenticated"}';
select is((select count(*)::int from public.documents where initiative_id = (select id from t_ids where k = 'i')), 0,
  'files of a restricted initiative are hidden from non-members');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
update public.initiatives set is_restricted = false where id = (select id from t_ids where k = 'i');

-- ---------------------------------------------------------------- issues, acceptance, completion
select lives_ok($$insert into public.dev_issues (initiative_id, kind, title, severity, owner_id)
    values ((select id from t_ids where k = 'i'), 'issue', 'Firmware crash', 'critical', '00000000-0000-0000-0000-0000000005a7')$$,
  'an owner raises a critical issue');
reset role;
select is((select count(*)::int from public.notifications where type = 'dev_critical_issue'
    and user_id in ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-0000000005a4')), 2,
  'the other owner and management are told about a critical issue, not the person who raised it');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select is((public.initiative_readiness((select id from t_ids where k = 'i')) -> 'ready')::text, 'false',
  'an open critical issue means not ready');
select throws_ok($$select public.decide_acceptance((select id from t_ids where k = 'i'), 'accepted')$$, '42501', null,
  'only management decides acceptance');
select throws_ok($$select public.set_initiative_status((select id from t_ids where k = 'i'), 'completed', p_outcome => 'adopted')$$,
  '23514', null, 'adopting needs an acceptance decision');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a4","role":"authenticated"}';
select lives_ok($$select public.decide_acceptance((select id from t_ids where k = 'i'), 'accepted_with_conditions',
    p_conditions => E'Fix firmware crash\nRetest battery')$$, 'management accepts with conditions');
select is((select count(*)::int from public.action_items where initiative_id = (select id from t_ids where k = 'i') and title like 'Condition:%'), 2,
  'each condition becomes a task');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a2","role":"authenticated"}';
select lives_ok($$select public.set_initiative_status((select id from t_ids where k = 'i'), 'completed', p_outcome => 'adopted_with_conditions')$$,
  'an owner completes the initiative');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select throws_ok($$insert into public.milestones (initiative_id, title, owner_id)
    values ((select id from t_ids where k = 'i'), 'Late add', '00000000-0000-0000-0000-0000000005a1')$$, '23514', null,
  'a completed initiative is read-only');

-- ---------------------------------------------------------------- reminders
reset role;
update public.initiatives set status = 'paused', outcome = null, actual_completion_date = null where id = (select id from t_ids where k = 'i');
update public.milestones set planned_end = current_date - 3 where initiative_id = (select id from t_ids where k = 'i') and sort_order = 3;
select is(app.generate_development_notifications(), 0, 'a paused initiative gets no reminders');
update public.initiatives set status = 'active' where id = (select id from t_ids where k = 'i');
select ok(app.generate_development_notifications() >= 2, 'the daily job reminds the milestone owner and the other owners');
select is(app.generate_development_notifications(), 0, 'running it twice sends nothing new');

-- ---------------------------------------------------------------- history is permanent
reset role;
select throws_ok($$delete from public.initiative_events where initiative_id = (select id from t_ids where k = 'i')$$, '42501', null,
  'history cannot be removed, not even by the database owner');

select * from finish();
rollback;
