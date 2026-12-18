-- Currencies vendors commonly quote in, beyond the four the system started with.
-- Admins can still add or switch off any currency under Settings > Lists.
insert into public.currencies (code, name, minor_unit) values
  ('HKD', 'Hong Kong Dollar', 2),
  ('CNY', 'Chinese Yuan', 2),
  ('TWD', 'New Taiwan Dollar', 2),
  ('JPY', 'Japanese Yen', 0),
  ('KRW', 'South Korean Won', 0),
  ('GBP', 'Pound Sterling', 2),
  ('AUD', 'Australian Dollar', 2),
  ('MYR', 'Malaysian Ringgit', 2),
  ('THB', 'Thai Baht', 2),
  ('INR', 'Indian Rupee', 2),
  ('AED', 'UAE Dirham', 2),
  ('SAR', 'Saudi Riyal', 2),
  ('CHF', 'Swiss Franc', 2),
  ('CAD', 'Canadian Dollar', 2),
  ('NZD', 'New Zealand Dollar', 2),
  ('VND', 'Vietnamese Dong', 0),
  ('PHP', 'Philippine Peso', 2)
on conflict (code) do nothing;
