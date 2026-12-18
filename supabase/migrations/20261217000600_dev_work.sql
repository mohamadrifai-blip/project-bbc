-- Technology Development Management, part 2: tasks and logs (existing tables, extended), sessions, acceptance criteria,
-- results, issues and risks, acceptance, handover, loaned equipment, documents, milestone workflow and the progress views.
--
-- Changes to existing authorization, each documented in 02_PERMISSION_MATRIX.md §5. Rows without an initiative
-- (every existing row) behave exactly as before:
--   action_items: read + initiative clause; insert with an initiative needs the team; owners may update initiative tasks.
--   activities:   read + initiative clause; insert with an initiative needs the team (or Procurement, vendor discussion).
--   documents:    can_read_document + initiative clause; new parent 'initiative'; team uploads on its initiative.

-- ---------------------------------------------------------------------------
-- Tasks: action_items extended (D1)
-- ---------------------------------------------------------------------------
alter table public.action_items
  add column initiative_id uuid references public.initiatives (id),
  add column milestone_id uuid references public.milestones (id),
  add column start_date date,
  add column department_id uuid references public.departments (id),
  add column responsible_party text not null default 'internal' check (responsible_party in ('internal', 'vendor')),
  add column vendor_contact_id uuid references public.vendor_contacts (id),
  add column status_note text,
  add constraint action_items_start_before_due check (start_date is null or due_date is null or start_date <= due_date),
  add constraint action_items_vendor_contact check (responsible_party = 'internal' or vendor_contact_id is not null);
alter table public.action_items drop constraint action_items_status_check;
alter table public.action_items add constraint action_items_status_check
  check (status in ('open', 'in_progress', 'blocked', 'under_review', 'done', 'cancelled'));
create index action_items_initiative_idx on public.action_items (initiative_id, status) where initiative_id is not null;
create index action_items_milestone_idx on public.action_items (milestone_id) where milestone_id is not null;

create function app.guard_initiative_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.initiative_id is distinct from old.initiative_id then
    raise exception 'A task stays on its initiative' using errcode = 'check_violation';
  end if;
  if new.milestone_id is not null and new.initiative_id is distinct from
       (select m.initiative_id from public.milestones m where m.id = new.milestone_id) then
    raise exception 'The milestone must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if new.vendor_contact_id is not null then
    new.vendor_id := (select c.vendor_id from public.vendor_contacts c where c.id = new.vendor_contact_id);
  end if;
  if new.initiative_id is not null and tg_op = 'INSERT' then
    perform app.require_initiative_open(new.initiative_id);
  end if;
  return new;
end $$;
create trigger guard_initiative before insert or update on public.action_items
  for each row execute function app.guard_initiative_task();

grant insert (initiative_id, milestone_id, start_date, department_id, responsible_party, vendor_contact_id),
      update (milestone_id, start_date, department_id, responsible_party, vendor_contact_id)
on public.action_items to authenticated;

drop policy visible_read on public.action_items;
create policy visible_read on public.action_items for select to authenticated
  using ((select app.is_active_user())
         and (activity_id is null or exists (select 1 from public.activities a where a.id = activity_id))
         -- The assignee always sees their own task, even outside Development or a restricted team (workflow §4: the assignee moves it).
         and (initiative_id is null or (select app.can_read_initiative(initiative_id)) or assigned_to = (select auth.uid())));
drop policy active_insert on public.action_items;
create policy active_insert on public.action_items for insert to authenticated
  with check ((select app.is_active_user()) and created_by = (select auth.uid())
              and (activity_id is null or exists (select 1 from public.activities a where a.id = activity_id))
              and (initiative_id is null or (select app.is_initiative_team(initiative_id))));
drop policy owner_update on public.action_items;
create policy owner_update on public.action_items for update to authenticated
  using ((select app.is_active_user())
         and ((select auth.uid()) in (assigned_to, created_by)
              or (initiative_id is not null and (select app.is_initiative_owner(initiative_id)))))
  with check ((select app.is_active_user()));

-- Same signature as before. Tasks without an initiative keep their rules; initiative tasks also allow owners,
-- and Blocked and Cancelled need a note (02_WORKFLOW_SPECIFICATION.md §5).
create or replace function public.set_action_item_status(p_id uuid, p_status text, p_notes text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.action_items;
  v_note text := nullif(trim(p_notes), '');
begin
  select * into a from public.action_items where id = p_id for update;
  if a.id is null or not app.is_active_user()
     or not (auth.uid() in (a.assigned_to, a.created_by) or (a.initiative_id is not null and app.is_initiative_owner(a.initiative_id))) then
    raise exception 'Only the assignee or the creator can change this action item' using errcode = 'insufficient_privilege';
  end if;
  if p_status not in ('open', 'in_progress', 'blocked', 'under_review', 'done', 'cancelled') then
    raise exception 'Unknown status %', p_status using errcode = 'check_violation';
  end if;
  if a.initiative_id is not null then
    perform app.require_initiative_open(a.initiative_id);
    if p_status = 'blocked' and v_note is null then
      raise exception 'Say what blocks this task' using errcode = 'check_violation';
    end if;
    if p_status = 'cancelled' and v_note is null then
      raise exception 'Give a reason for cancelling' using errcode = 'check_violation';
    end if;
    if p_status = 'under_review' and a.status <> 'in_progress' then
      raise exception 'Only a task in progress can go to review' using errcode = 'check_violation';
    end if;
  end if;
  update public.action_items
  set status = p_status,
      completed_at = case when p_status = 'done' then now() end,
      completion_notes = case when p_status = 'done' or a.initiative_id is null then coalesce(v_note, completion_notes) else completion_notes end,
      status_note = case when a.initiative_id is not null and p_status <> 'done' then v_note else status_note end
  where id = p_id;
end $$;

create table public.action_item_dependencies (
  action_item_id uuid not null references public.action_items (id),
  depends_on_id uuid not null references public.action_items (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  primary key (action_item_id, depends_on_id),
  check (action_item_id <> depends_on_id)
);

create function app.guard_task_dependency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_initiative uuid := (select initiative_id from public.action_items where id = new.action_item_id);
begin
  if v_initiative is null or v_initiative is distinct from (select initiative_id from public.action_items where id = new.depends_on_id) then
    raise exception 'Both tasks must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if exists (
    with recursive up as (
      select d.depends_on_id as id from public.action_item_dependencies d where d.action_item_id = new.depends_on_id
      union
      select d.depends_on_id from public.action_item_dependencies d join up on d.action_item_id = up.id
    ) select 1 from up where id = new.action_item_id) then
    raise exception 'That dependency would make a loop' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger guard before insert on public.action_item_dependencies for each row execute function app.guard_task_dependency();

-- ---------------------------------------------------------------------------
-- Progress logs: activities extended (D1)
-- ---------------------------------------------------------------------------
alter table public.activities
  add column initiative_id uuid references public.initiatives (id),
  add column milestone_id uuid references public.milestones (id),
  add column action_item_id uuid references public.action_items (id);
alter table public.activities drop constraint activities_activity_type_check;
alter table public.activities add constraint activities_activity_type_check
  check (activity_type in ('meeting', 'call', 'email', 'site_visit', 'vendor_visit', 'note', 'other',
                           'progress_update', 'vendor_discussion', 'technical_decision', 'demo_session'));
create index activities_initiative_idx on public.activities (initiative_id, occurred_at desc) where initiative_id is not null;

create function app.guard_initiative_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.initiative_id is distinct from old.initiative_id then
      raise exception 'A log entry stays on its initiative' using errcode = 'check_violation';
    end if;
    if (old.activity_type = 'demo_session') <> (new.activity_type = 'demo_session') then
      raise exception 'Sessions are planned from the initiative''s Sessions page' using errcode = 'check_violation';
    end if;
    -- A recorded technical decision is corrected by a new entry, not by editing it (workflow §6).
    if old.activity_type = 'technical_decision' and old.created_at < now() - interval '24 hours' then
      raise exception 'A technical decision is locked 24 hours after it is recorded; add a new entry instead' using errcode = 'check_violation';
    end if;
  end if;
  if new.activity_type in ('progress_update', 'vendor_discussion', 'technical_decision', 'demo_session') and new.initiative_id is null then
    raise exception 'This type of entry belongs to an initiative' using errcode = 'check_violation';
  end if;
  if new.milestone_id is not null and new.initiative_id is distinct from
       (select m.initiative_id from public.milestones m where m.id = new.milestone_id) then
    raise exception 'The milestone must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if new.action_item_id is not null and new.initiative_id is distinct from
       (select t.initiative_id from public.action_items t where t.id = new.action_item_id) then
    raise exception 'The task must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if new.initiative_id is not null then
    new.visibility := 'internal';
  end if;
  return new;
end $$;
create trigger guard_initiative before insert or update on public.activities
  for each row execute function app.guard_initiative_activity();

grant insert (initiative_id, milestone_id, action_item_id), update (milestone_id, action_item_id) on public.activities to authenticated;

drop policy visible_read on public.activities;
create policy visible_read on public.activities for select to authenticated
  using ((select app.is_active_user()) and (visibility = 'internal' or (select app.can_read_commercial()))
         and (initiative_id is null or (select app.can_read_initiative(initiative_id))));
drop policy own_insert on public.activities;
create policy own_insert on public.activities for insert to authenticated
  with check ((select app.is_active_user()) and created_by = (select auth.uid())
              and (visibility = 'internal' or (select app.has_any_role(array['procurement', 'approver'])))
              and activity_type <> 'demo_session'
              and (initiative_id is null
                   or (select app.is_initiative_team(initiative_id))
                   or (activity_type = 'vendor_discussion' and (select app.has_role('procurement'))
                       and (select app.can_read_initiative(initiative_id))
                       and exists (select 1 from public.initiative_vendors v
                                   where v.initiative_id = activities.initiative_id and v.status = 'active'))));

-- ---------------------------------------------------------------------------
-- Acceptance criteria (test scenarios) belong to the initiative
-- ---------------------------------------------------------------------------
create table public.test_scenarios (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  ref text not null default '',  -- C1, C2 … within the initiative (app.guard_test_scenario)
  criterion_group text,
  title text not null check (length(trim(title)) > 0),
  requirement_text text,
  expected_result text not null check (length(trim(expected_result)) > 0),
  is_mandatory boolean not null default true,
  weight numeric(5, 2) not null default 1 check (weight > 0),
  status text not null default 'active' check (status in ('active', 'retired')),
  retired_reason text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  unique (initiative_id, ref),
  constraint test_scenarios_retired_reason check ((status = 'retired') = (length(trim(coalesce(retired_reason, ''))) > 0))
);

create function app.guard_test_scenario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.initiative_id <> old.initiative_id or new.ref <> old.ref) then
    raise exception 'A criterion keeps its initiative and reference' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and old.status = 'retired' and new.status = 'active' then
    raise exception 'A retired criterion stays retired; add a new one' using errcode = 'check_violation';
  end if;
  -- Once a session has judged it, what it means is fixed: earlier verdicts must keep their meaning. Retire it and add a new one.
  if tg_op = 'UPDATE'
     and (new.title, new.requirement_text, new.expected_result, new.is_mandatory, new.weight)
         is distinct from (old.title, old.requirement_text, old.expected_result, old.is_mandatory, old.weight)
     and exists (select 1 from public.scenario_results r where r.scenario_id = old.id) then
    raise exception 'This criterion already has results. Retire it and add a new one, so earlier results keep their meaning'
      using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(new.initiative_id);
  if tg_op = 'INSERT' then
    perform 1 from public.initiatives where id = new.initiative_id for update;
    new.ref := 'C' || (select count(*) + 1 from public.test_scenarios s where s.initiative_id = new.initiative_id);
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.test_scenarios for each row execute function app.guard_test_scenario();

