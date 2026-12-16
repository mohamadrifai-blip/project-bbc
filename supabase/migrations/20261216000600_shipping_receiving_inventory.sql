-- Milestone 6: shipments, two-step receiving, the stock ledger, reservations and assets.
-- Rules: docs/DATABASE_SCHEMA.md §3.9–3.11 and §5; D-16 to D-22, D-40; Q-7 and Q-9 follow their recommendations
-- (Warehouse inspects; forwarder invoices need no in-system approval and are not split). RLS matrix rows 16–19.

-- ---------------------------------------------------------------------------
-- Quotation lines carry the requirement item's catalogue product, so PO lines get their tracking type
-- (without it every purchased line was non-stock and could never enter stock).
-- ---------------------------------------------------------------------------
create function app.default_quotation_item_product() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.product_id is null and new.requirement_item_id is not null then
    select product_id into new.product_id from public.requirement_items where id = new.requirement_item_id;
  end if;
  return new;
end $$;
create trigger quotation_items_default_product before insert on public.quotation_items
  for each row execute function app.default_quotation_item_product();

-- Who may see logistics records (matrix rows 16–17): everyone but R&D and Developer.
create function app.can_read_logistics() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_active_user() and app.has_any_role(array['admin', 'procurement', 'project', 'shipping', 'warehouse', 'approver'])
$$;

-- ---------------------------------------------------------------------------
-- Shipments (inbound only, several POs per shipment: D-16)
-- ---------------------------------------------------------------------------
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  shipment_number text not null unique default '',  -- set by app.guard_shipment()
  forwarder_vendor_id uuid references public.vendors (id),
  courier_or_forwarder text,
  tracking_number text,
  origin text,
  destination text,
  transport_mode text check (transport_mode in ('air', 'sea', 'courier', 'land')),
  carrier text,
  flight_or_vessel text,
  port_of_loading text,
  port_of_discharge text,
  freight_terms text check (freight_terms in ('prepaid', 'collect')),
  pieces int check (pieces is null or pieces > 0),
  gross_weight_kg numeric(12, 2) check (gross_weight_kg is null or gross_weight_kg >= 0),
  chargeable_weight_kg numeric(12, 2) check (chargeable_weight_kg is null or chargeable_weight_kg >= 0),
  dimensions text,
  hs_code text,
  goods_description text,
  shipper_name text,
  consignee_name text,
  notify_party text,
  client_contract_number text,
  client_contract_date date,
  target_ship_date date,
  previous_shipment_id uuid references public.shipments (id),
  etd date,
  eta date,
  delivered_at timestamptz,
  status text not null default 'planned' check (status in ('planned', 'in_transit', 'delivered', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  check (previous_shipment_id is distinct from id),
  check (eta is null or etd is null or eta >= etd)
);
create index shipments_status_idx on public.shipments (status);

create function app.guard_shipment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.shipment_number := app.next_document_number('SHP');
  else
    if old.status = 'cancelled' then
      raise exception 'A cancelled shipment cannot change' using errcode = 'check_violation';
    end if;
    new.shipment_number := old.shipment_number;
    if new.status = 'cancelled' and exists (
      select 1 from public.goods_receipts where shipment_id = new.id and status <> 'voided') then
      raise exception 'Goods were received on this shipment; void the receipts first' using errcode = 'check_violation';
    end if;
  end if;
  if new.status = 'delivered' and new.delivered_at is null then
    new.delivered_at := now();
  end if;
  if new.forwarder_vendor_id is not null and not exists (
    select 1 from public.vendors where id = new.forwarder_vendor_id and vendor_type = 'logistics') then
    raise exception 'The forwarder must be a logistics vendor' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger shipments_guard before insert or update on public.shipments
  for each row execute function app.guard_shipment();

create table public.shipment_items (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  purchase_order_item_id uuid not null references public.purchase_order_items (id),
  quantity_shipped numeric(14, 3) not null check (quantity_shipped > 0),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  unique (shipment_id, purchase_order_item_id)
);
create index shipment_items_po_item_idx on public.shipment_items (purchase_order_item_id);

-- Items change only while the shipment is open, and only for issued POs. Shipped quantity is informational.
create function app.guard_shipment_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shipments where id = coalesce(new.shipment_id, old.shipment_id) and status in ('planned', 'in_transit')) then
    raise exception 'Items can change only while the shipment is planned or in transit' using errcode = 'check_violation';
  end if;
  if tg_op <> 'DELETE' and not exists (
    select 1 from public.purchase_order_items i join public.purchase_orders po on po.id = i.purchase_order_id
    where i.id = new.purchase_order_item_id and po.status = 'issued') then
    raise exception 'Only lines of an issued purchase order can be shipped' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger shipment_items_guard before insert or update or delete on public.shipment_items
  for each row execute function app.guard_shipment_item();

-- ---------------------------------------------------------------------------
-- Goods receipts: record arrival, then complete inspection (D-18). One receipt per PO.
-- ---------------------------------------------------------------------------
create table public.goods_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  purchase_order_id uuid not null references public.purchase_orders (id),
  shipment_id uuid references public.shipments (id),
  receipt_type text not null check (receipt_type in ('warehouse', 'service_acceptance')),
  received_at timestamptz not null,
  received_by uuid not null references public.profiles (id),
  notes text,
  status text not null default 'pending_inspection' check (status in ('pending_inspection', 'posted', 'voided')),
  inspected_by uuid references public.profiles (id),
  inspected_at timestamptz,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id),
  void_reason text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  updated_at timestamptz,
  updated_by uuid,
  unique (id, purchase_order_id),
  check (receipt_type = 'warehouse' or status <> 'pending_inspection'),
  check ((status = 'voided') = (voided_at is not null)),
  check (status <> 'voided' or (voided_by is not null and length(trim(coalesce(void_reason, ''))) > 0))
);
create index goods_receipts_po_idx on public.goods_receipts (purchase_order_id);
create index goods_receipts_shipment_idx on public.goods_receipts (shipment_id) where shipment_id is not null;
create index goods_receipts_pending_idx on public.goods_receipts (status) where status = 'pending_inspection';

create table public.goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  goods_receipt_id uuid not null,
  purchase_order_id uuid not null,
  purchase_order_item_id uuid not null,
  quantity_received numeric(14, 3) not null check (quantity_received > 0),
  quantity_accepted numeric(14, 3) check (quantity_accepted >= 0),
  quantity_rejected numeric(14, 3) check (quantity_rejected >= 0),
  location_id uuid references public.inventory_locations (id),
  condition text not null default 'good' check (condition in ('good', 'damaged', 'incorrect', 'other')),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  foreign key (goods_receipt_id, purchase_order_id) references public.goods_receipts (id, purchase_order_id),
  foreign key (purchase_order_item_id, purchase_order_id) references public.purchase_order_items (id, purchase_order_id),
  unique (goods_receipt_id, purchase_order_item_id),
  check ((quantity_accepted is null) = (quantity_rejected is null)),
  check (quantity_accepted is null or quantity_accepted + quantity_rejected = quantity_received)
);
create index goods_receipt_items_po_item_idx on public.goods_receipt_items (purchase_order_item_id);

-- A receipt's shipment must carry lines of the receipt's PO.
create function app.guard_goods_receipt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Receipts are never deleted; void them' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    new.receipt_number := app.next_document_number('GR');
  end if;
  if new.shipment_id is not null and not exists (
    select 1 from public.shipment_items si join public.purchase_order_items i on i.id = si.purchase_order_item_id
    where si.shipment_id = new.shipment_id and i.purchase_order_id = new.purchase_order_id) then
    raise exception 'The shipment carries no lines of this purchase order' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger goods_receipts_guard before insert or update or delete on public.goods_receipts
  for each row execute function app.guard_goods_receipt();

