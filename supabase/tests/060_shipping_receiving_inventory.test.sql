-- Milestone 6: shipments, two-step receiving, the stock ledger, reservations, assets and forwarder invoices.
begin;
select plan(72);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 's-proc@example.test', '{"full_name":"S Procurement"}'),
  ('00000000-0000-0000-0000-0000000000a2', 's-wh@example.test',   '{"full_name":"S Warehouse"}'),
  ('00000000-0000-0000-0000-0000000000a3', 's-ship@example.test', '{"full_name":"S Shipping"}'),
  ('00000000-0000-0000-0000-0000000000a4', 's-proj@example.test', '{"full_name":"S Project"}'),
  ('00000000-0000-0000-0000-0000000000a5', 's-rnd@example.test',  '{"full_name":"S RnD"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a2', 'warehouse'),
  ('00000000-0000-0000-0000-0000000000a3', 'shipping'),
  ('00000000-0000-0000-0000-0000000000a4', 'project'),
  ('00000000-0000-0000-0000-0000000000a5', 'rnd');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'S category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'spcs', 'S pieces');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000000c3', 'S-ID', 'PT S Indonesia', 'ID');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000000f1', 'SV1', 'S Vendor', 'principal'),
  ('00000000-0000-0000-0000-0000000000f2', 'SFW', 'S Forwarder', 'logistics');
insert into public.products (id, name, category_id, tracking_type, unit_id, minimum_stock) values
  ('00000000-0000-0000-0000-0000000000d1', 'S Switch', '00000000-0000-0000-0000-0000000000c1', 'serial', '00000000-0000-0000-0000-0000000000c2', null),
  ('00000000-0000-0000-0000-0000000000d2', 'S Cable', '00000000-0000-0000-0000-0000000000c1', 'bulk', '00000000-0000-0000-0000-0000000000c2', 20);
insert into public.inventory_locations (id, code, name) values
  ('00000000-0000-0000-0000-0000000000e1', 'S-WH1', 'S Warehouse 1'),
  ('00000000-0000-0000-0000-0000000000e2', 'S-WH2', 'S Warehouse 2');
insert into public.projects (id, project_code, name) values
  ('00000000-0000-0000-0000-000000000011', 'S-P1', 'S Project 1'),
  ('00000000-0000-0000-0000-000000000012', 'S-P2', 'S Project 2');