-- ---------------------------------------------------------------------------
-- Sessions: a session is an activity of type demo_session plus these details (1:1)
-- ---------------------------------------------------------------------------
create table public.dev_sessions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null unique references public.activities (id),
  session_number text not null unique default '',  -- POC-YYYY-NNNN
  initiative_id uuid not null references public.initiatives (id),
  vendor_id uuid references public.vendors (id),
  session_type text not null check (session_type in ('product_demo', 'poc', 'technical_test', 'retest', 'acceptance_test')),
  status text not null default 'planned' check (status in ('planned', 'held', 'evaluated', 'cancelled')),
  location text,
  meeting_url text check (meeting_url is null or meeting_url ~* '^https?://'),
  objectives text,
  features_demonstrated text,
  technical_capabilities text,
  product_versions text,
  environment text,
  summary text,
  milestone_id uuid references public.milestones (id),
  cancelled_reason text,
  evaluated_at timestamptz,
  evaluated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint dev_sessions_evaluated check ((status = 'evaluated') = (evaluated_at is not null)),
  constraint dev_sessions_cancelled check ((status = 'cancelled') = (length(trim(coalesce(cancelled_reason, ''))) > 0))
);
create index dev_sessions_initiative_idx on public.dev_sessions (initiative_id);
create index dev_sessions_vendor_idx on public.dev_sessions (vendor_id) where vendor_id is not null;

create function app.set_session_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.session_number := app.next_document_number('POC');
  return new;
end $$;
create trigger dev_sessions_number before insert on public.dev_sessions for each row execute function app.set_session_number();

create function app.guard_dev_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.initiative_id <> old.initiative_id or new.activity_id <> old.activity_id) then
    raise exception 'A session stays on its initiative' using errcode = 'check_violation';
  end if;
  if new.milestone_id is not null and new.initiative_id is distinct from
       (select m.initiative_id from public.milestones m where m.id = new.milestone_id) then
    raise exception 'The milestone must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if new.vendor_id is not null and (tg_op = 'INSERT' or new.vendor_id is distinct from old.vendor_id)
     and not exists (select 1 from public.initiative_vendors v
                     where v.initiative_id = new.initiative_id and v.vendor_id = new.vendor_id and v.status = 'active') then
    raise exception 'The vendor must be an active vendor of this initiative' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.dev_sessions for each row execute function app.guard_dev_session();

create table public.scenario_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.dev_sessions (id),
  scenario_id uuid not null references public.test_scenarios (id),
  actual_result text,
  verdict text not null check (verdict in ('pass', 'fail', 'partial', 'not_tested')),
  remarks text,
  evidence_document_id uuid references public.documents (id),
  evaluator_id uuid not null default auth.uid() references public.profiles (id),
  recorded_at timestamptz not null default now(),
  updated_at timestamptz,
  updated_by uuid,
  unique (session_id, scenario_id),
  -- 03_UI_UX_SPECIFICATION.md §3.7: a fail or partial says what happened.
  constraint scenario_results_note check (verdict not in ('fail', 'partial') or length(trim(coalesce(actual_result, ''))) > 0)
);
create index scenario_results_scenario_idx on public.scenario_results (scenario_id);

create function app.guard_scenario_result() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  s public.dev_sessions;
begin
  select * into s from public.dev_sessions where id = new.session_id;
  if tg_op = 'UPDATE' and (new.session_id <> old.session_id or new.scenario_id <> old.scenario_id) then
    raise exception 'A result stays on its session and criterion' using errcode = 'check_violation';
  end if;
  if s.status not in ('planned', 'held') and coalesce(current_setting('app.dev_amend', true), '') <> 'on' then
    raise exception 'This session is evaluated or cancelled; amend a result with a reason instead' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.test_scenarios t where t.id = new.scenario_id and t.initiative_id = s.initiative_id
                 and (t.status = 'active' or tg_op = 'UPDATE')) then
    raise exception 'The criterion must be an active criterion of the same initiative' using errcode = 'check_violation';
  end if;
  if new.evidence_document_id is not null and not exists (
      select 1 from public.documents d where d.id = new.evidence_document_id and d.status = 'active'
        and (d.activity_id = s.activity_id or d.initiative_id = s.initiative_id)) then
    raise exception 'The evidence must be a file on this session or initiative' using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(s.initiative_id);
  return new;
end $$;
create trigger guard before insert or update on public.scenario_results for each row execute function app.guard_scenario_result();

create function public.create_dev_session(
  p_initiative_id uuid, p_title text, p_occurred_at timestamptz, p_session_type text, p_vendor_id uuid default null,
  p_location text default null, p_meeting_url text default null, p_objectives text default null, p_milestone_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_activity uuid;
  v_id uuid;
begin
  if not app.is_initiative_team(p_initiative_id) then
    raise exception 'Only the initiative team can plan sessions' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.initiatives i where i.id = p_initiative_id and i.status = 'active') then
    raise exception 'Sessions can only be planned while the initiative is active' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 or p_occurred_at is null then
    raise exception 'Give the session a title and a date' using errcode = 'check_violation';
  end if;
  insert into public.activities (activity_type, title, occurred_at, vendor_id, initiative_id, milestone_id, visibility, agenda)
  values ('demo_session', trim(p_title), p_occurred_at, p_vendor_id, p_initiative_id, p_milestone_id, 'internal', nullif(trim(p_objectives), ''))
  returning id into v_activity;
  insert into public.dev_sessions (activity_id, initiative_id, vendor_id, session_type, location, meeting_url, objectives, milestone_id)
  values (v_activity, p_initiative_id, p_vendor_id, p_session_type, nullif(trim(p_location), ''), nullif(trim(p_meeting_url), ''),
          nullif(trim(p_objectives), ''), p_milestone_id)
  returning id into v_id;
  return v_id;
