-- Milestone 8: import of existing data (D-31). Developer-run: scripts/import.mjs reads the CSV templates in
-- import/templates and calls public.import_batch() with the service role. Never callable by app users.
--
-- The whole batch is one transaction: every file applies, or nothing does. A dry run (the default) runs every row
-- against the real constraints, then rolls everything back and returns the per-row report. Rows whose natural key
-- already exists are reported as "exists" and left unchanged, so a batch can be run again safely.

-- Text value of a CSV column, or null when empty.
create function app.imp(r jsonb, k text) returns text
language sql immutable set search_path = '' as $$
  select nullif(trim(r ->> k), '')
$$;

create function app.imp_required(r jsonb, k text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if app.imp(r, k) is null then
    raise exception 'Column "%" is required', k using errcode = 'check_violation';
  end if;
  return app.imp(r, k);
end $$;

-- Looks up a referenced record by its code; a missing one is a row error that names the value.
create function app.imp_ref(p_kind text, p_value text) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_value is null then
    return null;
  end if;
  case p_kind
    when 'vendor' then select id into v_id from public.vendors where vendor_code = upper(p_value);
    when 'product' then select id into v_id from public.products where lower(sku) = lower(p_value);
    when 'location' then select id into v_id from public.inventory_locations where code = upper(p_value);
    when 'project' then select id into v_id from public.projects where lower(project_code) = lower(p_value);
    when 'company' then select id into v_id from public.companies where code = upper(p_value);
    when 'category' then select id into v_id from public.categories where lower(name) = lower(p_value);
    when 'unit' then select id into v_id from public.units where code = lower(p_value);
    when 'user' then select id into v_id from public.profiles where lower(email) = lower(p_value);
  end case;
  if v_id is null then
    raise exception 'Unknown % "%"', p_kind, p_value using errcode = 'foreign_key_violation';
  end if;
  return v_id;
end $$;

-- Each importer returns 'created' or 'exists', or raises with a message for the report.
create function app.import_location(r jsonb) returns text
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.inventory_locations where code = upper(app.imp_required(r, 'code'))) then
    return 'exists';
  end if;
  insert into public.inventory_locations (code, name, description)
  values (upper(app.imp(r, 'code')), app.imp_required(r, 'name'), app.imp(r, 'description'));
  return 'created';
end $$;

create function app.import_vendor(r jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  if exists (select 1 from public.vendors where vendor_code = upper(app.imp_required(r, 'vendor_code'))) then
    return 'exists';
  end if;
  insert into public.vendors (vendor_code, name, legal_name, vendor_type, country_code, address, website, email, phone, tax_id,
                              payment_terms, default_currency_code, notes)
  values (upper(app.imp(r, 'vendor_code')), app.imp_required(r, 'name'), app.imp(r, 'legal_name'), app.imp_required(r, 'vendor_type'),
          upper(app.imp(r, 'country_code')), app.imp(r, 'address'), app.imp(r, 'website'), app.imp(r, 'email'), app.imp(r, 'phone'),
          app.imp(r, 'tax_id'), app.imp(r, 'payment_terms'), upper(app.imp(r, 'default_currency_code')), app.imp(r, 'notes'))
  returning id into v_id;
  if app.imp(r, 'contact_name') is not null then
    insert into public.vendor_contacts (vendor_id, name, job_title, email, phone, is_primary)
    values (v_id, app.imp(r, 'contact_name'), app.imp(r, 'contact_job_title'), app.imp(r, 'contact_email'), app.imp(r, 'contact_phone'), true);
  end if;
  return 'created';
end $$;

create function app.import_product(r jsonb) returns text
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.products where lower(sku) = lower(app.imp_required(r, 'sku'))) then
    return 'exists';
  end if;
  insert into public.products (sku, name, category_id, tracking_type, unit_id, brand, model, part_number, minimum_stock, description)
  values (app.imp(r, 'sku'), app.imp_required(r, 'name'), app.imp_ref('category', app.imp_required(r, 'category')),
          app.imp_required(r, 'tracking_type'), app.imp_ref('unit', app.imp_required(r, 'unit')), app.imp(r, 'brand'), app.imp(r, 'model'),
          app.imp(r, 'part_number'), app.imp(r, 'minimum_stock')::numeric, app.imp(r, 'description'));
  return 'created';
end $$;