-- Three legacy issued POs. b1: 2 switches, 10 cables, 1 installation service. b2: 5 cables. b3: 1 switch.
insert into public.purchase_orders (id, po_number, company_id, vendor_id, currency_code, po_date, status, is_legacy, issued_at) values
  ('00000000-0000-0000-0000-0000000000b1', 'S-PO-1', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now()),
  ('00000000-0000-0000-0000-0000000000b2', 'S-PO-2', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now()),
  ('00000000-0000-0000-0000-0000000000b3', 'S-PO-3', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000f1', 'USD', current_date, 'issued', true, now());
insert into public.purchase_order_items (id, purchase_order_id, line_no, product_id, category_id, tracking_type, description, quantity_ordered, unit_id, unit_price) values
  ('00000000-0000-0000-0000-0000000001b1', '00000000-0000-0000-0000-0000000000b1', 1, '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'serial', 'Switch', 2, '00000000-0000-0000-0000-0000000000c2', 100),
  ('00000000-0000-0000-0000-0000000002b1', '00000000-0000-0000-0000-0000000000b1', 2, '00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'bulk', 'Cable', 10, '00000000-0000-0000-0000-0000000000c2', 5),
  ('00000000-0000-0000-0000-0000000003b1', '00000000-0000-0000-0000-0000000000b1', 3, null, '00000000-0000-0000-0000-0000000000c1', 'non_stock', 'Installation', 1, '00000000-0000-0000-0000-0000000000c2', 50),
  ('00000000-0000-0000-0000-0000000001b2', '00000000-0000-0000-0000-0000000000b2', 1, '00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'bulk', 'Cable', 5, '00000000-0000-0000-0000-0000000000c2', 5),
  ('00000000-0000-0000-0000-0000000001b3', '00000000-0000-0000-0000-0000000000b3', 1, '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'serial', 'Switch', 1, '00000000-0000-0000-0000-0000000000c2', 100);

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- Shipments (D-16) --------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
select throws_ok($$insert into public.shipments (forwarder_vendor_id) values ('00000000-0000-0000-0000-0000000000f1')$$,
  '23514', 'The forwarder must be a logistics vendor', 'the forwarder must be a logistics vendor');
insert into public.shipments (id, forwarder_vendor_id, tracking_number, transport_mode, etd, eta)
values ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000000f2', 'AWB-123', 'air', current_date - 3, current_date + 2);
select matches((select shipment_number from public.shipments where id = '00000000-0000-0000-0000-0000000005a1'), '^SHP-\d{4}-\d{4}$',
  'Shipping creates a shipment, numbered SHP-YYYY-NNNN');
select lives_ok($$insert into public.shipment_items (shipment_id, purchase_order_item_id, quantity_shipped) values
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000001b1', 2),
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000002b1', 10),
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000001b2', 5)$$,
  'one shipment carries lines of several POs');
select throws_ok($$insert into public.shipment_items (shipment_id, purchase_order_item_id, quantity_shipped) values
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000001b1', 1)$$,
  '23505', null, 'a PO line appears once per shipment');
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":1}]')$$,
  '42501', null, 'Shipping does not record arrivals');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select throws_ok($$insert into public.shipments (tracking_number) values ('X')$$, '42501', null, 'Warehouse cannot create shipments');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select is((select count(*) from public.shipment_items), 3::bigint, 'a Project user reads shipments');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a5');
set local role authenticated;
select is((select count(*) from public.shipments), 0::bigint, 'R&D does not read shipments');
reset role;

-- Record arrival (D-18 step 1) -------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":1}]')$$,
  '42501', null, 'Procurement does not record warehouse arrivals');
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'service_acceptance', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":1}]')$$,
  '23514', 'Line 1 is stocked; record it as a warehouse receipt', 'a service acceptance takes only non-stock and license lines');
insert into ids select 'svc', public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'service_acceptance', now(), null, 'Installed',
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000003b1","quantity_received":1}]');
select results_eq($$select status, (select count(*) from public.stock_movements) from public.goods_receipts where id = (select id from ids where name = 'svc')$$,
  $$values ('posted', 0::bigint)$$, 'Procurement records a service acceptance: posted at once, no stock (BR-43)');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000005a1', 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":3}]')$$,
  '23514', 'Line 1 has only 2 open to receive', 'over-receipt is blocked');
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'warehouse', now() + interval '1 day', null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":1}]')$$,
  '23514', null, 'the arrival time cannot be in the future');
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b2","quantity_received":1}]')$$,
  '23514', 'The line is not on this purchase order', 'a receipt takes only lines of its own PO');
insert into ids select 'gr1', public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000005a1', 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b1","quantity_received":2},
    {"purchase_order_item_id":"00000000-0000-0000-0000-0000000002b1","quantity_received":6}]');
select results_eq($$select status, receipt_number ~ '^GR-\d{4}-\d{4}$' from public.goods_receipts where id = (select id from ids where name = 'gr1')$$,
  $$values ('pending_inspection', true)$$, 'Warehouse records an arrival: awaiting inspection, numbered GR-YYYY-NNNN');
select is((select count(*) from public.stock_movements), 0::bigint, 'no stock exists before inspection (D-18)');
select throws_ok($$select public.record_goods_arrival('00000000-0000-0000-0000-0000000000b1', null, 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000002b1","quantity_received":5}]')$$,
  '23514', 'Line 2 has only 4 open to receive', 'quantity awaiting inspection counts against the open quantity');
select results_eq($$select quantity_shipped, quantity_pending_inspection, quantity_receivable from public.po_line_progress
    where purchase_order_item_id = '00000000-0000-0000-0000-0000000002b1'$$,
  $$values (10.000::numeric(14,3), 6.000::numeric(14,3), 4.000::numeric(14,3))$$, 'line progress shows shipped, awaiting inspection and receivable');

-- Complete inspection (D-18 step 2, D-19) -------------------------------------------------------
create temp table gri as
  select gi.id, gi.purchase_order_item_id from public.goods_receipt_items gi where gi.goods_receipt_id = (select id from ids where name = 'gr1');
create function pg_temp.line(p_item text, p_acc int, p_rej int, p_loc text, p_serials text) returns jsonb language sql as $$
  select jsonb_build_object('goods_receipt_item_id', (select id from gri where purchase_order_item_id = p_item::uuid),
    'quantity_accepted', p_acc, 'quantity_rejected', p_rej, 'location_id', p_loc, 'serials', coalesce(p_serials::jsonb, '[]'::jsonb));
$$;
grant select on gri to authenticated;
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'),
  jsonb_build_array(pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A","SN-B"]')))$$,
  '23514', 'Inspect every line of the receipt', 'every line must be inspected');
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), jsonb_build_array(
  pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A","SN-B"]'),
  pg_temp.line('00000000-0000-0000-0000-0000000002b1', 5, 0, '00000000-0000-0000-0000-0000000000e1', null)))$$,
  '23514', 'Line 2: accepted and rejected must add up to the 6 received', 'accepted + rejected must equal received');
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), jsonb_build_array(
  pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A"]'),
  pg_temp.line('00000000-0000-0000-0000-0000000002b1', 5, 1, '00000000-0000-0000-0000-0000000000e1', null)))$$,
  '23514', null, 'the serial count must equal the accepted quantity (BR-50)');
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), jsonb_build_array(
  pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A","sn-a"]'),
  pg_temp.line('00000000-0000-0000-0000-0000000002b1', 5, 1, '00000000-0000-0000-0000-0000000000e1', null)))$$,
  '23514', 'Line 1: a serial number is repeated', 'serials cannot repeat, ignoring case');
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), jsonb_build_array(
  pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A","SN-B"]'),
  pg_temp.line('00000000-0000-0000-0000-0000000002b1', 5, 1, null, null)))$$,
  '23514', 'Line 2: choose an active location for the accepted stock', 'accepted stock needs a location');