end $$;

create function public.set_dev_session_status(p_id uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.dev_sessions;
begin
  select * into s from public.dev_sessions where id = p_id for update;
  if s.id is null or not app.can_read_initiative(s.initiative_id) then
    raise exception 'Session not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_team(s.initiative_id) then
    raise exception 'Only the initiative team can change a session' using errcode = 'insufficient_privilege';
  end if;
  perform app.require_initiative_open(s.initiative_id);
  if s.status = 'planned' and p_status = 'held' then
    update public.dev_sessions set status = 'held' where id = p_id;
  elsif s.status in ('planned', 'held') and p_status = 'cancelled' then
    if length(trim(coalesce(p_reason, ''))) = 0 then
      raise exception 'Give a reason for cancelling' using errcode = 'check_violation';
    end if;
    update public.dev_sessions set status = 'cancelled', cancelled_reason = trim(p_reason) where id = p_id;
  else
    raise exception 'A session cannot go from % to %', s.status, p_status using errcode = 'check_violation';
  end if;
end $$;

create function public.evaluate_session(p_id uuid, p_summary text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.dev_sessions;
  v_missing text;
  v_counts text;
begin
  select * into s from public.dev_sessions where id = p_id for update;
  if s.id is null or not app.can_read_initiative(s.initiative_id) then
    raise exception 'Session not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_team(s.initiative_id) then
    raise exception 'Only the initiative team can evaluate a session' using errcode = 'insufficient_privilege';
  end if;
  perform app.require_initiative_open(s.initiative_id);
  if s.status not in ('planned', 'held') then
    raise exception 'This session is already % ', s.status using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_summary, ''))) = 0 then
    raise exception 'Write a short summary of the session' using errcode = 'check_violation';
  end if;
  select string_agg(t.ref, ', ' order by t.created_at) into v_missing
  from public.test_scenarios t
  where t.initiative_id = s.initiative_id and t.status = 'active' and t.is_mandatory
    and not exists (select 1 from public.scenario_results r where r.session_id = p_id and r.scenario_id = t.id);
  if v_missing is not null then
    raise exception 'Record a verdict for every required criterion first (missing: %)', v_missing using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.scenario_results r where r.session_id = p_id) then
    raise exception 'Record at least one result first' using errcode = 'check_violation';
  end if;
  select concat_ws(', ',
           nullif(count(*) filter (where verdict = 'pass'), 0) || ' pass',
           nullif(count(*) filter (where verdict = 'partial'), 0) || ' partial',
           nullif(count(*) filter (where verdict = 'fail'), 0) || ' fail',
           nullif(count(*) filter (where verdict = 'not_tested'), 0) || ' not tested')
  into v_counts from public.scenario_results where session_id = p_id;
  update public.dev_sessions
  set status = 'evaluated', summary = trim(p_summary), evaluated_at = now(), evaluated_by = auth.uid()
  where id = p_id;
  perform app.dev_event(s.initiative_id, 'session_evaluated', s.status, v_counts, null, p_id);
end $$;

