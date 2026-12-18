-- Removing a user who never signed in; everyone else is deactivated, not deleted.
begin;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data, last_sign_in_at) values
  ('00000000-0000-0000-0000-0000000005a1', 'ru-admin@example.test',  '{"full_name":"RU Admin"}',  now()),
  ('00000000-0000-0000-0000-0000000005a2', 'ru-proc@example.test',   '{"full_name":"RU Proc"}',   now()),
  ('00000000-0000-0000-0000-0000000005a3', 'ru-unused@example.test', '{"full_name":"RU Unused"}',  null),
  ('00000000-0000-0000-0000-0000000005a4', 'ru-active@example.test', '{"full_name":"RU Active"}',  now()),
  ('00000000-0000-0000-0000-0000000005a5', 'ru-used@example.test',   '{"full_name":"RU Used"}',    null);
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000005a1', 'admin'),
  ('00000000-0000-0000-0000-0000000005a2', 'procurement'),
  ('00000000-0000-0000-0000-0000000005a3', 'warehouse'),
  ('00000000-0000-0000-0000-0000000005a5', 'warehouse');
-- A user who never signed in but is already named on a record (a foreign key points at them).
insert into public.projects (id, project_code, name, project_manager_id) values
  ('00000000-0000-0000-0000-0000000005f1', 'RUP1', 'RU Project', '00000000-0000-0000-0000-0000000005a5');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a2","role":"authenticated"}';
select throws_ok($$select public.remove_unused_user('00000000-0000-0000-0000-0000000005a3')$$,
  '42501', null, 'a non-admin cannot remove a user');
select is((select count(*)::int from public.user_access_state()), 0, 'a non-admin sees no access state');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
select results_eq(
  $$select signed_in from public.user_access_state() where user_id = '00000000-0000-0000-0000-0000000005a3'$$,
  array[false], 'the admin sees who has not signed in');
select throws_ok($$select public.remove_unused_user('00000000-0000-0000-0000-0000000005a1')$$,
  'P0001', 'You cannot remove your own account', 'an admin cannot remove themselves');
select throws_ok($$select public.remove_unused_user('00000000-0000-0000-0000-0000000005a4')$$,
  'P0001', null, 'a user who has signed in cannot be deleted');
select lives_ok($$select public.remove_unused_user('00000000-0000-0000-0000-0000000005a3')$$,
  'a user who never signed in is removed');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000005a3'), 0, 'their profile is gone');
select throws_ok($$select public.remove_unused_user('00000000-0000-0000-0000-0000000005a5')$$,
  'P0001', null, 'a user already on a record is refused');
select is((select count(*)::int from public.user_roles where user_id = '00000000-0000-0000-0000-0000000005a5'), 1,
  'and a refused removal changes nothing');

select * from finish();
rollback;
