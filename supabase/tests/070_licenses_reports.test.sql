-- Milestone 7: licenses, renewals, credentials, expiry windows, spend facts and due notifications.
begin;
select plan(41);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'l-proc@example.test', '{"full_name":"L Procurement"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'l-proj@example.test', '{"full_name":"L Project"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'l-ship@example.test', '{"full_name":"L Shipping"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'l-admin@example.test', '{"full_name":"L Admin"}'),
  ('00000000-0000-0000-0000-0000000000a5', 'l-boss@example.test', '{"full_name":"L Approver"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a2', 'project'),
  ('00000000-0000-0000-0000-0000000000a3', 'shipping'),
  ('00000000-0000-0000-0000-0000000000a4', 'admin'),
  ('00000000-0000-0000-0000-0000000000a5', 'approver');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'L category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'lseat', 'L seat');
insert into public.companies (id, code, legal_name, country_code) values ('00000000-0000-0000-0000-0000000000c3', 'L-ID', 'PT L Indonesia', 'ID');
insert into public.vendors (id, vendor_code, name, vendor_type) values ('00000000-0000-0000-0000-0000000000f1', 'LV1', 'L Vendor', 'principal');
insert into public.products (id, name, category_id, tracking_type, unit_id) values
  ('00000000-0000-0000-0000-0000000000d1', 'L Firewall subscription', '00000000-0000-0000-0000-0000000000c1', 'license', '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000d2', 'L Switch', '00000000-0000-0000-0000-0000000000c1', 'serial', '00000000-0000-0000-0000-0000000000c2');

-- Two legacy POs: USD 1,000.00 with a commitment rate, and IDR 5,000,000.00.
insert into public.purchase_orders (id, po_number, company_id, vendor_id, currency_code, po_date, status, is_legacy, issued_at,
                                    exchange_rate_to_base, exchange_rate_date) values
  ('00000000-0000-0000-0000-0000000000b1', 'L-PO-1', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now(), 16000, current_date),
  ('00000000-0000-0000-0000-0000000000b2', 'L-PO-2', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'IDR', current_date, 'issued', true, now(), null, null),
  ('00000000-0000-0000-0000-0000000000b3', 'L-PO-3', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now(), null, null);
insert into public.purchase_order_items (purchase_order_id, line_no, category_id, tracking_type, description, quantity_ordered, unit_id, unit_price) values
  ('00000000-0000-0000-0000-0000000000b1', 1, '00000000-0000-0000-0000-0000000000c1', 'license', 'Firewall subscription', 10, '00000000-0000-0000-0000-0000000000c2', 100),
  ('00000000-0000-0000-0000-0000000000b2', 1, '00000000-0000-0000-0000-0000000000c1', 'non_stock', 'Installation', 1, '00000000-0000-0000-0000-0000000000c2', 5000000),
  ('00000000-0000-0000-0000-0000000000b3', 1, '00000000-0000-0000-0000-0000000000c1', 'non_stock', 'Support', 1, '00000000-0000-0000-0000-0000000000c2', 250);

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- Licenses ------------------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$insert into public.licenses (product_id, license_type, expiry_date) values ('00000000-0000-0000-0000-0000000000d2', 'subscription', current_date + 10)$$,
  '23514', 'Choose a license product', 'a license is for a license product');
select throws_ok($$insert into public.licenses (product_id, license_type) values ('00000000-0000-0000-0000-0000000000d1', 'subscription')$$,
  '23514', null, 'a subscription needs an expiry date');
select throws_ok($$insert into public.licenses (product_id, license_type, expiry_date) values ('00000000-0000-0000-0000-0000000000d1', 'perpetual', current_date + 10)$$,
  '23514', null, 'a perpetual license has no expiry date');
insert into public.licenses (id, product_id, license_type, expiry_date, start_date, owner_id, license_reference, quantity_seats) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000d1', 'subscription', current_date + 20, current_date - 345, '00000000-0000-0000-0000-0000000000a2', 'SUB-1', 10),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000d1', 'subscription', current_date + 45, null, null, 'SUB-2', null),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000d1', 'maintenance', current_date + 80, null, null, 'MNT-3', null),
  ('00000000-0000-0000-0000-00000000e004', '00000000-0000-0000-0000-0000000000d1', 'subscription', current_date + 200, null, null, 'SUB-4', null),
  ('00000000-0000-0000-0000-00000000e005', '00000000-0000-0000-0000-0000000000d1', 'subscription', current_date - 1, current_date - 366, null, 'SUB-5', null),
  ('00000000-0000-0000-0000-00000000e006', '00000000-0000-0000-0000-0000000000d1', 'perpetual', null, null, null, 'PERP-6', null);
