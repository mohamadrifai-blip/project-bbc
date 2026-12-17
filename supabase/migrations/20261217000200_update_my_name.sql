-- Profile settings: a user may rename themselves. profiles stays admin-only for UPDATE (the column
-- grant also covers department_id and is_active), so self-service goes through this one function.
create function public.update_my_name(p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_active_user() then
    raise exception 'Your account is not active' using errcode = 'insufficient_privilege';
  end if;
  if length(trim(coalesce(p_full_name, ''))) not between 1 and 120 then
    raise exception 'Enter your name (up to 120 characters)' using errcode = 'check_violation';
  end if;
  update public.profiles set full_name = trim(p_full_name) where id = auth.uid();
end $$;

revoke execute on function public.update_my_name(text) from public, anon;
grant execute on function public.update_my_name(text) to authenticated;