create function app.guard_goods_receipt_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or exists (
    select 1 from public.goods_receipts where id = old.goods_receipt_id and status <> 'pending_inspection') then
    raise exception 'Receipt lines cannot change after inspection' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger goods_receipt_items_guard before update or delete on public.goods_receipt_items
  for each row execute function app.guard_goods_receipt_item();

-- ---------------------------------------------------------------------------
-- Assets: one row per serial unit (BR-50); company or client-project goods (D-22)
-- ---------------------------------------------------------------------------
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  asset_tag text,
  product_id uuid not null references public.products (id),
  serial_number text not null check (length(trim(serial_number)) > 0),
  serial_source text not null check (serial_source in ('vendor', 'internal')),
  ownership text not null default 'company' check (ownership in ('company', 'client_project')),
  status text not null default 'in_stock' check (status in ('in_stock', 'allocated', 'deployed', 'in_repair', 'retired')),
  location_id uuid references public.inventory_locations (id),
  project_id uuid references public.projects (id),
  assigned_to uuid references public.profiles (id),
  purchase_order_item_id uuid references public.purchase_order_items (id),
  goods_receipt_item_id uuid references public.goods_receipt_items (id),
  vendor_id uuid references public.vendors (id),
  received_at date,
  condition text,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  -- In the warehouse (counted in stock) the asset has a location; issued or retired it has none.
  check (status not in ('in_stock', 'allocated', 'in_repair') or location_id is not null),
  check (status not in ('deployed', 'retired') or location_id is null),
  check (status not in ('allocated', 'deployed') or project_id is not null),
  check (status <> 'in_stock' or project_id is null),
  check (purchase_order_item_id is null or vendor_id is null)
);
create unique index assets_serial_key on public.assets (product_id, lower(serial_number));
create unique index assets_tag_key on public.assets (lower(asset_tag)) where asset_tag is not null;
create index assets_location_idx on public.assets (location_id) where location_id is not null;
create index assets_project_idx on public.assets (project_id) where project_id is not null;

-- Placement changes go through the stock functions (they move stock too). By hand: tag, ownership, notes,
-- and moving between in stock, allocated to a project, and in repair without leaving the location.
create function app.guard_asset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.products where id = new.product_id and tracking_type = 'serial') then
      raise exception 'Assets are for serial-tracked products' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if coalesce(current_setting('app.stock_workflow', true), '') = 'on' then
    return new;
  end if;
  if new.product_id <> old.product_id or new.serial_number <> old.serial_number or new.serial_source <> old.serial_source
     or new.location_id is distinct from old.location_id or new.purchase_order_item_id is distinct from old.purchase_order_item_id
     or new.goods_receipt_item_id is distinct from old.goods_receipt_item_id or new.received_at is distinct from old.received_at then
    raise exception 'Serial, product, location and purchase trace change only through stock actions' using errcode = 'check_violation';
  end if;
  if old.status not in ('in_stock', 'allocated', 'in_repair') or new.status not in ('in_stock', 'allocated', 'in_repair') then
    raise exception 'Issue, return or adjust the stock to change this asset''s status' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger assets_guard before insert or update on public.assets
  for each row execute function app.guard_asset();

-- ---------------------------------------------------------------------------
-- Stock: reservations, the immutable ledger and the balance projection
-- ---------------------------------------------------------------------------
create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id),
  location_id uuid not null references public.inventory_locations (id),
  project_id uuid not null references public.projects (id),
  quantity numeric(14, 3) not null check (quantity > 0),
  quantity_issued numeric(14, 3) not null default 0 check (quantity_issued >= 0),
  status text not null default 'active' check (status in ('active', 'fulfilled', 'released')),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz,
  updated_by uuid,
  check (quantity_issued <= quantity)
);
create index stock_reservations_active_idx on public.stock_reservations (product_id, location_id) where status = 'active';

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id),
  location_id uuid not null references public.inventory_locations (id),
  movement_type text not null check (movement_type in ('opening_balance', 'receipt', 'issue_return', 'transfer_in', 'adjustment_in',
                                                        'receipt_void', 'issue', 'transfer_out', 'adjustment_out')),
  quantity_delta numeric(14, 3) not null check (quantity_delta <> 0),
  movement_date timestamptz not null default now(),
  goods_receipt_item_id uuid references public.goods_receipt_items (id),
  project_id uuid references public.projects (id),
  pic_name text,
  stock_reservation_id uuid references public.stock_reservations (id),
  asset_id uuid references public.assets (id),
  transfer_group_id uuid,
  reason_category text check (reason_category in ('count_correction', 'damage', 'loss', 'other')),
  reason text,
  unit_cost numeric(18, 4),
  currency_code char(3) references public.currencies (code),
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id),
  check ((movement_type in ('opening_balance', 'receipt', 'issue_return', 'transfer_in', 'adjustment_in') and quantity_delta > 0)
      or (movement_type in ('receipt_void', 'issue', 'transfer_out', 'adjustment_out') and quantity_delta < 0)),
  check (movement_type not in ('receipt', 'receipt_void') or goods_receipt_item_id is not null),
  check (movement_type not in ('issue', 'issue_return') or project_id is not null),
  check (movement_type <> 'issue' or length(trim(coalesce(pic_name, ''))) > 0),
  check (movement_type not in ('transfer_out', 'transfer_in') or transfer_group_id is not null),
  check (movement_type not in ('adjustment_in', 'adjustment_out') or (reason_category is not null and length(trim(coalesce(reason, ''))) > 0)),
  check (movement_type <> 'receipt_void' or length(trim(coalesce(reason, ''))) > 0),
  check ((unit_cost is null) = (currency_code is null)),
  check (asset_id is null or abs(quantity_delta) = 1)
);
create index stock_movements_product_location_idx on public.stock_movements (product_id, location_id, movement_date desc);
create index stock_movements_project_idx on public.stock_movements (project_id) where project_id is not null;
create index stock_movements_asset_idx on public.stock_movements (asset_id) where asset_id is not null;
create index stock_movements_receipt_item_idx on public.stock_movements (goods_receipt_item_id) where goods_receipt_item_id is not null;

create table public.stock_balances (
  product_id uuid not null references public.products (id),
  location_id uuid not null references public.inventory_locations (id),
  quantity numeric(14, 3) not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, location_id)
);

create function app.guard_stock_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tracking text;
begin
  if tg_op <> 'INSERT' then
    raise exception 'Stock movements are never changed or deleted; post a correcting movement' using errcode = 'check_violation';
  end if;
  select tracking_type into v_tracking from public.products where id = new.product_id;
  if v_tracking not in ('bulk', 'serial') then
    raise exception 'Only bulk and serial products are stocked' using errcode = 'check_violation';
  end if;
  if v_tracking = 'serial' and (new.asset_id is null
      or not exists (select 1 from public.assets where id = new.asset_id and product_id = new.product_id)) then
    raise exception 'Each serial unit moves as its own asset' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger stock_movements_guard before insert or update or delete on public.stock_movements
  for each row execute function app.guard_stock_movement();

-- Every movement updates (and so locks) its balance row: concurrent issues serialize, and one that would go
-- below zero aborts its whole transaction. (Not an upsert: its CHECK would test the negative insert row.)
create function app.apply_stock_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.stock_balances set quantity = quantity + new.quantity_delta, updated_at = now()
  where product_id = new.product_id and location_id = new.location_id;
  if not found then
    insert into public.stock_balances (product_id, location_id, quantity) values (new.product_id, new.location_id, new.quantity_delta)
    on conflict (product_id, location_id) do update set quantity = public.stock_balances.quantity + excluded.quantity, updated_at = now();
  end if;
  return new;
