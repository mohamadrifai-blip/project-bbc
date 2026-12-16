-- Milestone 5: PO after issue, invoices, payments, balances and the PO tracking view.
begin;
select plan(44);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'f-proc@example.test', '{"full_name":"F Procurement"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'f-proj@example.test', '{"full_name":"F Project"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'f-rnd@example.test',  '{"full_name":"F RnD"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'f-boss@example.test', '{"full_name":"F Approver"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a2', 'project'),
  ('00000000-0000-0000-0000-0000000000a3', 'rnd'),
  ('00000000-0000-0000-0000-0000000000a4', 'approver');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'F category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'fpcs', 'F pieces');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000000c3', 'F-ID', 'PT F Indonesia', 'ID');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000000f1', 'FV1', 'F Vendor', 'principal');

-- Two legacy POs (no PR needed): PO1 totals USD 1,000.00 (10 × 80 + 1 × 200); PO2 totals USD 500.00.
insert into public.purchase_orders (id, po_number, company_id, vendor_id, currency_code, po_date, status, is_legacy, issued_at) values
  ('00000000-0000-0000-0000-0000000000b1', 'F-PO-1', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now()),
  ('00000000-0000-0000-0000-0000000000b2', 'F-PO-2', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now());
insert into public.purchase_order_items (purchase_order_id, line_no, category_id, tracking_type, description, quantity_ordered, unit_id, unit_price) values
  ('00000000-0000-0000-0000-0000000000b1', 1, '00000000-0000-0000-0000-0000000000c1', 'bulk', 'Cable', 10, '00000000-0000-0000-0000-0000000000c2', 80),
  ('00000000-0000-0000-0000-0000000000b1', 2, '00000000-0000-0000-0000-0000000000c1', 'non_stock', 'Installation', 1, '00000000-0000-0000-0000-0000000000c2', 200),
  ('00000000-0000-0000-0000-0000000000b2', 1, '00000000-0000-0000-0000-0000000000c1', 'bulk', 'Rack', 1, '00000000-0000-0000-0000-0000000000c2', 500);

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- Tracking view ---------------------------------------------------------------------------
select is(
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'po_tracking'
     and (column_name like '%price%' or column_name like '%total%' or column_name like '%amount%' or column_name like '%rate%'
          or column_name like '%discount%' or column_name in ('tax_amount', 'shipping_amount', 'other_costs'))),
  0::bigint, 'po_tracking exposes no price, total, rate or amount column');

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select is((select count(*) from public.po_tracking where po_number = 'F-PO-1'), 2::bigint, 'a Project user tracks PO lines through po_tracking');
select is((select count(*) from public.purchase_orders), 0::bigint, 'a Project user cannot read purchase_orders');
select is((select count(*) from public.purchase_order_items), 0::bigint, 'a Project user cannot read PO lines with prices');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'X', 'standard', current_date, null, 1, 0, 0, 1, 0, 0, null)$$,
  '42501', null, 'only Procurement records invoices');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
select is((select count(*) from public.po_tracking), 0::bigint, 'R&D does not see the PO tracking view');
reset role;

-- Invoices ---------------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is((select total from public.purchase_order_totals where purchase_order_id = '00000000-0000-0000-0000-0000000000b1'),
  1000.00::numeric(18,2), 'the PO total is the sum of its lines and charges');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'INV-1', 'standard', current_date, null, 100, 10, 0, 999, 0, 0, null)$$,
  '23514', 'The total must equal subtotal + tax + other charges', 'the invoice total must add up');
insert into ids select 'dp', public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'DP-1', 'down_payment', current_date, current_date + 7,
  300, 0, 0, 300, 0, 0, 'Down payment 30%');
select is((select payable_amount from public.invoices where id = (select id from ids where name = 'dp')), 300.00::numeric(18,2),
  'a down-payment invoice is recorded (D-10)');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'INV-1', 'standard', current_date, null, 1000, 0, 0, 1000, 0, 400, null)$$,
  '23514', null, 'a final invoice cannot deduct more down payment than was invoiced');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'INV-1', 'standard', current_date, null, 1000, 100, 0, 1100, 0, 300, null)$$,
  '23514', null, 'over-invoicing the PO is blocked (D-13)');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'dp-1', 'standard', current_date, null, 10, 0, 0, 10, 0, 0, null)$$,
  '23505', null, 'a duplicate vendor invoice number is blocked, ignoring case (BR-29)');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'DP-2', 'down_payment', current_date, null, 10, 0, 0, 10, 0, 5, null)$$,
  '23514', null, 'a down-payment invoice cannot deduct a down payment');
