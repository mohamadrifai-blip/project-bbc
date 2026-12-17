-- Photos: products are a document parent for Procurement and Warehouse only; a photo must be an image.
begin;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001a1', 'ph-wh@example.test',  '{"full_name":"PH Warehouse"}'),
  ('00000000-0000-0000-0000-0000000001a2', 'ph-rnd@example.test', '{"full_name":"PH RnD"}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-0000-0000-0000000001a1', 'warehouse'),
  ('00000000-0000-0000-0000-0000000001a2', 'rnd');
insert into public.categories (id, name) values ('00000000-0000-0000-0000-0000000001c1', 'PH category');
insert into public.units (id, code, name) values ('00000000-0000-0000-0000-0000000001c2', 'phpcs', 'PH pieces');
insert into public.products (id, name, category_id, tracking_type, unit_id) values
  ('00000000-0000-0000-0000-0000000001d1', 'PH Camera', '00000000-0000-0000-0000-0000000001c1', 'serial', '00000000-0000-0000-0000-0000000001c2');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a1","role":"authenticated"}';
select lives_ok(
  $$select * from public.create_document_upload('product', '00000000-0000-0000-0000-0000000001d1', 'photo', 'cam.jpg', 'image/jpeg', 100)$$,
  'warehouse can attach a photo to a product');
select throws_ok(
  $$select * from public.create_document_upload('product', '00000000-0000-0000-0000-0000000001d1', 'photo', 'cam.pdf', 'application/pdf', 100)$$,
  '23514', null, 'a photo must be an image');
select throws_ok(
  $$select * from public.create_document_upload('product', '00000000-0000-0000-0000-0000000001ff', 'photo', 'cam.jpg', 'image/jpeg', 100)$$,
  '42501', null, 'the product must exist');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a2","role":"authenticated"}';
select throws_ok(
  $$select * from public.create_document_upload('product', '00000000-0000-0000-0000-0000000001d1', 'photo', 'cam.jpg', 'image/jpeg', 100)$$,
  '42501', null, 'other roles cannot attach to a product');

reset role;
select is(
  (select count(*)::int from public.documents where product_id = '00000000-0000-0000-0000-0000000001d1'),
  1, 'only the allowed upload was reserved');

select * from finish();
rollback;