exception when check_violation then
  raise exception 'Not enough stock at this location' using errcode = 'check_violation';
end $$;
create trigger stock_movements_apply after insert on public.stock_movements
  for each row execute function app.apply_stock_movement();

create function app.guard_stock_balance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Stock balances are derived from movements' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger stock_balances_guard before delete on public.stock_balances
  for each row execute function app.guard_stock_balance();

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
-- Per PO line: ordered, shipped, received and open. Built on po_tracking, so it carries no amounts and
-- serves the same roles; shipments and receipts follow the caller's RLS.
create view public.po_line_progress with (security_invoker = true) as
select
  t.purchase_order_id,
  t.purchase_order_item_id,
  t.po_number,
  t.status as po_status,
  t.vendor_name,
  t.requirement_id,
  t.project_id,
  t.line_no,
  t.description,
  t.tracking_type,
  t.unit_code,
  t.quantity_ordered,
  coalesce(s.shipped, 0)::numeric(14, 3) as quantity_shipped,
  coalesce(r.pending, 0)::numeric(14, 3) as quantity_pending_inspection,
  coalesce(r.accepted, 0)::numeric(14, 3) as quantity_accepted,
  coalesce(r.rejected, 0)::numeric(14, 3) as quantity_rejected,
  case when t.status in ('closed', 'cancelled') then 0
       else greatest(t.quantity_ordered - coalesce(r.accepted, 0), 0) end::numeric(14, 3) as quantity_open,
  case when t.status = 'issued' then greatest(t.quantity_ordered - coalesce(r.accepted, 0) - coalesce(r.pending, 0), 0)
       else 0 end::numeric(14, 3) as quantity_receivable,
  case when coalesce(r.accepted, 0) = 0 then 'not_received'
       when coalesce(r.accepted, 0) < t.quantity_ordered then 'partially_received'
       else 'received' end as received_state
from public.po_tracking t
left join (
  select si.purchase_order_item_id, sum(si.quantity_shipped) as shipped
  from public.shipment_items si join public.shipments sh on sh.id = si.shipment_id
  where sh.status <> 'cancelled'
  group by si.purchase_order_item_id
) s on s.purchase_order_item_id = t.purchase_order_item_id
left join (
  select gi.purchase_order_item_id,
         sum(gi.quantity_received) filter (where g.status = 'pending_inspection') as pending,
         sum(gi.quantity_accepted) filter (where g.status = 'posted') as accepted,
         sum(gi.quantity_rejected) filter (where g.status = 'posted') as rejected
  from public.goods_receipt_items gi join public.goods_receipts g on g.id = gi.goods_receipt_id
  where g.status <> 'voided'
  group by gi.purchase_order_item_id
) r on r.purchase_order_item_id = t.purchase_order_item_id;

create view public.stock_on_hand with (security_invoker = true) as
select
  b.product_id,
  p.name as product_name,
  p.sku,
  p.tracking_type,
  u.code as unit_code,
  b.location_id,
  l.code as location_code,
  l.name as location_name,
  b.quantity as on_hand,
  coalesce(rs.reserved, 0)::numeric(14, 3) as reserved,
  (b.quantity - coalesce(rs.reserved, 0))::numeric(14, 3) as available,
  p.minimum_stock,
  (p.minimum_stock is not null and sum(b.quantity) over (partition by b.product_id) < p.minimum_stock) as low_stock
from public.stock_balances b
join public.products p on p.id = b.product_id
join public.units u on u.id = p.unit_id
join public.inventory_locations l on l.id = b.location_id
left join (
  select product_id, location_id, sum(quantity - quantity_issued) as reserved
  from public.stock_reservations where status = 'active'
  group by product_id, location_id
) rs on rs.product_id = b.product_id and rs.location_id = b.location_id;

-- ---------------------------------------------------------------------------
-- Receiving functions
-- ---------------------------------------------------------------------------
-- Step 1 (D-18): count what arrived. Warehouse receipts wait for inspection; a service acceptance
-- (non-stock and license lines, BR-43) is posted at once and creates no stock.
-- p_lines: [{"purchase_order_item_id": uuid, "quantity_received": number}, …]
create function public.record_goods_arrival(
  p_purchase_order_id uuid, p_shipment_id uuid, p_receipt_type text, p_received_at timestamptz, p_received_by uuid,
  p_notes text, p_lines jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  po public.purchase_orders;
  v_id uuid := gen_random_uuid();
  v_line jsonb;
  v_item public.purchase_order_items;
  v_qty numeric;
  v_open numeric;
  v_service boolean := p_receipt_type = 'service_acceptance';
begin
  perform app.require_role(case when v_service then array['procurement'] else array['warehouse'] end);
  select * into po from public.purchase_orders where id = p_purchase_order_id for update;
  if po.status is distinct from 'issued' then
    raise exception 'Goods can be received only on an issued purchase order' using errcode = 'check_violation';
  end if;
  if p_shipment_id is not null and not exists (select 1 from public.shipments where id = p_shipment_id and status <> 'cancelled') then
    raise exception 'Choose an open shipment' using errcode = 'check_violation';
  end if;
  if p_received_at is null or p_received_at > now() + interval '5 minutes' then
    raise exception 'The arrival time cannot be in the future' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.profiles where id = coalesce(p_received_by, auth.uid()) and is_active) then
    raise exception 'The receiver must be an active user' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Enter at least one received line' using errcode = 'check_violation';
  end if;
  if (select count(distinct value ->> 'purchase_order_item_id') from jsonb_array_elements(p_lines)) <> jsonb_array_length(p_lines) then
    raise exception 'Each line can appear once' using errcode = 'check_violation';
  end if;

  insert into public.goods_receipts (id, receipt_number, purchase_order_id, shipment_id, receipt_type, received_at, received_by, notes,
                                     status, inspected_by, inspected_at)
  values (v_id, '', po.id, p_shipment_id, p_receipt_type, p_received_at, coalesce(p_received_by, auth.uid()),
          nullif(trim(coalesce(p_notes, '')), ''),
          case when v_service then 'posted' else 'pending_inspection' end,
          case when v_service then auth.uid() end, case when v_service then now() end);

  for v_line in select * from jsonb_array_elements(p_lines) loop
    select * into v_item from public.purchase_order_items
    where id = (v_line ->> 'purchase_order_item_id')::uuid and purchase_order_id = po.id;
    if v_item.id is null then
      raise exception 'The line is not on this purchase order' using errcode = 'check_violation';
    end if;
    v_qty := (v_line ->> 'quantity_received')::numeric;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Received quantities must be more than 0' using errcode = 'check_violation';
    end if;
    if v_service and v_item.tracking_type not in ('non_stock', 'license') then
      raise exception 'Line % is stocked; record it as a warehouse receipt', v_item.line_no using errcode = 'check_violation';
    end if;
    -- Open = ordered − accepted − still awaiting inspection; rejected quantity stays open.
    select v_item.quantity_ordered
           - coalesce(sum(gi.quantity_accepted) filter (where g.status = 'posted'), 0)
           - coalesce(sum(gi.quantity_received) filter (where g.status = 'pending_inspection'), 0)
      into v_open
    from public.goods_receipt_items gi join public.goods_receipts g on g.id = gi.goods_receipt_id
    where gi.purchase_order_item_id = v_item.id and g.id <> v_id;
    if v_qty > v_open then
      raise exception 'Line % has only % open to receive', v_item.line_no, trim(to_char(v_open, 'FM999999990.###'))
        using errcode = 'check_violation';
    end if;
    insert into public.goods_receipt_items (goods_receipt_id, purchase_order_id, purchase_order_item_id, quantity_received,
                                            quantity_accepted, quantity_rejected)
    values (v_id, po.id, v_item.id, v_qty, case when v_service then v_qty end, case when v_service then 0 end);
  end loop;
  return v_id;
