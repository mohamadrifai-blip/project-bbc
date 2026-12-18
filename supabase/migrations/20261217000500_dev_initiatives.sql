-- Technology Development Management, part 1: lists, initiatives, team, vendors, links, history and milestones.
-- Design: docs/technology-development/02_DATA_MODEL.md, 02_WORKFLOW_SPECIFICATION.md, 02_PERMISSION_MATRIX.md.
-- Additive only: no existing table, policy or function changes in this file.

-- ---------------------------------------------------------------------------
-- Lists (Settings → Lists)
-- ---------------------------------------------------------------------------
create table public.dev_stages (
  code text primary key check (code ~ '^[a-z_]+$'),
  name text not null check (length(trim(name)) > 0),
  sort_order int not null unique,
  is_active boolean not null default true
);
insert into public.dev_stages (code, name, sort_order) values
  ('idea', 'Idea', 1), ('requirements', 'Requirements', 2), ('assessment', 'Assessment', 3), ('planning', 'Planning', 4),
  ('development', 'Development', 5), ('testing', 'Testing', 6), ('retest', 'Retest', 7), ('evaluation', 'Evaluation', 8),
  ('acceptance', 'Acceptance', 9), ('handover', 'Handover', 10);

-- Left empty on purpose: the categories come from the R&D lead (02_DATA_MODEL.md §2).
create table public.technology_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id)
);
create unique index technology_categories_name_key on public.technology_categories (lower(name));

create table public.milestone_templates (
  id uuid primary key default gen_random_uuid(),
  development_type text not null check (development_type in ('internal', 'vendor_assisted', 'vendor_poc', 'joint')),
  stage_code text references public.dev_stages (code),
  title text not null check (length(trim(title)) > 0),
  weight numeric(5, 2) not null default 1 check (weight > 0),
  evidence_required boolean not null default false,
  sort_order int not null default 0
);
-- Starting points only: copied into an initiative at creation, never linked back (02_DATA_MODEL.md §2).
insert into public.milestone_templates (development_type, stage_code, title, evidence_required, sort_order) values
  ('internal', 'requirements', 'Requirements agreed', false, 1),
  ('internal', 'assessment', 'Technical design reviewed', false, 2),
  ('internal', 'planning', 'Development plan agreed', false, 3),
  ('internal', 'development', 'Build complete', false, 4),
  ('internal', 'testing', 'Testing complete', true, 5),
  ('internal', 'evaluation', 'Evaluation report', true, 6),
  ('internal', 'handover', 'Handover', false, 7),
  ('vendor_assisted', 'requirements', 'Requirements agreed', false, 1),
  ('vendor_assisted', 'planning', 'Vendor scope and plan agreed', false, 2),
  ('vendor_assisted', 'development', 'Development complete', false, 3),
  ('vendor_assisted', 'testing', 'Integration testing complete', true, 4),
  ('vendor_assisted', 'evaluation', 'Evaluation report', true, 5),
  ('vendor_assisted', 'handover', 'Handover', false, 6),
  ('vendor_poc', 'requirements', 'Requirements and acceptance criteria agreed', false, 1),
  ('vendor_poc', 'planning', 'Vendor selected and POC plan agreed', false, 2),
  ('vendor_poc', 'development', 'POC environment ready', false, 3),
  ('vendor_poc', 'testing', 'POC session held', true, 4),
  ('vendor_poc', 'evaluation', 'Evaluation report', true, 5),
  ('vendor_poc', 'acceptance', 'Acceptance decision', false, 6),
  ('joint', 'requirements', 'Requirements and responsibilities agreed', false, 1),
  ('joint', 'planning', 'Joint plan agreed', false, 2),
  ('joint', 'development', 'Development complete', false, 3),
  ('joint', 'testing', 'Joint testing complete', true, 4),
  ('joint', 'evaluation', 'Evaluation report', true, 5),
  ('joint', 'handover', 'Handover', false, 6);

