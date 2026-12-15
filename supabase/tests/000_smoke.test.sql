-- Smoke test proving the pgTAP pipeline runs (Milestone 0).
begin;
select plan(1);
select has_schema('public', 'public schema exists');
select * from finish();
rollback;