end $$;

-- Step 2 (D-18, D-19): accepted and rejected per line; stock and assets are posted together, or nothing is.
-- p_lines: [{"goods_receipt_item_id", "quantity_accepted", "quantity_rejected", "location_id", "condition", "notes",
--            "serials": ["SN1", …]}]  — serials empty = generate internal serials.
create function public.complete_inspection(p_receipt_id uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.goods_receipts;
  po public.purchase_orders;
  v_item record;
  v_line jsonb;
  v_accepted numeric;
  v_rejected numeric;
  v_location uuid;
  v_serials text[];
  v_generated boolean;
  v_serial text;
  v_dup text;
  v_unit_cost numeric;
  v_ownership text;
  v_asset uuid;
  n int;
begin
  perform app.require_role(array['warehouse']);
  select * into g from public.goods_receipts where id = p_receipt_id for update;
  if g.status is distinct from 'pending_inspection' then
    raise exception 'Only a receipt awaiting inspection can be inspected' using errcode = 'check_violation';
  end if;
  select * into po from public.purchase_orders where id = g.purchase_order_id;
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) <> (select count(*) from public.goods_receipt_items where goods_receipt_id = g.id) then
    raise exception 'Inspect every line of the receipt' using errcode = 'check_violation';
  end if;
  select case when r.project_id is not null then 'client_project' else 'company' end into v_ownership
  from public.purchase_requests pr join public.requirements r on r.id = pr.requirement_id
  where pr.id = po.purchase_request_id;
  perform set_config('app.stock_workflow', 'on', true);

  for v_item in
    select gi.*, i.line_no, i.tracking_type, i.product_id, i.unit_id, i.line_total, i.quantity_ordered, p.unit_id as product_unit_id
    from public.goods_receipt_items gi
    join public.purchase_order_items i on i.id = gi.purchase_order_item_id
    left join public.products p on p.id = i.product_id
    where gi.goods_receipt_id = g.id
    order by i.line_no
  loop
    v_line := null;
    select value into v_line from jsonb_array_elements(p_lines) where value ->> 'goods_receipt_item_id' = v_item.id::text;
    if v_line is null then
      raise exception 'Inspect line %', v_item.line_no using errcode = 'check_violation';
    end if;
    v_accepted := coalesce((v_line ->> 'quantity_accepted')::numeric, -1);
    v_rejected := coalesce((v_line ->> 'quantity_rejected')::numeric, -1);
    if v_accepted < 0 or v_rejected < 0 or v_accepted + v_rejected <> v_item.quantity_received then
      raise exception 'Line %: accepted and rejected must add up to the % received', v_item.line_no,
        trim(to_char(v_item.quantity_received, 'FM999999990.###')) using errcode = 'check_violation';
    end if;
    v_location := nullif(v_line ->> 'location_id', '')::uuid;
    if v_item.tracking_type in ('bulk', 'serial') and v_accepted > 0 then
      if v_location is null or not exists (select 1 from public.inventory_locations where id = v_location and is_active) then
        raise exception 'Line %: choose an active location for the accepted stock', v_item.line_no using errcode = 'check_violation';
      end if;
      if v_item.unit_id <> v_item.product_unit_id then
        raise exception 'Line % is ordered in a different unit from the product''s stock unit', v_item.line_no using errcode = 'check_violation';
      end if;
    end if;
    update public.goods_receipt_items
    set quantity_accepted = v_accepted, quantity_rejected = v_rejected,
        location_id = case when v_item.tracking_type in ('bulk', 'serial') then v_location end,
        condition = coalesce(nullif(v_line ->> 'condition', ''), 'good'),
        notes = nullif(trim(coalesce(v_line ->> 'notes', '')), '')
    where id = v_item.id;

    continue when v_accepted = 0 or v_item.tracking_type not in ('bulk', 'serial');
    v_unit_cost := round(v_item.line_total / v_item.quantity_ordered, 4);  -- D-21: captured, not used for valuation

    if v_item.tracking_type = 'bulk' then
      insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, goods_receipt_item_id, unit_cost, currency_code)
      values (v_item.product_id, v_location, 'receipt', v_accepted, v_item.id, v_unit_cost, po.currency_code);
    else
      if v_accepted <> trunc(v_accepted) then
        raise exception 'Line %: serial units are counted in whole numbers', v_item.line_no using errcode = 'check_violation';
      end if;
      select coalesce(array_agg(trim(s)) filter (where trim(s) <> ''), '{}') into v_serials
      from jsonb_array_elements_text(coalesce(v_line -> 'serials', '[]'::jsonb)) s;
      v_generated := cardinality(v_serials) = 0;
      if v_generated then
        -- D-19: no vendor serials, so the system makes them.
        select array_agg(g.receipt_number || '-' || v_item.line_no || '-' || lpad(k::text, 3, '0')) into v_serials
        from generate_series(1, v_accepted::int) k;
      elsif cardinality(v_serials) <> v_accepted then
        raise exception 'Line %: enter % serial numbers, one per accepted unit (or none to generate them)', v_item.line_no, v_accepted::int
          using errcode = 'check_violation';
      end if;
      if (select count(distinct lower(s)) from unnest(v_serials) s) <> cardinality(v_serials) then
        raise exception 'Line %: a serial number is repeated', v_item.line_no using errcode = 'check_violation';
      end if;
      select s into v_dup from unnest(v_serials) s
      where exists (select 1 from public.assets a where a.product_id = v_item.product_id and lower(a.serial_number) = lower(s)) limit 1;
      if v_dup is not null then
        raise exception 'Serial % is already registered for this product', v_dup using errcode = 'unique_violation';
      end if;
      n := 0;
      foreach v_serial in array v_serials loop
        n := n + 1;
        insert into public.assets (product_id, serial_number, serial_source, ownership, status, location_id,
                                   purchase_order_item_id, goods_receipt_item_id, received_at)
        values (v_item.product_id, v_serial,
                case when v_generated then 'internal' else 'vendor' end,
                coalesce(v_ownership, 'company'), 'in_stock', v_location, v_item.purchase_order_item_id, v_item.id,
                (g.received_at at time zone 'Asia/Jakarta')::date)
        returning id into v_asset;
        insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, goods_receipt_item_id,
                                            asset_id, unit_cost, currency_code)
        values (v_item.product_id, v_location, 'receipt', 1, v_item.id, v_asset, v_unit_cost, po.currency_code);
      end loop;
    end if;
  end loop;

  update public.goods_receipts set status = 'posted', inspected_by = auth.uid(), inspected_at = now() where id = g.id;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- Undo a receipt. Posted stock is taken back out (it must still be on hand); its assets are retired.