create function public.amend_scenario_result(p_result_id uuid, p_verdict text, p_actual_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.scenario_results;
  s public.dev_sessions;
begin
  select * into r from public.scenario_results where id = p_result_id for update;
  select * into s from public.dev_sessions where id = r.session_id;
  if r.id is null or not app.can_read_initiative(s.initiative_id) then
    raise exception 'Result not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_team(s.initiative_id) then
    raise exception 'Only the initiative team can amend a result' using errcode = 'insufficient_privilege';
  end if;
  if s.status <> 'evaluated' then
    raise exception 'Change the result directly; the session is not evaluated yet' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason for amending the result' using errcode = 'check_violation';
  end if;
  perform set_config('app.dev_amend', 'on', true);
  update public.scenario_results
  set verdict = p_verdict, actual_result = nullif(trim(p_actual_result), ''), evaluator_id = auth.uid(), recorded_at = now()
  where id = p_result_id;
  perform set_config('app.dev_amend', '', true);
  perform app.dev_event(s.initiative_id, 'result_amended', r.verdict, p_verdict, p_reason, p_result_id);
end $$;

-- ---------------------------------------------------------------------------
-- Issues and risks
-- ---------------------------------------------------------------------------
create table public.dev_issues (
  id uuid primary key default gen_random_uuid(),
  issue_number text not null unique default '',  -- ISS-YYYY-NNNN
  initiative_id uuid not null references public.initiatives (id),
  kind text not null check (kind in ('issue', 'risk')),
  title text not null check (length(trim(title)) > 0),
  description text,
  category text not null default 'technical'
    check (category in ('technical', 'integration', 'performance', 'security', 'vendor', 'schedule', 'resource', 'other')),
  severity text not null check (severity in ('critical', 'high', 'medium', 'low')),
  impact text,
  likelihood text check (likelihood in ('high', 'medium', 'low')),
  root_cause text,
  plan text,
  responsible_party text not null default 'internal' check (responsible_party in ('internal', 'vendor')),
  owner_id uuid not null references public.profiles (id),
  vendor_contact_id uuid references public.vendor_contacts (id),
  milestone_id uuid references public.milestones (id),
  action_item_id uuid references public.action_items (id),
  session_id uuid references public.dev_sessions (id),
  scenario_id uuid references public.test_scenarios (id),
  target_date date,
  resolved_date date,
  status text not null default 'open',
  resolution_note text,
  from_risk_id uuid references public.dev_issues (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint dev_issues_status check (
    (kind = 'issue' and status in ('open', 'in_progress', 'blocked', 'resolved', 'closed'))
    or (kind = 'risk' and status in ('open', 'mitigating', 'occurred', 'closed'))),
  constraint dev_issues_likelihood check (kind = 'risk' or likelihood is null),
  constraint dev_issues_vendor_contact check (responsible_party = 'internal' or vendor_contact_id is not null),
  constraint dev_issues_resolution check (
    status not in ('resolved', 'closed') or length(trim(coalesce(resolution_note, ''))) > 0),
  constraint dev_issues_resolved_date check (kind = 'risk' or status not in ('resolved', 'closed') or resolved_date is not null)
);
create index dev_issues_initiative_idx on public.dev_issues (initiative_id, status);

create function app.set_issue_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.issue_number := app.next_document_number('ISS');
  return new;
end $$;
create trigger dev_issues_number before insert on public.dev_issues for each row execute function app.set_issue_number();

create function app.guard_dev_issue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ok boolean;
begin
  if tg_op = 'UPDATE' and (new.initiative_id <> old.initiative_id or new.kind <> old.kind) then
    raise exception 'An issue keeps its initiative and kind' using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(new.initiative_id);
  if (tg_op = 'INSERT' or new.owner_id <> old.owner_id)
     and not exists (select 1 from public.profiles p where p.id = new.owner_id and p.is_active) then
    raise exception 'The owner must be an active user' using errcode = 'check_violation';
  end if;
  if (new.milestone_id is not null and new.initiative_id is distinct from (select initiative_id from public.milestones where id = new.milestone_id))
     or (new.action_item_id is not null and new.initiative_id is distinct from (select initiative_id from public.action_items where id = new.action_item_id))
     or (new.session_id is not null and new.initiative_id is distinct from (select initiative_id from public.dev_sessions where id = new.session_id))
     or (new.scenario_id is not null and new.initiative_id is distinct from (select initiative_id from public.test_scenarios where id = new.scenario_id)) then
    raise exception 'Related records must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' and new.status <> 'open' then
    raise exception 'A new issue or risk starts open' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.status <> old.status then
    v_ok := case
      when new.kind = 'issue' then (old.status, new.status) in (
        ('open', 'in_progress'), ('open', 'blocked'), ('open', 'resolved'), ('in_progress', 'blocked'), ('blocked', 'in_progress'),
        ('in_progress', 'resolved'), ('blocked', 'resolved'), ('resolved', 'closed'), ('resolved', 'in_progress'), ('closed', 'open'))
      else (old.status, new.status) in (('open', 'mitigating'), ('open', 'closed'), ('mitigating', 'closed'))
           or (new.status = 'occurred' and old.status in ('open', 'mitigating')
               and coalesce(current_setting('app.dev_occurred', true), '') = 'on')
    end;
    if not v_ok then
      raise exception 'An issue or risk cannot go from % to %', old.status, new.status using errcode = 'check_violation';
    end if;
    if new.status = 'open' then
      new.resolved_date := null;
    end if;
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.dev_issues for each row execute function app.guard_dev_issue();

-- Owners of the initiative (distinct, active), for notifications.
create function app.initiative_owner_ids(p_id uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct u from public.initiatives i
  cross join lateral unnest(array[i.project_owner_id, i.rnd_owner_id, i.technical_pic_id]) u
  join public.profiles p on p.id = u and p.is_active
  where i.id = p_id
$$;

create function app.notify_critical_issue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_title text;
begin
  if new.severity = 'critical' and (tg_op = 'INSERT' or old.severity <> 'critical') then
    v_title := 'Critical ' || new.kind || ' ' || new.issue_number || ': ' || new.title;
    perform app.notify(o, 'dev_critical_issue', v_title, '/development/initiatives/' || new.initiative_id || '/issues',
                       'dev-critical:' || new.id || ':' || o)
    from app.initiative_owner_ids(new.initiative_id) o where o is distinct from auth.uid();
    perform app.notify_role('approver', 'dev_critical_issue', v_title, '/development/initiatives/' || new.initiative_id || '/issues',
                            'dev-critical:' || new.id);
  end if;
  return new;
end $$;
create trigger notify_critical after insert or update of severity on public.dev_issues
  for each row execute function app.notify_critical_issue();

create function public.risk_occurred(p_risk_id uuid, p_title text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r public.dev_issues;
  v_id uuid;
begin
  select * into r from public.dev_issues where id = p_risk_id for update;
  if r.id is null or r.kind <> 'risk' or not app.can_read_initiative(r.initiative_id) then
    raise exception 'Risk not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_team(r.initiative_id) then
    raise exception 'Only the initiative team can update risks' using errcode = 'insufficient_privilege';
  end if;
  perform set_config('app.dev_occurred', 'on', true);
  update public.dev_issues set status = 'occurred' where id = p_risk_id;
  perform set_config('app.dev_occurred', '', true);
  insert into public.dev_issues (initiative_id, kind, title, description, category, severity, impact, responsible_party, owner_id,
                                 vendor_contact_id, milestone_id, from_risk_id)
  values (r.initiative_id, 'issue', coalesce(nullif(trim(p_title), ''), r.title), r.description, r.category, r.severity, r.impact,
          r.responsible_party, r.owner_id, r.vendor_contact_id, r.milestone_id, r.id)
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Documents: new parent 'initiative', related records, description and the technical types
-- ---------------------------------------------------------------------------
alter table public.documents
  add column initiative_id uuid references public.initiatives (id),
  add column related_milestone_id uuid references public.milestones (id),
  add column related_action_item_id uuid references public.action_items (id),
  add column related_issue_id uuid references public.dev_issues (id),
  add column description text;
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id, initiative_id) = 1);
create index documents_initiative_idx on public.documents (initiative_id) where initiative_id is not null;
create index documents_related_milestone_idx on public.documents (related_milestone_id) where related_milestone_id is not null;

insert into public.document_types (code, name, default_access_class) values
  ('tech_requirements', 'Technical requirements', 'technical'),
  ('tech_specification', 'Technical specification', 'technical'),
  ('architecture_diagram', 'Architecture diagram', 'technical'),
  ('api_documentation', 'API documentation', 'technical'),
  ('test_report', 'Test report', 'technical'),
  ('demo_report', 'Demo report', 'technical'),
  ('product_manual', 'Product manual', 'technical'),
  ('technical_drawing', 'Technical drawing', 'technical'),
  ('final_acceptance', 'Final acceptance document', 'technical');

-- The initiative a document belongs to: directly, or through its activity (a session or log entry).
create function app.document_initiative(d public.documents) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(d.initiative_id, (select a.initiative_id from public.activities a where a.id = d.activity_id))
$$;

create or replace function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
    and (d.quotation_id is null
         or app.can_read_commercial()
         or (d.access_class = 'technical' and app.has_any_role(array['rnd', 'developer'])))
    and (d.activity_id is null
         or app.can_read_commercial()
         or exists (select 1 from public.activities a where a.id = d.activity_id and a.visibility = 'internal'))
    and (d.purchase_request_id is null or app.can_read_commercial())
    and (d.purchase_order_id is null or app.can_read_commercial())
    and (d.invoice_id is null or app.can_read_commercial())
    and (d.payment_id is null or app.can_read_commercial())
    and (d.shipment_id is null or app.can_read_logistics())
    and (d.goods_receipt_id is null or app.can_read_logistics())
    and (d.license_id is null or app.can_read_licenses())
    and (d.nda_id is null or app.can_read_ndas())
    and (app.document_initiative(d) is null or app.can_read_initiative(app.document_initiative(d)))
$$;

create or replace function app.can_attach_to(p_parent_type text, p_parent_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_parent_type
    when 'vendor' then app.has_role('procurement') and exists (select 1 from public.vendors where id = p_parent_id)
    when 'project' then app.has_role('procurement') or app.is_project_lead_or_member(p_parent_id)
    when 'requirement' then exists (
      select 1 from public.requirements r
      where r.id = p_parent_id and app.is_active_user()
        and (app.has_role('procurement') or r.requested_by = auth.uid())
        and r.status not in ('cancelled', 'rejected'))
    when 'quotation' then app.has_role('procurement') and exists (select 1 from public.quotations where id = p_parent_id)
    -- The author, or for a session or log entry of an initiative, its team.
    when 'activity' then exists (
      select 1 from public.activities a
      where a.id = p_parent_id and app.is_active_user()
        and (a.created_by = auth.uid() or (a.initiative_id is not null and app.is_initiative_team(a.initiative_id))))
    when 'purchase_request' then app.has_role('procurement') and exists (select 1 from public.purchase_requests where id = p_parent_id)
    when 'purchase_order' then app.has_role('procurement') and exists (select 1 from public.purchase_orders where id = p_parent_id)
    when 'invoice' then app.has_role('procurement') and exists (select 1 from public.invoices where id = p_parent_id)
    when 'payment' then app.has_role('procurement') and exists (select 1 from public.payments where id = p_parent_id)
    when 'shipment' then app.has_any_role(array['procurement', 'shipping', 'warehouse']) and exists (select 1 from public.shipments where id = p_parent_id)
    when 'goods_receipt' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.goods_receipts where id = p_parent_id)
    when 'asset' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.assets where id = p_parent_id)
    when 'license' then app.has_role('procurement') and exists (select 1 from public.licenses where id = p_parent_id)
    when 'product' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.products where id = p_parent_id)
    when 'nda' then app.has_role('legal') and exists (select 1 from public.ndas where id = p_parent_id)
    when 'initiative' then app.is_initiative_team(p_parent_id)
    else false
  end
$$;