select results_eq($$select expiry_state from public.license_overview order by license_id$$,
  $$values ('expiring_30'), ('expiring_60'), ('expiring_90'), ('active'), ('expired'), ('perpetual')$$,
  'licenses fall in the 30/60/90-day windows, expired or perpetual');
select throws_ok($$update public.licenses set expiry_date = current_date + 400 where id = '00000000-0000-0000-0000-00000000e001'$$,
  '23514', 'Renew the license to change its expiry', 'the expiry changes only by renewal');

-- Renewal (D-24): both rows change together, or neither.
select throws_ok($$select public.renew_license('00000000-0000-0000-0000-00000000e001', current_date + 20, null, null, null, null, null)$$,
  '23514', null, 'the new expiry must be after the current one');
select throws_ok($$select public.renew_license('00000000-0000-0000-0000-00000000e001', current_date + 385, null, null, 100, null, null)$$,
  '23514', null, 'a renewal cost needs its currency');
select is((select count(*) from public.license_renewals), 0::bigint, 'a refused renewal leaves no renewal row');
select is((select expiry_date from public.licenses where id = '00000000-0000-0000-0000-00000000e001'), current_date + 20, 'a refused renewal leaves the expiry');
select throws_ok($$select public.renew_license('00000000-0000-0000-0000-00000000e006', current_date + 365, null, null, null, null, null)$$,
  '23514', 'A perpetual license does not expire', 'a perpetual license is not renewed');
select lives_ok($$select public.renew_license('00000000-0000-0000-0000-00000000e001', current_date + 385, current_date, '00000000-0000-0000-0000-0000000000b1', 1000, 'USD', 'Year 2')$$,
  'a license is renewed with its PO and cost');
select results_eq($$select l.expiry_date, r.previous_expiry_date, r.new_expiry_date, o.expiry_state
    from public.licenses l join public.license_renewals r on r.license_id = l.id join public.license_overview o on o.license_id = l.id
    where l.id = '00000000-0000-0000-0000-00000000e001'$$,
  $$values (current_date + 385, current_date + 20, current_date + 385, 'active')$$, 'the renewal and the new expiry are recorded together');
select throws_ok($$update public.license_renewals set notes = 'x'$$, '42501', null, 'renewals cannot be edited');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select is((select count(*) from public.licenses), 6::bigint, 'a Project user reads licenses');
select is((select count(*) from public.license_renewals), 0::bigint, 'a Project user does not see renewal costs');
select throws_ok($$select public.renew_license('00000000-0000-0000-0000-00000000e002', current_date + 400, null, null, null, null, null)$$,
  '42501', null, 'only Procurement renews');
select throws_ok($$insert into public.licenses (product_id, license_type) values ('00000000-0000-0000-0000-0000000000d1', 'perpetual')$$,
  '42501', null, 'only Procurement creates licenses');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
select is((select count(*) from public.licenses), 0::bigint, 'Shipping does not read licenses');
reset role;

-- Credentials (D-23, Q-8) ----------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into ids select 'cred', public.save_license_credential(null, '00000000-0000-0000-0000-00000000e001', 'Admin console', 'admin@client', 'S3cret!');
select results_eq($$select label, username from public.license_credentials$$, $$values ('Admin console', 'admin@client')$$,
  'Procurement stores a credential');
select throws_ok($$select vault_secret_id from public.license_credentials$$, '42501', null, 'the Vault reference is not readable');
select throws_ok($$select * from vault.decrypted_secrets$$, '42501', null, 'Vault is not readable directly');
select is(public.reveal_license_credential((select id from ids where name = 'cred')), 'S3cret!', 'Procurement reveals the secret');
select lives_ok($$select public.save_license_credential((select id from ids where name = 'cred'), null, 'Admin console', 'root@client', '')$$,
  'an empty secret on edit keeps the stored secret');
