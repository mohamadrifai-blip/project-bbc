-- Self-service rename: own row only, active users only, no blank names.
begin;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000002a1', 'pr-one@example.test', '{"full_name":"PR One"}'),
  ('00000000-0000-0000-0000-0000000002a2', 'pr-two@example.test', '{"full_name":"PR Two"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}';
select lives_ok($$select public.update_my_name('  PR Renamed  ')$$, 'a user renames themselves');
select throws_ok($$select public.update_my_name('   ')$$, '23514', null, 'a blank name is refused');

reset role;
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000002a1'), 'PR Renamed', 'the name is saved, trimmed');
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000002a2'), 'PR Two', 'nobody else is touched');

set local request.jwt.claims = '';
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000002a1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}';
select throws_ok($$select public.update_my_name('Back again')$$, '42501', null, 'an inactive user cannot rename themselves');

reset role;
select * from finish();
rollback;