select lives_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), jsonb_build_array(
  pg_temp.line('00000000-0000-0000-0000-0000000001b1', 2, 0, '00000000-0000-0000-0000-0000000000e1', '["SN-A","SN-B"]'),
  pg_temp.line('00000000-0000-0000-0000-0000000002b1', 5, 1, '00000000-0000-0000-0000-0000000000e1', null)))$$,
  'inspection posts the receipt');
select results_eq($$select serial_number, serial_source, status, location_id::text, ownership from public.assets order by serial_number$$,
  $$values ('SN-A', 'vendor', 'in_stock', '00000000-0000-0000-0000-0000000000e1', 'company'),
           ('SN-B', 'vendor', 'in_stock', '00000000-0000-0000-0000-0000000000e1', 'company')$$,
  'one asset per serial unit, with the vendor serial, in stock at the location');
select results_eq($$select product_id::text, quantity from public.stock_balances where location_id = '00000000-0000-0000-0000-0000000000e1' order by product_id$$,
  $$values ('00000000-0000-0000-0000-0000000000d1', 2.000::numeric(14,3)), ('00000000-0000-0000-0000-0000000000d2', 5.000::numeric(14,3))$$,
  'accepted quantity becomes stock; rejected does not');
select results_eq($$select purchase_order_item_id::text, quantity_accepted, quantity_rejected, quantity_open, received_state from public.po_line_progress
    where purchase_order_id = '00000000-0000-0000-0000-0000000000b1' order by line_no$$,
  $$values ('00000000-0000-0000-0000-0000000001b1', 2.000::numeric(14,3), 0.000::numeric(14,3), 0.000::numeric(14,3), 'received'),
           ('00000000-0000-0000-0000-0000000002b1', 5.000::numeric(14,3), 1.000::numeric(14,3), 5.000::numeric(14,3), 'partially_received'),
           ('00000000-0000-0000-0000-0000000003b1', 1.000::numeric(14,3), 0.000::numeric(14,3), 0.000::numeric(14,3), 'received')$$,
  'rejected quantity stays open on the PO line');
select is((select unit_cost from public.stock_movements where product_id = '00000000-0000-0000-0000-0000000000d2'), 5.0000::numeric(18,4),
  'receipt movements capture the unit cost (D-21)');
select throws_ok($$select public.complete_inspection((select id from ids where name = 'gr1'), '[]')$$,
  '23514', 'Only a receipt awaiting inspection can be inspected', 'a posted receipt cannot be inspected again');

-- Generated serials (D-19) on PO b3.
insert into ids select 'gr3', public.record_goods_arrival('00000000-0000-0000-0000-0000000000b3', null, 'warehouse', now(), null, null,
  '[{"purchase_order_item_id":"00000000-0000-0000-0000-0000000001b3","quantity_received":1}]');
select lives_ok($$select public.complete_inspection((select id from ids where name = 'gr3'), jsonb_build_array(jsonb_build_object(
  'goods_receipt_item_id', (select id from public.goods_receipt_items where goods_receipt_id = (select id from ids where name = 'gr3')),
  'quantity_accepted', 1, 'quantity_rejected', 0, 'location_id', '00000000-0000-0000-0000-0000000000e1')))$$,
  'a serial line without vendor serials is inspected');
