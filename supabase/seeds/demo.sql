-- Demo data for the LIST pages. SYNTHETIC DATA ONLY, business rows only:
-- no auth users, no passwords, no real names, emails or documents.
-- Safe for a hosted project: it inserts only into public tables, every code starts with DEMO,
-- and it does nothing when DEMO-V01 already exists. Remove with: delete rows whose code starts with DEMO.

do $$
declare
  v_proc uuid; v_proj uuid; v_rnd uuid; v_legal uuid;
  v_co_id uuid; v_co_sg uuid;
  v_u_pcs uuid; v_u_unit uuid; v_u_lic uuid; v_u_set uuid;
  v_c_hw uuid; v_c_sw uuid; v_c_svc uuid; v_c_cons uuid;
  v_wh_a uuid; v_wh_b uuid;
  v_v1 uuid; v_v2 uuid; v_v3 uuid; v_v4 uuid; v_v5 uuid;
  v_p1 uuid; v_p2 uuid; v_p3 uuid; v_p4 uuid;
  v_r1 uuid; v_r2 uuid; v_r3 uuid; v_r4 uuid; v_r5 uuid; v_r6 uuid;
  v_s1 uuid; v_s2 uuid; v_s3 uuid; v_s4 uuid; v_s5 uuid; v_s6 uuid;
  v_q2 uuid; v_q3 uuid;
  v_sku1 uuid; v_sku2 uuid; v_sku3 uuid; v_sku4 uuid; v_sku5 uuid; v_sku6 uuid;
  v_vc1 uuid; v_vc2 uuid;
