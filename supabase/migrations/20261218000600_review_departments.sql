-- Technical review (D-05, revised 2026-12-18):
-- * Procurement picks any set of reviewing departments: R&D, Developer and now Project.
-- * Or no review at all, with a reason: the technical responsibility then stays with Procurement.
-- requirements.technical_review_policy becomes the list of departments; an empty list means no review.

alter table public.requirements drop constraint requirements_technical_review_policy_check;
alter table public.requirements
  alter column technical_review_policy type text[] using case
    when technical_review_policy is null then null
    when technical_review_policy = 'both' then array['rnd', 'developer']
    else array[technical_review_policy]
  end;
alter table public.requirements add column no_review_reason text;
alter table public.requirements
  add constraint requirements_technical_review_policy_check
    check (technical_review_policy <@ array['rnd', 'developer', 'project']),
  add constraint requirements_no_review_reason_check
    check (technical_review_policy is null
           or (cardinality(technical_review_policy) = 0) = (length(trim(coalesce(no_review_reason, ''))) > 0));
comment on column public.requirements.technical_review_policy is
  'Departments that must accept a quotation technically (rnd, developer, project). Empty: no review, see no_review_reason.';
comment on column public.requirements.no_review_reason is
  'Why Procurement decided no technical review is needed; Procurement then carries the technical responsibility.';

alter table public.technical_reviews drop constraint technical_reviews_department_check;
alter table public.technical_reviews add constraint technical_reviews_department_check
  check (department in ('rnd', 'developer', 'project'));

drop function public.accept_requirement(uuid, text, uuid);
create function public.accept_requirement(
  p_id uuid, p_reviewers text[], p_owner_id uuid default null, p_no_review_reason text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
  v_owner uuid := coalesce(p_owner_id, auth.uid());
  v_reviewers text[] := array(select distinct d from unnest(coalesce(p_reviewers, '{}'::text[])) d order by d);
  v_reason text := nullif(trim(p_no_review_reason), '');
begin
  perform app.require_role(array['procurement']);
  select * into r from public.requirements where id = p_id for update;
  if r.status is distinct from 'submitted' then
    raise exception 'Only a submitted requirement can be accepted' using errcode = 'check_violation';
  end if;
  if not v_reviewers <@ array['rnd', 'developer', 'project'] then
    raise exception 'Reviewers can be R&D, Developer or Project' using errcode = 'check_violation';
  end if;
  if cardinality(v_reviewers) = 0 and v_reason is null then
    raise exception 'Choose who reviews the quotations technically, or give the reason no review is needed'
      using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
                 where ur.user_id = v_owner and ur.role_code = 'procurement' and p.is_active) then
    raise exception 'The procurement owner must be an active Procurement user' using errcode = 'check_violation';
  end if;
  update public.requirements
  set status = 'in_progress', technical_review_policy = v_reviewers, procurement_owner_id = v_owner,
      no_review_reason = case when cardinality(v_reviewers) = 0 then v_reason end
  where id = p_id;
  perform app.notify(r.requested_by, 'requirement_accepted', r.requirement_code || ' was accepted by Procurement',
    '/requirements/' || r.id, 'req_accepted:' || r.id);
end $$;
revoke all on function public.accept_requirement(uuid, text[], uuid, text) from public, anon;
grant execute on function public.accept_requirement(uuid, text[], uuid, text) to authenticated;

