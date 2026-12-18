-- Product and service catalogues from vendors. Open to every role that can see the record
-- ('general'), like a link or a photo; a catalogue that carries prices can still be filed as a Quotation.
insert into public.document_types (code, name, default_access_class) values
  ('catalogue', 'Catalogue', 'general')
on conflict (code) do nothing;
