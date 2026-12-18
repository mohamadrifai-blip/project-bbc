-- Milestone 3: RFQs, quotations, technical review, activities, action items.
begin;
select plan(36);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 's-proc@example.test', '{"full_name":"S Procurement"}'),
  ('00000000-0000-0000-0000-0000000000d2', 's-proj@example.test', '{"full_name":"S Project"}'),
  ('00000000-0000-0000-0000-0000000000d3', 's-rnd@example.test',  '{"full_name":"S RnD"}'),
  ('00000000-0000-0000-0000-0000000000d4', 's-dev@example.test',  '{"full_name":"S Developer"}'),
  ('00000000-0000-0000-0000-0000000000d5', 's-wh@example.test',   '{"full_name":"S Warehouse"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000d1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000d2', 'project'),
  ('00000000-0000-0000-0000-0000000000d3', 'rnd'),
  ('00000000-0000-0000-0000-0000000000d4', 'developer'),
  ('00000000-0000-0000-0000-0000000000d5', 'warehouse');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'S category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'spcs', 'S pieces');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000000f1', 'SV1', 'Vendor One', 'principal'),
  ('00000000-0000-0000-0000-0000000000f2', 'SV2', 'Vendor Two', 'distributor');

-- An accepted requirement (R&D only) and a second, still-submitted one.
insert into public.requirements (id, is_internal, title, requested_by, requirement_code, status,
                                 technical_review_policy, procurement_owner_id, submitted_at) values
  ('00000000-0000-0000-0000-00000000a001', true, 'Scanners', '00000000-0000-0000-0000-0000000000d2', 'REQ-T-1', 'in_progress',
   '{rnd}', '00000000-0000-0000-0000-0000000000d1', now()),
  ('00000000-0000-0000-0000-00000000a002', true, 'Waiting', '00000000-0000-0000-0000-0000000000d2', 'REQ-T-2', 'submitted',
   null, null, now());
-- Item content is frozen once in progress, so items are inserted with the trigger off (test setup only).
alter table public.requirement_items disable trigger requirement_items_guard;
insert into public.requirement_items (id, requirement_id, line_no, category_id, description, quantity, unit_id) values
  ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000a001', 1, '00000000-0000-0000-0000-0000000000c1', 'Scanner', 10, '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-00000000a001', 2, '00000000-0000-0000-0000-0000000000c1', 'Cable', 10, '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-00000000b003', '00000000-0000-0000-0000-00000000a002', 1, '00000000-0000-0000-0000-0000000000c1', 'Other', 1, '00000000-0000-0000-0000-0000000000c2');
alter table public.requirement_items enable trigger requirement_items_guard;

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- RFQs ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
set local role authenticated;
insert into public.rfqs (id, requirement_id, vendor_id) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f1');
select ok(public.send_rfq('00000000-0000-0000-0000-00000000c001') ~ '^RFQ-[0-9]{4}-[0-9]{4}$', 'sending an RFQ assigns its number');
select throws_ok($$insert into public.rfqs (requirement_id, vendor_id) values ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-0000000000f1')$$,
  '23514', null, 'no RFQ before the requirement is accepted');

-- Quotations ---------------------------------------------------------------------
select throws_ok($$insert into public.quotations (requirement_id, vendor_id, rfq_id, quotation_date, currency_code)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000c001', current_date, 'USD')$$,
  '23503', null, 'a quotation cannot use another vendor''s RFQ');
insert into public.quotations (id, requirement_id, vendor_id, rfq_id, quotation_date, valid_until, currency_code, shipping_amount, stated_total_amount)
values ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f1',
        '00000000-0000-0000-0000-00000000c001', current_date - 40, current_date - 10, 'USD', 50, 1000);
select is((select status from public.rfqs where id = '00000000-0000-0000-0000-00000000c001'), 'responded',
  'recording the quotation marks the RFQ responded');