select results_eq($$select serial_source, serial_number = (select receipt_number from public.goods_receipts where id = (select id from ids where name = 'gr3')) || '-1-001'
    from public.assets where purchase_order_item_id = '00000000-0000-0000-0000-0000000001b3'$$,
  $$values ('internal', true)$$, 'the system generates the serial when the vendor gave none');

-- Reservations, issue, return, transfer, adjust (D-17, D-20) ----------------------------------------
select lives_ok($$select public.reserve_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 3, null)$$, 'stock is reserved for a project');
select results_eq($$select on_hand, reserved, available, low_stock from public.stock_on_hand
    where product_id = '00000000-0000-0000-0000-0000000000d2' and location_id = '00000000-0000-0000-0000-0000000000e1'$$,
  $$values (5.000::numeric(14,3), 3.000::numeric(14,3), 2.000::numeric(14,3), true)$$, 'stock on hand shows reserved, available and low stock');
select throws_ok($$select public.reserve_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000012', 3, null)$$, '23514', 'Only 2 is available to reserve at this location', 'a reservation cannot exceed available stock');
select lives_ok($$select public.reserve_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000012', 2, null)$$, 'a second project reserves the rest');
select throws_ok($$select public.reserve_stock('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000012', 1, null)$$, '23514', null, 'serial units are not reserved in bulk');
select throws_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 3, ' ', null, null)$$, '23514', 'Name the person in charge who takes the goods', 'an issue records the PIC (D-17)');
select throws_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 4, 'Budi', null, null)$$, '23514', null, 'a project cannot take stock reserved for another project');
select lives_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 3, 'Budi', null, 'To site')$$, 'stock is issued to a project with its PIC');
select results_eq($$select status, quantity_issued from public.stock_reservations where project_id = '00000000-0000-0000-0000-000000000011'$$,
  $$values ('fulfilled', 3.000::numeric(14,3))$$, 'the issue uses the project''s own reservation');
select lives_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', null, 'Budi', array(select id from public.assets where serial_number = 'SN-A'), null)$$,
  'a serial unit is issued by its asset');
select results_eq($$select status, location_id, project_id::text from public.assets where serial_number = 'SN-A'$$,
  $$values ('deployed', null::uuid, '00000000-0000-0000-0000-000000000011')$$, 'the issued asset is deployed to the project');
select throws_ok($$select public.return_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 4, null, null)$$, '23514', 'Only 3 was issued to this project and not yet returned',
  'a return cannot exceed what the project was issued');
