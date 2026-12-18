-- D-05 revised: any set of reviewing departments (R&D, Developer, Project), or no review with Procurement's reason.
begin;
select plan(23);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000007a1', 'r-proc@example.test', '{"full_name":"R Procurement"}'),
  ('00000000-0000-0000-0000-0000000007a2', 'r-req@example.test',  '{"full_name":"R Requester"}'),
  ('00000000-0000-0000-0000-0000000007a3', 'r-proj@example.test', '{"full_name":"R Project"}'),
  ('00000000-0000-0000-0000-0000000007a4', 'r-rnd@example.test',  '{"full_name":"R RnD"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000007a1', 'procurement'),
  ('00000000-0000-0000-0000-0000000007a3', 'project'),
  ('00000000-0000-0000-0000-0000000007a4', 'rnd');

insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000007c1', 'R category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000007c2', 'rpcs', 'R pieces');
insert into public.companies (id, code, legal_name, country_code) values
  ('00000000-0000-0000-0000-0000000007c3', 'R-ID', 'PT R Indonesia', 'ID');
insert into public.vendors (id, vendor_code, name, vendor_type) values
  ('00000000-0000-0000-0000-0000000007f1', 'RV1', 'R Vendor', 'principal');

-- Three submitted requirements: one per way of accepting.
insert into public.requirements (id, is_internal, title, requested_by, requirement_code, status, submitted_at) values
  ('00000000-0000-0000-0000-00000007a001', true, 'Reviewed', '00000000-0000-0000-0000-0000000007a2', 'REQ-R-1', 'submitted', now()),
  ('00000000-0000-0000-0000-00000007a002', true, 'Not reviewed', '00000000-0000-0000-0000-0000000007a2', 'REQ-R-2', 'submitted', now()),
  ('00000000-0000-0000-0000-00000007a003', true, 'Spare', '00000000-0000-0000-0000-0000000007a2', 'REQ-R-3', 'submitted', now());
insert into public.requirement_items (id, requirement_id, line_no, category_id, description, quantity, unit_id) values
  ('00000000-0000-0000-0000-00000007b001', '00000000-0000-0000-0000-00000007a001', 1, '00000000-0000-0000-0000-0000000007c1', 'Gateway', 2, '00000000-0000-0000-0000-0000000007c2'),
  ('00000000-0000-0000-0000-00000007b002', '00000000-0000-0000-0000-00000007a002', 1, '00000000-0000-0000-0000-0000000007c1', 'Cable', 5, '00000000-0000-0000-0000-0000000007c2');

