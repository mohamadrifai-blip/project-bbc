-- Milestone 4: purchase requests and the recorded paper approval (Q-13).
begin;
select plan(44);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'p-proc@example.test',  '{"full_name":"P Procurement"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'p-boss@example.test',  '{"full_name":"P Approver"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'p-both@example.test',  '{"full_name":"P Buyer And Approver"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'p-proj@example.test',  '{"full_name":"P Project"}'),
  ('00000000-0000-0000-0000-0000000000a5', 'p-rnd@example.test',   '{"full_name":"P RnD"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a2', 'approver'),
  ('00000000-0000-0000-0000-0000000000a3', 'procurement'),
  ('00000000-0000-0000-0000-0000000000a3', 'approver'),
  ('00000000-0000-0000-0000-0000000000a4', 'project'),
  ('00000000-0000-0000-0000-0000000000a5', 'rnd');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'P category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000000c2', 'ppcs', 'P pieces');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000000c3', 'P-ID', 'PT P Indonesia', 'ID'),
  ('00000000-0000-0000-0000-0000000000c4', 'P-OLD', 'PT P Old', 'ID');
update public.companies set is_active = false where id = '00000000-0000-0000-0000-0000000000c4';
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000000f1', 'PV1', 'P Vendor', 'principal');

insert into public.requirements (id, is_internal, title, requested_by, requirement_code, status,
                                 technical_review_policy, procurement_owner_id, submitted_at) values
  ('00000000-0000-0000-0000-00000000a001', true, 'Readers', '00000000-0000-0000-0000-0000000000a4', 'REQ-P-1', 'in_progress',
   '{rnd}', '00000000-0000-0000-0000-0000000000a1', now());
alter table public.requirement_items disable trigger requirement_items_guard;
insert into public.requirement_items (id, requirement_id, line_no, category_id, description, quantity, unit_id) values
  ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000a001', 1, '00000000-0000-0000-0000-0000000000c1', 'Reader', 10, '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-00000000a001', 2, '00000000-0000-0000-0000-0000000000c1', 'Cable', 10, '00000000-0000-0000-0000-0000000000c2');
alter table public.requirement_items enable trigger requirement_items_guard;

insert into public.quotations (id, requirement_id, vendor_id, quotation_date, valid_until, currency_code, shipping_amount) values
  ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000f1',
   current_date - 30, current_date - 1, 'USD', 40);
insert into public.quotation_items (id, quotation_id, line_no, requirement_item_id, category_id, description, quantity, unit_id, unit_price, discount_amount) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', 1, '00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-0000000000c1', 'Reader X', 10, '00000000-0000-0000-0000-0000000000c2', 100, 50),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000d001', 2, '00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-0000000000c1', 'Cable', 10, '00000000-0000-0000-0000-0000000000c2', 5, 0);

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Create -------------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select throws_ok($$select public.create_purchase_request('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000c3', '[]')$$,
  '42501', null, 'only Procurement creates purchase requests');
select is((select count(*) from public.purchase_requests), 0::bigint, 'a Project user cannot read purchase requests');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.create_purchase_request('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000c4',
  '[{"quotation_item_id":"00000000-0000-0000-0000-00000000e001","quantity":4}]')$$,
  '23514', null, 'an inactive company cannot be chosen (Q-10)');
create temp table ids as
  select public.create_purchase_request('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000c3',
    '[{"quotation_item_id":"00000000-0000-0000-0000-00000000e001","quantity":4}]') as pr;
grant select on ids to authenticated;
select results_eq(
  $$select currency_code::text, shipping_amount, status, revision from public.purchase_requests where id = (select pr from ids)$$,
  $$values ('USD', 40.00::numeric(18,2), 'draft', 1)$$, 'the draft copies the quotation''s currency and charges');
select results_eq(
  $$select quantity, unit_price, discount_amount, line_total from public.purchase_request_items where purchase_request_id = (select pr from ids)$$,
  $$values (4.000::numeric(14,3), 100.00::numeric(18,2), 20.00::numeric(18,2), 380.00::numeric(18,2))$$,
  'a partial quantity keeps the price and prorates the line discount');
select throws_ok($$update public.purchase_request_items set unit_price = 1 where purchase_request_id = (select pr from ids)$$,
  '42501', null, 'line prices cannot be edited');