create function public.void_goods_receipt(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.goods_receipts;
  v_item record;
  v_asset public.assets;
begin
  select * into g from public.goods_receipts where id = p_id;
  perform app.require_role(case when g.receipt_type = 'service_acceptance' then array['procurement'] else array['warehouse'] end);
  select * into g from public.goods_receipts where id = p_id for update;
  if g.status is null or g.status = 'voided' then
    raise exception 'This receipt is already voided' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  perform set_config('app.stock_workflow', 'on', true);
  if g.status = 'posted' then
    for v_item in
      select gi.id, gi.location_id, gi.quantity_accepted, i.tracking_type, i.product_id, i.line_no
      from public.goods_receipt_items gi join public.purchase_order_items i on i.id = gi.purchase_order_item_id
      where gi.goods_receipt_id = g.id and gi.quantity_accepted > 0 and i.tracking_type in ('bulk', 'serial')
    loop
      if v_item.tracking_type = 'bulk' then
        insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, goods_receipt_item_id, reason)
        values (v_item.product_id, v_item.location_id, 'receipt_void', -v_item.quantity_accepted, v_item.id, trim(p_reason));
      else
        for v_asset in select * from public.assets where goods_receipt_item_id = v_item.id for update loop
          if v_asset.status not in ('in_stock', 'allocated', 'in_repair') then
            raise exception 'Asset % has left the warehouse; return it first', v_asset.serial_number using errcode = 'check_violation';
          end if;
          insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, goods_receipt_item_id, asset_id, reason)
          values (v_item.product_id, v_asset.location_id, 'receipt_void', -1, v_item.id, v_asset.id, trim(p_reason));
          update public.assets set status = 'retired', location_id = null, project_id = null,
                 notes = concat_ws(E'\n', notes, 'Receipt ' || g.receipt_number || ' voided: ' || trim(p_reason))
          where id = v_asset.id;
        end loop;
      end if;
    end loop;
  end if;
  update public.goods_receipts set status = 'voided', voided_at = now(), voided_by = auth.uid(), void_reason = trim(p_reason)
  where id = g.id;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- Stock functions (Warehouse; reservations also Procurement). Each locks the balance row it checks.
-- ---------------------------------------------------------------------------
create function app.lock_balance(p_product_id uuid, p_location_id uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v numeric;
begin
  insert into public.stock_balances (product_id, location_id, quantity) values (p_product_id, p_location_id, 0)
  on conflict (product_id, location_id) do nothing;
  select quantity into v from public.stock_balances where product_id = p_product_id and location_id = p_location_id for update;
  return v;
end $$;

create function app.reserved_remaining(p_product_id uuid, p_location_id uuid, p_except_project uuid default null) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity - quantity_issued), 0) from public.stock_reservations
  where product_id = p_product_id and location_id = p_location_id and status = 'active'
    and project_id is distinct from p_except_project
$$;

create function app.product_tracking(p_product_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select tracking_type from public.products where id = p_product_id
$$;

create function app.check_open_project(p_project_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.projects where id = p_project_id and status not in ('completed', 'cancelled')) then
    raise exception 'Choose an open project' using errcode = 'check_violation';
  end if;
end $$;

-- Lock and check serial units for an action: same product, at the location (when given), in an allowed status.
create function app.lock_assets(p_product_id uuid, p_location_id uuid, p_asset_ids uuid[], p_statuses text[]) returns setof public.assets
language plpgsql security definer set search_path = '' as $$
declare
  a public.assets;
begin
  if coalesce(cardinality(p_asset_ids), 0) = 0 then
    raise exception 'Choose the serial units' using errcode = 'check_violation';
  end if;
  for a in select * from public.assets where id = any (p_asset_ids) order by id for update loop
    if a.product_id <> p_product_id or (p_location_id is not null and a.location_id is distinct from p_location_id)
       or a.status <> all (p_statuses) then
      raise exception 'Serial % is not available for this action', a.serial_number using errcode = 'check_violation';
    end if;
    return next a;
  end loop;
  if (select count(*) from public.assets where id = any (p_asset_ids)) <> cardinality(p_asset_ids) then
    raise exception 'A chosen serial unit does not exist' using errcode = 'check_violation';
  end if;
end $$;

create function public.reserve_stock(p_product_id uuid, p_location_id uuid, p_project_id uuid, p_quantity numeric, p_notes text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_on_hand numeric;
  v_available numeric;
  v_id uuid;
begin
  perform app.require_role(array['warehouse', 'procurement']);
  if app.product_tracking(p_product_id) is distinct from 'bulk' then
    raise exception 'Reserve bulk products here; allocate serial units on the asset' using errcode = 'check_violation';
  end if;
  perform app.check_open_project(p_project_id);
  if coalesce(p_quantity, 0) <= 0 then
    raise exception 'The quantity must be more than 0' using errcode = 'check_violation';
  end if;
  v_on_hand := app.lock_balance(p_product_id, p_location_id);
  v_available := v_on_hand - app.reserved_remaining(p_product_id, p_location_id);
  if p_quantity > v_available then
    raise exception 'Only % is available to reserve at this location', trim(to_char(v_available, 'FM999999990.###'))
      using errcode = 'check_violation';
  end if;
  insert into public.stock_reservations (product_id, location_id, project_id, quantity, notes)
  values (p_product_id, p_location_id, p_project_id, p_quantity, nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_id;
  return v_id;
end $$;

create function public.release_reservation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role(array['warehouse', 'procurement']);
  update public.stock_reservations set status = 'released' where id = p_id and status = 'active';
  if not found then
    raise exception 'Only an active reservation can be released' using errcode = 'check_violation';
  end if;
end $$;

-- Issue to a project, recording the PIC who takes the goods to the client (D-17). A project may use its own
-- reservation and unreserved stock, never another project's reservation (D-20).
create function public.issue_stock(
  p_product_id uuid, p_location_id uuid, p_project_id uuid, p_quantity numeric, p_pic_name text, p_asset_ids uuid[], p_notes text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_on_hand numeric;
  v_allowed numeric;
  v_left numeric;
  v_take numeric;
  v_first uuid;
  r public.stock_reservations;
  a public.assets;
begin
  perform app.require_role(array['warehouse']);
  perform app.check_open_project(p_project_id);
  if length(trim(coalesce(p_pic_name, ''))) = 0 then
    raise exception 'Name the person in charge who takes the goods' using errcode = 'check_violation';
  end if;
  perform set_config('app.stock_workflow', 'on', true);
  if app.product_tracking(p_product_id) = 'serial' then
    for a in select * from app.lock_assets(p_product_id, p_location_id, p_asset_ids, array['in_stock', 'allocated']) loop
      if a.status = 'allocated' and a.project_id <> p_project_id then
        raise exception 'Serial % is allocated to another project', a.serial_number using errcode = 'check_violation';
      end if;
      insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, project_id, pic_name, asset_id, notes)
      values (p_product_id, p_location_id, 'issue', -1, p_project_id, trim(p_pic_name), a.id, nullif(trim(coalesce(p_notes, '')), ''));
      update public.assets set status = 'deployed', location_id = null, project_id = p_project_id where id = a.id;
    end loop;
  else
    if coalesce(p_quantity, 0) <= 0 then
      raise exception 'The quantity must be more than 0' using errcode = 'check_violation';
    end if;
    v_on_hand := app.lock_balance(p_product_id, p_location_id);
    v_allowed := v_on_hand - app.reserved_remaining(p_product_id, p_location_id, p_project_id);
    if p_quantity > v_allowed then
      raise exception 'Only % is available for this project here; the rest is reserved for other projects',
        trim(to_char(greatest(v_allowed, 0), 'FM999999990.###')) using errcode = 'check_violation';
    end if;
    v_left := p_quantity;
    for r in select * from public.stock_reservations
             where product_id = p_product_id and location_id = p_location_id and project_id = p_project_id and status = 'active'
             order by created_at for update loop
      exit when v_left = 0;
      v_take := least(r.quantity - r.quantity_issued, v_left);
      update public.stock_reservations
      set quantity_issued = quantity_issued + v_take,
          status = case when quantity_issued + v_take = quantity then 'fulfilled' else status end
      where id = r.id;
      v_first := coalesce(v_first, r.id);
      v_left := v_left - v_take;
    end loop;
    insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, project_id, pic_name, stock_reservation_id, notes)
    values (p_product_id, p_location_id, 'issue', -p_quantity, p_project_id, trim(p_pic_name), v_first, nullif(trim(coalesce(p_notes, '')), ''));
  end if;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- Return from a project: never more than the project's net issued quantity of the product.
create function public.return_stock(
  p_product_id uuid, p_location_id uuid, p_project_id uuid, p_quantity numeric, p_asset_ids uuid[], p_notes text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_net_issued numeric;
  a public.assets;
begin
  perform app.require_role(array['warehouse']);
  if not exists (select 1 from public.inventory_locations where id = p_location_id and is_active) then
    raise exception 'Choose an active location' using errcode = 'check_violation';
  end if;
  perform set_config('app.stock_workflow', 'on', true);
  if app.product_tracking(p_product_id) = 'serial' then
    for a in select * from app.lock_assets(p_product_id, null, p_asset_ids, array['deployed']) loop
      if a.project_id <> p_project_id then
        raise exception 'Serial % was issued to another project', a.serial_number using errcode = 'check_violation';
      end if;
      insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, project_id, asset_id, notes)
      values (p_product_id, p_location_id, 'issue_return', 1, p_project_id, a.id, nullif(trim(coalesce(p_notes, '')), ''));
      update public.assets set status = 'in_stock', location_id = p_location_id, project_id = null where id = a.id;
    end loop;
  else
    if coalesce(p_quantity, 0) <= 0 then
      raise exception 'The quantity must be more than 0' using errcode = 'check_violation';
    end if;
    perform app.lock_balance(p_product_id, p_location_id);
    select -coalesce(sum(quantity_delta), 0) into v_net_issued from public.stock_movements
    where product_id = p_product_id and project_id = p_project_id and movement_type in ('issue', 'issue_return');
    if p_quantity > v_net_issued then
      raise exception 'Only % was issued to this project and not yet returned', trim(to_char(v_net_issued, 'FM999999990.###'))
        using errcode = 'check_violation';
    end if;
    insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, project_id, notes)
    values (p_product_id, p_location_id, 'issue_return', p_quantity, p_project_id, nullif(trim(coalesce(p_notes, '')), ''));
  end if;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- A transfer is always a pair: out of one location and into another, sharing a group id.
create function public.transfer_stock(
  p_product_id uuid, p_from_location_id uuid, p_to_location_id uuid, p_quantity numeric, p_asset_ids uuid[], p_notes text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_on_hand numeric;
  v_free numeric;
  v_group uuid;
  a public.assets;
begin
  perform app.require_role(array['warehouse']);
  if p_from_location_id = p_to_location_id then
    raise exception 'Choose two different locations' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.inventory_locations where id = p_to_location_id and is_active) then
    raise exception 'Choose an active destination' using errcode = 'check_violation';
  end if;
  perform set_config('app.stock_workflow', 'on', true);
  if app.product_tracking(p_product_id) = 'serial' then
    for a in select * from app.lock_assets(p_product_id, p_from_location_id, p_asset_ids, array['in_stock', 'allocated', 'in_repair']) loop
      v_group := gen_random_uuid();
      insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, asset_id, transfer_group_id, notes)
      values (p_product_id, p_from_location_id, 'transfer_out', -1, a.id, v_group, nullif(trim(coalesce(p_notes, '')), '')),
             (p_product_id, p_to_location_id, 'transfer_in', 1, a.id, v_group, nullif(trim(coalesce(p_notes, '')), ''));
      update public.assets set location_id = p_to_location_id where id = a.id;
    end loop;
  else
    if coalesce(p_quantity, 0) <= 0 then
      raise exception 'The quantity must be more than 0' using errcode = 'check_violation';
    end if;
    v_on_hand := app.lock_balance(p_product_id, p_from_location_id);
    v_free := v_on_hand - app.reserved_remaining(p_product_id, p_from_location_id);
    if p_quantity > v_free then
      raise exception 'Only % unreserved is at the source location', trim(to_char(greatest(v_free, 0), 'FM999999990.###'))
        using errcode = 'check_violation';
    end if;
    v_group := gen_random_uuid();
    insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, transfer_group_id, notes)
    values (p_product_id, p_from_location_id, 'transfer_out', -p_quantity, v_group, nullif(trim(coalesce(p_notes, '')), '')),
           (p_product_id, p_to_location_id, 'transfer_in', p_quantity, v_group, nullif(trim(coalesce(p_notes, '')), ''));
  end if;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- Count corrections, damage and loss, always with a category and reason. Serial units found are registered
