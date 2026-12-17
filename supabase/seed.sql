-- Local development seed. SYNTHETIC DATA ONLY: never put real names, emails or documents here.
-- One user per role. Every seeded user has the local-only test password: LocalDev-Only-1
-- (applied only by `supabase db reset` on the local stack; never run against a hosted project).

do $$
declare
  r record;
  v_id uuid;
begin
  for r in
    select * from (values
      ('admin',       'Ari Admin'),
      ('procurement', 'Putri Procurement'),
      ('rnd',         'Rizky Research'),
      ('developer',   'Dewi Developer'),
      ('project',     'Joko Project'),
      ('shipping',    'Sari Shipping'),
      ('warehouse',   'Wawan Warehouse'),
      ('approver',    'Maya Management'),
      ('legal',       'Lina Legal')
    ) as t(role_code, full_name)
  loop
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      r.role_code || '@example.test',
      extensions.crypt('LocalDev-Only-1', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', r.role_code || '@example.test', 'email_verified', true),
      'email', now(), now(), now()
    );
    insert into public.user_roles (user_id, role_code) values (v_id, r.role_code);
  end loop;
end $$;

insert into public.departments (name) values
  ('Procurement'), ('R&D'), ('Development'), ('Project'), ('Shipping'), ('Warehouse'), ('Management'), ('Legal');

update public.profiles p set department_id = d.id
from public.user_roles ur, public.departments d
where ur.user_id = p.id
  and d.name = case ur.role_code
    when 'admin' then 'Management' when 'procurement' then 'Procurement' when 'rnd' then 'R&D'
    when 'developer' then 'Development' when 'project' then 'Project' when 'shipping' then 'Shipping'
    when 'warehouse' then 'Warehouse' when 'approver' then 'Management' when 'legal' then 'Legal' end;

insert into public.units (code, name) values
  ('pcs', 'Pieces'), ('set', 'Set'), ('unit', 'Unit'), ('m', 'Metre'), ('kg', 'Kilogram'),
  ('lot', 'Lot'), ('license', 'License');

insert into public.categories (name) values
  ('Hardware'), ('Software'), ('Consumables'), ('Services'), ('Spare parts');

insert into public.companies (code, legal_name, country_code, address) values
  ('EX-ID', 'PT Example Indonesia', 'ID', 'Jakarta, Indonesia'),
  ('EX-SG', 'Example Asia Pacific Pte. Ltd.', 'SG', 'Singapore');
