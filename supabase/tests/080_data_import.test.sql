-- Milestone 8: the data import (D-31). One batch is one transaction; a dry run changes nothing; a re-run skips.
begin;
select plan(20);

insert into public.projects (project_code, name) values ('T-IMP', 'Import test project');

create temp table batch as select $j$[
  {"entity": "locations", "file": "locations.csv", "rows": [{"_line": 2, "code": "t-wh", "name": "Test warehouse"}]},
  {"entity": "vendors", "file": "vendors.csv", "rows": [{"_line": 2, "vendor_code": "T-NET", "name": "Test Net", "vendor_type": "distributor",
    "contact_name": "Ani", "contact_email": "ani@example.test"}]},
  {"entity": "products", "file": "products.csv", "rows": [
    {"_line": 2, "sku": "T-CAB", "name": "Test cable", "category": "consumables", "tracking_type": "bulk", "unit": "PCS"},
    {"_line": 3, "sku": "T-SW", "name": "Test switch", "category": "Hardware", "tracking_type": "serial", "unit": "unit"},
    {"_line": 4, "sku": "T-LIC", "name": "Test licence", "category": "Software", "tracking_type": "license", "unit": "license"}]},
  {"entity": "opening_stock", "file": "opening_stock.csv", "rows": [{"_line": 2, "sku": "t-cab", "location": "T-WH", "quantity": "40"}]},
  {"entity": "assets", "file": "assets.csv", "rows": [
    {"_line": 2, "sku": "T-SW", "serial_number": "TSN-1", "location": "T-WH"},
    {"_line": 3, "sku": "T-SW", "serial_number": "TSN-2", "status": "deployed", "project": "t-imp", "ownership": "client_project"}]},
  {"entity": "licenses", "file": "licenses.csv", "rows": [
    {"_line": 2, "sku": "T-LIC", "license_reference": "T-L-1", "license_type": "perpetual"},
    {"_line": 3, "sku": "T-LIC", "license_reference": "T-L-2", "license_type": "subscription", "expiry_date": "2030-01-31"}]},
  {"entity": "legacy_pos", "file": "legacy_pos.csv", "rows": [
    {"_line": 2, "po_number": "T-PO-1", "company": "EX-ID", "vendor_code": "T-NET", "currency": "USD", "po_date": "2026-11-01",
     "line_no": "1", "sku": "T-SW", "description": "Switch", "quantity": "2", "unit_price": "100"},
    {"_line": 3, "po_number": "T-PO-1", "company": "EX-ID", "vendor_code": "T-NET", "currency": "USD", "po_date": "2026-11-01",
     "line_no": "2", "category": "Services", "unit": "lot", "description": "Install", "quantity": "1", "unit_price": "50"}]}
]$j$::jsonb as files;

-- Dry run: the report says what would happen, and nothing is left behind.
create temp table dry as select public.import_batch((select files from batch)) as r;
select is((select (r ->> 'applied')::boolean from dry), false, 'a dry run is not applied');
select is((select (r ->> 'errors')::int from dry), 0, 'the dry run finds no errors');
select is((select count(*) from dry, jsonb_array_elements(r -> 'rows') x where x ->> 'status' = 'created'), 12::bigint, 'it would create every row');
select is((select count(*) from public.vendors where vendor_code = 'T-NET'), 0::bigint, 'a dry run leaves nothing behind');

-- Apply.
create temp table applied as select public.import_batch((select files from batch), true) as r;
select is((select (r ->> 'applied')::boolean from applied), true, 'the batch is applied');
select is((select count(*) from public.vendor_contacts c join public.vendors v on v.id = c.vendor_id where v.vendor_code = 'T-NET' and c.is_primary), 1::bigint,
  'the vendor gets its primary contact');
select is((select quantity from public.stock_balances b join public.products p on p.id = b.product_id where p.sku = 'T-CAB'), 40.000::numeric(14,3),
  'opening stock is posted as an opening balance');
