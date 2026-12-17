-- External links (websites, spreadsheets, Google Docs, …) on records. A link is a documents row of type
-- 'link' with a url instead of a stored file, so parent access, access classes, audit and withdrawal
-- apply unchanged. Its own type means it can never stand in for evidence checked by type (po_signed).
insert into public.document_types (code, name, default_access_class) values ('link', 'Link', 'general');

alter table public.documents
  alter column storage_path drop not null,
  alter column mime_type drop not null,
  alter column file_size drop not null,
  add column url text check (url ~* '^https?://[^[:space:]]+$' and length(url) <= 2000),
  add constraint documents_file_or_link check (
    case when url is null
      then document_type <> 'link' and num_nonnulls(storage_path, mime_type, file_size) = 3
      else document_type = 'link' and num_nonnulls(storage_path, mime_type, file_size) = 0
    end);

create function public.create_document_link(
  p_parent_type text, p_parent_id uuid, p_access_class text, p_title text, p_url text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
begin
  if not coalesce(app.can_upload_access_class(p_access_class), false) then
    raise exception 'You cannot add % links', p_access_class using errcode = 'insufficient_privilege';
  end if;
  if not coalesce(app.can_attach_to(p_parent_type, p_parent_id), false) then
    raise exception 'You cannot attach links to this record' using errcode = 'insufficient_privilege';
  end if;
  if p_url is null then
    raise exception 'Enter a link' using errcode = 'check_violation';
  end if;
  insert into public.documents (id, document_type, access_class, file_name, url, status,
                                vendor_id, project_id, requirement_id, quotation_id, activity_id,
                                purchase_request_id, purchase_order_id, invoice_id, payment_id,
                                shipment_id, goods_receipt_id, asset_id, license_id, product_id)
  values (v_id, 'link', p_access_class, p_title, p_url, 'active',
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
  return v_id;
end $$;

revoke execute on function public.create_document_link(text, uuid, text, text, text) from public, anon;
grant execute on function public.create_document_link(text, uuid, text, text, text) to authenticated;