-- with their serials (or generated ones); serial units lost are retired.
create function public.adjust_stock(
  p_product_id uuid, p_location_id uuid, p_direction text, p_quantity numeric, p_reason_category text, p_reason text,
  p_asset_ids uuid[], p_serials text[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.assets;
  v_serial text;
  v_serials text[];
  v_asset uuid;
  v_type text := case p_direction when 'in' then 'adjustment_in' when 'out' then 'adjustment_out' end;
begin
  perform app.require_role(array['warehouse']);
  if v_type is null then
    raise exception 'Choose in or out' using errcode = 'check_violation';
  end if;
  if p_reason_category is null or length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Adjustments need a reason and a category' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.inventory_locations where id = p_location_id and is_active) then
    raise exception 'Choose an active location' using errcode = 'check_violation';
  end if;
  perform set_config('app.stock_workflow', 'on', true);
  if app.product_tracking(p_product_id) = 'serial' then
    if p_direction = 'out' then
      for a in select * from app.lock_assets(p_product_id, p_location_id, p_asset_ids, array['in_stock', 'allocated', 'in_repair']) loop
        insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, asset_id, reason_category, reason)
        values (p_product_id, p_location_id, 'adjustment_out', -1, a.id, p_reason_category, trim(p_reason));
        update public.assets set status = 'retired', location_id = null, project_id = null where id = a.id;
      end loop;
    else
      select coalesce(array_agg(trim(s)) filter (where trim(s) <> ''), '{}') into v_serials from unnest(coalesce(p_serials, '{}')) s;
      if cardinality(v_serials) = 0 then
        raise exception 'Enter the serial number of each unit found' using errcode = 'check_violation';
      end if;
      foreach v_serial in array v_serials loop
        if exists (select 1 from public.assets where product_id = p_product_id and lower(serial_number) = lower(v_serial)) then
          raise exception 'Serial % is already registered for this product', v_serial using errcode = 'unique_violation';
        end if;
        insert into public.assets (product_id, serial_number, serial_source, status, location_id, received_at)
        values (p_product_id, v_serial, 'vendor', 'in_stock', p_location_id, (now() at time zone 'Asia/Jakarta')::date)
        returning id into v_asset;
        insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, asset_id, reason_category, reason)
        values (p_product_id, p_location_id, 'adjustment_in', 1, v_asset, p_reason_category, trim(p_reason));
      end loop;
    end if;
  else
    if coalesce(p_quantity, 0) <= 0 then
      raise exception 'The quantity must be more than 0' using errcode = 'check_violation';
    end if;
    perform app.lock_balance(p_product_id, p_location_id);
    insert into public.stock_movements (product_id, location_id, movement_type, quantity_delta, reason_category, reason)
    values (p_product_id, p_location_id, v_type, case when p_direction = 'in' then p_quantity else -p_quantity end,
            p_reason_category, trim(p_reason));
  end if;
  perform set_config('app.stock_workflow', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- Forwarder invoices on shipments (D-40). No PO limit and no split across POs (Q-9).
-- ---------------------------------------------------------------------------
alter table public.invoices alter column purchase_order_id drop not null;
alter table public.invoices add column shipment_id uuid references public.shipments (id);
alter table public.invoices add constraint invoices_one_parent check (num_nonnulls(purchase_order_id, shipment_id) = 1);
create index invoices_shipment_idx on public.invoices (shipment_id) where shipment_id is not null;

create or replace view public.invoice_balances with (security_invoker = true) as
select
  i.id as invoice_id,
  i.purchase_order_id,
  i.vendor_id,
  i.currency_code,
  i.status,
  i.payable_amount,
  coalesce(p.paid, 0)::numeric(18, 2) as paid_amount,
  case when i.status = 'cancelled' then 0 else i.payable_amount - coalesce(p.paid, 0) end::numeric(18, 2) as outstanding_amount,
  case
    when i.status = 'cancelled' then 'cancelled'
    when coalesce(p.paid, 0) = 0 and i.payable_amount > 0 then 'unpaid'
    when coalesce(p.paid, 0) < i.payable_amount then 'partially_paid'
    else 'paid'
  end as payment_state,
  (i.status = 'recorded' and i.due_date < (now() at time zone 'Asia/Jakarta')::date
   and i.payable_amount > coalesce(p.paid, 0)) as is_overdue,
  i.shipment_id
from public.invoices i
left join (select invoice_id, sum(amount) as paid from public.payments where status = 'posted' group by invoice_id) p
  on p.invoice_id = i.id;

create function public.record_forwarder_invoice(
  p_shipment_id uuid, p_company_id uuid, p_currency_code char(3), p_vendor_invoice_number text, p_invoice_date date, p_due_date date,
  p_subtotal numeric, p_tax_amount numeric, p_other_charges numeric, p_total_amount numeric, p_withholding_tax_amount numeric, p_notes text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s public.shipments;
  v_id uuid := gen_random_uuid();
begin
  perform app.require_role(array['procurement']);
  select * into s from public.shipments where id = p_shipment_id for update;
  if s.forwarder_vendor_id is null then
    raise exception 'Set the shipment''s forwarder first' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.companies where id = p_company_id and is_active) then
    raise exception 'Choose the billed company' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.currencies where code = p_currency_code and is_active) then
    raise exception 'Choose an active currency' using errcode = 'check_violation';
  end if;
  if coalesce(p_total_amount, -1) <> coalesce(p_subtotal, 0) + coalesce(p_tax_amount, 0) + coalesce(p_other_charges, 0) then
    raise exception 'The total must equal subtotal + tax + other charges' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.invoices where vendor_id = s.forwarder_vendor_id and status <> 'cancelled'
             and lower(vendor_invoice_number) = lower(trim(p_vendor_invoice_number))) then
    raise exception 'Invoice % from this vendor is already recorded (BR-29)', trim(p_vendor_invoice_number) using errcode = 'unique_violation';
  end if;
  insert into public.invoices (id, shipment_id, company_id, vendor_id, currency_code, vendor_invoice_number, invoice_type,
    invoice_date, due_date, subtotal, tax_amount, other_charges, total_amount, withholding_tax_amount, notes)
  values (v_id, s.id, p_company_id, s.forwarder_vendor_id, p_currency_code, trim(p_vendor_invoice_number), 'standard',
    p_invoice_date, p_due_date, p_subtotal, coalesce(p_tax_amount, 0), coalesce(p_other_charges, 0), p_total_amount,
    coalesce(p_withholding_tax_amount, 0), nullif(trim(coalesce(p_notes, '')), ''));
  return v_id;