insert into public.quotation_items (quotation_id, line_no, requirement_item_id, category_id, description, quantity, unit_id, unit_price, discount_amount) values
  ('00000000-0000-0000-0000-00000000d001', 1, '00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-0000000000c1', 'Scanner X', 10, '00000000-0000-0000-0000-0000000000c2', 99.50, 5),
  ('00000000-0000-0000-0000-00000000d001', 2, null, '00000000-0000-0000-0000-0000000000c1', 'Free carry case', 1, '00000000-0000-0000-0000-0000000000c2', 0, 0);
select throws_ok($$insert into public.quotation_items (quotation_id, line_no, requirement_item_id, category_id, description, quantity, unit_id, unit_price)
  values ('00000000-0000-0000-0000-00000000d001', 3, '00000000-0000-0000-0000-00000000b003', '00000000-0000-0000-0000-0000000000c1', 'Wrong', 1, '00000000-0000-0000-0000-0000000000c2', 1)$$,
  '23514', null, 'a line cannot answer another requirement''s item');
select is((select line_total from public.quotation_items where quotation_id = '00000000-0000-0000-0000-00000000d001' and line_no = 1),
  990.00, 'line total is quantity × price − discount');
select results_eq(
  $$select subtotal, total, total_mismatch, is_expired from public.quotation_totals where quotation_id = '00000000-0000-0000-0000-00000000d001'$$,
  $$values (990.00::numeric(18,2), 1040.00::numeric(18,2), true, true)$$,
  'totals add charges, flag a mismatch with the printed total and flag expiry');

-- Revisions
select lives_ok($$select public.create_quotation_revision('00000000-0000-0000-0000-00000000d001')$$, 'Procurement creates a revision');
select is((select status from public.quotations where id = '00000000-0000-0000-0000-00000000d001'), 'superseded', 'the old revision is superseded');
select results_eq(
  $$select revision_number, status, (select count(*)::int from public.quotation_items qi where qi.quotation_id = q.id)
    from public.quotations q where supersedes_quotation_id = '00000000-0000-0000-0000-00000000d001'$$,
  $$values (2, 'active', 2)$$, 'the new revision is active and has the lines');
select throws_ok($$select public.create_quotation_revision('00000000-0000-0000-0000-00000000d001')$$,
  '23514', null, 'a superseded quotation cannot be revised again');
select throws_ok($$insert into public.quotations (requirement_id, vendor_id, quotation_date, currency_code, supersedes_quotation_id)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f1', current_date, 'USD', '00000000-0000-0000-0000-00000000d001')$$,
  '42501', null, 'the revision link cannot be written directly');
reset role;
select throws_ok($$insert into public.quotations (requirement_id, vendor_id, quotation_date, currency_code, supersedes_quotation_id)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f1', current_date, 'USD', '00000000-0000-0000-0000-00000000d001')$$,
  '23505', null, 'a revision chain cannot branch');
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
set local role authenticated;
select throws_ok($$update public.quotation_items set unit_price = 1 where quotation_id = '00000000-0000-0000-0000-00000000d001' and line_no = 1$$,
  '23514', null, 'lines of a superseded quotation do not change');
reset role;