-- Submit refusals ------------------------------------------------------------------------
select throws_ok($$select public.submit_purchase_request((select pr from ids))$$, '23514', null, 'justification and rationale are required');
update public.purchase_requests set justification = 'Project need', selection_rationale = 'Only technically accepted vendor'
  where id = (select pr from ids);
select throws_ok($$select public.submit_purchase_request((select pr from ids))$$, '23514', 'Technical review by R&D has not accepted this quotation',
  'the technical review gate is enforced (D-05)');
reset role;
insert into public.technical_reviews (requirement_id, department, status, reviewer_id, decided_at, required_changes) values
  ('00000000-0000-0000-0000-00000000a001', 'rnd', 'rejected', '00000000-0000-0000-0000-0000000000a5', now() - interval '2 hours', 'Wrong model');
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.submit_purchase_request((select pr from ids))$$, '23514', null, 'a rejected review does not pass the gate');
reset role;
insert into public.technical_reviews (requirement_id, quotation_id, department, status, reviewer_id, decided_at, required_changes) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000d001', 'rnd', 'accepted_with_changes',
   '00000000-0000-0000-0000-0000000000a5', now(), 'Add a spare cable');
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.submit_purchase_request((select pr from ids))$$, '23514', 'The quotation has expired; acknowledge it to submit (D-38)',
  'an expired quotation needs an acknowledgement');
update public.purchase_requests set expired_quote_acknowledged = true where id = (select pr from ids);

-- Submit ---------------------------------------------------------------------------------
select ok(public.submit_purchase_request((select pr from ids)) ~ '^PR-[0-9]{4}-[0-9]{4}$', 'submitting assigns a PR number');
select results_eq(
  $$select decision, snapshot_total, (snapshot ->> 'expired_quote_acknowledged')::boolean, jsonb_array_length(snapshot -> 'lines')
    from public.approvals where purchase_request_id = (select pr from ids)$$,
  $$values ('pending', 420.00::numeric(18,2), true, 1)$$, 'a pending approval holds the snapshot, total and flags');
update public.purchase_requests set justification = 'changed' where id = (select pr from ids);
select is((select justification from public.purchase_requests where id = (select pr from ids)), 'Project need',
  'a submitted purchase request cannot be edited');
select throws_ok($$select public.set_purchase_request_line((select pr from ids), '00000000-0000-0000-0000-00000000e002', 3)$$,
  '23514', null, 'lines cannot be added after submitting');
select throws_ok($$update public.quotation_items set unit_price = 1 where id = '00000000-0000-0000-0000-00000000e001'$$,
  '23514', null, 'the quotation''s lines lock once a submitted PR uses it');
reset role;
select throws_ok($$update public.approvals set snapshot_total = 1 where purchase_request_id = (select pr from ids)$$,
  '23514', null, 'the snapshot cannot change, even for the database owner');
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;

-- Recall (then submit again) -------------------------------------------------------------
select lives_ok($$select public.recall_purchase_request((select pr from ids))$$, 'Procurement recalls a submitted PR');
select results_eq($$select status, revision from public.purchase_requests where id = (select pr from ids)$$, $$values ('draft', 2)$$,
  'it is a draft again, as the next revision');
select results_eq($$select decision from public.approvals where purchase_request_id = (select pr from ids)$$, $$values ('withdrawn')$$,
  'its approval is withdrawn');
select lives_ok($$select public.set_purchase_request_line((select pr from ids), '00000000-0000-0000-0000-00000000e002', 2)$$,
  'a draft can take another line');
select lives_ok($$select public.submit_purchase_request((select pr from ids))$$, 'the recalled PR can be submitted again');
select results_eq($$select pr_revision, decision from public.approvals where purchase_request_id = (select pr from ids) order by pr_revision$$,
  $$values (1, 'withdrawn'), (2, 'pending')$$, 'each submission keeps its own approval record');
reset role;

-- Decisions are tested on a second PR, created by a user who also holds the Approver role.
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
create temp table ids2 as
  select public.create_purchase_request('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000c3',
    '[{"quotation_item_id":"00000000-0000-0000-0000-00000000e001","quantity":10},{"quotation_item_id":"00000000-0000-0000-0000-00000000e002","quantity":10}]') as pr;
grant select on ids2 to authenticated;
update public.purchase_requests set justification = 'J', selection_rationale = 'R', expired_quote_acknowledged = true where id = (select pr from ids2);
select public.submit_purchase_request((select pr from ids2));