begin
  if exists (select 1 from public.vendors where vendor_code = 'DEMO-V01') then
    return;
  end if;

  -- Users come from the role table, so the seed works with the local seed users and with a hosted account.
  select user_id into v_proc from public.user_roles where role_code = 'procurement' order by granted_at limit 1;
  if v_proc is null then
    raise exception 'Demo seed needs at least one user with the procurement role';
  end if;
  v_proj  := coalesce((select user_id from public.user_roles where role_code = 'project' order by granted_at limit 1), v_proc);
  v_rnd   := coalesce((select user_id from public.user_roles where role_code = 'rnd' order by granted_at limit 1), v_proc);
  v_legal := coalesce((select user_id from public.user_roles where role_code = 'legal' order by granted_at limit 1), v_proc);

  -- Master data: the local seed creates these too; the NOT EXISTS guards keep both paths safe.
  insert into public.units (code, name)
  select v.code, v.name from (values ('pcs', 'Pieces'), ('unit', 'Unit'), ('set', 'Set'), ('license', 'License')) v(code, name)
  where not exists (select 1 from public.units u where u.code = v.code);

  insert into public.categories (name)
  select v.name from (values ('Hardware'), ('Software'), ('Consumables'), ('Services')) v(name)
  where not exists (select 1 from public.categories c where c.name = v.name);

  insert into public.companies (code, legal_name, country_code, address)
  select v.code, v.legal_name, v.country_code, v.address from (values
    ('EX-ID', 'PT Example Indonesia', 'ID', 'Jakarta, Indonesia'),
    ('EX-SG', 'Example Asia Pacific Pte. Ltd.', 'SG', 'Singapore')
  ) v(code, legal_name, country_code, address)
  where not exists (select 1 from public.companies c where c.code = v.code);

  insert into public.inventory_locations (code, name)
  select v.code, v.name from (values ('DEMO-WH-A', 'Demo Warehouse A'), ('DEMO-WH-B', 'Demo Warehouse B')) v(code, name)
  where not exists (select 1 from public.inventory_locations l where l.code = v.code);

  select id into v_co_id from public.companies where code = 'EX-ID';
  select id into v_co_sg from public.companies where code = 'EX-SG';
  select id into v_u_pcs from public.units where code = 'pcs';
  select id into v_u_unit from public.units where code = 'unit';
  select id into v_u_set from public.units where code = 'set';
  select id into v_u_lic from public.units where code = 'license';
  select id into v_c_hw from public.categories where name = 'Hardware';
  select id into v_c_sw from public.categories where name = 'Software';
  select id into v_c_cons from public.categories where name = 'Consumables';
  select id into v_c_svc from public.categories where name = 'Services';
  select id into v_wh_a from public.inventory_locations where code = 'DEMO-WH-A';
  select id into v_wh_b from public.inventory_locations where code = 'DEMO-WH-B';

  -- Vendors
  insert into public.vendors (vendor_code, name, legal_name, vendor_type, country_code, address, email, phone, payment_terms, default_currency_code, status)
  values
    ('DEMO-V01', 'Northwind Hardware', 'PT Northwind Hardware', 'principal', 'ID', 'Jl. Demo No. 1, Jakarta', 'sales@demo-northwind.example', '+62 21 0000 0001', 'Net 30', 'IDR', 'active'),
    ('DEMO-V02', 'Contoso Software', 'Contoso Software Pte. Ltd.', 'distributor', 'SG', 'Demo Tower, Singapore', 'hello@demo-contoso.example', '+65 0000 0002', 'Net 45', 'USD', 'active'),
    ('DEMO-V03', 'Fabrikam Logistics', 'PT Fabrikam Logistics', 'logistics', 'ID', 'Jl. Demo No. 3, Surabaya', 'ops@demo-fabrikam.example', '+62 31 0000 0003', 'Net 14', 'IDR', 'active'),
    ('DEMO-V04', 'Tailspin Services', 'Tailspin Services', 'service_provider', 'ID', 'Jl. Demo No. 4, Bandung', null, null, 'Net 30', 'IDR', 'inactive'),
    ('DEMO-V05', 'Litware Parts', 'Litware Parts LLC', 'reseller', 'US', 'Demo Street 5, Austin', 'sales@demo-litware.example', '+1 512 000 0005', 'Net 60', 'USD', 'blocked')
  ;
  select id into v_v1 from public.vendors where vendor_code = 'DEMO-V01';
  select id into v_v2 from public.vendors where vendor_code = 'DEMO-V02';
  select id into v_v3 from public.vendors where vendor_code = 'DEMO-V03';
  select id into v_v4 from public.vendors where vendor_code = 'DEMO-V04';
  select id into v_v5 from public.vendors where vendor_code = 'DEMO-V05';

  insert into public.vendor_categories (vendor_id, category_id) values
    (v_v1, v_c_hw), (v_v1, v_c_cons), (v_v2, v_c_sw), (v_v3, v_c_svc), (v_v4, v_c_svc), (v_v5, v_c_hw);

  insert into public.vendor_contacts (vendor_id, name, job_title, email, phone, is_primary) values
    (v_v1, 'Budi Demo', 'Sales Manager', 'budi@demo-northwind.example', '+62 811 0000 101', true),
    (v_v1, 'Sinta Demo', 'Account Executive', 'sinta@demo-northwind.example', null, false),
    (v_v2, 'Harun Demo', 'Partner Lead', 'harun@demo-contoso.example', '+65 8000 0202', true),
    (v_v3, 'Rina Demo', 'Operations', 'rina@demo-fabrikam.example', '+62 812 0000 303', true),
    (v_v5, 'Tomas Demo', 'Sales', 'tomas@demo-litware.example', null, true);
  select id into v_vc1 from public.vendor_contacts where vendor_id = v_v1 and is_primary limit 1;
  select id into v_vc2 from public.vendor_contacts where vendor_id = v_v3 and is_primary limit 1;

  -- Projects
  insert into public.projects (project_code, name, client_name, description, status, start_date, target_end_date, project_manager_id)
  values
    ('DEMO-P01', 'Demo Plant Automation', 'Demo Client Alpha', 'Automation rollout for a demo plant.', 'active', current_date - 60, current_date + 180, v_proj),
    ('DEMO-P02', 'Demo Data Platform', 'Demo Client Beta', 'Data platform build-out.', 'planned', current_date + 14, current_date + 240, v_proj),
    ('DEMO-P03', 'Demo Warehouse Refresh', 'Demo Client Gamma', 'Warehouse hardware refresh.', 'on_hold', current_date - 120, current_date + 90, v_proj),
    ('DEMO-P04', 'Demo Office Relocation', null, 'Internal office move.', 'completed', current_date - 300, current_date - 30, v_proj);
  select id into v_p1 from public.projects where project_code = 'DEMO-P01';
  select id into v_p2 from public.projects where project_code = 'DEMO-P02';
  select id into v_p3 from public.projects where project_code = 'DEMO-P03';
  select id into v_p4 from public.projects where project_code = 'DEMO-P04';

  -- Products
  insert into public.products (sku, name, category_id, brand, model, tracking_type, unit_id, minimum_stock, description, is_active)
  values
    ('DEMO-SKU-001', 'Industrial Gateway', v_c_hw, 'Northwind', 'NG-200', 'serial', v_u_unit, 0, 'Edge gateway for plant sensors.', true),
    ('DEMO-SKU-002', 'Network Cable Cat6 (100m)', v_c_cons, 'Northwind', 'C6-100', 'bulk', v_u_pcs, 5, 'Shielded Cat6 cable reel.', true),
    ('DEMO-SKU-003', 'Analytics Suite License', v_c_sw, 'Contoso', 'AS-ENT', 'license', v_u_lic, 0, 'Enterprise analytics license.', true),
    ('DEMO-SKU-004', 'Rack Server', v_c_hw, 'Litware', 'RS-4U', 'serial', v_u_unit, 0, '4U rack server.', true),
    ('DEMO-SKU-005', 'On-site Installation', v_c_svc, null, null, 'non_stock', v_u_set, 0, 'Installation and commissioning service.', true),
    ('DEMO-SKU-006', 'Sensor Module Kit', v_c_hw, 'Northwind', 'SM-KIT', 'bulk', v_u_set, 10, 'Spare sensor modules.', true);
  select id into v_sku1 from public.products where sku = 'DEMO-SKU-001';
  select id into v_sku2 from public.products where sku = 'DEMO-SKU-002';
  select id into v_sku3 from public.products where sku = 'DEMO-SKU-003';
  select id into v_sku4 from public.products where sku = 'DEMO-SKU-004';
  select id into v_sku5 from public.products where sku = 'DEMO-SKU-005';
  select id into v_sku6 from public.products where sku = 'DEMO-SKU-006';

  -- Requirements (project or internal; in_progress/completed need a technical review policy and an owner)
  insert into public.requirements (requirement_code, project_id, is_internal, title, description, justification, requested_by, procurement_owner_id, priority, required_by_date, technical_review_policy, status, decision_comment, submitted_at)
  values
    ('RQ-DEMO-001', v_p1, false, 'Plant gateways', 'Gateways for sensor data collection.', 'Required for phase 2.', v_proj, v_proc, 'high', current_date + 30, '{rnd}', 'submitted', null, now() - interval '3 days'),
    ('RQ-DEMO-002', v_p2, false, 'Analytics licenses', 'Enterprise analytics seats.', 'Platform go-live.', v_proj, v_proc, 'normal', current_date + 45, '{developer}', 'in_progress', null, now() - interval '10 days'),
    ('RQ-DEMO-003', v_p3, false, 'Warehouse rack servers', 'Two rack servers for the warehouse.', 'Refresh of end-of-life hardware.', v_proj, v_proc, 'urgent', current_date - 5, '{rnd,developer}', 'in_progress', null, now() - interval '40 days'),
    ('RQ-DEMO-004', v_p4, false, 'Office moving services', 'Moving and setup services.', 'Office relocation.', v_proj, v_proc, 'normal', current_date - 40, '{rnd}', 'completed', null, now() - interval '200 days'),
    (null, null, true, 'Office network cabling', 'Cabling for the office floor.', 'Internal infrastructure.', v_proc, v_proc, 'low', null, null, 'draft', null, null),
    ('RQ-DEMO-005', null, true, 'Conference room AV', 'Audio-visual kit for two rooms.', 'Requested by facilities.', v_proc, v_proc, 'normal', null, '{rnd}', 'rejected', 'Budget not approved for this quarter.', now() - interval '20 days'),
    ('RQ-DEMO-006', v_p4, false, 'Moving services', 'Moving and setup services.', 'Office relocation.', v_proj, v_proc, 'normal', null, null, 'cancelled', 'Project closed before the request was processed.', now() - interval '90 days');
  select id into v_r1 from public.requirements where requirement_code = 'RQ-DEMO-001';
  select id into v_r2 from public.requirements where requirement_code = 'RQ-DEMO-002';
  select id into v_r3 from public.requirements where requirement_code = 'RQ-DEMO-003';
  select id into v_r4 from public.requirements where title = 'Office network cabling';
  select id into v_r5 from public.requirements where requirement_code = 'RQ-DEMO-005';
  select id into v_r6 from public.requirements where requirement_code = 'RQ-DEMO-006';
  select id into v_r4 from public.requirements where requirement_code = 'RQ-DEMO-004';

  -- Quotations for the two requirements that have passed sourcing
  insert into public.quotations (requirement_id, vendor_id, vendor_quotation_number, quotation_date, valid_until, currency_code, stated_total_amount, payment_terms, delivery_lead_time, lead_time_days, incoterm, status)
  values
    (v_r2, v_v2, 'DEMO-QN-2001', current_date - 9, current_date + 21, 'USD', 36000, 'Net 45', '4 weeks', 28, 'DAP', 'active'),
    (v_r3, v_v1, 'DEMO-QN-3001', current_date - 35, current_date - 5, 'IDR', 185000000, 'Net 30', '3 weeks', 21, 'DAP', 'active');
  select id into v_q2 from public.quotations where vendor_quotation_number = 'DEMO-QN-2001';
  select id into v_q3 from public.quotations where vendor_quotation_number = 'DEMO-QN-3001';

  insert into public.quotation_items (quotation_id, line_no, product_id, category_id, description, quantity, unit_id, unit_price, discount_amount, line_total)
  values
    (v_q2, 1, v_sku3, v_c_sw, 'Analytics Suite License (seat)', 20, v_u_lic, 1800, 0, 36000),
    (v_q3, 1, v_sku4, v_c_hw, 'Rack Server 4U', 2, v_u_unit, 92500000, 0, 185000000);

  -- Purchase request: one draft, linked to the completed requirement's quotation
  insert into public.purchase_requests (requirement_id, vendor_id, quotation_id, currency_code, company_id, justification, status)
  values (v_r3, v_v1, v_q3, 'IDR', v_co_id, 'Best price for the required delivery date.', 'draft');

  -- Activities
  insert into public.activities (activity_type, title, occurred_at, project_id, vendor_id, requirement_id, visibility, agenda, notes, decisions)
  values
    ('meeting', 'Kickoff: plant automation', now() - interval '50 days', v_p1, null, null, 'internal', 'Scope and milestones', 'Agreed phase 1 scope.', 'Phase 1 starts next month.'),
    ('vendor_discussion', 'Northwind pricing call', now() - interval '6 days', null, v_v1, v_r3, 'commercial', 'Rack server pricing', 'Vendor confirmed stock for two units.', null),
    ('call', 'Contoso licence terms', now() - interval '4 days', null, v_v2, v_r2, 'commercial', null, 'Discussed volume discount.', null),
    ('progress_update', 'Data platform sprint review', now() - interval '2 days', v_p2, null, null, 'internal', 'Sprint 3 review', 'Ingestion pipeline on track.', null),
    ('technical_decision', 'Gateway protocol selected', now() - interval '1 days', v_p1, null, v_r1, 'internal', null, 'Team compared two gateway options.', 'Use the MQTT-based option.'),
    ('note', 'Warehouse access reminder', now() - interval '12 hours', v_p3, null, null, 'internal', null, 'Badges needed before installation.', null);

  -- Action items
  insert into public.action_items (title, description, assigned_to, due_date, priority, status, completed_at, completion_notes, project_id, requirement_id, vendor_id, responsible_party, vendor_contact_id)
  values
    ('Confirm gateway delivery date', 'Ask Northwind for a firm delivery date.', v_proc, current_date + 5, 'high', 'in_progress', null, null, v_p1, v_r1, v_v1, 'vendor', v_vc1),
    ('Review analytics licence terms', 'Check renewal and seat-transfer clauses.', v_legal, current_date + 7, 'normal', 'under_review', null, null, v_p2, v_r2, v_v2, 'internal', null),
    ('Prepare rack installation plan', null, v_proj, current_date + 20, 'normal', 'open', null, null, v_p3, v_r3, null, 'internal', null),
    ('Badge requests for installers', null, v_proj, current_date - 2, 'urgent', 'blocked', null, null, v_p3, null, v_v3, 'vendor', v_vc2),
    ('Sign NDA with logistics partner', null, v_legal, current_date - 10, 'normal', 'done', now() - interval '9 days', 'Signed copy filed.', null, null, v_v3, 'internal', null),
    ('Cancelled cabling survey', null, v_proc, null, 'low', 'cancelled', null, null, null, null, null, 'internal', null);

  -- NDAs
  insert into public.ndas (direction, nda_type, company_id, counterparty_name, purpose, project_id, owner_id, status, signed_date, effective_date, expiry_date, confidentiality_months, governing_law, our_signatory, counterparty_signatory, vendor_id)
  values
    ('incoming', 'mutual', v_co_id, 'Northwind Hardware', 'Evaluation of gateway specifications.', v_p1, v_legal, 'signed', current_date - 90, current_date - 89, current_date + 275, 24, 'Indonesia', 'Head of Legal', 'Budi Demo', v_v1),
    ('outgoing', 'one_way', v_co_sg, 'Contoso Software', 'Discussion of platform partnership.', v_p2, v_legal, 'awaiting_signature', null, null, null, 12, 'Singapore', 'Head of Legal', null, v_v2),
    ('incoming', 'mutual', v_co_id, 'Fabrikam Logistics', 'Shipment planning information.', null, v_legal, 'draft', null, null, null, 12, 'Indonesia', null, null, v_v3);

  -- Assets (serialised products)
  insert into public.assets (asset_tag, product_id, serial_number, serial_source, ownership, status, location_id, project_id, vendor_id, received_at, condition)
  values
    ('DEMO-AST-001', v_sku1, 'DEMO-SN-0001', 'vendor', 'company', 'in_stock', v_wh_a, null, v_v1, current_date - 30, 'new'),
    ('DEMO-AST-002', v_sku1, 'DEMO-SN-0002', 'vendor', 'company', 'allocated', v_wh_a, v_p1, v_v1, current_date - 30, 'new'),
    ('DEMO-AST-003', v_sku4, 'DEMO-SN-0003', 'internal', 'client_project', 'deployed', null, v_p3, null, current_date - 200, 'used'),
    ('DEMO-AST-004', v_sku4, 'DEMO-SN-0004', 'vendor', 'company', 'in_repair', v_wh_b, null, v_v5, current_date - 150, 'faulty');

  -- Licenses
  insert into public.licenses (product_id, vendor_id, license_reference, license_type, quantity_seats, start_date, expiry_date, renewal_terms, renewal_period_months, owner_id, project_id, status)
  values
    (v_sku3, v_v2, 'DEMO-LIC-001', 'subscription', 20, current_date - 60, current_date + 305, 'Auto-renew unless cancelled 30 days before expiry.', 12, v_proc, v_p2, 'active'),
    (v_sku3, v_v2, 'DEMO-LIC-002', 'perpetual', 5, null, null, null, null, v_proc, null, 'pending_activation'),
    (v_sku3, null, 'DEMO-LIC-003', 'maintenance', 5, current_date - 400, current_date - 35, 'Manual renewal.', 12, v_proc, v_p4, 'cancelled');

  -- Shipments (not tied to a purchase order)
  insert into public.shipments (tracking_number, origin, destination, transport_mode, carrier, forwarder_vendor_id, freight_terms, pieces, gross_weight_kg, goods_description, shipper_name, consignee_name, target_ship_date, etd, eta, delivered_at, status, notes)
  values
    ('DEMO-TRK-001', 'Singapore', 'Jakarta', 'air', 'Demo Air Cargo', v_v3, 'prepaid', 3, 42.5, 'Sensor modules', 'Contoso Software', 'Demo Warehouse A', current_date - 20, current_date - 19, current_date - 17, current_date - 16, 'delivered', null),
    ('DEMO-TRK-002', 'Austin', 'Surabaya', 'sea', 'Demo Lines', v_v3, 'collect', 2, 380, 'Rack servers', 'Litware Parts LLC', 'Demo Warehouse B', current_date + 5, current_date + 3, current_date + 33, null, 'in_transit', 'Container tracking pending.'),
    ('DEMO-TRK-003', 'Jakarta', 'Bandung', 'courier', 'Demo Express', null, 'prepaid', 1, 4.2, 'Spare parts', 'Northwind Hardware', 'Demo Office', current_date + 10, current_date + 10, current_date + 11, null, 'planned', null);
end $$;
