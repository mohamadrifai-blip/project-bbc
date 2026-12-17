-- Photos on assets and products: ordinary documents of type 'photo' (same bucket, RLS, audit and
-- withdrawal), plus products as a document parent.
insert into public.document_types (code, name, default_access_class) values ('photo', 'Photo', 'general');

alter table public.documents
  add constraint documents_photo_is_image check (
    document_type <> 'photo' or mime_type in ('image/jpeg', 'image/png', 'image/webp'));

alter table public.documents add column product_id uuid references public.products (id);
alter table public.documents drop constraint documents_one_parent;
alter table public.documents
  add constraint documents_one_parent check (
    num_nonnulls(vendor_id, project_id, requirement_id, quotation_id, activity_id, purchase_request_id, purchase_order_id,
                 invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id, license_id, product_id) = 1);
create index documents_product_idx on public.documents (product_id) where product_id is not null;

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
    when 'license' then app.has_role('procurement') and exists (select 1 from public.licenses where id = p_parent_id)
    when 'product' then app.has_any_role(array['procurement', 'warehouse']) and exists (select 1 from public.products where id = p_parent_id)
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
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id)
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
          case when p_parent_type = 'asset' then p_parent_id end,
          case when p_parent_type = 'license' then p_parent_id end,
          case when p_parent_type = 'product' then p_parent_id end);
  return query select v_id, v_path;
end $$;