create function pg_temp.login(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Accepting ----------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
set local role authenticated;
select throws_ok($$select public.accept_requirement('00000000-0000-0000-0000-00000007a003', '{}')$$,
  '23514', 'Choose who reviews the quotations technically, or give the reason no review is needed',
  'no reviewers and no reason is refused');
select throws_ok($$select public.accept_requirement('00000000-0000-0000-0000-00000007a003', '{}', null, '   ')$$,
  '23514', null, 'a blank reason is no reason');
select throws_ok($$select public.accept_requirement('00000000-0000-0000-0000-00000007a003', '{rnd,qa}')$$,
  '23514', 'Reviewers can be R&D, Developer or Project', 'an unknown department is refused');
select lives_ok($$select public.accept_requirement('00000000-0000-0000-0000-00000007a001', '{rnd,project,rnd}')$$,
  'Procurement picks R&D and Project');
select lives_ok($$select public.accept_requirement('00000000-0000-0000-0000-00000007a002', '{}', null, ' Off-the-shelf cable ')$$,
  'Procurement decides no review is needed, with a reason');
reset role;

select results_eq(
  $$select technical_review_policy, no_review_reason from public.requirements
    where id in ('00000000-0000-0000-0000-00000007a001', '00000000-0000-0000-0000-00000007a002') order by requirement_code$$,
  $$values ('{project,rnd}'::text[], null::text), ('{}'::text[], 'Off-the-shelf cable')$$,
  'departments are stored once and sorted; the reason is kept only for no review');
select throws_ok($$update public.requirements set no_review_reason = null where id = '00000000-0000-0000-0000-00000007a002'$$,
  '23514', null, 'no review always carries a reason');
select throws_ok($$update public.requirements set no_review_reason = 'x' where id = '00000000-0000-0000-0000-00000007a001'$$,
  '23514', null, 'a reviewed requirement has no no-review reason');
select throws_ok($$update public.requirements set technical_review_policy = '{qa}' where id = '00000000-0000-0000-0000-00000007a001'$$,
  '23514', null, 'only known departments are stored');

-- Quotations, for the reviews and the purchase requests.
insert into public.quotations (id, requirement_id, vendor_id, quotation_date, valid_until, currency_code) values
  ('00000000-0000-0000-0000-00000007d001', '00000000-0000-0000-0000-00000007a001', '00000000-0000-0000-0000-0000000007f1', current_date, current_date + 30, 'USD'),
  ('00000000-0000-0000-0000-00000007d002', '00000000-0000-0000-0000-00000007a002', '00000000-0000-0000-0000-0000000007f1', current_date, current_date + 30, 'USD');
insert into public.quotation_items (id, quotation_id, line_no, requirement_item_id, category_id, description, quantity, unit_id, unit_price) values
  ('00000000-0000-0000-0000-00000007e001', '00000000-0000-0000-0000-00000007d001', 1, '00000000-0000-0000-0000-00000007b001', '00000000-0000-0000-0000-0000000007c1', 'Gateway G2', 2, '00000000-0000-0000-0000-0000000007c2', 300),
  ('00000000-0000-0000-0000-00000007e002', '00000000-0000-0000-0000-00000007d002', 1, '00000000-0000-0000-0000-00000007b002', '00000000-0000-0000-0000-0000000007c1', 'Cable 5m', 5, '00000000-0000-0000-0000-0000000007c2', 4);
insert into public.documents (id, document_type, access_class, file_name, storage_path, mime_type, file_size, status, quotation_id) values
  ('00000000-0000-0000-0000-00000007f0d1', 'datasheet', 'technical', 'g2.pdf', 'r/g2.pdf', 'application/pdf', 10, 'active',
   '00000000-0000-0000-0000-00000007d001');

-- Requesting and deciding ----------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
set local role authenticated;
select throws_ok($$select public.request_technical_review('00000000-0000-0000-0000-00000007a002', 'rnd')$$,
  '23514', 'Procurement decided this requirement needs no technical review', 'no review means none can be requested');
select throws_ok($$select public.request_technical_review('00000000-0000-0000-0000-00000007a001', 'developer')$$,
  '23514', null, 'a department outside the policy cannot be asked');
create temp table review as
  select public.request_technical_review('00000000-0000-0000-0000-00000007a001', 'project') as id;
grant select on review to authenticated;
reset role;
select is((select count(*) from public.notifications
  where user_id = '00000000-0000-0000-0000-0000000007a3' and type = 'technical_review_requested'), 1::bigint,
  'the Project team is notified of the request');

select pg_temp.login('00000000-0000-0000-0000-0000000007a4');
set local role authenticated;
select throws_ok($$select public.decide_technical_review((select id from review), 'accepted')$$,
  '42501', null, 'R&D cannot decide a review asked of Project');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000007a3');
set local role authenticated;
select is((select count(*) from public.quotation_technical_lines where requirement_id = '00000000-0000-0000-0000-00000007a001'),
  1::bigint, 'Project sees the quoted lines');
select is((select count(*) from public.quotations), 0::bigint, 'Project still cannot read quotations, so no prices');
select is((select count(*) from public.documents where id = '00000000-0000-0000-0000-00000007f0d1'), 1::bigint,
  'Project reads technical files of a quotation');
select ok(app.can_upload_access_class('technical'), 'Project may upload technical files');
select ok(not app.can_upload_access_class('commercial'), 'Project still may not upload commercial files');
select lives_ok($$select public.decide_technical_review((select id from review), 'accepted', 'Fits the plant network')$$,
  'Project records its decision');
reset role;

-- The purchase request gate ---------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
set local role authenticated;
create temp table prs as select
  public.create_purchase_request('00000000-0000-0000-0000-00000007d001', '00000000-0000-0000-0000-0000000007c3',
    '[{"quotation_item_id":"00000000-0000-0000-0000-00000007e001","quantity":2}]') as reviewed,
  public.create_purchase_request('00000000-0000-0000-0000-00000007d002', '00000000-0000-0000-0000-0000000007c3',
    '[{"quotation_item_id":"00000000-0000-0000-0000-00000007e002","quantity":5}]') as not_reviewed;
grant select on prs to authenticated;
update public.purchase_requests set justification = 'Need', selection_rationale = 'Only offer'
  where id in ((select reviewed from prs), (select not_reviewed from prs));
select throws_ok($$select public.submit_purchase_request((select reviewed from prs))$$,
  '23514', 'Technical review by R&D has not accepted this quotation', 'every department in the policy must accept');
reset role;
insert into public.technical_reviews (requirement_id, department, status, reviewer_id, decided_at) values
  ('00000000-0000-0000-0000-00000007a001', 'rnd', 'accepted', '00000000-0000-0000-0000-0000000007a4', now());
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
set local role authenticated;
select ok(public.submit_purchase_request((select reviewed from prs)) ~ '^PR-', 'R&D and Project accepted: the PR is submitted');
select ok(public.submit_purchase_request((select not_reviewed from prs)) ~ '^PR-',
  'with no review needed the PR is submitted without any review');
reset role;
select is((select count(*) from public.technical_reviews where requirement_id = '00000000-0000-0000-0000-00000007a002'), 0::bigint,
  'and no review was recorded for it');

select * from finish();
rollback;