-- ---------------------------------------------------------------------------
-- Initiatives
-- ---------------------------------------------------------------------------
create table public.initiatives (
  id uuid primary key default gen_random_uuid(),
  initiative_number text not null unique default '',  -- set by app.set_initiative_number()
  title text not null check (length(trim(title)) > 0),
  description text,
  business_objective text not null check (length(trim(business_objective)) > 0),
  technology_category_id uuid references public.technology_categories (id),
  development_type text not null check (development_type in ('internal', 'vendor_assisted', 'vendor_poc', 'joint')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'cancelled')),
  stage_code text not null default 'idea' references public.dev_stages (code),
  is_restricted boolean not null default false,
  start_date date,
  target_completion_date date,
  actual_completion_date date,
  outcome text check (outcome in ('adopted', 'adopted_with_conditions', 'not_adopted', 'superseded')),
  outcome_notes text,
  project_owner_id uuid references public.profiles (id),
  rnd_owner_id uuid references public.profiles (id),
  technical_pic_id uuid references public.profiles (id),
  department_id uuid references public.departments (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint initiatives_has_owner check (num_nonnulls(project_owner_id, rnd_owner_id, technical_pic_id) >= 1),
  constraint initiatives_target_after_start check (target_completion_date is null or start_date is null or target_completion_date >= start_date),
  constraint initiatives_completion check ((status = 'completed') = (actual_completion_date is not null)
                                           and (status = 'completed') = (outcome is not null))
);
create index initiatives_status_idx on public.initiatives (status, stage_code);
create index initiatives_owners_idx on public.initiatives (project_owner_id, rnd_owner_id, technical_pic_id);

create function app.set_initiative_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.initiative_number := app.next_document_number('TD');
  return new;
end $$;
create trigger initiatives_number before insert on public.initiatives for each row execute function app.set_initiative_number();

create table public.initiative_members (
  initiative_id uuid not null references public.initiatives (id),
  user_id uuid not null references public.profiles (id),
  member_role text,
  added_at timestamptz not null default now(),
  added_by uuid default auth.uid() references public.profiles (id),
  primary key (initiative_id, user_id)
);
create index initiative_members_user_idx on public.initiative_members (user_id);