end $$;

-- D-41: a PO with goods received (or invoices) cannot be cancelled.
create or replace function public.cancel_purchase_order(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  po public.purchase_orders;
begin
  perform app.require_role(array['procurement']);
  select * into po from public.purchase_orders where id = p_id for update;
  if po.status not in ('draft', 'issued') then
    raise exception 'Only a draft or issued purchase order can be cancelled' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Give a reason' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.invoices where purchase_order_id = p_id and status = 'recorded') then
    raise exception 'Cancel its invoices first; a purchase order with invoices cannot be cancelled (D-41)' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.goods_receipts where purchase_order_id = p_id and status <> 'voided') then
    raise exception 'Goods were received on this purchase order; it can be closed, not cancelled (D-41)' using errcode = 'check_violation';
  end if;
  update public.purchase_orders set status = 'cancelled', status_reason = trim(p_reason) where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Documents on shipments (AWB, packing list, customs), receipts (delivery note, photos) and assets
-- ---------------------------------------------------------------------------
alter table public.documents
  add column shipment_id uuid references public.shipments (id),
  add column goods_receipt_id uuid references public.goods_receipts (id),
  add column asset_id uuid references public.assets (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id) = 1);
create index documents_shipment_idx on public.documents (shipment_id) where shipment_id is not null;
create index documents_goods_receipt_idx on public.documents (goods_receipt_id) where goods_receipt_id is not null;
create index documents_asset_idx on public.documents (asset_id) where asset_id is not null;

create or replace function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
    and (d.quotation_id is null
         or app.can_read_commercial()
         or (d.access_class = 'technical' and app.has_any_role(array['rnd', 'developer'])))
    and (d.activity_id is null
         or app.can_read_commercial()
         or exists (select 1 from public.activities a where a.id = d.activity_id and a.visibility = 'internal'))
    and (d.purchase_request_id is null or app.can_read_commercial())
    and (d.purchase_order_id is null or app.can_read_commercial())
    and (d.invoice_id is null or app.can_read_commercial())
    and (d.payment_id is null or app.can_read_commercial())
    and (d.shipment_id is null or app.can_read_logistics())
    and (d.goods_receipt_id is null or app.can_read_logistics())
$$;

create or replace function app.can_attach_to(p_parent_type text, p_parent_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_parent_type
    when 'vendor' then app.has_role('procurement') and exists (select 1 from public.vendors where id = p_parent_id)
    when 'project' then app.has_role('procurement') or app.is_project_lead_or_member(p_parent_id)
    when 'requirement' then exists (
      select 1 from public.requirements r
      where r.id = p_parent_id and app.is_active_user()
        and (app.has_role('procurement') or r.requested_by = auth.uid())
        and r.status not in ('cancelled', 'rejected'))
    when 'quotation' then app.has_role('procurement') and exists (select 1 from public.quotations where id = p_parent_id)
    when 'activity' then exists (
      select 1 from public.activities a
      where a.id = p_parent_id and a.created_by = auth.uid() and app.is_active_user())
    when 'purchase_request' then app.has_role('procurement') and exists (select 1 from public.purchase_requests where id = p_parent_id)
    when 'purchase_order' then app.has_role('procurement') and exists (select 1 from public.purchase_orders where id = p_parent_id)
    when 'invoice' then app.has_role('procurement') and exists (select 1 from public.invoices where id = p_parent_id)
    when 'payment' then app.has_role('procurement') and exists (select 1 from public.payments where id = p_parent_id)
    when 'shipment' then app.has_any_role(array['procurement', 'shipping', 'warehouse']) and exists (select 1 from public.shipments where id = p_parent_id)
    when 'goods_receipt' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.goods_receipts where id = p_parent_id)
    when 'asset' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.assets where id = p_parent_id)
    else false
  end
$$;