-- A second vendor's quotation, for the comparison.
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
set local role authenticated;
insert into public.quotations (id, requirement_id, vendor_id, quotation_date, currency_code)
values ('00000000-0000-0000-0000-00000000d002', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f2', current_date, 'IDR');
insert into public.quotation_items (quotation_id, line_no, requirement_item_id, category_id, description, quantity, unit_id, unit_price) values
  ('00000000-0000-0000-0000-00000000d002', 1, '00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-0000000000c1', 'Scanner Y', 10, '00000000-0000-0000-0000-0000000000c2', 1500000);
select throws_ok($$select public.withdraw_quotation('00000000-0000-0000-0000-00000000d002', ' ')$$, '23514', null, 'withdrawing needs a reason');
reset role;

-- Reviewers never receive prices (D-06) ----------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d3');
set local role authenticated;
select is((select count(*) from public.quotations), 0::bigint, 'R&D cannot read quotations');
select is((select count(*) from public.quotation_items), 0::bigint, 'R&D cannot read priced lines');
select is((select count(*) from public.quotation_totals), 0::bigint, 'R&D cannot read totals');
select is((select count(*) from public.quotation_technical_lines where requirement_id = '00000000-0000-0000-0000-00000000a001'), 5::bigint,
  'R&D reads every quotation line through the price-free view');
reset role;
select is(
  (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
   where table_schema = 'public' and table_name = 'quotation_technical_lines'),
  array['quotation_id', 'requirement_id', 'vendor_name', 'revision_number', 'quotation_status', 'line_no',
        'requirement_item_id', 'description', 'specifications', 'quantity', 'unit_code', 'product_name'],
  'the price-free view has exactly the reviewed columns');

select pg_temp.login('00000000-0000-0000-0000-0000000000d5');
set local role authenticated;
select is((select count(*) from public.quotation_technical_lines), 0::bigint, 'Warehouse gets nothing from the price-free view');
select is((select count(*) from public.technical_reviews), 0::bigint, 'Warehouse cannot read technical reviews');
reset role;

-- Technical review ---------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
set local role authenticated;
select throws_ok($$select public.request_technical_review('00000000-0000-0000-0000-00000000a001', 'developer')$$,
  '23514', null, 'a review outside the requirement''s policy is refused');
select lives_ok($$select public.request_technical_review('00000000-0000-0000-0000-00000000a001', 'rnd')$$, 'Procurement requests an R&D review');
select throws_ok($$select public.request_technical_review('00000000-0000-0000-0000-00000000a001', 'rnd')$$,
  '23505', null, 'only one pending review per department');
select throws_ok($$insert into public.technical_reviews (requirement_id, department) values ('00000000-0000-0000-0000-00000000a001', 'rnd')$$,
  '42501', null, 'reviews are written only through functions');
reset role;
select is((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000d3' and type = 'technical_review_requested'),
  1::bigint, 'R&D is notified of the request');

select pg_temp.login('00000000-0000-0000-0000-0000000000d4');
set local role authenticated;
select throws_ok($$select public.decide_technical_review((select id from public.technical_reviews where department = 'rnd'), 'accepted')$$,
  '42501', null, 'a Developer cannot decide an R&D review');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000d3');
set local role authenticated;
select throws_ok($$select public.decide_technical_review((select id from public.technical_reviews where department = 'rnd'), 'rejected')$$,
  '23514', null, 'a rejection needs the required changes');
select lives_ok($$select public.decide_technical_review((select id from public.technical_reviews where department = 'rnd'),
  'accepted_with_changes', 'Fine', null, 'Use the USB-C model')$$, 'R&D decides the review');
reset role;
select throws_ok($$update public.technical_reviews set status = 'accepted' where department = 'rnd'$$,
  '23514', null, 'a decided review is immutable, even for the database owner');
select is((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000d1' and type = 'technical_review_decided'),
  1::bigint, 'the procurement owner is notified of the decision');

-- Activities and action items --------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
set local role authenticated;
insert into public.activities (id, activity_type, title, occurred_at, vendor_id, visibility)
values ('00000000-0000-0000-0000-00000000e001', 'call', 'Price negotiation', now(), '00000000-0000-0000-0000-0000000000f1', 'commercial');
insert into public.action_items (activity_id, title, assigned_to)
values ('00000000-0000-0000-0000-00000000e001', 'Send revised quote', '00000000-0000-0000-0000-0000000000d1');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
set local role authenticated;
select is((select count(*) from public.activities), 0::bigint, 'a commercial activity is hidden from Project users');
select is((select count(*) from public.action_items), 0::bigint, 'so are its action items');
select throws_ok($$insert into public.activities (activity_type, title, occurred_at, visibility) values ('note', 'x', now(), 'commercial')$$,
  '42501', null, 'a Project user cannot create a commercial activity');
insert into public.action_items (title, assigned_to) values ('Check site power', '00000000-0000-0000-0000-0000000000d5');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000d3');
set local role authenticated;
select throws_ok($$select public.set_action_item_status((select id from public.action_items where title = 'Check site power'), 'done')$$,
  '42501', null, 'only the assignee or creator closes an action item');
reset role;

select * from finish();
rollback;