create or replace function public.request_technical_review(p_requirement_id uuid, p_department text, p_quotation_id uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r public.requirements;
  v_id uuid;
begin
  perform app.require_role(array['procurement']);
  select * into r from public.requirements where id = p_requirement_id for update;
  if r.status is distinct from 'in_progress' then
    raise exception 'Reviews can be requested only while the requirement is in progress' using errcode = 'check_violation';
  end if;
  if cardinality(r.technical_review_policy) = 0 then
    raise exception 'Procurement decided this requirement needs no technical review' using errcode = 'check_violation';
  end if;
  if not (p_department = any (r.technical_review_policy)) then
    raise exception 'This requirement''s review policy does not include %', p_department using errcode = 'check_violation';
  end if;
  if p_quotation_id is not null and not exists (
    select 1 from public.quotations q where q.id = p_quotation_id and q.requirement_id = p_requirement_id and q.status = 'active'
  ) then
    raise exception 'Choose an active quotation of this requirement' using errcode = 'check_violation';
  end if;
  insert into public.technical_reviews (requirement_id, quotation_id, department)
  values (p_requirement_id, p_quotation_id, p_department)
  returning id into v_id;
  perform app.notify_role(p_department, 'technical_review_requested',
    'Technical review requested for ' || r.requirement_code, '/requirements/' || r.id, 'review_req:' || v_id);
  return v_id;
exception when unique_violation then
  raise exception 'A review by this department is already pending' using errcode = 'unique_violation';
end $$;

-- Same as 20261216000400, with the gate reading the department list (an empty list passes).
create or replace function public.submit_purchase_request(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  pr public.purchase_requests;
  q public.quotations;
  r public.requirements;
  v_number text;
  v_snapshot jsonb;
  v_dept text;
begin
  perform app.require_role(array['procurement']);
  select * into pr from public.purchase_requests where id = p_id for update;
  if pr.status is distinct from 'draft' then
    raise exception 'Only a draft purchase request can be submitted' using errcode = 'check_violation';
  end if;
  select * into q from public.quotations where id = pr.quotation_id;
  select * into r from public.requirements where id = pr.requirement_id;
  if r.status <> 'in_progress' then
    raise exception 'The requirement is not in progress' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.purchase_request_items where purchase_request_id = p_id) then
    raise exception 'Add at least one line' using errcode = 'check_violation';
  end if;
  if q.status <> 'active' then
    raise exception 'The quotation is no longer active; create the PR from the current revision' using errcode = 'check_violation';
  end if;
  if pr.currency_code <> q.currency_code then
    raise exception 'The currency must be the quotation''s' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.vendors where id = pr.vendor_id and status = 'blocked') then
    raise exception 'The vendor is blocked' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.companies where id = pr.company_id and is_active) then
    raise exception 'The buying company is inactive' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(pr.justification, ''))) = 0 or length(trim(coalesce(pr.selection_rationale, ''))) = 0 then
    raise exception 'Give the justification and why this vendor was selected' using errcode = 'check_violation';
  end if;
  -- D-05: each department in the policy has a latest decision that passes, for this quotation or for all.
  foreach v_dept in array coalesce(r.technical_review_policy, '{}'::text[]) loop
    if coalesce((
      select tr.status from public.technical_reviews tr
      where tr.requirement_id = pr.requirement_id and tr.department = v_dept and tr.status <> 'pending'
        and (tr.quotation_id is null or tr.quotation_id = pr.quotation_id)
      order by tr.decided_at desc limit 1), 'none') not in ('accepted', 'accepted_with_changes') then
      raise exception 'Technical review by % has not accepted this quotation',
        case v_dept when 'rnd' then 'R&D' when 'developer' then 'Developer' else 'Project' end
        using errcode = 'check_violation';
    end if;
  end loop;
  if q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Jakarta')::date and not pr.expired_quote_acknowledged then
    raise exception 'The quotation has expired; acknowledge it to submit (D-38)' using errcode = 'check_violation';
  end if;

  v_number := coalesce(pr.pr_number, app.next_document_number('PR'));
  perform set_config('app.pr_workflow', 'on', true);
  update public.purchase_requests
  set status = 'submitted', pr_number = v_number, submitted_by = auth.uid(), submitted_at = now()
  where id = p_id;
  perform set_config('app.pr_workflow', '', true);
  v_snapshot := app.pr_snapshot(p_id);
  insert into public.approvals (purchase_request_id, pr_revision, snapshot, snapshot_total, currency_code, submitted_by)
  values (p_id, pr.revision, v_snapshot, (v_snapshot ->> 'total')::numeric, pr.currency_code, auth.uid());
  return v_number;
end $$;

-- Project reviewers see what R&D and Developer see: quoted lines without prices, and technical files.
create or replace view public.quotation_technical_lines with (security_barrier = true) as
select
  q.id as quotation_id,
  q.requirement_id,
  v.name as vendor_name,
  q.revision_number,
  q.status as quotation_status,
  qi.line_no,
  qi.requirement_item_id,
  qi.description,
  qi.specifications,
  qi.quantity,
  u.code as unit_code,
  p.name as product_name
from public.quotations q
join public.vendors v on v.id = q.vendor_id
join public.quotation_items qi on qi.quotation_id = q.id
join public.units u on u.id = qi.unit_id
left join public.products p on p.id = qi.product_id
where app.is_active_user()
  and app.has_any_role(array['procurement', 'rnd', 'developer', 'project', 'admin', 'approver']);

create or replace function app.can_upload_access_class(access_class text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case access_class
    when 'general'    then app.is_active_user()
    when 'technical'  then app.has_any_role(array['procurement', 'rnd', 'developer', 'project'])
    when 'commercial' then app.has_role('procurement')
    when 'financial'  then app.has_role('procurement')
    when 'logistics'  then app.has_any_role(array['procurement', 'shipping', 'warehouse'])
    when 'legal'      then app.has_role('legal')
    else false
  end
$$;

-- Same as 20261217000600, with Project added to the reviewers of technical quotation files.
create or replace function app.can_read_document(d public.documents) returns boolean
language sql stable security definer set search_path = '' as $$
  select d.status = 'active' and app.can_read_access_class(d.access_class)
    and (d.quotation_id is null
         or app.can_read_commercial()
         or (d.access_class = 'technical' and app.has_any_role(array['rnd', 'developer', 'project'])))
    and (d.activity_id is null
         or app.can_read_commercial()
         or exists (select 1 from public.activities a where a.id = d.activity_id and a.visibility = 'internal'))
    and (d.purchase_request_id is null or app.can_read_commercial())
    and (d.purchase_order_id is null or app.can_read_commercial())
    and (d.invoice_id is null or app.can_read_commercial())
    and (d.payment_id is null or app.can_read_commercial())
    and (d.shipment_id is null or app.can_read_logistics())
    and (d.goods_receipt_id is null or app.can_read_logistics())
    and (d.license_id is null or app.can_read_licenses())
    and (d.nda_id is null or app.can_read_ndas())
    and (app.document_initiative(d) is null or app.can_read_initiative(app.document_initiative(d)))
$$;