create or replace function public.create_document_upload(
  p_parent_type text, p_parent_id uuid,
  p_document_type text, p_file_name text, p_mime_type text, p_file_size bigint
) returns table (document_id uuid, storage_path text)
language plpgsql security definer set search_path = '' as $$
declare
  v_class text;
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  select dt.default_access_class into v_class from public.document_types dt where dt.code = p_document_type;
  if v_class is null then
    raise exception 'Unknown document type %', p_document_type using errcode = 'foreign_key_violation';
  end if;
  if not app.can_upload_access_class(v_class) then
    raise exception 'You cannot upload % documents', v_class using errcode = 'insufficient_privilege';
  end if;
  if not app.can_attach_to(p_parent_type, p_parent_id) then
    raise exception 'You cannot attach files to this record' using errcode = 'insufficient_privilege';
  end if;
  v_path := v_id::text || '/' || left(regexp_replace(p_file_name, '[^A-Za-z0-9._-]+', '_', 'g'), 120);
  insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id)
  values (v_id, p_document_type, v_class, p_file_name, v_path, p_mime_type, p_file_size,
          case when p_parent_type = 'vendor' then p_parent_id end,
          case when p_parent_type = 'project' then p_parent_id end,
          case when p_parent_type = 'requirement' then p_parent_id end,
          case when p_parent_type = 'quotation' then p_parent_id end,
          case when p_parent_type = 'activity' then p_parent_id end,
          case when p_parent_type = 'purchase_request' then p_parent_id end,
          case when p_parent_type = 'purchase_order' then p_parent_id end,
          case when p_parent_type = 'invoice' then p_parent_id end,
          case when p_parent_type = 'payment' then p_parent_id end,
          case when p_parent_type = 'shipment' then p_parent_id end,
          case when p_parent_type = 'goods_receipt' then p_parent_id end,
          case when p_parent_type = 'asset' then p_parent_id end);
  return query select v_id, v_path;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers, RLS and grants (rows 16–19)
-- ---------------------------------------------------------------------------
create trigger set_updated before update on public.shipments for each row execute function app.set_updated();
create trigger set_updated before update on public.shipment_items for each row execute function app.set_updated();
create trigger set_updated before update on public.goods_receipts for each row execute function app.set_updated();
create trigger set_updated before update on public.stock_reservations for each row execute function app.set_updated();
create trigger set_updated before update on public.assets for each row execute function app.set_updated();

create trigger audit after insert or update or delete on public.shipments for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.shipment_items for each row execute function app.audit_row_change('shipment_id');
create trigger audit after insert or update or delete on public.goods_receipts for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.goods_receipt_items for each row execute function app.audit_row_change('goods_receipt_id');
create trigger audit after insert or update or delete on public.stock_reservations for each row execute function app.audit_row_change();
create trigger audit after insert or update or delete on public.assets for each row execute function app.audit_row_change();

alter table public.shipments enable row level security;
alter table public.shipment_items enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.goods_receipt_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_balances enable row level security;
alter table public.stock_reservations enable row level security;
alter table public.assets enable row level security;

revoke all on public.shipments, public.shipment_items, public.goods_receipts, public.goods_receipt_items, public.stock_movements,
  public.stock_balances, public.stock_reservations, public.assets, public.po_line_progress, public.stock_on_hand
from anon, authenticated;
grant select on public.shipments, public.shipment_items, public.goods_receipts, public.goods_receipt_items, public.stock_movements,
  public.stock_balances, public.stock_reservations, public.assets, public.po_line_progress, public.stock_on_hand
to authenticated;

-- Row 16: shipments. Procurement and Shipping write; the other logistics roles read.
grant insert (id, forwarder_vendor_id, courier_or_forwarder, tracking_number, origin, destination, transport_mode, carrier, flight_or_vessel,
              port_of_loading, port_of_discharge, freight_terms, pieces, gross_weight_kg, chargeable_weight_kg, dimensions, hs_code,
              goods_description, shipper_name, consignee_name, notify_party, client_contract_number, client_contract_date,
              target_ship_date, previous_shipment_id, etd, eta, notes),
      update (forwarder_vendor_id, courier_or_forwarder, tracking_number, origin, destination, transport_mode, carrier, flight_or_vessel,
              port_of_loading, port_of_discharge, freight_terms, pieces, gross_weight_kg, chargeable_weight_kg, dimensions, hs_code,
              goods_description, shipper_name, consignee_name, notify_party, client_contract_number, client_contract_date,
              target_ship_date, previous_shipment_id, etd, eta, delivered_at, status, notes)
on public.shipments to authenticated;
create policy logistics_read on public.shipments for select to authenticated using ((select app.can_read_logistics()));
create policy shipping_insert on public.shipments for insert to authenticated
  with check ((select app.has_any_role(array['procurement', 'shipping'])));
create policy shipping_update on public.shipments for update to authenticated
  using ((select app.has_any_role(array['procurement', 'shipping']))) with check ((select app.has_any_role(array['procurement', 'shipping'])));

grant insert (shipment_id, purchase_order_item_id, quantity_shipped, notes), update (quantity_shipped, notes), delete
on public.shipment_items to authenticated;
create policy logistics_read on public.shipment_items for select to authenticated using ((select app.can_read_logistics()));
create policy shipping_insert on public.shipment_items for insert to authenticated
  with check ((select app.has_any_role(array['procurement', 'shipping'])));
create policy shipping_update on public.shipment_items for update to authenticated
  using ((select app.has_any_role(array['procurement', 'shipping']))) with check ((select app.has_any_role(array['procurement', 'shipping'])));
create policy shipping_delete on public.shipment_items for delete to authenticated
  using ((select app.has_any_role(array['procurement', 'shipping'])));

-- Row 17: receipts, written only through functions.
create policy logistics_read on public.goods_receipts for select to authenticated using ((select app.can_read_logistics()));
create policy logistics_read on public.goods_receipt_items for select to authenticated using ((select app.can_read_logistics()));

-- Row 18: stock, read by every active user, written only through functions.
create policy active_read on public.stock_movements for select to authenticated using ((select app.is_active_user()));
create policy active_read on public.stock_balances for select to authenticated using ((select app.is_active_user()));
create policy active_read on public.stock_reservations for select to authenticated using ((select app.is_active_user()));

-- Row 19: assets. Everyone reads; Warehouse and Procurement edit the descriptive fields (placement via stock actions).
grant update (asset_tag, ownership, status, project_id, assigned_to, condition, notes) on public.assets to authenticated;
create policy active_read on public.assets for select to authenticated using ((select app.is_active_user()));
create policy warehouse_update on public.assets for update to authenticated
  using ((select app.has_any_role(array['warehouse', 'procurement'])))
  with check ((select app.has_any_role(array['warehouse', 'procurement'])));

grant execute on function app.can_read_logistics() to authenticated;
grant execute on function
  public.record_goods_arrival(uuid, uuid, text, timestamptz, uuid, text, jsonb), public.complete_inspection(uuid, jsonb),
  public.void_goods_receipt(uuid, text), public.reserve_stock(uuid, uuid, uuid, numeric, text), public.release_reservation(uuid),
  public.issue_stock(uuid, uuid, uuid, numeric, text, uuid[], text), public.return_stock(uuid, uuid, uuid, numeric, uuid[], text),
  public.transfer_stock(uuid, uuid, uuid, numeric, uuid[], text),
  public.adjust_stock(uuid, uuid, text, numeric, text, text, uuid[], text[]),
  public.record_forwarder_invoice(uuid, uuid, char, text, date, date, numeric, numeric, numeric, numeric, numeric, text)
to authenticated;
revoke execute on function
  app.default_quotation_item_product(), app.guard_shipment(), app.guard_shipment_item(), app.guard_goods_receipt(),
  app.guard_goods_receipt_item(), app.guard_asset(), app.guard_stock_movement(), app.apply_stock_movement(), app.guard_stock_balance(),
  app.lock_balance(uuid, uuid), app.reserved_remaining(uuid, uuid, uuid), app.product_tracking(uuid), app.check_open_project(uuid),
  app.lock_assets(uuid, uuid, uuid[], text[])
from public, anon, authenticated;