insert into ids select 'final', public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'INV-1', 'standard', current_date - 10, current_date - 1,
  900, 100, 0, 1000, 20, 300, null);
select results_eq(
  $$select b.payable_amount, b.payment_state, b.is_overdue from public.invoice_balances b join public.invoices i on i.id = b.invoice_id
    where i.id = (select id from ids where name = 'final')$$,
  $$values (680.00::numeric(18,2), 'unpaid', true)$$,
  'payable = total − withholding (D-11) − down payment deducted; overdue once the due date passed');
select throws_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b1', 'INV-2', 'standard', current_date, null, 0.01, 0, 0, 0.01, 0, 0, null)$$,
  '23514', null, 'nothing is left to invoice on a fully invoiced PO');

-- Payments ---------------------------------------------------------------------------------
select lives_ok($$select public.record_payment((select id from ids where name = 'final'), current_date, 400, 'bank_transfer', null,
  'MT103-001', 'SO-778', 'SHA', 16250, current_date, null)$$, 'a partial payment is recorded');
select results_eq(
  $$select payer_company_id, currency_code::text from public.payments where invoice_id = (select id from ids where name = 'final')$$,
  $$values ('00000000-0000-0000-0000-0000000000c3'::uuid, 'USD')$$, 'the payer defaults to the billed company, in the invoice currency (D-15)');
select throws_ok($$select public.record_payment((select id from ids where name = 'final'), current_date, 280.01, 'bank_transfer', null, null, null, null, null, null, null)$$,
  '23514', null, 'overpayment is blocked (D-13)');
select throws_ok($$select public.record_payment((select id from ids where name = 'final'), current_date + 1, 10, 'bank_transfer', null, null, null, null, null, null, null)$$,
  '23514', null, 'the payment date cannot be in the future');
select throws_ok($$select public.record_payment((select id from ids where name = 'final'), current_date, 10, 'bank_transfer', null, null, null, null, 16000, null, null)$$,
  '23514', null, 'a rate needs its date (D-14)');
select lives_ok($$select public.record_payment((select id from ids where name = 'final'), current_date, 280, 'bank_transfer', null, null, null, null, null, null, null)$$,
  'a second partial payment pays the rest');
select results_eq(
  $$select paid_amount, outstanding_amount, payment_state, is_overdue from public.invoice_balances where invoice_id = (select id from ids where name = 'final')$$,
  $$values (680.00::numeric(18,2), 0.00::numeric(18,2), 'paid', false)$$, 'two partial payments make the invoice paid');
select results_eq(
  $$select total, invoiced_net, not_invoiced, paid, outstanding, invoice_count from public.po_financial_summary
    where purchase_order_id = '00000000-0000-0000-0000-0000000000b1'$$,
  $$values (1000.00::numeric(18,2), 1000.00::numeric(18,2), 0.00::numeric(18,2), 680.00::numeric(18,2), 300.00::numeric(18,2), 2)$$,
  'the PO balances reconcile: invoiced net = PO total; paid + outstanding = payable');

-- Voiding and cancelling -----------------------------------------------------------------------
select throws_ok($$select public.cancel_invoice((select id from ids where name = 'final'), 'Wrong amount')$$,
  '23514', null, 'an invoice with posted payments cannot be cancelled');
select throws_ok($$select public.void_payment((select id from public.payments where amount = 280), ' ')$$,
  '23514', null, 'voiding needs a reason');
select lives_ok($$select public.void_payment((select id from public.payments where amount = 280), 'Bank returned the transfer')$$,
  'a payment is voided with a reason');
select results_eq($$select payment_state, outstanding_amount from public.invoice_balances where invoice_id = (select id from ids where name = 'final')$$,
  $$values ('partially_paid', 280.00::numeric(18,2))$$, 'a voided payment no longer counts');