select is((select quantity from public.stock_balances b join public.products p on p.id = b.product_id where p.sku = 'T-SW'), 1.000::numeric(14,3),
  'only the asset in the warehouse is counted in stock');
select results_eq($$select serial_number, status, location_id is null from public.assets where serial_number like 'TSN-%' order by 1$$,
  $$values ('TSN-1', 'in_stock', false), ('TSN-2', 'deployed', true)$$, 'assets keep their status and placement');
select results_eq($$select license_reference, expiry_date from public.licenses where license_reference like 'T-L-%' order by 1$$,
  $$values ('T-L-1', null::date), ('T-L-2', '2030-01-31'::date)$$, 'licenses are imported, a perpetual one without expiry');
select results_eq($$select po.status, po.is_legacy, po.purchase_request_id is null, t.total from public.purchase_orders po
    join public.purchase_order_totals t on t.purchase_order_id = po.id where po.po_number = 'T-PO-1'$$,
  $$values ('issued', true, true, 250.00::numeric(18,2))$$, 'an open PO is issued, legacy, without approval history');
select results_eq($$select i.line_no, i.tracking_type from public.purchase_order_items i join public.purchase_orders po on po.id = i.purchase_order_id
    where po.po_number = 'T-PO-1' order by 1$$,
  $$values (1, 'serial'), (2, 'non_stock')$$, 'PO lines take the catalogue product''s tracking type');

-- Running the same batch again changes nothing.
create temp table again as select public.import_batch((select files from batch), true) as r;
select is((select count(*) from again, jsonb_array_elements(r -> 'rows') x where x ->> 'status' = 'exists'), 12::bigint, 'a re-run reports every row as present');
select is((select quantity from public.stock_balances b join public.products p on p.id = b.product_id where p.sku = 'T-CAB'), 40.000::numeric(14,3),
  'a re-run does not post stock twice');

-- One bad row: the report names it, and nothing in the batch is applied.
create temp table bad as select public.import_batch($j$[
  {"entity": "locations", "file": "locations.csv", "rows": [{"_line": 2, "code": "T-WH2", "name": "Second"}]},
  {"entity": "opening_stock", "file": "opening_stock.csv", "rows": [
    {"_line": 2, "sku": "T-CAB", "location": "T-WH2", "quantity": "5"},
    {"_line": 3, "sku": "T-SW", "location": "T-WH2", "quantity": "5"},
    {"_line": 4, "sku": "NOPE", "location": "T-WH2", "quantity": "5"},
    {"_line": 5, "sku": "T-CAB", "location": "T-WH2", "quantity": "5"}]}
]$j$::jsonb, true) as r;
select is((select (r ->> 'applied')::boolean from bad), false, 'a batch with errors is not applied');
select results_eq($$select x ->> 'line', x ->> 'message' from bad, jsonb_array_elements(r -> 'rows') x where x ->> 'status' = 'error' order by 1$$,
  $$values ('3', 'Opening stock is for bulk products; import serial units in assets.csv'), ('4', 'Unknown product "NOPE"'),
           ('5', 'This product and location appear twice')$$, 'each error names its line and the reason');
select is((select count(*) from public.inventory_locations where code = 'T-WH2'), 0::bigint, 'rows that were valid are rolled back too');
select is((public.import_batch($j$[{"entity": "vendors", "file": "v.csv", "rows": [{"_line": 2, "name": "No code", "vendor_type": "principal"}]}]$j$::jsonb)
  -> 'rows' -> 0 ->> 'message'), 'Column "vendor_code" is required', 'a missing required value is reported');

-- Only the service role may import.
select ok(not has_function_privilege('authenticated', 'public.import_batch(jsonb, boolean)', 'execute'), 'signed-in users cannot import');
select ok(has_function_privilege('service_role', 'public.import_batch(jsonb, boolean)', 'execute'), 'the service role can import');

select * from finish();
rollback;