select is(public.reveal_license_credential((select id from ids where name = 'cred')), 'S3cret!', 'the secret is unchanged');
select lives_ok($$select public.save_license_credential((select id from ids where name = 'cred'), null, 'Admin console', 'root@client', 'N3w!')$$,
  'the secret is replaced');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select is(public.reveal_license_credential((select id from ids where name = 'cred')), 'N3w!', 'Admin reveals the replaced secret');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a5');
set local role authenticated;
select throws_ok($$select public.reveal_license_credential((select id from ids where name = 'cred'))$$, '42501', null, 'the Approver cannot reveal');
select is((select count(*) from public.license_credentials), 0::bigint, 'the Approver does not list credentials');
reset role;
select is((select count(*) from public.audit_logs where table_name = 'license_credentials' and action = 'reveal'), 3::bigint, 'every reveal is audited');
select is((select count(*) from public.audit_logs where after_data::text like '%S3cret%' or after_data::text like '%N3w!%'
  or before_data::text like '%S3cret%' or before_data::text like '%N3w!%'), 0::bigint, 'no secret reaches the audit log');

-- Spend facts (D-47, Q-6) ---------------------------------------------------------------------
select results_eq($$select po_number, currency_code::text, amount, amount_base from public.spend_committed
    where po_number like 'L-PO-%' order by po_number$$,
  $$values ('L-PO-1', 'USD', 1000.00::numeric(18,2), 16000000.00::numeric),
           ('L-PO-2', 'IDR', 5000000.00::numeric(18,2), 5000000.00::numeric),
           ('L-PO-3', 'USD', 250.00::numeric(18,2), null::numeric)$$,
  'committed spend: PO totals in their currency, with an IDR figure only from a recorded rate');
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into ids select 'inv1', public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'L-INV-1', 'standard', current_date - 20, current_date - 2,
  1000, 0, 0, 1000, 0, 0, null);
insert into ids select 'inv3', public.record_invoice('00000000-0000-0000-0000-0000000000b3', 'L-INV-3', 'standard', current_date, current_date + 5,
  250, 0, 0, 250, 0, 0, null);
select lives_ok($$select public.record_payment((select id from ids where name = 'inv1'), current_date, 400, 'bank_transfer', null, null, null, null, 16100, current_date, null)$$,
  'a payment with its actual rate');
select results_eq($$select vendor_invoice_number, amount, amount_base from public.spend_invoiced order by vendor_invoice_number$$,
  $$values ('L-INV-1', 1000.00::numeric(18,2), 16000000.00::numeric(18,2)), ('L-INV-3', 250.00::numeric(18,2), null::numeric(18,2))$$,
  'invoiced spend uses the PO commitment rate');
select results_eq($$select amount, amount_base from public.spend_paid$$, $$values (400.00::numeric(18,2), 6440000.00::numeric(18,2))$$,
  'paid spend uses the payment''s actual rate');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select is((select count(*) from public.spend_committed) + (select count(*) from public.spend_invoiced) + (select count(*) from public.spend_paid),
  0::bigint, 'a Project user sees no spend');
reset role;

-- Due notifications (D-25): idempotent -----------------------------------------------------------
insert into public.action_items (title, assigned_to, due_date, priority, status, created_by)
values ('L overdue task', '00000000-0000-0000-0000-0000000000a2', current_date - 3, 'normal', 'open', '00000000-0000-0000-0000-0000000000a1');
select ok(app.generate_due_notifications() > 0, 'the daily job creates reminders');
select is(app.generate_due_notifications(), 0, 'running it again creates none');
select results_eq($$select title from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and type = 'license_expiring' order by title$$,
  $$values ('L Firewall subscription (MNT-3) expires within 90 days'), ('L Firewall subscription (SUB-2) expires within 60 days')$$,
  'Procurement is reminded once per license at its current threshold');
select results_eq($$select type from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and type like 'invoice_%' order by type$$,
  $$values ('invoice_due'), ('invoice_overdue')$$, 'Procurement is reminded of invoices due within 7 days and overdue');
select is((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a2' and type = 'action_item_overdue'), 1::bigint,
  'the assignee is reminded of an overdue action item');
select is((select count(*) from cron.job where jobname = 'due-notifications' and schedule = '0 0 * * *'), 1::bigint,
  'the job runs daily at 07:00 Jakarta time');

select * from finish();
rollback;
