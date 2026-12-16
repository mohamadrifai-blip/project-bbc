# Importing existing data (M8, D-31)

What is imported: vendors and their main contact, products, inventory locations, opening stock of bulk products, serial assets, active licenses, and open POs (as legacy POs without approval history). Nothing else: requirements, quotations, PRs, invoices and payments from before go-live stay in the old records.

The import is **developer-run**: a script on a developer's machine, with the project's service-role key. App users never import.

## Files

Empty templates are in `import/templates/`. Copy them to a working folder under `import/` (ignored by git, so real data is never committed), fill them, and leave out the files you don't need.

| File | One row per | Key (a row whose key exists is skipped) |
|---|---|---|
| `locations.csv` | warehouse location | `code` |
| `vendors.csv` | vendor, with an optional primary contact | `vendor_code` |
| `products.csv` | catalogue product | `sku` |
| `opening_stock.csv` | bulk product at a location | `sku` + `location` |
| `assets.csv` | serial unit | `sku` + `serial_number` |
| `licenses.csv` | license | `sku` + `license_reference` |
| `legacy_pos.csv` | **PO line** (header values repeated on each line) | `po_number` |

Rules for every file:

- UTF-8, comma-separated, first line = the template's header. Excel: *Save as → CSV UTF-8*.
- Dates `YYYY-MM-DD`. Numbers with a dot as the decimal separator and no thousands separator (`1250000.50`).
- Codes refer to records by their code: `category` by name, `unit` by code (`pcs`, `unit`, `license`…), `company` by code (`EX-ID`), `project` by project code, `location` by location code, `vendor_code`, `sku`, `owner_email` by the user's sign-in email.
- Upper or lower case does not matter for codes.

Column notes (required columns in **bold**):

| File | Columns |
|---|---|
| locations | **code** (A–Z, 0–9, `-`), **name**, description |
| vendors | **vendor_code**, **name**, legal_name, **vendor_type** (`principal`, `distributor`, `reseller`, `service_provider`, `logistics`), country_code (`ID`, `SG`…), address, website, email, phone, tax_id, payment_terms, default_currency_code, notes, contact_name, contact_job_title, contact_email, contact_phone |
| products | **sku**, **name**, **category**, **tracking_type** (`bulk`, `serial`, `license`, `non_stock`), **unit**, brand, model, part_number, minimum_stock, description |
| opening_stock | **sku** (a bulk product), **location**, **quantity**, as_of_date (default: import time), unit_cost and currency (both or neither), notes |
| assets | **sku** (a serial product), **serial_number**, status (`in_stock` default, `in_repair`, `deployed`), location (required unless deployed), project (required when deployed), ownership (`company` default, `client_project`), asset_tag, vendor_code, received_at, condition, notes |
| licenses | **sku** (a license product), **license_reference**, **license_type** (`subscription`, `maintenance`, `perpetual`), quantity_seats, start_date, expiry_date (required unless perpetual), renewal_terms, renewal_period_months, owner_email, project, vendor_code, client_reference, status (`active` default, `pending_activation`, `cancelled`), credential_reference, notes |
| legacy_pos | **po_number**, **company**, **vendor_code**, **currency**, **po_date**, expected_delivery_date, tax_amount, exchange_rate_to_base and exchange_rate_date (both or neither), vendor_reference, payment_terms, incoterm, po_notes, **line_no**, sku (optional; else **category** and **unit** are required), **description**, **quantity**, **unit_price** |

Not imported on purpose:

- **License secrets.** Store them on the license page after import (encrypted, audited reveal). `credential_reference` may point to a password manager entry.
- **Users, companies, categories, units, currencies and projects.** Set them up in the app first (Admin, Procurement); the import refers to them.

## Before importing

1. Invite the users and assign roles (license owners must exist).
2. Admin: companies, categories, units, currencies. Procurement: projects referred to by assets and licenses.
3. Clean the data with Procurement (vendors, products, licenses, open POs) and Warehouse (locations, stock counts, serials):
   - one code per vendor and per product, no near-duplicates;
   - stock counted on the cut-off date, per location;
   - one row per serial unit;
   - for each open PO, agree what is still expected (see open question below).

## Running

Order does not matter: all files go to the database together and are applied in dependency order (locations, vendors, products, opening stock, assets, licenses, POs) in **one transaction**. Either every row is applied, or nothing is.

```bash
node scripts/import.mjs import/2027-01-cutover
```

This is a **dry run**: every row is checked against the real database rules, then everything is rolled back. The script prints a summary per file, the first errors, and writes `import-report-<time>.csv` (file, line, status, message) into the folder. Fix the files and run again until it passes.

```bash
node scripts/import.mjs import/2027-01-cutover --apply
```

Against a hosted project, set the target explicitly and confirm its host:

```bash
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> node scripts/import.mjs import/2027-01-cutover --apply --confirm-host=<ref>.supabase.co
```

Without `SUPABASE_URL` the script uses `.env.local` (the local stack). Keep the key out of shell history (for example, `read -s SUPABASE_SERVICE_ROLE_KEY; export SUPABASE_SERVICE_ROLE_KEY`).

Running an applied batch again is safe: existing rows are reported as "already present" and left unchanged. The import does not update existing records; correct those in the app.

Statuses in the report: `created`, `exists`, `error` (with the reason, e.g. `Unknown vendor "ACME"`, `Column "sku" is required`, `This product and location appear twice`).

## What the import creates

- Opening stock and in-warehouse assets: an `opening_balance` stock movement each, so stock on hand and the movement ledger agree from day one. Deployed assets have no movement.
- Open POs: status issued, `is_legacy`, no PR and no approval. Lines with a catalogue product take its tracking type, so they can be received in Receiving; other lines are non-stock.
- The audit log records every row with actor "System".

## Open question

**Partly received open POs.** The template takes the quantity on each line. Goods received before cut-over are already in the opening stock or the assets file, so recording their receipt again in Receiving would count them twice. Recommendation: import only the quantity still expected on each line, and note the original order quantity in `po_notes`. The PO total then covers only the open part, which matters for invoices still to come. To be decided with Procurement and Warehouse before the production import.