select throws_ok($$select public.void_payment((select id from public.payments where amount = 280), 'Again')$$,
  '23514', null, 'a voided payment cannot be voided again');
select throws_ok($$select public.cancel_invoice((select id from ids where name = 'dp'), 'Not needed')$$,
  '23514', 'A later invoice deducts this down payment; cancel that invoice first', 'a deducted down payment cannot be cancelled');
select throws_ok($$select public.cancel_purchase_order('00000000-0000-0000-0000-0000000000b1', 'Vendor failed')$$,
  '23514', null, 'a PO with invoices cannot be cancelled (D-41)');

-- PO2: cancel an invoice, reuse its number, then cancel and close.
insert into ids select 'po2inv', public.record_invoice('00000000-0000-0000-0000-0000000000b2', 'INV-9', 'standard', current_date, null, 500, 0, 0, 500, 0, 0, null);
select lives_ok($$select public.cancel_invoice((select id from ids where name = 'po2inv'), 'Wrong currency on the vendor document')$$,
  'an invoice without payments is cancelled with a reason');
select throws_ok($$select public.record_payment((select id from ids where name = 'po2inv'), current_date, 1, 'cash', null, null, null, null, null, null, null)$$,
  '23514', null, 'a cancelled invoice takes no payments');
select lives_ok($$select public.record_invoice('00000000-0000-0000-0000-0000000000b2', 'INV-9', 'standard', current_date, null, 500, 0, 0, 500, 0, 0, 'Corrected')$$,
  'a cancelled invoice''s number can be recorded again, and its amount is free again');
select lives_ok($$select public.close_purchase_order('00000000-0000-0000-0000-0000000000b2', 'Short-closed: rest not needed')$$,
  'an issued PO is short-closed with a reason (D-41)');
select throws_ok($$select public.cancel_purchase_order('00000000-0000-0000-0000-0000000000b2', 'x')$$,
  '23514', null, 'a closed PO cannot be cancelled');
update public.purchase_orders set notes = 'changed' where id = '00000000-0000-0000-0000-0000000000b2';
select is((select notes from public.purchase_orders where id = '00000000-0000-0000-0000-0000000000b2'), null, 'a closed PO cannot be edited');
update public.purchase_orders set vendor_reference = 'SO-778', expected_delivery_date = current_date + 30 where id = '00000000-0000-0000-0000-0000000000b1';
select is((select vendor_reference from public.purchase_orders where id = '00000000-0000-0000-0000-0000000000b1'), 'SO-778',
  'Procurement fills in the vendor reference and delivery date on an issued PO');
select throws_ok($$update public.purchase_orders set tax_amount = 1 where id = '00000000-0000-0000-0000-0000000000b1'$$,
  '42501', null, 'PO amounts cannot be edited');
reset role;

-- Integrity, even for the database owner -------------------------------------------------------
select throws_ok($$insert into public.invoices (purchase_order_id, company_id, vendor_id, currency_code, vendor_invoice_number, invoice_date, subtotal, total_amount)
  values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'IDR', 'X-IDR', current_date, 1, 1)$$,
  '23503', null, 'an invoice must be in its PO''s currency (composite foreign key)');
select throws_ok($$insert into public.payments (invoice_id, currency_code, payment_date, amount, payment_method, payer_company_id)
  values ((select id from ids where name = 'final'), 'IDR', current_date, 1, 'cash', '00000000-0000-0000-0000-0000000000c3')$$,
  '23503', null, 'a payment must be in its invoice''s currency (composite foreign key)');
select throws_ok($$update public.payments set amount = 1 where amount = 400$$, '23514', null, 'a payment cannot be edited');
select throws_ok($$delete from public.payments where amount = 400$$, '23514', null, 'a payment cannot be deleted');
select throws_ok($$update public.invoices set total_amount = 2000, subtotal = 2000 where id = (select id from ids where name = 'final')$$,
  '23514', null, 'invoice amounts cannot be edited');
select ok((select count(*) from public.audit_logs where table_name = 'payments' and actor_user_id = '00000000-0000-0000-0000-0000000000a1') >= 3,
  'payments and voids are audited with the recording user');

select * from finish();
rollback;