-- Opening stock of bulk products: one opening_balance movement per product and location.
create function app.import_opening_stock(r jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  v_product uuid := app.imp_ref('product', app.imp_required(r, 'sku'));
  v_location uuid := app.imp_ref('location', app.imp_required(r, 'location'));
begin
  if (select tracking_type from public.products where id = v_product) <> 'bulk' then
    raise exception 'Opening stock is for bulk products; import serial units in assets.csv' using errcode = 'check_violation';
  end if;
  if exists (select 1 from pg_temp.import_seen where kind = 'opening_stock' and key = v_product || ':' || v_location) then
    raise exception 'This product and location appear twice' using errcode = 'unique_violation';
  end if;
  if exists (select 1 from public.stock_movements
             where product_id = v_product and location_id = v_location and movement_type = 'opening_balance') then
    return 'exists';
  end if;
  insert into pg_temp.import_seen values ('opening_stock', v_product || ':' || v_location);
  insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, movement_date, unit_cost, currency_code, notes)
  values (v_product, v_location, 'opening_balance', app.imp_required(r, 'quantity')::numeric,
          coalesce((app.imp(r, 'as_of_date') || 'T00:00:00+07:00')::timestamptz, now()),
          app.imp(r, 'unit_cost')::numeric, upper(app.imp(r, 'currency')), coalesce(app.imp(r, 'notes'), 'Opening balance (import)'));
  return 'created';
end $$;

-- Serial units. In the warehouse (in stock, in repair) they get an opening_balance movement at their location;
-- deployed units are recorded at their project without a movement.
create function app.import_asset(r jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  v_product uuid := app.imp_ref('product', app.imp_required(r, 'sku'));
  v_serial text := app.imp_required(r, 'serial_number');
  v_status text := coalesce(app.imp(r, 'status'), 'in_stock');
  v_location uuid := app.imp_ref('location', app.imp(r, 'location'));
  v_id uuid;
begin
  if exists (select 1 from public.assets where product_id = v_product and lower(serial_number) = lower(v_serial)) then
    return 'exists';
  end if;
  if v_status not in ('in_stock', 'in_repair', 'deployed') then
    raise exception 'Status must be in_stock, in_repair or deployed' using errcode = 'check_violation';
  end if;
  insert into public.assets (product_id, serial_number, serial_source, asset_tag, ownership, status, location_id, project_id, vendor_id,
                             received_at, condition, notes)
  values (v_product, v_serial, 'vendor', app.imp(r, 'asset_tag'), coalesce(app.imp(r, 'ownership'), 'company'), v_status,
          case when v_status <> 'deployed' then v_location end, app.imp_ref('project', app.imp(r, 'project')),
          app.imp_ref('vendor', app.imp(r, 'vendor_code')), app.imp(r, 'received_at')::date, app.imp(r, 'condition'), app.imp(r, 'notes'))
  returning id into v_id;
  if v_status <> 'deployed' then
    insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, asset_id, notes)
    values (v_product, v_location, 'opening_balance', 1, v_id, 'Opening balance (import)');
  end if;
  return 'created';
end $$;