-- ---------------------------------------------------------------------------
-- Access helpers (02_PERMISSION_MATRIX.md §2). Owners = the three owner fields; team = owners + members.
-- ---------------------------------------------------------------------------
create function app.is_initiative_owner(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and exists (
    select 1 from public.initiatives i
    where i.id = p_id and auth.uid() in (i.project_owner_id, i.rnd_owner_id, i.technical_pic_id))
$$;

create function app.is_initiative_team(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_initiative_owner(p_id)
    or (app.is_active_user()
        and exists (select 1 from public.initiative_members m where m.initiative_id = p_id and m.user_id = auth.uid()))
$$;

create function app.can_read_initiative(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and (
    app.has_any_role(array['admin', 'approver'])
    or app.is_initiative_team(p_id)
    or (app.has_any_role(array['project', 'rnd', 'developer', 'procurement'])
        and exists (select 1 from public.initiatives i where i.id = p_id and not i.is_restricted)))
$$;

-- Writes are allowed while the initiative is active or paused; completed and cancelled ones are read-only.
create function app.initiative_open(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.initiatives i where i.id = p_id and i.status in ('active', 'paused'))
$$;

create function app.require_initiative_open(p_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.initiative_open(p_id) then
    raise exception 'This initiative is completed or cancelled. Reopen it to make changes.' using errcode = 'check_violation';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Vendors and links
-- ---------------------------------------------------------------------------
create table public.initiative_vendors (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  vendor_id uuid not null references public.vendors (id),
  vendor_role text not null default 'poc_supplier' check (vendor_role in ('developer', 'poc_supplier', 'partner', 'supplier')),
  vendor_contact_id uuid references public.vendor_contacts (id),
  status text not null default 'active' check (status in ('active', 'withdrawn')),
  withdrawn_reason text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint initiative_vendors_withdrawn_reason check ((status = 'withdrawn') = (length(trim(coalesce(withdrawn_reason, ''))) > 0))
);
create unique index initiative_vendors_active_key on public.initiative_vendors (initiative_id, vendor_id) where status = 'active';
create index initiative_vendors_vendor_idx on public.initiative_vendors (vendor_id);

create function app.guard_initiative_vendor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.initiative_id <> old.initiative_id or new.vendor_id <> old.vendor_id) then
    raise exception 'Withdraw this vendor and add the other one instead' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and old.status = 'withdrawn' and new.status = 'active' then
    raise exception 'A withdrawn vendor stays withdrawn; add the vendor again' using errcode = 'check_violation';
  end if;
  if new.vendor_contact_id is not null and not exists (
      select 1 from public.vendor_contacts c where c.id = new.vendor_contact_id and c.vendor_id = new.vendor_id) then
    raise exception 'The contact person must work for this vendor' using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(new.initiative_id);
  return new;
end $$;
create trigger guard before insert or update on public.initiative_vendors for each row execute function app.guard_initiative_vendor();

create table public.initiative_links (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  project_id uuid references public.projects (id),
  requirement_id uuid references public.requirements (id),
  rfq_id uuid references public.rfqs (id),
  quotation_id uuid references public.quotations (id),
  purchase_request_id uuid references public.purchase_requests (id),
  purchase_order_id uuid references public.purchase_orders (id),
  asset_id uuid references public.assets (id),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  constraint initiative_links_one_target check (
    num_nonnulls(project_id, requirement_id, rfq_id, quotation_id, purchase_request_id, purchase_order_id, asset_id) = 1)
);
create unique index initiative_links_target_key on public.initiative_links (
  initiative_id, coalesce(project_id, requirement_id, rfq_id, quotation_id, purchase_request_id, purchase_order_id, asset_id));
create index initiative_links_project_idx on public.initiative_links (project_id) where project_id is not null;
create index initiative_links_requirement_idx on public.initiative_links (requirement_id) where requirement_id is not null;
create index initiative_links_asset_idx on public.initiative_links (asset_id) where asset_id is not null;

-- Who may link what: the team links projects, requirements and assets; Procurement links its own records.
create function app.can_link_initiative(p_initiative_id uuid, p_procurement_record boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.can_read_initiative(p_initiative_id) and app.initiative_open(p_initiative_id)
    and case when p_procurement_record then app.has_role('procurement') else app.is_initiative_team(p_initiative_id) end
$$;

-- ---------------------------------------------------------------------------
-- Team-visible history: append-only, written only by workflow functions.
-- ---------------------------------------------------------------------------
create table public.initiative_events (
  id bigint generated always as identity primary key,
  initiative_id uuid not null references public.initiatives (id),
  event_type text not null check (event_type in ('created', 'status_changed', 'stage_changed', 'milestone_replanned',
    'milestone_completed', 'session_evaluated', 'result_amended', 'acceptance_requested', 'acceptance_decided',
    'handed_over', 'reopened')),
  from_value text,
  to_value text,
  reason text,
  ref_id uuid,
  actor_id uuid default auth.uid() references public.profiles (id),
  occurred_at timestamptz not null default now()
);
create index initiative_events_initiative_idx on public.initiative_events (initiative_id, occurred_at desc);

create function app.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'History entries cannot be changed or removed' using errcode = 'insufficient_privilege';
end $$;
create trigger append_only before update or delete on public.initiative_events for each row execute function app.refuse_change();

create function app.dev_event(p_initiative_id uuid, p_type text, p_from text, p_to text, p_reason text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.initiative_events (initiative_id, event_type, from_value, to_value, reason, ref_id)
  values (p_initiative_id, p_type, p_from, p_to, nullif(trim(p_reason), ''), p_ref)
$$;

-- ---------------------------------------------------------------------------
-- Milestones
-- ---------------------------------------------------------------------------
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives (id),
  title text not null check (length(trim(title)) > 0),
  description text,
  stage_code text references public.dev_stages (code),
  owner_id uuid not null references public.profiles (id),
  planned_start date,
  planned_end date,
  baseline_end date,  -- the first planned end, kept for slip (app.guard_milestone)
  actual_end date,
  weight numeric(5, 2) not null default 1 check (weight > 0),
  evidence_required boolean not null default false,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'done', 'skipped')),
  status_note text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  constraint milestones_dates check (planned_end is null or planned_start is null or planned_end >= planned_start),
  constraint milestones_done_date check ((status = 'done') = (actual_end is not null)),
  constraint milestones_skip_note check (status <> 'skipped' or length(trim(coalesce(status_note, ''))) > 0)
);
create index milestones_initiative_idx on public.milestones (initiative_id, sort_order);
create index milestones_owner_idx on public.milestones (owner_id) where status in ('not_started', 'in_progress');

create function app.guard_milestone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.initiative_id <> old.initiative_id then
    raise exception 'A milestone stays on its initiative' using errcode = 'check_violation';
  end if;
  perform app.require_initiative_open(new.initiative_id);
  if (tg_op = 'INSERT' or new.owner_id <> old.owner_id)
     and not exists (select 1 from public.profiles p where p.id = new.owner_id and p.is_active) then
    raise exception 'The milestone owner must be an active user' using errcode = 'check_violation';
  end if;
  if new.stage_code is not null and (tg_op = 'INSERT' or new.stage_code is distinct from old.stage_code)
     and not exists (select 1 from public.dev_stages s where s.code = new.stage_code and s.is_active) then
    raise exception 'Choose an active stage' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    new.baseline_end := new.planned_end;
  else
    -- Once a planned end exists, changing it is a re-plan with a reason (public.replan_milestone).
    if old.planned_end is not null and new.planned_end is distinct from old.planned_end
       and coalesce(current_setting('app.dev_replan', true), '') <> 'on' then
      raise exception 'Use Re-plan to change a planned date; it needs a reason' using errcode = 'check_violation';
    end if;
    new.baseline_end := coalesce(old.baseline_end, new.planned_end);
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.milestones for each row execute function app.guard_milestone();

create table public.milestone_dependencies (
  milestone_id uuid not null references public.milestones (id),
  depends_on_id uuid not null references public.milestones (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  primary key (milestone_id, depends_on_id),
  check (milestone_id <> depends_on_id)
);
create index milestone_dependencies_on_idx on public.milestone_dependencies (depends_on_id);

create function app.guard_milestone_dependency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select initiative_id from public.milestones where id = new.milestone_id)
     is distinct from (select initiative_id from public.milestones where id = new.depends_on_id) then
    raise exception 'Both milestones must belong to the same initiative' using errcode = 'check_violation';
  end if;
  if exists (
    with recursive up as (
      select d.depends_on_id as id from public.milestone_dependencies d where d.milestone_id = new.depends_on_id
      union
      select d.depends_on_id from public.milestone_dependencies d join up on d.milestone_id = up.id
    ) select 1 from up where id = new.milestone_id) then
    raise exception 'That dependency would make a loop' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger guard before insert on public.milestone_dependencies for each row execute function app.guard_milestone_dependency();

-- ---------------------------------------------------------------------------
-- Workflow functions: initiatives
-- ---------------------------------------------------------------------------
create function app.require_active_profile(p_user_id uuid, p_label text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_user_id is not null and not exists (select 1 from public.profiles p where p.id = p_user_id and p.is_active) then
    raise exception '% must be an active user', p_label using errcode = 'check_violation';
  end if;
end $$;

create function public.create_initiative(
  p_title text, p_business_objective text, p_development_type text, p_priority text default 'normal',
  p_description text default null, p_technology_category_id uuid default null, p_department_id uuid default null,
  p_project_owner_id uuid default null, p_rnd_owner_id uuid default null, p_technical_pic_id uuid default null,
  p_start_date date default null, p_target_completion_date date default null, p_is_restricted boolean default false,
  p_template_ids uuid[] default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_owner uuid := coalesce(p_technical_pic_id, p_rnd_owner_id, p_project_owner_id);
begin
  if not app.is_active_user() then
    raise exception 'Your account is not active' using errcode = 'insufficient_privilege';
  end if;
  perform app.require_role(array['project', 'rnd', 'developer']);
  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'Give the initiative a name' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_business_objective, ''))) = 0 then
    raise exception 'Say why this initiative exists (business objective)' using errcode = 'check_violation';
  end if;
  if v_owner is null then
    raise exception 'Choose at least one owner' using errcode = 'check_violation';
  end if;
  if p_target_completion_date < p_start_date then
    raise exception 'The target completion date is before the start date' using errcode = 'check_violation';
  end if;
  perform app.require_active_profile(p_project_owner_id, 'The project owner');
  perform app.require_active_profile(p_rnd_owner_id, 'The R&D owner');
  perform app.require_active_profile(p_technical_pic_id, 'The technical PIC');

  insert into public.initiatives (title, business_objective, development_type, priority, description, technology_category_id,
    department_id, project_owner_id, rnd_owner_id, technical_pic_id, start_date, target_completion_date, is_restricted)
  values (trim(p_title), trim(p_business_objective), p_development_type, coalesce(p_priority, 'normal'), nullif(trim(p_description), ''),
    p_technology_category_id, p_department_id, p_project_owner_id, p_rnd_owner_id, p_technical_pic_id, p_start_date,
    p_target_completion_date, coalesce(p_is_restricted, false))
  returning id into v_id;

  insert into public.initiative_members (initiative_id, user_id, member_role) values (v_id, auth.uid(), 'Created the initiative');

  insert into public.milestones (initiative_id, title, stage_code, owner_id, weight, evidence_required, sort_order)
  select v_id, t.title, t.stage_code, v_owner, t.weight, t.evidence_required, t.sort_order
  from public.milestone_templates t
  where t.development_type = p_development_type and (p_template_ids is null or t.id = any (p_template_ids));

  perform app.dev_event(v_id, 'created', null, 'idea', null, null);
  return v_id;
end $$;

create function public.set_initiative_status(
  p_id uuid, p_status text, p_reason text default null, p_outcome text default null,
  p_outcome_notes text default null, p_completion_date date default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  i public.initiatives;
  v_owner boolean;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_reason text := nullif(trim(p_reason), '');
begin
  select * into i from public.initiatives where id = p_id for update;
  if i.id is null or not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  v_owner := app.is_initiative_owner(p_id);

  if i.status = 'active' and p_status = 'paused' or i.status = 'paused' and p_status = 'active' then
    if not v_owner then
      raise exception 'Only the initiative owners can pause or resume it' using errcode = 'insufficient_privilege';
    end if;
  elsif i.status in ('active', 'paused') and p_status = 'cancelled' then
    if not (v_owner or app.has_role('approver')) then
      raise exception 'Only the initiative owners or management can cancel it' using errcode = 'insufficient_privilege';
    end if;
  elsif i.status = 'active' and p_status = 'completed' then
    if not v_owner then
      raise exception 'Only the initiative owners can complete it' using errcode = 'insufficient_privilege';
    end if;
    if p_outcome is null or p_outcome not in ('adopted', 'adopted_with_conditions', 'not_adopted', 'superseded') then
      raise exception 'Choose the outcome' using errcode = 'check_violation';
    end if;
    if p_outcome in ('adopted', 'adopted_with_conditions') and not exists (
        select 1 from public.acceptance_decisions d
        where d.initiative_id = p_id and d.superseded_at is null and d.decision in ('accepted', 'accepted_with_conditions')) then
      raise exception 'Adopting the technology needs an acceptance decision from management first' using errcode = 'check_violation';
    end if;
    if coalesce(p_completion_date, v_today) > v_today then
      raise exception 'The completion date cannot be in the future' using errcode = 'check_violation';
    end if;
  elsif i.status in ('completed', 'cancelled') and p_status = 'active' then
    if not (v_owner or app.has_role('approver')) then
      raise exception 'Only the initiative owners or management can reopen it' using errcode = 'insufficient_privilege';
    end if;
  else
    raise exception 'An initiative cannot go from % to %', i.status, p_status using errcode = 'check_violation';
  end if;

  if p_status <> 'completed' and v_reason is null then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;

  if p_status = 'completed' then
    update public.initiatives
    set status = 'completed', outcome = p_outcome, outcome_notes = coalesce(nullif(trim(p_outcome_notes), ''), outcome_notes),
        actual_completion_date = coalesce(p_completion_date, v_today)
    where id = p_id;
  elsif i.status in ('completed', 'cancelled') then
    update public.initiatives set status = 'active', outcome = null, actual_completion_date = null where id = p_id;
    update public.acceptance_decisions set superseded_at = now() where initiative_id = p_id and superseded_at is null;
    perform app.dev_event(p_id, 'reopened', i.status, 'active', v_reason, null);
    return;
  else
    update public.initiatives set status = p_status where id = p_id;
  end if;
  perform app.dev_event(p_id, 'status_changed', i.status, p_status, coalesce(v_reason, p_outcome), null);
end $$;

create function public.move_initiative_stage(p_id uuid, p_stage text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  i public.initiatives;
  v_from int;
  v_to int;
begin
  select * into i from public.initiatives where id = p_id for update;
  if i.id is null or not app.can_read_initiative(p_id) then
    raise exception 'Initiative not found' using errcode = 'no_data_found';
  end if;
  if not app.is_initiative_owner(p_id) then
    raise exception 'Only the initiative owners and the technical PIC can move the stage' using errcode = 'insufficient_privilege';
  end if;
  if i.status <> 'active' then
    raise exception 'The stage can only move while the initiative is active' using errcode = 'check_violation';
  end if;
  select sort_order into v_to from public.dev_stages where code = p_stage and is_active;
  if v_to is null then
    raise exception 'Choose an active stage' using errcode = 'check_violation';
  end if;
  if p_stage = i.stage_code then
    raise exception 'The initiative is already at that stage' using errcode = 'check_violation';
  end if;
  select sort_order into v_from from public.dev_stages where code = i.stage_code;
  if v_to < v_from and length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Moving back a stage needs a reason' using errcode = 'check_violation';
  end if;
  if i.development_type in ('vendor_assisted', 'vendor_poc', 'joint')
     and v_to > (select sort_order from public.dev_stages where code = 'planning')
     and not exists (select 1 from public.initiative_vendors v where v.initiative_id = p_id and v.status = 'active') then
    raise exception 'Add the vendor before moving past Planning' using errcode = 'check_violation';
  end if;
  if p_stage = 'handover' and not exists (
      select 1 from public.acceptance_decisions d
      where d.initiative_id = p_id and d.superseded_at is null and d.decision in ('accepted', 'accepted_with_conditions')) then
    raise exception 'Handover needs an acceptance decision from management first' using errcode = 'check_violation';
  end if;
  update public.initiatives set stage_code = p_stage where id = p_id;
  perform app.dev_event(p_id, 'stage_changed', i.stage_code, p_stage, p_reason, null);
end $$;

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants for this part
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.initiatives for each row execute function app.set_updated();
create trigger set_updated before update on public.initiative_vendors for each row execute function app.set_updated();
create trigger set_updated before update on public.milestones for each row execute function app.set_updated();
create trigger audit after insert or update or delete on public.dev_stages for each row execute function app.audit_row_change('code');
create trigger audit after insert or update or delete on public.technology_categories for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.initiatives for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.initiative_members for each row execute function app.audit_row_change('initiative_id');
create trigger audit after insert or update or delete on public.initiative_vendors for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.initiative_links for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.milestones for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.milestone_dependencies for each row execute function app.audit_row_change('milestone_id');

alter table public.dev_stages enable row level security;
alter table public.technology_categories enable row level security;
alter table public.milestone_templates enable row level security;
alter table public.initiatives enable row level security;
alter table public.initiative_members enable row level security;
alter table public.initiative_vendors enable row level security;
alter table public.initiative_links enable row level security;
alter table public.initiative_events enable row level security;
alter table public.milestones enable row level security;
alter table public.milestone_dependencies enable row level security;
revoke all on public.dev_stages, public.technology_categories, public.milestone_templates, public.initiatives,
  public.initiative_members, public.initiative_vendors, public.initiative_links, public.initiative_events,
  public.milestones, public.milestone_dependencies from anon, authenticated;

-- Lists: everyone reads; Admin renames and reorders stages and maintains categories.
grant select on public.dev_stages, public.technology_categories, public.milestone_templates to authenticated;
grant update (name, sort_order, is_active) on public.dev_stages to authenticated;
grant insert (name, is_active), update (name, is_active) on public.technology_categories to authenticated;
create policy active_read on public.dev_stages for select to authenticated using ((select app.is_active_user()));
create policy admin_update on public.dev_stages for update to authenticated
  using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy active_read on public.technology_categories for select to authenticated using ((select app.is_active_user()));
create policy admin_insert on public.technology_categories for insert to authenticated with check ((select app.has_role('admin')));
create policy admin_update on public.technology_categories for update to authenticated
  using ((select app.has_role('admin'))) with check ((select app.has_role('admin')));
create policy active_read on public.milestone_templates for select to authenticated using ((select app.is_active_user()));

-- Initiatives: created through create_initiative(); owners edit the general fields; status and stage only through functions.
grant select on public.initiatives to authenticated;
grant update (title, description, business_objective, technology_category_id, priority, is_restricted, start_date,
              target_completion_date, outcome_notes, project_owner_id, rnd_owner_id, technical_pic_id, department_id)
on public.initiatives to authenticated;
create policy reader_read on public.initiatives for select to authenticated using ((select app.can_read_initiative(id)));
create policy owner_update on public.initiatives for update to authenticated
  using ((select app.is_initiative_owner(id)) and status in ('active', 'paused'))
  with check ((select app.is_active_user()));

grant select, insert (initiative_id, user_id, member_role), update (member_role), delete on public.initiative_members to authenticated;
create policy reader_read on public.initiative_members for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy owner_insert on public.initiative_members for insert to authenticated
  with check ((select app.is_initiative_owner(initiative_id)) and (select app.initiative_open(initiative_id)));
create policy owner_update on public.initiative_members for update to authenticated
  using ((select app.is_initiative_owner(initiative_id))) with check ((select app.is_initiative_owner(initiative_id)));
create policy owner_delete on public.initiative_members for delete to authenticated
  using ((select app.is_initiative_owner(initiative_id)));

grant select on public.initiative_vendors to authenticated;
grant insert (initiative_id, vendor_id, vendor_role, vendor_contact_id),
      update (vendor_role, vendor_contact_id, status, withdrawn_reason)
on public.initiative_vendors to authenticated;
create policy reader_read on public.initiative_vendors for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_or_procurement_insert on public.initiative_vendors for insert to authenticated
  with check ((select app.can_read_initiative(initiative_id))
              and ((select app.is_initiative_team(initiative_id)) or (select app.has_role('procurement'))));
create policy team_or_procurement_update on public.initiative_vendors for update to authenticated
  using ((select app.can_read_initiative(initiative_id))
         and ((select app.is_initiative_team(initiative_id)) or (select app.has_role('procurement'))))
  with check ((select app.is_active_user()));

grant select, insert (initiative_id, project_id, requirement_id, rfq_id, quotation_id, purchase_request_id, purchase_order_id,
                      asset_id, note), delete
on public.initiative_links to authenticated;
create policy reader_read on public.initiative_links for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy linker_insert on public.initiative_links for insert to authenticated
  with check (app.can_link_initiative(initiative_id, num_nonnulls(rfq_id, quotation_id, purchase_request_id, purchase_order_id) = 1));
create policy linker_delete on public.initiative_links for delete to authenticated
  using (app.can_link_initiative(initiative_id, num_nonnulls(rfq_id, quotation_id, purchase_request_id, purchase_order_id) = 1));

grant select on public.initiative_events to authenticated;
create policy reader_read on public.initiative_events for select to authenticated using ((select app.can_read_initiative(initiative_id)));

grant select on public.milestones to authenticated;
grant insert (initiative_id, title, description, stage_code, owner_id, planned_start, planned_end, weight, evidence_required, sort_order),
      update (title, description, stage_code, owner_id, planned_start, planned_end, weight, evidence_required, sort_order)
on public.milestones to authenticated;
create policy reader_read on public.milestones for select to authenticated using ((select app.can_read_initiative(initiative_id)));
create policy team_insert on public.milestones for insert to authenticated with check ((select app.is_initiative_team(initiative_id)));
create policy team_update on public.milestones for update to authenticated
  using ((select app.is_initiative_team(initiative_id))) with check ((select app.is_initiative_team(initiative_id)));

grant select, insert (milestone_id, depends_on_id), delete on public.milestone_dependencies to authenticated;
create policy reader_read on public.milestone_dependencies for select to authenticated
  using (exists (select 1 from public.milestones m where m.id = milestone_id));
create policy team_insert on public.milestone_dependencies for insert to authenticated
  with check (exists (select 1 from public.milestones m where m.id = milestone_id and app.is_initiative_team(m.initiative_id)
                      and app.initiative_open(m.initiative_id)));
create policy team_delete on public.milestone_dependencies for delete to authenticated
  using (exists (select 1 from public.milestones m where m.id = milestone_id and app.is_initiative_team(m.initiative_id)));

grant execute on function app.is_initiative_owner(uuid), app.is_initiative_team(uuid), app.can_read_initiative(uuid),
  app.initiative_open(uuid), app.can_link_initiative(uuid, boolean) to authenticated;
grant execute on function public.create_initiative(text, text, text, text, text, uuid, uuid, uuid, uuid, uuid, date, date, boolean, uuid[]),
  public.set_initiative_status(uuid, text, text, text, text, date), public.move_initiative_stage(uuid, text, text)
to authenticated;
revoke execute on function app.set_initiative_number(), app.guard_initiative_vendor(), app.guard_milestone(),
  app.guard_milestone_dependency(), app.dev_event(uuid, text, text, text, text, uuid), app.require_active_profile(uuid, text),
  app.require_initiative_open(uuid), app.refuse_change()
from public, anon, authenticated;
