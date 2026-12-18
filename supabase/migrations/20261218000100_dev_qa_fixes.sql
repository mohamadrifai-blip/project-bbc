-- Technology Development, Phase 5 QA fixes (05_QA_REPORT.md, D1 and D2).
-- 20261217000600 already holds these definitions for fresh databases; this migration brings
-- databases that applied the earlier version of it up to date. Safe to run on either.

-- D1: the assignee always sees their own task.
drop policy visible_read on public.action_items;
create policy visible_read on public.action_items for select to authenticated
  using ((select app.is_active_user())
         and (activity_id is null or exists (select 1 from public.activities a where a.id = activity_id))
         -- The assignee always sees their own task, even outside Development or a restricted team (workflow §4: the assignee moves it).
         and (initiative_id is null or (select app.can_read_initiative(initiative_id)) or assigned_to = (select auth.uid())));

-- D2: a criterion that sessions have judged can be retired, not reworded.
create or replace function app.guard_test_scenario() returns trigger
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
