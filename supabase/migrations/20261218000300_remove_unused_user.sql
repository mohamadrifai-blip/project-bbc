-- Invitations that went nowhere: see who has not signed in, and remove a user who never did.
--
-- A user who has signed in is deactivated, never deleted: records and the audit log refer to them.
-- A user who never signed in can still be referenced, so the foreign keys stay the backstop: if
-- anything points at them, the removal is refused and nothing is changed.

create function public.user_access_state()
returns table (user_id uuid, signed_in boolean, invite_pending boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, u.last_sign_in_at is not null, u.email_confirmed_at is null
  from auth.users u
  where (select app.has_role('admin'))
$$;
revoke all on function public.user_access_state() from public, anon;
grant execute on function public.user_access_state() to authenticated;

create function public.remove_unused_user(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_signed_in boolean;
begin
  if not coalesce(app.has_role('admin'), false) then
    raise exception 'Only an admin can remove a user' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot remove your own account';
  end if;
  select last_sign_in_at is not null into v_signed_in from auth.users where id = p_user_id;
  if not found then
    raise exception 'This user no longer exists';
  end if;
  if v_signed_in then
    raise exception 'This user has signed in before, so they cannot be deleted. Deactivate them instead.';
  end if;
  begin
    delete from public.user_roles where user_id = p_user_id;
    delete from public.profiles where id = p_user_id;
    delete from auth.users where id = p_user_id;
  exception when foreign_key_violation then
    raise exception 'This user already appears on records, so they cannot be deleted. Deactivate them instead.';
  end;
end $$;
revoke all on function public.remove_unused_user(uuid) from public, anon;
grant execute on function public.remove_unused_user(uuid) to authenticated;