-- Licenses are keyed by product and reference. Secrets are never imported: store them on the license page.
create function app.import_license(r jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  v_product uuid := app.imp_ref('product', app.imp_required(r, 'sku'));
  v_reference text := app.imp_required(r, 'license_reference');
begin
  if exists (select 1 from public.licenses where product_id = v_product and lower(license_reference) = lower(v_reference)) then
    return 'exists';
  end if;
  insert into public.licenses (product_id, license_reference, license_type, quantity_seats, start_date, expiry_date, renewal_terms,
                               renewal_period_months, owner_id, project_id, vendor_id, client_reference, status, credential_reference, notes)
  values (v_product, v_reference, app.imp_required(r, 'license_type'), app.imp(r, 'quantity_seats')::int, app.imp(r, 'start_date')::date,
          app.imp(r, 'expiry_date')::date, app.imp(r, 'renewal_terms'), app.imp(r, 'renewal_period_months')::smallint,
          app.imp_ref('user', app.imp(r, 'owner_email')), app.imp_ref('project', app.imp(r, 'project')),
          app.imp_ref('vendor', app.imp(r, 'vendor_code')), app.imp(r, 'client_reference'), coalesce(app.imp(r, 'status'), 'active'),
          app.imp(r, 'credential_reference'), app.imp(r, 'notes'));
  return 'created';
end $$;

-- Open POs from before go-live (D-31): one CSV row per line, issued, is_legacy, no approval history.
-- The first row of a PO creates its header; later rows must repeat the same header values.
create function app.import_legacy_po_line(r jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  po public.purchase_orders;
  v_number text := app.imp_required(r, 'po_number');
  v_vendor uuid := app.imp_ref('vendor', app.imp_required(r, 'vendor_code'));
  v_company uuid := app.imp_ref('company', app.imp_required(r, 'company'));
  v_currency text := upper(app.imp_required(r, 'currency'));
  v_product public.products;
begin
  select * into po from public.purchase_orders where lower(po_number) = lower(v_number);
  if po.id is not null and not exists (select 1 from pg_temp.import_seen where kind = 'po' and key = po.id::text) then
    return 'exists';
  end if;
  if po.id is null then
    insert into public.purchase_orders (po_number, company_id, vendor_id, currency_code, po_date, expected_delivery_date, tax_amount,
                                        exchange_rate_to_base, exchange_rate_date, vendor_reference, payment_terms, incoterm, notes,
                                        status, is_legacy, issued_at)
    values (v_number, v_company, v_vendor, v_currency, app.imp_required(r, 'po_date')::date, app.imp(r, 'expected_delivery_date')::date,
            coalesce(app.imp(r, 'tax_amount')::numeric, 0), app.imp(r, 'exchange_rate_to_base')::numeric, app.imp(r, 'exchange_rate_date')::date,
            app.imp(r, 'vendor_reference'), app.imp(r, 'payment_terms'), upper(app.imp(r, 'incoterm')),
            coalesce(app.imp(r, 'po_notes'), 'Imported open PO (legacy, no approval history)'), 'issued', true, now())
    returning * into po;
    insert into pg_temp.import_seen values ('po', po.id::text);
  elsif po.vendor_id <> v_vendor or po.company_id <> v_company or po.currency_code <> v_currency
        or po.po_date <> app.imp_required(r, 'po_date')::date then
    raise exception 'PO % has different vendor, company, currency or date on another row', v_number using errcode = 'check_violation';
  end if;
  if app.imp(r, 'sku') is not null then
    select * into v_product from public.products where id = app.imp_ref('product', app.imp(r, 'sku'));
  end if;
  insert into public.purchase_order_items (purchase_order_id, line_no, product_id, category_id, tracking_type, description,
                                           quantity_ordered, unit_id, unit_price)
  values (po.id, app.imp_required(r, 'line_no')::int, v_product.id,
          coalesce(v_product.category_id, app.imp_ref('category', app.imp_required(r, 'category'))),
          coalesce(v_product.tracking_type, 'non_stock'), app.imp_required(r, 'description'), app.imp_required(r, 'quantity')::numeric,
          coalesce(v_product.unit_id, app.imp_ref('unit', app.imp_required(r, 'unit'))), app.imp_required(r, 'unit_price')::numeric);
  return 'created';
end $$;

-- Records created by the running batch, so a second row for the same PO adds a line and a repeated opening-stock
-- pair is an error, while records from earlier batches are reported as present.
create function app.import_start() returns void
language plpgsql set search_path = '' as $$
begin
  if to_regclass('pg_temp.import_seen') is not null then
    drop table pg_temp.import_seen;
  end if;
  create temp table import_seen (kind text, key text, primary key (kind, key)) on commit drop;
end $$;

-- p_files: [{ "entity": "vendors", "file": "vendors.csv", "rows": [{ "_line": 2, ...columns }] }], in dependency order.
create function public.import_batch(p_files jsonb, p_apply boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  f jsonb;
  r jsonb;
  v_status text;
  v_rows jsonb := '[]';
  v_errors int := 0;
begin
  perform app.import_start();
  begin
    for f in select * from jsonb_array_elements(p_files) loop
      if f ->> 'entity' not in ('locations', 'vendors', 'products', 'opening_stock', 'assets', 'licenses', 'legacy_pos') then
        raise exception 'Unknown import "%"', f ->> 'entity';
      end if;
      for r in select * from jsonb_array_elements(f -> 'rows') loop
        begin
          v_status := case f ->> 'entity'
            when 'locations' then app.import_location(r)
            when 'vendors' then app.import_vendor(r)
            when 'products' then app.import_product(r)
            when 'opening_stock' then app.import_opening_stock(r)
            when 'assets' then app.import_asset(r)
            when 'licenses' then app.import_license(r)
            when 'legacy_pos' then app.import_legacy_po_line(r)
          end;
          v_rows := v_rows || jsonb_build_object('file', f ->> 'file', 'line', r -> '_line', 'status', v_status);
        exception when others then
          v_errors := v_errors + 1;
          v_rows := v_rows || jsonb_build_object('file', f ->> 'file', 'line', r -> '_line', 'status', 'error', 'message', sqlerrm);
        end;
      end loop;
    end loop;
    if not p_apply or v_errors > 0 then
      raise exception 'roll back' using errcode = 'P0099';
    end if;
  exception when sqlstate 'P0099' then
    null; -- everything above is undone; the report is kept
  end;
  return jsonb_build_object('applied', p_apply and v_errors = 0, 'errors', v_errors, 'rows', v_rows);
end $$;

revoke execute on function app.imp(jsonb, text), app.imp_required(jsonb, text), app.imp_ref(text, text),
  app.import_location(jsonb), app.import_vendor(jsonb), app.import_product(jsonb), app.import_opening_stock(jsonb),
  app.import_asset(jsonb), app.import_license(jsonb), app.import_legacy_po_line(jsonb), app.import_start(),
  public.import_batch(jsonb, boolean)
from public, anon, authenticated;
grant execute on function public.import_batch(jsonb, boolean) to service_role;