-- On an initiative (or one of its sessions and log entries) the team uploads general and technical files,
-- whatever its roles: project owners need to file requirements and acceptance documents (02_PERMISSION_MATRIX.md §4).
create function app.can_upload_class_to(p_class text, p_parent_type text, p_parent_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.can_upload_access_class(p_class)
    or (p_class in ('general', 'technical') and case p_parent_type
          when 'initiative' then app.is_initiative_team(p_parent_id)
          when 'activity' then exists (select 1 from public.activities a where a.id = p_parent_id and a.initiative_id is not null
                                       and app.is_initiative_team(a.initiative_id))
          else false end)
$$;

create or replace function public.create_document_upload(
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
  if not app.can_upload_class_to(v_class, p_parent_type, p_parent_id) then
    raise exception 'You cannot upload % documents', v_class using errcode = 'insufficient_privilege';
  end if;
  if not app.can_attach_to(p_parent_type, p_parent_id) then
    raise exception 'You cannot attach files to this record' using errcode = 'insufficient_privilege';
  end if;
  v_path := v_id::text || '/' || left(regexp_replace(p_file_name, '[^A-Za-z0-9._-]+', '_', 'g'), 120);
  insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id, initiative_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end,
          case when p_parent_type = 'shipment' then p_parent_id end,
          case when p_parent_type = 'goods_receipt' then p_parent_id end,
          case when p_parent_type = 'asset' then p_parent_id end,
          case when p_parent_type = 'license' then p_parent_id end,
          case when p_parent_type = 'product' then p_parent_id end,
          case when p_parent_type = 'nda' then p_parent_id end,
          case when p_parent_type = 'initiative' then p_parent_id end);
  return query select v_id, v_path;
end $$;

create or replace function public.create_document_link(
  p_parent_type text, p_parent_id uuid, p_access_class text, p_title text, p_url text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
begin
  if not coalesce(app.can_upload_class_to(p_access_class, p_parent_type, p_parent_id), false) then
    raise exception 'You cannot add % links', p_access_class using errcode = 'insufficient_privilege';
  end if;
  if not coalesce(app.can_attach_to(p_parent_type, p_parent_id), false) then
    raise exception 'You cannot attach links to this record' using errcode = 'insufficient_privilege';
  end if;
  if p_url is null then
    raise exception 'Enter a link' using errcode = 'check_violation';
  end if;
  insert into public.documents (id, document_type, access_class, file_name, url, status,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id, nda_id, initiative_id)
  values (v_id, 'link', p_access_class, p_title, p_url, 'active',
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end,
          case when p_parent_type = 'shipment' then p_parent_id end,
          case when p_parent_type = 'goods_receipt' then p_parent_id end,
          case when p_parent_type = 'asset' then p_parent_id end,
          case when p_parent_type = 'license' then p_parent_id end,
          case when p_parent_type = 'product' then p_parent_id end,
          case when p_parent_type = 'nda' then p_parent_id end,
          case when p_parent_type = 'initiative' then p_parent_id end);
  return v_id;
end $$;

-- Owners of an initiative may also withdraw its files (02_PERMISSION_MATRIX.md §3 row 25).
create or replace function public.withdraw_document(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  if d.id is null or d.status <> 'active' or not app.can_read_document(d) then
    raise exception 'Document not found' using errcode = 'no_data_found';
  end if;
  if not ((app.has_role('procurement') and d.access_class <> 'legal')
          or (app.has_role('legal') and d.access_class = 'legal')
          or (d.created_by = auth.uid() and d.access_class in ('general', 'technical', 'logistics'))
          or (app.document_initiative(d) is not null and app.is_initiative_owner(app.document_initiative(d))
              and d.access_class in ('general', 'technical'))) then
    raise exception 'Only the uploader, Procurement or Legal can withdraw this document' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  update public.documents
  set status = 'withdrawn', withdrawn_at = now(), withdrawn_by = auth.uid(), withdraw_reason = trim(p_reason)
  where id = p_id;
end $$;

-- After an upload on an initiative: description, related milestone, task or issue, and the version it replaces.
create function public.set_document_relations(
  p_id uuid, p_description text default null, p_related_milestone_id uuid default null,
  p_related_action_item_id uuid default null, p_related_issue_id uuid default null, p_supersedes_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.documents;
  v_initiative uuid;
  v_old public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  v_initiative := app.document_initiative(d);
  if d.id is null or v_initiative is null or not app.is_initiative_team(v_initiative) then
    raise exception 'Only the initiative team can describe its files' using errcode = 'insufficient_privilege';
  end if;
  if (p_related_milestone_id is not null and v_initiative is distinct from (select initiative_id from public.milestones where id = p_related_milestone_id))
     or (p_related_action_item_id is not null and v_initiative is distinct from (select initiative_id from public.action_items where id = p_related_action_item_id))
     or (p_related_issue_id is not null and v_initiative is distinct from (select initiative_id from public.dev_issues where id = p_related_issue_id)) then
    raise exception 'Related records must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if p_supersedes_id is not null then
    select * into v_old from public.documents where id = p_supersedes_id;
    if v_old.id is null or v_old.status <> 'active' or app.document_initiative(v_old) is distinct from v_initiative or v_old.id = d.id then
      raise exception 'The earlier version must be an active file of the same initiative' using errcode = 'check_violation';
    end if;
  end if;
  update public.documents
  set description = nullif(trim(p_description), ''),
      related_milestone_id = p_related_milestone_id,
      related_action_item_id = p_related_action_item_id,
      related_issue_id = p_related_issue_id,
      supersedes_document_id = coalesce(p_supersedes_id, supersedes_document_id),
      version = case when p_supersedes_id is not null then v_old.version + 1 else version end
  where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Milestone workflow (needs documents.related_milestone_id and dev_sessions)
-- ---------------------------------------------------------------------------
create function public.replan_milestone(p_id uuid, p_planned_start date, p_planned_end date, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.milestones;
begin
  select * into m from public.milestones where id = p_id for update;
  if m.id is null or not app.can_read_initiative(m.initiative_id) then
    raise exception 'Milestone not found' using errcode = 'no_data_found';
  end if;
  if not (m.owner_id = auth.uid() and app.is_active_user() or app.is_initiative_owner(m.initiative_id)) then
    raise exception 'Only the milestone owner or the initiative owners can re-plan it' using errcode = 'insufficient_privilege';
  end if;
  if p_planned_end is null then
    raise exception 'Give the planned end date' using errcode = 'check_violation';
  end if;
  if p_planned_start > p_planned_end then
    raise exception 'The planned end is before the planned start' using errcode = 'check_violation';
  end if;
  if m.planned_end is not null and m.planned_end <> p_planned_end and length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Re-planning needs a reason' using errcode = 'check_violation';
  end if;
  perform set_config('app.dev_replan', 'on', true);
  update public.milestones set planned_start = p_planned_start, planned_end = p_planned_end where id = p_id;
  perform set_config('app.dev_replan', '', true);
  if m.planned_end is not null and m.planned_end <> p_planned_end then
    perform app.dev_event(m.initiative_id, 'milestone_replanned', m.planned_end::text, p_planned_end::text, p_reason, p_id);
  end if;
end $$;

-- Returns a warning (or null): open tasks when a milestone is marked done are allowed but worth saying.
create function public.set_milestone_status(p_id uuid, p_status text, p_actual_end date default null, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m public.milestones;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_owner boolean;
  v_note text := nullif(trim(p_note), '');
  v_blocking text;
  v_open int;
begin
  select * into m from public.milestones where id = p_id for update;
  if m.id is null or not app.can_read_initiative(m.initiative_id) then
    raise exception 'Milestone not found' using errcode = 'no_data_found';
  end if;
  v_owner := app.is_initiative_owner(m.initiative_id);
  if not (v_owner or (m.owner_id = auth.uid() and app.is_active_user())) then
    raise exception 'Only the milestone owner or the initiative owners can change its status' using errcode = 'insufficient_privilege';
  end if;
  if (m.status, p_status) not in (('not_started', 'in_progress'), ('in_progress', 'not_started'), ('not_started', 'done'),
                                  ('in_progress', 'done'), ('not_started', 'skipped'), ('in_progress', 'skipped'),
                                  ('done', 'in_progress'), ('skipped', 'not_started')) then
    raise exception 'A milestone cannot go from % to %', replace(m.status, '_', ' '), replace(p_status, '_', ' ') using errcode = 'check_violation';
  end if;
  if (p_status = 'skipped' or m.status in ('done', 'skipped')) and not v_owner then
    raise exception 'Only the initiative owners can skip a milestone or reopen it' using errcode = 'insufficient_privilege';
  end if;
  if (p_status = 'skipped' or m.status in ('done', 'skipped')) and v_note is null then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  if p_status = 'done' then
    if coalesce(p_actual_end, v_today) > v_today then
      raise exception 'The actual end date cannot be in the future' using errcode = 'check_violation';
    end if;
    select string_agg(d.title, ', ') into v_blocking
    from public.milestone_dependencies x join public.milestones d on d.id = x.depends_on_id
    where x.milestone_id = p_id and d.status not in ('done', 'skipped');
    if v_blocking is not null then
      raise exception 'Finish the milestones this one depends on first: %', v_blocking using errcode = 'check_violation';
    end if;
    if m.evidence_required and not exists (
        select 1 from public.documents d where d.related_milestone_id = p_id and d.status = 'active')
       and not exists (select 1 from public.dev_sessions s where s.milestone_id = p_id and s.status = 'evaluated') then
      raise exception 'This milestone needs evidence: a file linked to it, or an evaluated session for it' using errcode = 'check_violation';
    end if;
    select count(*) into v_open from public.action_items t where t.milestone_id = p_id and t.status not in ('done', 'cancelled');
  end if;
  update public.milestones
  set status = p_status,
      actual_end = case when p_status = 'done' then coalesce(p_actual_end, v_today) end,
      status_note = case when p_status = 'skipped' or m.status in ('done', 'skipped') then v_note else status_note end
  where id = p_id;
  if p_status = 'done' then
    perform app.dev_event(m.initiative_id, 'milestone_completed', m.status, 'done', v_note, p_id);
  end if;
  return case when v_open > 0 then v_open || ' task' || case when v_open > 1 then 's' else '' end || ' of this milestone '
                                    || case when v_open > 1 then 'are' else 'is' end || ' still open' end;
end $$;

-- ---------------------------------------------------------------------------
-- Acceptance, handover and loaned equipment
-- ---------------------------------------------------------------------------
create table public.acceptance_decisions (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  decision text not null check (decision in ('accepted', 'accepted_with_conditions', 'rejected')),
  conditions text,
  reason text,
  readiness_snapshot jsonb not null,
  evidence_document_id uuid references public.documents (id),
  decided_by uuid not null default auth.uid() references public.profiles (id),
  decided_at timestamptz not null default now(),
  superseded_at timestamptz,
  constraint acceptance_conditions check (decision <> 'accepted_with_conditions' or length(trim(coalesce(conditions, ''))) > 0),
  constraint acceptance_reason check (decision <> 'rejected' or length(trim(coalesce(reason, ''))) > 0)
);
create unique index acceptance_decisions_current_key on public.acceptance_decisions (initiative_id) where superseded_at is null;

create table public.handovers (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  recipient_type text not null check (recipient_type in ('project', 'client', 'internal_team')),
  project_id uuid references public.projects (id),
  recipient_name text,
  department_id uuid references public.departments (id),
  handover_date date not null,
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  constraint handovers_recipient check (
    (recipient_type = 'project' and project_id is not null)
    or (recipient_type = 'client' and length(trim(coalesce(recipient_name, ''))) > 0)
    or (recipient_type = 'internal_team' and (department_id is not null or length(trim(coalesce(recipient_name, ''))) > 0)))
);
create index handovers_initiative_idx on public.handovers (initiative_id);

create table public.loaned_items (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  vendor_id uuid references public.vendors (id),
  description text not null check (length(trim(description)) > 0),
  serial_number text,
  quantity numeric(12, 2) not null default 1 check (quantity > 0),
  received_on date not null,
  return_due date,
  returned_on date,
  condition_note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint loaned_items_dates check ((return_due is null or return_due >= received_on) and (returned_on is null or returned_on >= received_on))
);
create index loaned_items_initiative_idx on public.loaned_items (initiative_id);

create function app.guard_loaned_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.initiative_id <> old.initiative_id then
    raise exception 'An item stays on its initiative' using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(new.initiative_id);
  return new;
end $$;
create trigger guard before insert or update on public.loaned_items for each row execute function app.guard_loaned_item();

-- Readiness for acceptance (02_SYSTEM_DESIGN.md §4). Advisory: management may still decide; the decision keeps a snapshot.
create function app.initiative_readiness(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ms as (
    select coalesce(jsonb_agg(m.title order by m.sort_order, m.created_at), '[]'::jsonb) as open_list
    from public.milestones m left join public.dev_stages st on st.code = m.stage_code
    where m.initiative_id = p_id and m.status not in ('done', 'skipped')
      and coalesce(st.sort_order, 0) < (select sort_order from public.dev_stages where code = 'acceptance')
  ), latest as (
    select t.ref, t.is_mandatory,
      coalesce((select r.verdict from public.scenario_results r join public.dev_sessions s on s.id = r.session_id
                join public.activities a on a.id = s.activity_id
                where r.scenario_id = t.id and s.status = 'evaluated' order by a.occurred_at desc, s.evaluated_at desc limit 1),
               'not_tested') as verdict
    from public.test_scenarios t where t.initiative_id = p_id and t.status = 'active'
  ), crit as (
    select coalesce(jsonb_agg(l.ref || ' ' || replace(l.verdict, '_', ' ') order by l.ref) filter (where l.verdict <> 'pass'), '[]'::jsonb) as not_passed,
           count(*) as mandatory_total
    from latest l where l.is_mandatory
  ), iss as (
    select coalesce(jsonb_agg(i.issue_number order by i.issue_number), '[]'::jsonb) as open_list
    from public.dev_issues i
    where i.initiative_id = p_id and i.kind = 'issue' and i.severity in ('critical', 'high') and i.status not in ('resolved', 'closed')
  )
  select jsonb_build_object(
    'milestones_open', ms.open_list,
    'criteria_not_passed', crit.not_passed,
    'criteria_defined', crit.mandatory_total > 0,
    'issues_open', iss.open_list,
    'ready', jsonb_array_length(ms.open_list) = 0 and jsonb_array_length(crit.not_passed) = 0
             and crit.mandatory_total > 0 and jsonb_array_length(iss.open_list) = 0)
  from ms, crit, iss
$$;

create function public.initiative_readiness(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  return app.initiative_readiness(p_id);
end $$;

create function public.request_acceptance(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  i public.initiatives;
begin
  select * into i from public.initiatives where id = p_id for update;
  if i.id is null or not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_owner(p_id) then
    raise exception 'Only the initiative owners can request acceptance' using errcode = 'insufficient_privilege';
  end if;
  if i.status <> 'active' or i.stage_code not in ('evaluation', 'acceptance') then
    raise exception 'Request acceptance from the Evaluation or Acceptance stage of an active initiative' using errcode = 'check_violation';
  end if;
  perform app.dev_event(p_id, 'acceptance_requested', null, null, p_note, null);
  perform app.notify_role('approver', 'dev_acceptance_requested', 'Acceptance requested: ' || i.initiative_number || ' ' || i.title,
                          '/development/initiatives/' || p_id, 'dev-acceptance-req:' || p_id || ':' || now()::date);
end $$;

create function public.decide_acceptance(
  p_id uuid, p_decision text, p_conditions text default null, p_reason text default null, p_document_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  i public.initiatives;
  v_id uuid;
  v_line text;
  v_assignee uuid;
begin
  select * into i from public.initiatives where id = p_id for update;
  if i.id is null or not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  if not (app.has_role('approver') and app.is_active_user()) then
    raise exception 'Only management records acceptance decisions' using errcode = 'insufficient_privilege';
  end if;
  if i.status <> 'active' then
    raise exception 'Acceptance is decided while the initiative is active' using errcode = 'check_violation';
  end if;
  if p_decision not in ('accepted', 'accepted_with_conditions', 'rejected') then
    raise exception 'Choose a decision' using errcode = 'check_violation';
  end if;
  if p_decision = 'accepted_with_conditions' and length(trim(coalesce(p_conditions, ''))) = 0 then
    raise exception 'List the conditions' using errcode = 'check_violation';
  end if;
  if p_decision = 'rejected' and length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give the reason for rejecting' using errcode = 'check_violation';
  end if;
  if p_document_id is not null and not exists (
      select 1 from public.documents d where d.id = p_document_id and d.status = 'active' and d.initiative_id = p_id) then
    raise exception 'The signed document must be an active file on this initiative' using errcode = 'check_violation';
  end if;
  update public.acceptance_decisions set superseded_at = now() where initiative_id = p_id and superseded_at is null;
  insert into public.acceptance_decisions (initiative_id, decision, conditions, reason, readiness_snapshot, evidence_document_id)
  values (p_id, p_decision, nullif(trim(p_conditions), ''), nullif(trim(p_reason), ''), app.initiative_readiness(p_id), p_document_id)
  returning id into v_id;
  if p_decision = 'accepted_with_conditions' then
    v_assignee := coalesce(i.technical_pic_id, i.rnd_owner_id, i.project_owner_id);
    for v_line in select trim(l) from regexp_split_to_table(p_conditions, E'\n') l where length(trim(l)) > 0 loop
      insert into public.action_items (initiative_id, title, assigned_to, priority)
      values (p_id, left('Condition: ' || v_line, 200), v_assignee, 'high');
    end loop;
  end if;
  perform app.dev_event(p_id, 'acceptance_decided', null, p_decision, coalesce(p_reason, p_conditions), v_id);
  perform app.notify(o, 'dev_acceptance_decided', 'Acceptance ' || replace(p_decision, '_', ' ') || ': ' || i.initiative_number,
                     '/development/initiatives/' || p_id, 'dev-acceptance:' || v_id || ':' || o)
  from app.initiative_owner_ids(p_id) o;
  return v_id;
end $$;

create function public.record_handover(
  p_id uuid, p_recipient_type text, p_handover_date date, p_project_id uuid default null, p_recipient_name text default null,
  p_department_id uuid default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  i public.initiatives;
  v_id uuid;
begin
  select * into i from public.initiatives where id = p_id for update;
  if i.id is null or not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_owner(p_id) then
    raise exception 'Only the initiative owners can record the handover' using errcode = 'insufficient_privilege';
  end if;
  if i.status <> 'active' then
    raise exception 'Record the handover while the initiative is active' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.acceptance_decisions d where d.initiative_id = p_id and d.superseded_at is null
                 and d.decision in ('accepted', 'accepted_with_conditions')) then
    raise exception 'Handover needs an acceptance decision from management first' using errcode = 'check_violation';
  end if;
  insert into public.handovers (initiative_id, recipient_type, project_id, recipient_name, department_id, handover_date, note)
  values (p_id, p_recipient_type, p_project_id, nullif(trim(p_recipient_name), ''), p_department_id,
          coalesce(p_handover_date, (now() at time zone 'Asia/Jakarta')::date), nullif(trim(p_note), ''))
  returning id into v_id;
  perform app.dev_event(p_id, 'handed_over', null, p_recipient_type, p_note, v_id);
  if i.stage_code <> 'handover' then
    update public.initiatives set stage_code = 'handover' where id = p_id;
    perform app.dev_event(p_id, 'stage_changed', i.stage_code, 'handover', 'Handover recorded', v_id);
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Derived views (security_invoker): every figure follows the caller's own access.
-- ---------------------------------------------------------------------------
create view public.milestone_overview with (security_invoker = true) as
select m.id, m.initiative_id, m.title, m.stage_code, m.owner_id, m.planned_start, m.planned_end, m.baseline_end, m.actual_end,
       m.weight, m.evidence_required, m.status, m.status_note, m.sort_order, i.status as initiative_status,
       (m.planned_end < (now() at time zone 'Asia/Jakarta')::date and m.status in ('not_started', 'in_progress')
        and i.status = 'active') as is_overdue,
       case
         when m.status = 'skipped' or m.baseline_end is null then null
         when m.status = 'done' then greatest(m.actual_end - m.baseline_end, 0)
         when i.status <> 'active' then null
         else greatest((now() at time zone 'Asia/Jakarta')::date - m.baseline_end, 0)
       end as slip_days,
       (select count(*)::int from public.milestone_dependencies d join public.milestones x on x.id = d.depends_on_id
        where d.milestone_id = m.id and x.status not in ('done', 'skipped')) as blocked_by
from public.milestones m join public.initiatives i on i.id = m.initiative_id;

create view public.scenario_latest with (security_invoker = true) as
select t.id as scenario_id, t.initiative_id, t.ref, t.title, t.is_mandatory, t.weight, t.criterion_group,
       coalesce(l.verdict, 'not_tested') as verdict, l.session_id, l.held_at
from public.test_scenarios t
left join lateral (
  select r.verdict, s.id as session_id, a.occurred_at as held_at
  from public.scenario_results r join public.dev_sessions s on s.id = r.session_id join public.activities a on a.id = s.activity_id
  where r.scenario_id = t.id and s.status = 'evaluated'
  order by a.occurred_at desc, s.evaluated_at desc limit 1
) l on true
where t.status = 'active';

create view public.initiative_progress with (security_invoker = true) as
select i.id as initiative_id,
  (select count(*)::int from public.milestones m where m.initiative_id = i.id and m.status = 'done') as milestones_done,
  (select count(*)::int from public.milestones m where m.initiative_id = i.id and m.status <> 'skipped') as milestones_planned,
  (select coalesce(sum(m.weight), 0) from public.milestones m where m.initiative_id = i.id and m.status = 'done') as milestone_weight_done,
  (select coalesce(sum(m.weight), 0) from public.milestones m where m.initiative_id = i.id and m.status <> 'skipped') as milestone_weight_planned,
  (select count(*)::int from public.milestone_overview m where m.initiative_id = i.id and m.is_overdue) as overdue_milestones,
  (select count(*)::int from public.action_items t where t.initiative_id = i.id and t.status = 'done') as tasks_done,
  (select count(*)::int from public.action_items t where t.initiative_id = i.id and t.status <> 'cancelled') as tasks_total,
  (select count(*)::int from public.action_items t where t.initiative_id = i.id and t.status = 'blocked') as tasks_blocked,
  (select count(*)::int from public.action_items t where t.initiative_id = i.id and t.status not in ('done', 'cancelled')
     and t.due_date < (now() at time zone 'Asia/Jakarta')::date and i.status = 'active') as overdue_tasks,
  (select count(*)::int from public.scenario_latest s where s.initiative_id = i.id and s.is_mandatory and s.verdict = 'pass') as mandatory_passed,
  (select count(*)::int from public.scenario_latest s where s.initiative_id = i.id and s.is_mandatory) as mandatory_total,
  (select count(*)::int from public.scenario_latest s where s.initiative_id = i.id and s.is_mandatory and s.verdict = 'fail') as mandatory_failing,
  (select count(*)::int from public.scenario_latest s where s.initiative_id = i.id and s.is_mandatory and s.verdict = 'partial') as mandatory_partial,
  (select count(*)::int from public.scenario_latest s where s.initiative_id = i.id and s.is_mandatory and s.verdict = 'not_tested') as mandatory_not_tested,
  (select round(100 * coalesce(sum(s.weight) filter (where s.verdict = 'pass'), 0) / nullif(sum(s.weight), 0))
     from public.scenario_latest s where s.initiative_id = i.id) as weighted_pass_rate,
  (select count(*)::int from public.dev_issues d where d.initiative_id = i.id and d.kind = 'issue'
     and d.severity in ('critical', 'high') and d.status not in ('resolved', 'closed')) as open_critical_high,
  (select count(*)::int from public.dev_issues d where d.initiative_id = i.id
     and d.status in ('open', 'in_progress', 'blocked', 'mitigating')) as open_issues,
  (select m.id from public.milestone_overview m where m.initiative_id = i.id and m.status in ('not_started', 'in_progress')
     and m.blocked_by = 0 order by m.planned_end nulls last, m.sort_order limit 1) as next_milestone_id
from public.initiatives i;

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants for this part
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.test_scenarios for each row execute function app.set_updated();
create trigger set_updated before update on public.dev_sessions for each row execute function app.set_updated();
create trigger set_updated before update on public.scenario_results for each row execute function app.set_updated();
create trigger set_updated before update on public.dev_issues for each row execute function app.set_updated();
create trigger set_updated before update on public.loaned_items for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.action_item_dependencies for each row execute function app.audit_row_change('action_item_id');
create trigger audit after insert or update or delete on public.test_scenarios for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.dev_sessions for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.scenario_results for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.dev_issues for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.acceptance_decisions for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.handovers for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.loaned_items for each row execute function app.audit_row_change();

alter table public.action_item_dependencies enable row level security;
alter table public.test_scenarios enable row level security;
alter table public.dev_sessions enable row level security;
alter table public.scenario_results enable row level security;
alter table public.dev_issues enable row level security;
alter table public.acceptance_decisions enable row level security;
alter table public.handovers enable row level security;
alter table public.loaned_items enable row level security;
revoke all on public.action_item_dependencies, public.test_scenarios, public.dev_sessions, public.scenario_results,
  public.dev_issues, public.acceptance_decisions, public.handovers, public.loaned_items,
  public.milestone_overview, public.scenario_latest, public.initiative_progress from anon, authenticated;
grant select on public.milestone_overview, public.scenario_latest, public.initiative_progress to authenticated;

grant select, insert (action_item_id, depends_on_id), delete on public.action_item_dependencies to authenticated;
create policy reader_read on public.action_item_dependencies for select to authenticated
  using (exists (select 1 from public.action_items t where t.id = action_item_id));
create policy team_insert on public.action_item_dependencies for insert to authenticated
  with check (exists (select 1 from public.action_items t where t.id = action_item_id and t.initiative_id is not null
                      and app.is_initiative_team(t.initiative_id)));
create policy team_delete on public.action_item_dependencies for delete to authenticated
  using (exists (select 1 from public.action_items t where t.id = action_item_id and t.initiative_id is not null
                 and app.is_initiative_team(t.initiative_id)));

grant select on public.test_scenarios to authenticated;
grant insert (initiative_id, criterion_group, title, requirement_text, expected_result, is_mandatory, weight),
      update (criterion_group, title, requirement_text, expected_result, is_mandatory, weight, status, retired_reason)
on public.test_scenarios to authenticated;
create policy reader_read on public.test_scenarios for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_insert on public.test_scenarios for insert to authenticated with check ((select app.is_initiative_team(initiative_id)));
create policy team_update on public.test_scenarios for update to authenticated
  using ((select app.is_initiative_team(initiative_id))) with check ((select app.is_initiative_team(initiative_id)));

grant select on public.dev_sessions to authenticated;
grant update (location, meeting_url, objectives, features_demonstrated, technical_capabilities, product_versions, environment,
              milestone_id, vendor_id)
on public.dev_sessions to authenticated;
create policy reader_read on public.dev_sessions for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_update on public.dev_sessions for update to authenticated
  using ((select app.is_initiative_team(initiative_id)) and status <> 'cancelled')
  with check ((select app.is_initiative_team(initiative_id)));

grant select on public.scenario_results to authenticated;
grant insert (session_id, scenario_id, actual_result, verdict, remarks, evidence_document_id),
      update (actual_result, verdict, remarks, evidence_document_id)
on public.scenario_results to authenticated;
create policy reader_read on public.scenario_results for select to authenticated
  using (exists (select 1 from public.dev_sessions s where s.id = session_id));
create policy team_insert on public.scenario_results for insert to authenticated
  with check (evaluator_id = (select auth.uid())
              and exists (select 1 from public.dev_sessions s where s.id = session_id and app.is_initiative_team(s.initiative_id)));
create policy team_update on public.scenario_results for update to authenticated
  using (exists (select 1 from public.dev_sessions s where s.id = session_id and app.is_initiative_team(s.initiative_id)))
  with check (exists (select 1 from public.dev_sessions s where s.id = session_id and app.is_initiative_team(s.initiative_id)));

grant select on public.dev_issues to authenticated;
grant insert (initiative_id, kind, title, description, category, severity, impact, likelihood, root_cause, plan, responsible_party,
              owner_id, vendor_contact_id, milestone_id, action_item_id, session_id, scenario_id, target_date),
      update (title, description, category, severity, impact, likelihood, root_cause, plan, responsible_party, owner_id,
              vendor_contact_id, milestone_id, action_item_id, session_id, scenario_id, target_date, resolved_date, status, resolution_note)
on public.dev_issues to authenticated;
create policy reader_read on public.dev_issues for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_insert on public.dev_issues for insert to authenticated
  with check ((select app.is_initiative_team(initiative_id))
              or (category = 'vendor' and (select app.has_role('procurement')) and (select app.can_read_initiative(initiative_id))
                  and exists (select 1 from public.initiative_vendors v
                              where v.initiative_id = dev_issues.initiative_id and v.status = 'active')));
create policy team_update on public.dev_issues for update to authenticated
  using ((select app.is_initiative_team(initiative_id))) with check ((select app.is_initiative_team(initiative_id)));

grant select on public.acceptance_decisions, public.handovers to authenticated;
create policy reader_read on public.acceptance_decisions for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy reader_read on public.handovers for select to authenticated using ((select app.can_read_initiative(initiative_id)));

grant select on public.loaned_items to authenticated;
grant insert (initiative_id, vendor_id, description, serial_number, quantity, received_on, return_due, returned_on, condition_note),
      update (vendor_id, description, serial_number, quantity, received_on, return_due, returned_on, condition_note)
on public.loaned_items to authenticated;
create policy reader_read on public.loaned_items for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_insert on public.loaned_items for insert to authenticated with check ((select app.is_initiative_team(initiative_id)));
create policy team_update on public.loaned_items for update to authenticated
  using ((select app.is_initiative_team(initiative_id))) with check ((select app.is_initiative_team(initiative_id)));

grant execute on function app.document_initiative(public.documents), app.can_upload_class_to(text, text, uuid) to authenticated;
grant execute on function
  public.create_dev_session(uuid, text, timestamptz, text, uuid, text, text, text, uuid),
  public.set_dev_session_status(uuid, text, text), public.evaluate_session(uuid, text),
  public.amend_scenario_result(uuid, text, text, text), public.risk_occurred(uuid, text),
  public.set_document_relations(uuid, text, uuid, uuid, uuid, uuid),
  public.replan_milestone(uuid, date, date, text), public.set_milestone_status(uuid, text, date, text),
  public.initiative_readiness(uuid), public.request_acceptance(uuid, text),
  public.decide_acceptance(uuid, text, text, text, uuid),
  public.record_handover(uuid, text, date, uuid, text, uuid, text)
to authenticated;
revoke execute on function app.guard_initiative_task(), app.guard_task_dependency(), app.guard_initiative_activity(),
  app.guard_test_scenario(), app.set_session_number(), app.guard_dev_session(), app.guard_scenario_result(),
  app.set_issue_number(), app.guard_dev_issue(), app.notify_critical_issue(), app.initiative_owner_ids(uuid),
  app.guard_loaned_item(), app.initiative_readiness(uuid)
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Daily reminders (02_SYSTEM_DESIGN.md §6). Overdue tasks are already covered by app.generate_due_notifications().
-- Only active initiatives get reminders.
-- ---------------------------------------------------------------------------
create function app.generate_development_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_before bigint := (select count(*) from public.notifications);
begin
  -- Milestone overdue: its owner and the initiative owners.
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select distinct u, 'dev_milestone_overdue', 'Milestone overdue: ' || m.title || ' (' || i.initiative_number || ')',
         '/development/initiatives/' || i.id || '/timeline', 'dev-ms-overdue:' || m.id || ':' || m.planned_end || ':' || u
  from public.milestones m join public.initiatives i on i.id = m.initiative_id
  cross join lateral (select m.owner_id union select app.initiative_owner_ids(i.id)) x(u)
  join public.profiles pf on pf.id = x.u and pf.is_active
  where i.status = 'active' and m.status in ('not_started', 'in_progress') and m.planned_end < v_today
  on conflict (dedupe_key) do nothing;

  -- Session tomorrow: internal participants, and the person who planned it.
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select distinct u, 'dev_session_tomorrow', 'Session tomorrow: ' || a.title,
         '/development/initiatives/' || s.initiative_id || '/sessions/' || s.id,
         'dev-session:' || s.id || ':' || (a.occurred_at at time zone 'Asia/Jakarta')::date || ':' || u
  from public.dev_sessions s join public.activities a on a.id = s.activity_id join public.initiatives i on i.id = s.initiative_id
  cross join lateral (select p.user_id from public.activity_participants p where p.activity_id = a.id and p.user_id is not null
                      union select a.created_by) x(u)
  join public.profiles pf on pf.id = x.u and pf.is_active
  where i.status = 'active' and s.status = 'planned' and (a.occurred_at at time zone 'Asia/Jakarta')::date = v_today + 1
  on conflict (dedupe_key) do nothing;

  -- Session held 3 days ago or more and not evaluated: initiative owners.
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select o, 'dev_session_evaluate', 'Evaluate the session: ' || a.title,
         '/development/initiatives/' || s.initiative_id || '/sessions/' || s.id, 'dev-session-eval:' || s.id || ':' || o
  from public.dev_sessions s join public.activities a on a.id = s.activity_id join public.initiatives i on i.id = s.initiative_id
  cross join lateral app.initiative_owner_ids(i.id) o
  where i.status = 'active' and s.status in ('planned', 'held') and (a.occurred_at at time zone 'Asia/Jakarta')::date <= v_today - 3
  on conflict (dedupe_key) do nothing;

  -- Loaned equipment due back within 7 days or overdue: initiative owners.
  insert into public.notifications (user_id, type, title, link_path, dedupe_key)
  select o, 'dev_loan_due', 'Loaned item due back ' || to_char(l.return_due, 'DD Mon') || ': ' || l.description,
         '/development/initiatives/' || l.initiative_id, 'dev-loan:' || l.id || ':' || l.return_due || ':' || o
  from public.loaned_items l join public.initiatives i on i.id = l.initiative_id
  cross join lateral app.initiative_owner_ids(i.id) o
  where i.status = 'active' and l.returned_on is null and l.return_due <= v_today + 7
  on conflict (dedupe_key) do nothing;

  return (select count(*) from public.notifications) - v_before;
end $$;
revoke execute on function app.generate_development_notifications() from public, anon, authenticated;
select cron.schedule('development-notifications', '0 0 * * *', 'select app.generate_development_notifications()');