-- Decisions: refusals --------------------------------------------------------------------
select throws_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a3', current_date, 'No')$$,
  '23514', null, 'no self-approval: the submitter cannot be the approver (BR-18)');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a1', current_date, 'No')$$,
  '23514', null, 'the approver must hold the Approver role');
select throws_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, '  ')$$,
  '23514', null, 'a rejection requires a comment');
select throws_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date + 1, 'x')$$,
  '23514', null, 'the signing date cannot be in the future');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select throws_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, 'No')$$,
  '42501', null, 'the approver only reads; Procurement records the decision (Q-13)');
reset role;

-- Reject -> revise -> approve ------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select lives_ok($$select public.record_rejection((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, 'Too expensive')$$,
  'Procurement records management''s rejection');
select results_eq($$select status from public.purchase_requests where id = (select pr from ids2)$$, $$values ('rejected')$$, 'the PR is rejected');
select throws_ok($$select public.record_signed_po((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, 'PO-X', current_date, null)$$,
  '23514', null, 'a rejected PR cannot become a PO');
select lives_ok($$select public.revise_purchase_request((select pr from ids2))$$, 'a rejected PR is revised');
select results_eq($$select status, revision from public.purchase_requests where id = (select pr from ids2)$$, $$values ('draft', 2)$$,
  'revising makes revision 2 a draft');
select lives_ok($$select public.set_purchase_request_line((select pr from ids2), '00000000-0000-0000-0000-00000000e002', 5)$$,
  'the new revision can change');
select lives_ok($$select public.submit_purchase_request((select pr from ids2))$$, 'revision 2 is submitted');
reset role;

-- The scanned signed PO.
insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size, status, purchase_request_id)
select '00000000-0000-0000-0000-00000000f0d1', 'po_signed', 'commercial', 'po.pdf', 'f0d1/po.pdf', 'application/pdf', 10, 'active', pr from ids2;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.record_signed_po((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, 'PO-001', current_date,
  '00000000-0000-0000-0000-00000000f0f0')$$, '23514', null, 'a PO needs the scanned signed PO');
select lives_ok($$select public.record_signed_po((select pr from ids2), '00000000-0000-0000-0000-0000000000a2', current_date, 'PO-001', current_date,
  '00000000-0000-0000-0000-00000000f0d1')$$, 'Procurement records the signed PO');
select results_eq(
  $$select a.pr_revision, a.decision, a.decided_by, a.recorded_by from public.approvals a
    where a.purchase_request_id = (select pr from ids2) order by a.pr_revision$$,
  $$values (1, 'rejected', '00000000-0000-0000-0000-0000000000a2'::uuid, '00000000-0000-0000-0000-0000000000a1'::uuid),
           (2, 'approved', '00000000-0000-0000-0000-0000000000a2'::uuid, '00000000-0000-0000-0000-0000000000a1'::uuid)$$,
  'each revision keeps its own approval, with approver and recorder');
select results_eq(
  $$select po.status, po.currency_code::text, po.shipping_amount, count(i.*)::int, sum(i.line_total)
    from public.purchase_orders po join public.purchase_order_items i on i.purchase_order_id = po.id
    where po.purchase_request_id = (select pr from ids2) group by po.id$$,
  $$values ('issued', 'USD', 40.00::numeric(18,2), 2, 975.00::numeric(18,2))$$,
  'the issued PO copies the approved lines and charges exactly (D-09)');
select is((select purchase_order_id is not null from public.documents where id = '00000000-0000-0000-0000-00000000f0d1'), true,
  'the signed scan is filed on the PO');
-- Concurrency: once approved, a recall is refused (both lock the PR row first).
select throws_ok($$select public.recall_purchase_request((select pr from ids2))$$, '23514', null, 'an approved PR cannot be recalled');
select throws_ok($$select public.revise_purchase_request((select pr from ids2))$$, '23514', null, 'an approved PR with a PO cannot be revised');
reset role;
select throws_ok($$update public.purchase_order_items set quantity_ordered = 1$$, '23514', null, 'PO lines are immutable');

-- BR-70 and the audit trail ---------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.cancel_requirement('00000000-0000-0000-0000-00000000a001', 'Not needed')$$,
  '23514', null, 'a requirement with an open PR or PO cannot be cancelled (BR-70)');
reset role;
select ok((select count(*) from public.audit_logs where table_name = 'approvals' and actor_user_id = '00000000-0000-0000-0000-0000000000a1') >= 4,
  'approval actions are audited with the recording user');

select * from finish();
rollback;
