-- Milestone 8 security review, as standing checks: they fail if a later migration forgets a safeguard.
begin;
select plan(6);

select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity$$,
  'every table in public has row level security on');

select is((select string_agg(c.relname::text, ',' order by c.relname::text) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v' and not coalesce(c.reloptions::text like '%security_invoker=true%', false)),
  'po_tracking,quotation_technical_lines',
  'every view runs with the caller''s rights, except the two tracking views (RLS_PERMISSION_MATRIX §5)');

select is_empty($$select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app') and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)$$,
  'every security definer function pins its search_path');

select is_empty($$select distinct table_name from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'$$,
  'anonymous users have no table privileges');

select is_empty($$select distinct routine_schema || '.' || routine_name from information_schema.role_routine_grants
    where grantee = 'anon' and routine_schema in ('public', 'app')$$,
  'anonymous users cannot call any function');

select is_empty($$select table_name from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'DELETE'
      and table_name in ('audit_logs', 'stock_movements', 'payments', 'license_renewals', 'documents')$$,
  'records that are never deleted (D-33) cannot be deleted by users');

select * from finish();
rollback;