select lives_ok($$select public.return_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', 1, null, 'Spare')$$, 'bulk stock is returned from a project');
select lives_ok($$select public.return_stock('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e2',
  '00000000-0000-0000-0000-000000000011', null, array(select id from public.assets where serial_number = 'SN-A'), null)$$,
  'a serial unit is returned to another location');
select throws_ok($$select public.transfer_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-0000000000e2', 2, null, null)$$, '23514', 'Only 1 unreserved is at the source location', 'reserved stock does not transfer');
select lives_ok($$select public.transfer_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-0000000000e2', 1, null, null)$$, 'unreserved stock transfers');
select results_eq($$select count(*), sum(quantity_delta), count(distinct transfer_group_id) from public.stock_movements where movement_type like 'transfer%'$$,
  $$values (2::bigint, 0::numeric, 1::bigint)$$, 'a transfer is a pair: out and in, one group, nets to zero');
select throws_ok($$select public.adjust_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e2', 'out', 1, 'damage', ' ', null, null)$$,
  '23514', 'Adjustments need a reason and a category', 'an adjustment needs a reason');
select lives_ok($$select public.adjust_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e2', 'out', 1, 'damage', 'Crushed', null, null)$$,
  'a damaged unit is adjusted out with a reason');
select throws_ok($$select public.adjust_stock('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', 'in', null, 'count_correction', 'Found', null, array['sn-b'])$$,
  '23505', null, 'a serial already registered for the product is refused');
select throws_ok($$select public.adjust_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e2', 'out', 1, 'loss', 'Missing', null, null)$$,
  '23514', 'Not enough stock at this location', 'stock never goes below zero');
select throws_ok($$update public.stock_movements set quantity_delta = 99$$, '42501', null, 'stock movements cannot be edited');
select throws_ok($$update public.assets set location_id = '00000000-0000-0000-0000-0000000000e2' where serial_number = 'SN-B'$$,
  '42501', null, 'an asset''s location changes only through stock actions');
select throws_ok($$update public.assets set status = 'deployed', project_id = '00000000-0000-0000-0000-000000000011' where serial_number = 'SN-B'$$,
  '23514', null, 'an asset is deployed only by issuing it');
select lives_ok($$update public.assets set status = 'allocated', project_id = '00000000-0000-0000-0000-000000000012', asset_tag = 'TAG-1' where serial_number = 'SN-B'$$,
  'Warehouse allocates an asset in stock to a project');
select throws_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000011', null, 'Budi', array(select id from public.assets where serial_number = 'SN-B'), null)$$,
  '23514', 'Serial SN-B is allocated to another project', 'an asset allocated to one project is not issued to another');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select throws_ok($$select public.issue_stock('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-000000000012', 1, 'Me', null, null)$$, '42501', null, 'only Warehouse issues stock');
select is((select count(*) from public.stock_on_hand), 4::bigint, 'every active user reads stock on hand');
reset role;

-- Reconciliation: balances equal the ledger; serial balances equal assets in the warehouse.
select is((select count(*) from public.stock_balances b
  where b.quantity <> (select coalesce(sum(quantity_delta), 0) from public.stock_movements m
                       where m.product_id = b.product_id and m.location_id = b.location_id)), 0::bigint,
  'every balance equals the sum of its movements');
select is((select count(*) from public.stock_balances b join public.products p on p.id = b.product_id and p.tracking_type = 'serial'
  where b.quantity <> (select count(*) from public.assets a where a.product_id = b.product_id and a.location_id = b.location_id)), 0::bigint,
  'serial balances equal the assets at each location');
select throws_ok($$delete from public.stock_movements$$, '23514', null, 'the ledger is never deleted, even by the owner');

-- Voiding and PO cancellation (D-41) ----------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select throws_ok($$select public.void_goods_receipt((select id from ids where name = 'gr1'), 'Wrong PO')$$,
  '23514', 'Not enough stock at this location', 'a receipt whose stock was issued cannot be voided');
select lives_ok($$select public.void_goods_receipt((select id from ids where name = 'gr3'), 'Counted twice')$$,
  'a receipt whose stock is still on hand is voided');
select results_eq($$select a.status, p.quantity_receivable from public.assets a
    join public.po_line_progress p on p.purchase_order_item_id = a.purchase_order_item_id
    where a.purchase_order_item_id = '00000000-0000-0000-0000-0000000001b3'$$,
  $$values ('retired', 1.000::numeric(14,3))$$, 'voiding retires its assets and reopens the PO line');
select throws_ok($$select public.void_goods_receipt((select id from ids where name = 'gr3'), 'Again')$$,
  '23514', null, 'a voided receipt cannot be voided again');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.cancel_purchase_order('00000000-0000-0000-0000-0000000000b1', 'Vendor failed')$$,
  '23514', null, 'a PO with goods received cannot be cancelled (D-41)');
select lives_ok($$select public.cancel_purchase_order('00000000-0000-0000-0000-0000000000b3', 'Duplicate order')$$,
  'a PO whose only receipt was voided can be cancelled');
select throws_ok($$update public.shipments set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000005a1'$$,
  '23514', null, 'a shipment with receipts cannot be cancelled');

-- Forwarder invoices on the shipment (D-40, Q-9) ---------------------------------------------------
insert into ids select 'fwd', public.record_forwarder_invoice('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000000c3', 'IDR',
  'FWD-77', current_date, current_date + 30, 2000000, 220000, 0, 2220000, 40000, 'Air freight and clearance');
select results_eq($$select i.purchase_order_id, i.vendor_id::text, b.outstanding_amount from public.invoices i
    join public.invoice_balances b on b.invoice_id = i.id where i.id = (select id from ids where name = 'fwd')$$,
  $$values (null::uuid, '00000000-0000-0000-0000-0000000000f2', 2180000.00::numeric(18,2))$$,
  'a forwarder invoice is recorded on the shipment, to its forwarder, with no PO');
select throws_ok($$select public.record_forwarder_invoice('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000000c3', 'IDR',
  'fwd-77', current_date, null, 1, 0, 0, 1, 0, null)$$, '23505', null, 'the forwarder''s invoice number is not recorded twice (BR-29)');
select lives_ok($$select public.create_document_upload('shipment', '00000000-0000-0000-0000-0000000005a1', 'awb_bl', 'awb.pdf', 'application/pdf', 100)$$,
  'logistics documents attach to a shipment');
reset role;

select * from finish();
rollback;
