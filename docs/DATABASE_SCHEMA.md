# Database Schema (Logical Design)

| | |
|---|---|
| Status | Draft **[Recommendation]** for review. **Not** a migration. No SQL will be generated until this design and the related `OPEN_DECISIONS.md` items are approved. Business-owner answers of 15 Dec 2026 are applied (`OPEN_DECISIONS.md` §0). |
| Target | Supabase PostgreSQL (15+) |
| Inputs | PRD §6, `REQUIREMENT_REVIEW.md`, `RLS_PERMISSION_MATRIX.md` |

Items that depend on an open decision are tagged `(D-xx)`. The design uses the recommended default.

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Naming | snake_case. Plural table names. Foreign keys end in `_id`. |
| Primary keys | `uuid` with default `gen_random_uuid()`. Exceptions: `audit_logs.id` (`bigint identity`, for volume and ordering), lookup tables keyed by code (`currencies.code`, `roles.code`, `document_types.code`). |
| Standard columns (**std**) | `id`, `created_at timestamptz default now()`, `updated_at timestamptz` (trigger), `created_by uuid default auth.uid()`, `updated_by uuid` (trigger) |
| Immutable rows (**imm**) | `id`, `created_at`, `created_by`. No `updated_*`. UPDATE and DELETE are revoked. |
| Money | `numeric(18,2)`. Exchange rate: `numeric(18,6)`. Unit cost: `numeric(18,4)`. Never `float`. |
| Quantity | `numeric(14,3)` (cable by the metre). Serial-tracked lines must hold whole numbers, checked in functions. |
| Currency | `char(3)` foreign key to `currencies.code`, on **every** money-bearing row |
| Business dates | `date` for due, expiry, required-by, ETD/ETA and PO dates. `timestamptz` for events (submitted, decided, received). Business time zone: `Asia/Jakarta` (D-44). |
| Statuses | `text` + `CHECK (status IN (...))`, as the PRD prefers. Lists are below. |
| Status changes | Only through database functions (§5). `status` columns are left out of the column-level `UPDATE` grant to `authenticated`. |
| Deletion | Master data: `is_active` or `status`, never deleted once referenced. Drafts: the creator may delete them. Transactions: never deleted; **cancel** or **void** with a reason. |
| Foreign key delete behavior | `ON DELETE RESTRICT` by default. `CASCADE` only from a header to its own lines (and headers are only deletable in draft). |
| Derived values | Totals, balances, progress and expiry state are computed in views (§4). Two derived values are **stored** for concurrency or performance and are maintained only by triggers or functions: `stock_balances.quantity` and `licenses.expiry_date`. Each has a reconciliation test. |
| Codes and numbers | `requirement_code`, `rfq_number`, `pr_number`, `shipment_number` and `receipt_number` come from `next_document_number()`, format `PREFIX-YYYY-NNNN`. `po_number` is the number of the externally prepared PO, entered by Procurement (D-32, D-45). Internal asset serials use the same generator (D-19). |

### 1.1 Same-parent composite foreign keys

Rows that reference two related parents must not mix parents. For example, a quotation's RFQ must be for the same vendor and requirement. This is enforced declaratively:

```text
parent:  UNIQUE (id, requirement_id, vendor_id)
child:   FOREIGN KEY (rfq_id, requirement_id, vendor_id) REFERENCES rfqs (id, requirement_id, vendor_id)
```

With the default `MATCH SIMPLE`, a null `rfq_id` skips the check. This pattern replaces triggers wherever the columns are available. It is used for:

- quotation ↔ RFQ
- PR ↔ quotation
- PO ↔ PR
- invoice ↔ PO
- payment ↔ invoice
- receipt item ↔ receipt / PO line

---

## 2. Changes from the PRD schema

| Change | Tables | Reason |
|---|---|---|
| **Added** | `purchase_request_items` | Split award, partial quantity, approval snapshot (BR-16) |
| **Added** | `shipment_items` | Partial shipments per line (BR-37) |
| **Added** | `stock_balances` | Concurrency-safe non-negative stock (BR-46) |
| **Added** | `vendor_categories` | Vendors have several categories (PRD §5.2 "categories") |
| **Added** | `currencies`, `units`, `categories`, `document_types` | Lookup tables referenced by foreign keys. The PRD lists them in Settings. |
| **Added** | `document_sequences` | Numbering (BR-66) |
| **Merged** | `vendor_activities` + `meetings` → `activities`. `meeting_participants` → `activity_participants`. | One concept (BR-59) |
| **Merged** | `attachments` + `shipment_documents` + every `document_path` column → `documents` | One document mechanism with integrity (BR-67) |
| **Removed (deferred)** | `permissions`, `role_permissions` | Fixed role matrix (REQUIREMENT_REVIEW §8) |
| **Removed column** | `purchase_requests.approved_at` | Derived from `approvals` |
| **Removed column** | `purchase_orders.project_id`, `shipments.vendor_id` | Derivable (I-9, I-10) |
| **Removed column** | `quotation_items.tax_amount` | Header-level tax only (BR-12) |
| **Moved column** | `goods_receipts.warehouse_location_id` → `goods_receipt_items.location_id` | Per-line putaway (BR-40) |
| **Renamed** | `goods_receipt_items.quantity_received` → `quantity_accepted` (`received = accepted + rejected`) | Removes the ambiguity |
| **Renamed** | `licenses.credential_secret_ref` → `credential_reference` (a pointer, not a secret) | D-23 |
| **Changed** | `quotations.rfq_id` is now nullable. `requirement_id` added. | Quotations without RFQ (BR-06) |
| **Changed** | `roles` keyed by `code` | Stable identifiers in RLS helpers |
| **Added (15 Dec decisions)** | `stock_reservations` (D-20), `license_credentials` with Supabase Vault (D-23), `vendor_bank_accounts` (D-37) | Confirmed requirements |
| **Changed (15 Dec decisions)** | Shipments carry several POs (D-16). Receiving has an inspection step (D-18). Invoices can belong to a shipment for forwarder charges (D-40). PO number is external (D-32). Payment currency = PO currency (D-15). No direct-to-site receipts (D-17). | Confirmed requirements |
| **Not needed** | `po_item_allocations` (D-08 = no), approval rules (D-01: every PR, one approver) | Decided |

---

## 3. Entity definitions

`std` and `imm` columns are not repeated. **Bold** columns are NOT NULL.

### 3.1 Identity and organization

**`profiles`** — one row per auth user. It is created by a trigger on `auth.users` insert.

| Column | Type | Notes |
|---|---|---|
| **id** | uuid PK | FK → `auth.users.id` |
| **full_name** | text | |
| **email** | text | Unique on `lower(email)`. Copied from auth for display and search. |
| department_id | uuid | FK → departments |
| **is_active** | boolean | Default true. False means RLS helpers deny everything (§RLS). |
| created_at, updated_at | timestamptz | |

**`departments`** — `id`, **`name`** (unique), **`is_active`**.

**`roles`** — seeded, with no UI create or delete.

| Column | Type | Notes |
|---|---|---|
| **code** | text PK | `admin`, `procurement`, `rnd`, `developer`, `project`, `shipping`, `warehouse`, `approver`. No `finance` role (D-12 confirmed). |
| **name** | text | Display name, e.g. "Management / Approver" |
| description | text | |

**`user_roles`** — `user_id` FK → profiles, `role_code` FK → roles, `granted_by`, `granted_at`. PK `(user_id, role_code)`. Audited.

**`companies`** — the group companies that buy, pay and import (Q-10 confirmed). Maintained by Admin. Audited.

| Column | Type | Notes |
|---|---|---|
| **code** | text | Unique short code shown in lists and filters |
| **legal_name** | text | As printed on POs, e.g. "PT …" or "… Pte. Ltd." |
| **country_code** | char(2) | ISO 3166-1, e.g. `ID`, `SG`, `GB` |
| tax_id | text | NPWP or foreign equivalent |
| address | text | |
| **is_active** | boolean | Default true. Inactive companies cannot be chosen on new records. |

### 3.2 Master data

**`currencies`** — **`code`** char(3) PK, **`name`**, **`minor_unit`** smallint, **`is_active`**.

**`units`** — **`code`** (unique, e.g. `pcs`, `m`, `license`, `lot`), **`name`**, **`is_active`**.

**`categories`** — **`name`** (unique), **`is_active`**. Flat list (no hierarchy in MVP).

**`document_types`** — **`code`** PK, **`name`**, **`default_access_class`**. Seeded:

| code | default_access_class |
|---|---|
| `quotation` | commercial |
| `technical_proposal` | technical |
| `datasheet` | technical |
| `purchase_order` | commercial |
| `po_signed` | commercial |
| `vendor_confirmation` | commercial |
| `invoice` | financial |
| `tax_invoice` | financial |
| `payment_proof` | financial |
| `packing_list` | logistics |
| `commercial_invoice` | logistics |
| `awb_bl` | logistics |
| `customs` | logistics |
| `delivery_note` | logistics |
| `receiving_photo` | logistics |
| `license_certificate` | general |
| `contract` | commercial |
| `meeting_minutes` | general |
| `other` | general |

**`products`** (std)

| Column | Type | Notes |
|---|---|---|
| sku | text | Unique when not null |
| **name** | text | |
| **category_id** | uuid | FK |
| brand, model, part_number | text | |
| **tracking_type** | text | `bulk`, `serial`, `license` or `non_stock` (PRD §6.3). Services use `non_stock`. |
| **unit_id** | uuid | FK. This is the stock unit. |
| minimum_stock | numeric(14,3) | Compared with the total across locations (BR-51) |
| description | text | |
| **is_active** | boolean | |

**`inventory_locations`** — **`code`** (unique), **`name`**, description, **`is_active`**.

### 3.3 Vendors

**`vendors`** (std)

| Column | Type | Notes |
|---|---|---|
| **vendor_code** | text | Unique |
| **name** | text | Trigram index for duplicate search |
| legal_name | text | |
| **vendor_type** | text | `principal`, `distributor`, `reseller`, `service_provider`, `logistics` (BR-73) |
| country | text | ISO 3166 alpha-2 |
| address, website, email, phone | text | |
| tax_id | text | Optional (D-37 confirmed). Unique on `lower(tax_id)` when not null. |
| payment_terms | text | |
| default_currency_code | char(3) | FK |
| notes | text | |
| **status** | text | `active`, `inactive` or `blocked`. Blocked vendors cannot be used for new RFQs, PRs or POs (function check). |

**`vendor_categories`** — PK `(vendor_id, category_id)`.

**`vendor_contacts`** (std) — **`vendor_id`**, **`name`**, job_title, email, phone, **`is_primary`**, notes. Partial unique index `(vendor_id) WHERE is_primary`.

**`vendor_bank_accounts`** (std) — optional (D-37; Q-5). **`vendor_id`**, **`bank_name`**, **`account_name`**, **`account_number`**, `swift_code`, **`currency_code`**, **`is_active`**. It is a separate table because vendor profiles are readable by everyone, while bank details are readable only by Procurement, Approver and Admin, and editable only by Procurement. Every change is audited (changed bank details are a common payment-fraud route).

### 3.4 Projects

**`projects`** (std)

| Column | Type | Notes |
|---|---|---|
| **project_code** | text | Unique |
| **name** | text | |
| client_name | text | Reference only (PRD) |
| description | text | |
| **status** | text | `planned`, `active`, `on_hold`, `completed`, `cancelled` [Recommendation] |
| start_date, target_end_date | date | |
| project_manager_id | uuid | FK → profiles |
| client_contract_number | text | The client contract the project fulfils; printed on AWB instructions (sample review S-9) |
| client_contract_date | date | |

**`project_members`** — PK `(project_id, user_id)`, `project_role` text.

### 3.5 Requirements and sourcing

**`requirements`** (std)

| Column | Type | Notes |
|---|---|---|
| requirement_code | text | Unique. Assigned on submit. |
| project_id | uuid | FK. Null only for internal purchases. |
| **is_internal** | boolean | `CHECK ((project_id IS NULL) = is_internal)` (BR-03) |
| **title** | text | |
| description, justification | text | |
| requesting_department_id | uuid | FK |
| **requested_by** | uuid | FK → profiles |
| procurement_owner_id | uuid | FK → profiles |
| **priority** | text | `low`, `normal`, `high`, `urgent` |
| required_by_date | date | |
| **technical_review_policy** | text[] | Departments that must accept a quotation: any of `rnd`, `developer`, `project` (D-05, revised 18 Dec 2026; was `rnd`, `developer` or `both`). Empty: no review, and `no_review_reason` is required (CHECK). Set by Procurement when accepting the requirement. |
| no_review_reason | text | Why no technical review is needed; Procurement carries the technical responsibility. Present exactly when the policy is empty (CHECK). |
| **status** | text | `draft`, `submitted`, `in_progress`, `completed`, `rejected`, `cancelled` (BR-01) |
| decision_comment | text | Required when `rejected` or `cancelled` (CHECK) |
| submitted_at | timestamptz | |

**`requirement_items`** (std) — UNIQUE `(id, requirement_id)`, UNIQUE `(requirement_id, line_no)`.

| Column | Type | Notes |
|---|---|---|
| **requirement_id** | uuid | FK, cascade |
| **line_no** | int | |
| product_id | uuid | FK, nullable (one-off items) |
| **category_id** | uuid | FK. Defaults from the product (BR-63). |
| **description** | text | |
| specifications | text | |
| **quantity** | numeric(14,3) | > 0 |
| **unit_id** | uuid | FK |
| preferred_brand, preferred_model | text | |
| required_by_date | date | Overrides the header date |
| **is_cancelled** | boolean | Default false. `cancel_reason` required when true. |

**`rfqs`** (std) — UNIQUE `(id, requirement_id, vendor_id)`.

| Column | Type | Notes |
|---|---|---|
| rfq_number | text | Unique. Assigned when marked sent. |
| **requirement_id** | uuid | FK |
| **vendor_id** | uuid | FK |
| sent_at | timestamptz | |
| response_due_at | date | |
| **status** | text | `draft`, `sent`, `responded`, `declined`, `no_response`, `cancelled` |
| notes | text | |

**`quotations`** (std) — UNIQUE `(id, requirement_id, vendor_id)`, UNIQUE `(id, requirement_id)`.

| Column | Type | Notes |
|---|---|---|
| **requirement_id** | uuid | FK |
| **vendor_id** | uuid | FK |
| rfq_id | uuid | FK `(rfq_id, requirement_id, vendor_id)` → rfqs. Nullable (BR-06). |
| vendor_quotation_number | text | The vendor's own reference |
| **quotation_date** | date | |
| valid_until | date | Expiry is derived |
| **currency_code** | char(3) | FK |
| **discount_amount, tax_amount, shipping_amount, other_costs** | numeric(18,2) | Header-level, ≥ 0, default 0 |
| stated_total_amount | numeric(18,2) | The vendor's printed total. The UI warns on mismatch with the computed total. |
| payment_terms, delivery_lead_time, warranty_terms, commercial_notes | text | |
| incoterm | text | `EXW`, `FCA`, `FOB`, `CFR`, `CIF`, `CPT`, `CIP`, `DAP`, `DPU`, `DDP`. Decides who pays freight (sample review S-3). |
| incoterm_place | text | E.g. "Taiwan" for EXW |
| vendor_sales_reference | text | The vendor's own reference: proforma number, S/C number, customer number |
| lead_time_days | int | Sortable lead time (BR-09) |
| **revision_number** | int | Default 1 |
| supersedes_quotation_id | uuid | UNIQUE (no branching). Self FK `(supersedes_quotation_id, requirement_id, vendor_id)`. |
| **status** | text | `active`, `superseded`, `withdrawn`. "Selected" and "expired" are derived. |
| withdraw_reason | text | Required when `withdrawn` (added in M3) |

**`quotation_items`** — UNIQUE `(quotation_id, line_no)`. Lines are editable only while no non-draft PR references the quotation (trigger).

| Column | Type | Notes |
|---|---|---|
| **quotation_id** | uuid | FK, cascade |
| **line_no** | int | |
| requirement_item_id | uuid | FK. A trigger checks it belongs to the quotation's requirement. Null = alternative or extra line. |
| product_id, **category_id** | uuid | |
| **description** | text | |
| specifications | text | |
| **quantity** | numeric(14,3) | > 0 |
| **unit_id** | uuid | |
| **unit_price** | numeric(18,2) | ≥ 0 |
| **discount_amount** | numeric(18,2) | ≥ 0, ≤ qty × price |
| line_total | numeric(18,2) | **GENERATED** `quantity * unit_price - discount_amount` STORED |

**`technical_reviews`** (std) — a decided review is immutable (trigger). A re-review creates a new row.

| Column | Type | Notes |
|---|---|---|
| **requirement_id** | uuid | FK |
| quotation_id | uuid | FK `(quotation_id, requirement_id)` → quotations |
| **department** | text | `rnd` or `developer` |
| **status** | text | `pending`, `accepted`, `accepted_with_changes`, `rejected` (M3 dropped `in_review`: a review is pending until decided) |
| reviewer_id | uuid | Set on decision. The reviewer must hold the role matching `department`. |
| technical_notes, specification_gaps, required_changes | text | `required_changes` is required for `accepted_with_changes` and `rejected` |
| decided_at | timestamptz | Required when decided |

### 3.6 Purchase request and approval

**`purchase_requests`** (std) — UNIQUE `(id, vendor_id, currency_code, company_id)`.

| Column | Type | Notes |
|---|---|---|
| pr_number | text | Unique. Assigned on first submit. |
| **requirement_id, vendor_id, quotation_id** | uuid | FK `(quotation_id, requirement_id, vendor_id)` → quotations |
| **currency_code** | char(3) | Must equal the quotation currency (checked on submit) |
| **company_id** | uuid | FK → companies. The buying company (Q-10). Chosen in draft; part of the approval snapshot. |
| **discount_amount, tax_amount, shipping_amount, other_costs** | numeric(18,2) | Copied from the quotation. Editable in draft (e.g. prorated for a partial award). |
| justification, selection_rationale | text | Both required on submit |
| payment_terms, incoterm, incoterm_place | text | Copied from the quotation; part of the approval snapshot |
| **expired_quote_acknowledged** | boolean | D-38 |
| **status** | text | `draft`, `submitted`, `approved`, `rejected`, `cancelled`. "Ordered" is derived from the PO's existence. |
| **revision** | int | Default 1. Incremented by `revise_purchase_request()`. |
| submitted_by | uuid | |
| submitted_at | timestamptz | |

**`purchase_request_items`** — header and lines are editable only while the PR is `draft` (trigger).

| Column | Type | Notes |
|---|---|---|
| **purchase_request_id** | uuid | FK, cascade |
| **line_no** | int | |
| **quotation_item_id** | uuid | FK. A trigger checks it belongs to the PR's quotation. |
| requirement_item_id, product_id, **category_id** | uuid | Copied |
| **description** | text | |
| **quantity** | numeric(14,3) | > 0 |
| **unit_id** | uuid | |
| **unit_price, discount_amount** | numeric(18,2) | Copied from the quotation line. Not editable. |
| line_total | numeric(18,2) | GENERATED |

**`approvals`** (imm, apart from the decision columns, which are set once by function)

| Column | Type | Notes |
|---|---|---|
| **purchase_request_id** | uuid | FK |
| **pr_revision** | int | UNIQUE `(purchase_request_id, pr_revision, step_no)` |
| **step_no** | smallint | Default 1 (future multi-level, D-01) |
| **decision** | text | `pending`, `approved`, `rejected`, `withdrawn`. Partial unique index: one `pending` per PR. |
| **snapshot** | jsonb | Full commercial content at submit: vendor, quotation, lines, charges, currency, totals, terms, flags |
| **snapshot_total** | numeric(18,2) | |
| **currency_code** | char(3) | |
| **submitted_by** | uuid | |
| **submitted_at** | timestamptz | |
| decided_by | uuid | The management approver (holds the `approver` role). CHECK `decided_by <> submitted_by` (BR-18); the function also checks the PR's `created_by`. |
| decided_on | date | Date of the signature on the paper document (Q-13) |
| recorded_by | uuid | The Procurement user who recorded the decision |
| evidence_document_id | uuid | FK → documents. The scanned signed PO. Required when `approved` (Q-13). |
| decided_at | timestamptz | |
| comment | text | CHECK: required, and not blank, when `rejected` |

### 3.7 Purchase orders

**`purchase_orders`** (std) — UNIQUE `(id, vendor_id, currency_code, company_id)`.

| Column | Type | Notes |
|---|---|---|
| po_number | text | The number on the externally prepared PO (D-32, D-45). Entered by Procurement. Unique. Required before `issued`. |
| purchase_request_id | uuid | UNIQUE (1:1, D-09). FK `(purchase_request_id, vendor_id, currency_code, company_id)` → purchase_requests. CHECK `purchase_request_id IS NOT NULL OR is_legacy`. |
| **company_id** | uuid | FK → companies. The issuing company, equal to the PR's (enforced by the composite FK). Required for legacy POs too. |
| **vendor_id** | uuid | |
| **currency_code** | char(3) | |
| **po_date** | date | |
| expected_delivery_date | date | |
| **discount_amount, tax_amount, shipping_amount, other_costs** | numeric(18,2) | Copied from the PR. Immutable. |
| exchange_rate_to_base | numeric(18,6) | Commitment rate (D-14) |
| exchange_rate_date | date | CHECK: both rate columns set, or both null |
| vendor_reference | text | The vendor's order or sales-contract number. Vendors quote it in payment remittance text (sample review S-7). |
| payment_terms, incoterm, incoterm_place | text | Copied from the PR |
| ship_via, ship_to, notes | text | As printed on the external PO |
| **status** | text | `draft`, `issued`, `closed`, `cancelled` (BR-24). Fulfilment and payment state are derived. `issue_purchase_order` requires `po_number` and an active `po_signed` document (the scanned PO). |
| issued_at | timestamptz | |
| issued_by | uuid | |
| status_reason | text | Required for `closed` and `cancelled` |
| **is_legacy** | boolean | Imported open POs (D-31) |

**`purchase_order_items`** — immutable after creation (lines are generated from the PR). UNIQUE `(id, purchase_order_id)`.

| Column | Type | Notes |
|---|---|---|
| **purchase_order_id** | uuid | FK, cascade |
| **line_no** | int | |
| purchase_request_item_id | uuid | UNIQUE. Null only for legacy POs. |
| requirement_item_id, product_id, **category_id** | uuid | |
| **tracking_type** | text | Snapshot of `products.tracking_type`, or `non_stock` when there is no product. It drives receiving effects. |
| **description** | text | |
| **quantity_ordered** | numeric(14,3) | > 0 |
| **unit_id** | uuid | Must equal the product's stock unit for `bulk` and `serial` |
| **unit_price, discount_amount** | numeric(18,2) | |
| line_total | numeric(18,2) | GENERATED |

### 3.8 Invoices and payments

**`invoices`** (std) — UNIQUE `(id, currency_code)`. Unique index `(vendor_id, lower(vendor_invoice_number))` (BR-29).

| Column | Type | Notes |
|---|---|---|
| purchase_order_id | uuid | Vendor invoices. FK `(purchase_order_id, vendor_id, currency_code, company_id)` → purchase_orders. |
| **company_id** | uuid | FK → companies. The billed company. For vendor invoices it equals the PO's company; for forwarder invoices it is chosen. |
| shipment_id | uuid | Forwarder invoices (D-40). The vendor must be the shipment's `forwarder_vendor_id`. CHECK: exactly one of `purchase_order_id` and `shipment_id`. |
| **vendor_id** | uuid | |
| **currency_code** | char(3) | |
| **vendor_invoice_number** | text | |
| **invoice_type** | text | `standard` or `down_payment` (D-10 confirmed: the down payment is deducted on the final invoice) |
| **invoice_date** | date | |
| due_date | date | |
| **subtotal, tax_amount, other_charges, total_amount** | numeric(18,2) | Entered from the vendor document. CHECK `total = subtotal + tax + other_charges`. |
| **withholding_tax_amount** | numeric(18,2) | Optional, default 0 (D-11 confirmed) |
| **down_payment_deducted** | numeric(18,2) | Default 0. Only on `standard` invoices. |
| payable_amount | numeric(18,2) | GENERATED `total − withholding − down_payment_deducted`. CHECK ≥ 0. |
| **status** | text | `recorded` or `cancelled`. Payment state is derived. |
| status_reason | text | Required for `cancelled`. Cancel is allowed only with no posted payments. |

The duplicate-number index is partial (`WHERE status <> 'cancelled'`), so a cancelled invoice's number can be recorded again. A standard invoice can deduct only the down payment invoiced on the same PO and not yet deducted (D-10).

Over-invoicing rule (D-13): for each PO, the sum of `(total_amount − down_payment_deducted)` over non-cancelled invoices must be ≤ the PO total. This is checked in `record_invoice()` while holding a lock on the PO row. Forwarder invoices on a shipment have no PO limit (Q-9).

**`payments`** (imm + void columns) — inserted only through `record_payment()`.

| Column | Type | Notes |
|---|---|---|
| **invoice_id** | uuid | FK `(invoice_id, currency_code)` → invoices. The payment is in the invoice currency, which equals the PO currency (D-15 confirmed). |
| **currency_code** | char(3) | |
| **payment_date** | date | |
| **amount** | numeric(18,2) | > 0. ≤ outstanding (checked with a lock). |
| **payment_method** | text | `bank_transfer`, `cash`, `card`, `other` |
| **payer_company_id** | uuid | FK → companies. The company whose account paid. Defaults to the invoice's company; may differ when another group company pays (sample review S-1, S-8). |
| payment_reference | text | Bank or SWIFT reference (e.g. MT103 field 20) |
| remittance_info, notes | text | Remittance text sent with the transfer (often the vendor order number) |
| charge_bearer | text | Optional: `OUR`, `SHA`, `BEN` (who pays bank charges, MT103 field 71A) |
| exchange_rate_to_base | numeric(18,6) | Actual rate (D-14) |
| exchange_rate_date | date | CHECK: both rate columns set, or both null |
| **status** | text | `posted` or `voided` |
| voided_at, voided_by, void_reason | | All required when voided (CHECK) |

### 3.9 Shipping and receiving

**`shipments`** (std) — inbound only, from vendor or principal to our warehouse (D-16 confirmed). Delivery to the client is another team's job. The POs in a shipment are derived from its items.

| Column | Type | Notes |
|---|---|---|
| **shipment_number** | text | Unique |
| forwarder_vendor_id | uuid | FK → vendors (`vendor_type = logistics`). Needed for forwarder invoices (D-40). |
| courier_or_forwarder, tracking_number, origin, destination | text | `courier_or_forwarder` is free text when the carrier is not a vendor record. `tracking_number` holds the AWB or B/L number. |
| transport_mode | text | `air`, `sea`, `courier`, `land` |
| carrier, flight_or_vessel | text | Airline or shipping line; flight or voyage |
| port_of_loading, port_of_discharge | text | E.g. Singapore, CGK |
| freight_terms | text | `prepaid` or `collect` |
| pieces | int | |
| gross_weight_kg, chargeable_weight_kg | numeric(12,2) | |
| dimensions | text | |
| hs_code | text | Customs tariff code |
| goods_description | text | Description as declared on the AWB |
| shipper_name, consignee_name, notify_party | text | Parties as printed on the AWB. Consignee may be another company than ours (Q-11). |
| target_ship_date | date | Requested shipping date given to vendor or forwarder |
| previous_shipment_id | uuid | FK → shipments. Links a leg to the leg before it (vendor → Singapore → Jakarta, Q-12). |
| etd, eta | date | |
| delivered_at | timestamptz | |
| **status** | text | `planned`, `in_transit`, `delivered`, `cancelled` |
| notes | text | |

**`shipment_items`** — UNIQUE `(shipment_id, purchase_order_item_id)`.

| Column | Type | Notes |
|---|---|---|
| **shipment_id** | uuid | FK → shipments. Lines may come from several POs (D-16). |
| **purchase_order_item_id** | uuid | FK → purchase_order_items |
| **quantity_shipped** | numeric(14,3) | > 0. Informational. It does not create stock. |

**`goods_receipts`** (std; status changes only through functions) — created by `record_goods_arrival()` and completed by `complete_inspection()` (D-18). UNIQUE `(id, purchase_order_id)`. One receipt per PO, so a multi-PO shipment produces one receipt per PO.

| Column | Type | Notes |
|---|---|---|
| **receipt_number** | text | Unique |
| **purchase_order_id** | uuid | |
| shipment_id | uuid | FK → shipments. A trigger checks that the shipment contains lines of this PO. |
| **receipt_type** | text | `warehouse` or `service_acceptance` (BR-43). No direct-to-site receipts (D-17). |
| **received_at** | timestamptz | |
| **received_by** | uuid | The physical receiver (may differ from `created_by`) |
| notes | text | |
| **status** | text | `pending_inspection`, `posted`, `voided`. Service acceptances are posted directly. |
| inspected_by | uuid | Who completed the inspection [Assumption: Warehouse; Q-7] |
| inspected_at | timestamptz | |
| voided_at, voided_by, void_reason | | |

**`goods_receipt_items`** — editable only until the inspection is complete

| Column | Type | Notes |
|---|---|---|
| **goods_receipt_id, purchase_order_id** | uuid | FK → goods_receipts `(id, purchase_order_id)` |
| **purchase_order_item_id** | uuid | FK → purchase_order_items `(id, purchase_order_id)` |
| **quantity_received** | numeric(14,3) | > 0. Counted at arrival. Received across non-void receipts ≤ open quantity (function, with lock). |
| quantity_accepted, quantity_rejected | numeric(14,3) | Set at inspection. ≥ 0, and accepted + rejected = received. Only accepted quantity creates stock. |
| location_id | uuid | Required when `receipt_type = warehouse` and the line is `bulk` or `serial` |
| **condition** | text | `good`, `damaged`, `incorrect`, `other` |
| notes | text | |

### 3.10 Inventory

**`stock_movements`** (imm) — inserted only by functions. This is the **source of truth** for stock.

| Column | Type | Notes |
|---|---|---|
| **product_id** | uuid | Product must be `bulk` or `serial` |
| **location_id** | uuid | |
| **movement_type** | text | See below |
| **quantity_delta** | numeric(14,3) | ≠ 0. The sign must match the type (CHECK). |
| **movement_date** | timestamptz | |
| goods_receipt_item_id | uuid | Required for `receipt` and `receipt_void` |
| project_id | uuid | Required for `issue` and `issue_return` |
| pic_name | text | Required for `issue`: the person in charge who takes the goods for delivery to the client (D-17) |
| stock_reservation_id | uuid | Set when an issue fulfils a reservation (D-20) |
| asset_id | uuid | Required for `serial` products, with \|delta\| = 1 (BR-50) |
| transfer_group_id | uuid | Required for `transfer_out` and `transfer_in`. Exactly two rows per group. |
| reason_category | text | `count_correction`, `damage`, `loss`, `other`. Required for adjustments. |
| reason | text | Required for adjustments and `receipt_void` |
| unit_cost | numeric(18,4) | Captured on `receipt` for future valuation (D-21) |
| currency_code | char(3) | Set together with `unit_cost` |

Movement types and signs:

| Positive (`+`) | Negative (`−`) |
|---|---|
| `opening_balance` | `receipt_void` |
| `receipt` | `issue` |
| `issue_return` | `transfer_out` |
| `transfer_in` | `adjustment_out` |
| `adjustment_in` | |

**`stock_balances`** — a derived projection, written only by an AFTER INSERT trigger on `stock_movements`.

| Column | Type | Notes |
|---|---|---|
| **product_id, location_id** | uuid | PK |
| **quantity** | numeric(14,3) | `CHECK (quantity >= 0)`. An issue that would go negative aborts the whole transaction. The upsert takes a row lock, so concurrent issues serialize. |
| **updated_at** | timestamptz | |

Reconciliation invariant (a test): `stock_balances.quantity = SUM(stock_movements.quantity_delta)` per product and location.

**`stock_reservations`** (std) — stock held for a project (D-20 confirmed). Bulk products only; serial units are reserved by setting the asset to `allocated` with a `project_id`.

| Column | Type | Notes |
|---|---|---|
| **product_id, location_id, project_id** | uuid | |
| **quantity** | numeric(14,3) | > 0 |
| **quantity_issued** | numeric(14,3) | Default 0. Maintained by `issue_stock`. |
| **status** | text | `active`, `fulfilled`, `released` |
| notes | text | |

Available stock = on hand − Σ(active reservation quantity − issued). `reserve_stock` locks the `stock_balances` row and refuses a reservation above available stock. An issue for project X may use X's reservation plus unreserved stock, never another project's reservation.

### 3.11 Assets and licenses

**`assets`** (std)

| Column | Type | Notes |
|---|---|---|
| asset_tag | text | Unique, optional (company label) |
| **product_id** | uuid | Product must be `serial` |
| **serial_number** | text | UNIQUE `(product_id, serial_number)`. The vendor serial when there is one; otherwise generated by the system (D-19). |
| **serial_source** | text | `vendor` or `internal` |
| **ownership** | text | `company` or `client_project` (D-22) |
| **status** | text | `in_stock`, `allocated`, `deployed`, `in_repair`, `retired` [Recommendation]. CHECK: `in_stock` requires `location_id`. |
| location_id, project_id, assigned_to | uuid | Current placement |
| purchase_order_item_id, goods_receipt_item_id | uuid | Purchase trace |
| vendor_id | uuid | Only for records without a PO (legacy). CHECK `purchase_order_item_id IS NULL OR vendor_id IS NULL`. |
| received_at | date | |
| condition, notes | text | |

**`licenses`** (std)

| Column | Type | Notes |
|---|---|---|
| **product_id** | uuid | Product with `tracking_type = license` |
| vendor_id | uuid | Same rule as assets |
| purchase_order_item_id, goods_receipt_item_id | uuid | |
| license_reference | text | Contract or subscription ID. Not a secret. |
| **license_type** | text | `subscription`, `perpetual`, `maintenance` [Recommendation]. CHECK `license_type = 'perpetual' OR expiry_date IS NOT NULL`. |
| quantity_seats | int | > 0 |
| start_date | date | |
| expiry_date | date | **Current** expiry. Changed only by `renew_license()` after creation. |
| renewal_terms | text | |
| renewal_period_months | smallint | |
| owner_id | uuid | Reminder recipient (D-25) |
| project_id | uuid | |
| client_reference | text | |
| **status** | text | `pending_activation`, `active`, `cancelled`. Expiry state is derived (BR-54). |
| credential_reference | text | Optional pointer to an external password manager. Secrets go in `license_credentials`. |
| notes | text | |

**`license_renewals`** (imm) — inserted only through `renew_license()`.

| Column | Type | Notes |
|---|---|---|
| **license_id** | uuid | |
| **renewal_date** | date | |
| previous_expiry_date | date | |
| **new_expiry_date** | date | CHECK `> previous_expiry_date` |
| purchase_order_id | uuid | D-24 |
| renewal_cost | numeric(18,2) | Commercial |
| currency_code | char(3) | CHECK: cost and currency both set, or both null |
| notes | text | |

**`license_credentials`** (std) — license keys and account passwords (D-23 confirmed).

| Column | Type | Notes |
|---|---|---|
| **license_id** | uuid | |
| **label** | text | E.g. "Admin console login" |
| username | text | Not secret |
| **vault_secret_id** | uuid | The secret is stored encrypted in Supabase Vault, never in this table |

No grants to `authenticated` on Vault. `reveal_license_credential(id)` (SECURITY DEFINER) returns the secret only to allowed roles [Assumption: Procurement and Admin; Q-8] and writes an audit row for every reveal. Secrets are excluded from audit data and exports.

### 3.12 Coordination

**`activities`** (std)

| Column | Type | Notes |
|---|---|---|
| **activity_type** | text | `meeting`, `call`, `email`, `site_visit`, `vendor_visit`, `note`, `other` |
| **title** | text | |
| **occurred_at** | timestamptz | |
| project_id, vendor_id, requirement_id, purchase_order_id | uuid | All optional links |
| **visibility** | text | `internal` or `commercial` (BR-60) |
| agenda, notes, decisions | text | |

**`activity_participants`** — **`activity_id`** (cascade), and exactly one of `user_id`, `vendor_contact_id`, `external_name` (CHECK `num_nonnulls(...) = 1`). Plus `external_organization`.

**`action_items`** (std)

| Column | Type | Notes |
|---|---|---|
| activity_id, project_id, vendor_id, requirement_id, purchase_order_id | uuid | Optional links |
| **title** | text | |
| description | text | |
| **assigned_to** | uuid | FK → profiles |
| due_date | date | |
| **priority** | text | `low`, `normal`, `high`, `urgent` |
| **status** | text | `open`, `in_progress`, `done`, `cancelled` |
| completed_at | timestamptz | Required when `done` |
| completion_notes | text | |

### 3.13 Platform

**`documents`** (imm + withdraw columns) — every file in storage has exactly one row.

| Column | Type | Notes |
|---|---|---|
| **document_type** | text | FK → document_types |
| **access_class** | text | `general`, `technical`, `commercial`, `financial`, `logistics`. Defaults from the type. Procurement may raise it, never lower it below the default (function). |
| **file_name** | text | Original name, for display |
| **storage_path** | text | UNIQUE. `{document_id}/{sanitized_name}` in the private bucket `documents`. |
| **mime_type** | text | Allow-list |
| **file_size** | bigint | ≤ 25 MB [Recommendation] |
| **version** | int | 1 + the version of the document it supersedes |
| supersedes_document_id | uuid | UNIQUE (linear version chain) |
| **status** | text | `pending_upload`, `active`, `withdrawn`. Files are never deleted (D-33). |
| withdrawn_at, withdrawn_by, withdraw_reason | | |
| document_number | text | E.g. AWB or invoice number on the paper |
| document_date | date | |
| vendor_id, project_id, requirement_id, rfq_id, quotation_id, technical_review_id, purchase_request_id, purchase_order_id, invoice_id, payment_id, shipment_id, goods_receipt_id, asset_id, license_id, activity_id | uuid | Exactly one is set: CHECK `num_nonnulls(...) = 1` |

**`notifications`** — `id`, **`user_id`**, **`type`**, **`title`**, `body`, `link_path`, `dedupe_key` (UNIQUE), `read_at`, `created_at`.

**`audit_logs`** — append-only and written only by the audit trigger (SECURITY DEFINER).

| Column | Type | Notes |
|---|---|---|
| **id** | bigint identity | PK |
| **occurred_at** | timestamptz | |
| actor_user_id | uuid | FK → profiles. `auth.uid()`. Null = system job or Auth trigger. |
| **table_name** | text | |
| record_id | text | Key of the changed row (`id`, or `code` / `user_id` for tables keyed otherwise) |
| **action** | text | `insert`, `update`, `delete` |
| before_data, after_data | jsonb | Secrets are never in audited tables: credentials live in Supabase Vault (D-23). The trigger accepts a per-table exclusion list for the future. |
| changed_columns | text[] | |

**`document_sequences`** — **`sequence_key`** text PK (e.g. `PO-2026`), **`last_value`** int. Written only by `next_document_number()` (`UPDATE … RETURNING` under a row lock, so no duplicates).

---

## 4. Derived views

Views use `security_invoker = true`, so the caller's RLS applies. The exceptions are the two **tracking views**, which are owned by a restricted owner role and expose only non-commercial columns (see `RLS_PERMISSION_MATRIX.md` §5).

| View | Purpose |
|---|---|
| `quotation_totals` | Subtotal = Σ line_total. Total = subtotal − discount + tax + shipping + other. Flags a mismatch with `stated_total_amount`. Flags expiry. |
| `purchase_request_totals` | Same formula on PR lines |
| `purchase_order_totals` | Same formula on PO lines. `total_base = total × exchange_rate_to_base` when a rate exists. |
| `po_line_progress` | Per PO line: ordered, shipped, received, awaiting inspection, accepted, rejected, open quantity (ordered − accepted, 0 if the PO is closed), received state |
| `po_financial_summary` | Per PO: total, net invoiced Σ(total − down_payment_deducted), paid Σ(posted payments), outstanding |
| `invoice_balances` | Payable, paid (posted only), outstanding, `payment_state` (`unpaid`, `partially_paid`, `paid`), `is_overdue` (due_date < today in Asia/Jakarta and outstanding > 0) |
| `requirement_item_progress` | The derived stage per requirement item (BR-01), from quotations, reviews, PR, PO and receipts |
| `license_overview` | `days_to_expiry`, `expiry_state` (`perpetual`, `active`, `expiring_90`, `expiring_60`, `expiring_30`, `expired`) |
| `stock_on_hand` | Balances joined with product and location: on hand, reserved, available. `low_stock` flag on the total per product. |
| `spend_committed`, `spend_invoiced`, `spend_paid` | Report facts per D-47, with currency and an optional base-currency amount. Grouped by currency (USD and IDR side by side, D-44). Never summed across currencies. The IDR-consolidated figure uses recorded rates (D-14; Q-6). |
| `quotation_technical_lines` *(tracking view)* | Quotation lines **without** price columns, for R&D and Developer (D-06) |
| `po_tracking` *(tracking view)* | PO header and lines **without** amounts, for Project, Shipping and Warehouse (D-26) |

---

## 5. Operations that require database-level atomicity

Each operation is a single PostgreSQL function, called through `supabase.rpc()`. Each runs in one transaction. Workflow functions are `SECURITY DEFINER` with `SET search_path = ''`. Each starts with an explicit role check (`app.require_role(...)`) and takes row locks (`SELECT … FOR UPDATE`) on the header it changes.

| Function | Atomic effect | Key checks |
|---|---|---|
| `next_document_number(type)` | Increment the counter and return the formatted code | Row lock on the sequence |
| `submit_requirement`, `accept_requirement`, `reject_requirement`, `cancel_requirement`, `complete_requirement` | Status change + code assignment | Allowed transitions. Cancel only with no open PR or PO (BR-70). |
| `create_quotation_revision(quotation_id)` | Copy header and lines → new row. Old row → `superseded`. | Old row is `active` |
| `request_technical_review`, `decide_technical_review` | Insert a pending review / set the decision, reviewer and time | The reviewer's role matches the department. A decided review is immutable. |
| `submit_purchase_request(pr_id)` | Assign the number, set `submitted`, insert an `approvals` row with the snapshot | Has lines. Currency = the quotation's. Quotation `active`. Technical review gate (D-05). Vendor not blocked. Justification present. Expired quote acknowledged (D-38). |
| `recall_purchase_request(pr_id)` | `approvals.pending` → `withdrawn`. PR → `draft`. | The caller is Procurement |
| `record_signed_po(pr_id, approver_id, decided_on, po_number, po_date, document_id)` | Approval → `approved` with evidence; PR → `approved`; create the PO from the PR lines with the external number, status `issued` | Caller is Procurement. Approver holds the `approver` role and is not the PR's creator or submitter. Document is an active `po_signed`. PR is `submitted`. (Q-13) |
| `record_rejection(pr_id, approver_id, decided_on, comment)` | Approval → `rejected`; PR → `rejected` | Caller is Procurement. Comment required. |
| `revise_purchase_request(pr_id)` | PR → `draft`, `revision + 1` | No PO exists |
| `create_purchase_order(pr_id, po_date, …)` (internal, called by `record_signed_po`) | Insert the PO and generate all lines from the PR lines | PR `approved`. The approval for the current revision is `approved`. The snapshot matches the current PR (defense in depth). No existing PO. |
| `issue_purchase_order`, `cancel_purchase_order`, `close_purchase_order` | Status + reason | Issue: external `po_number` and a scanned PO document (D-45). Cancel: no receipts and no recorded invoices (D-41). |
| `record_invoice(...)`, `cancel_invoice(...)` | Insert or cancel | The PO is issued or closed. Cumulative net invoiced ≤ PO total (D-13, PO row locked). No duplicate number. Cancel only with no posted payments. |
| `record_payment(...)` | Insert the payment | Invoice `recorded`. Amount ≤ outstanding (invoice row locked) (D-13) |
| `void_payment(payment_id, reason)` | Set the void columns | Posted. Reason present. |
| `record_goods_arrival(po_id, shipment_id, type, lines)` | Insert the receipt (`pending_inspection`) and lines with received quantity. A `service_acceptance` is posted directly and creates no stock. | PO issued. Received ≤ open quantity per line (lines locked). |
| `complete_inspection(receipt_id, lines, serials)` | Set accepted and rejected quantities; receipt → `posted`. `bulk` and `serial` lines: `receipt` movements (→ balances). `serial` lines: assets (vendor serial, or generated when missing) and per-asset movements. `license` lines: optionally create the license. | Receipt `pending_inspection`. Accepted + rejected = received. Serial count = accepted quantity, unique. Location present. |
| `void_goods_receipt(id, reason)` | Mark voided, insert `receipt_void` movements, retire the created assets | The stock is still on hand (the balance CHECK enforces this) |
| `reserve_stock`, `release_reservation`, `issue_stock`, `return_stock`, `transfer_stock`, `adjust_stock` | Insert reservations or movements (a transfer inserts two rows). Update asset location and status for serial products. | Warehouse role (reservations: also Procurement). Reason on adjustments. PIC on issues. Non-negative balance. Never uses another project's reservation. |
| `renew_license(license_id, new_expiry, po_id, cost, …)` | Insert the renewal and update `licenses.expiry_date` | new > current |
| `save_license_credential`, `reveal_license_credential` | Write the secret to Vault / return it | Allowed roles only (Q-8). Every reveal is audited. |
| `generate_due_notifications()` | Insert notifications for the 90/60/30-day license thresholds, invoices due, and overdue action items | Idempotent through `dedupe_key`. Run daily by `pg_cron`. |

Triggers (non-business logic only):

- `set_updated_at`
- `audit_row_change`
- `profiles` creation on `auth.users` insert
- `stock_balances` maintenance
- Draft-only edit locks on PR, PR items and quotation items
- Immutability guards on decided reviews, approvals, PO lines, payments, receipts and movements
- Same-requirement checks where a composite foreign key is not possible

---

## 6. Index recommendations

PostgreSQL does **not** index foreign keys automatically. Rule: **every foreign-key column gets an index** unless it is the leading column of an existing unique index or PK.

Additional indexes:

| Table | Index | Serves |
|---|---|---|
| `vendors` | GIN trigram on `name` (`pg_trgm`) | Duplicate search on create (BR-73) |
| `vendors` | unique `lower(tax_id)` where not null | Duplicate prevention |
| `requirements` | `(status, required_by_date)` | Queues |
| `requirements` | `(project_id)` | Project tab |
| `technical_reviews` | `(department, status)` where status in (`pending`, `in_review`) | Reviewer queue |
| `purchase_requests` | `(status)` where status = `submitted` | Awaiting signed PO |
| `approvals` | unique `(purchase_request_id)` where decision = `pending` | One pending decision |
| `purchase_orders` | `(status, po_date)`, `(vendor_id, po_date)`, `(company_id, po_date)` | Lists, spend reports, company filter |
| `invoices` | unique `(vendor_id, lower(vendor_invoice_number))` | Duplicate invoices |
| `invoices` | `(due_date)` where status = `recorded` | Payment due |
| `payments` | `(invoice_id)` where status = `posted` | Balances |
| `payments` | `(payment_date)` | Paid spend |
| `shipments` | `(status, eta)` | Incoming shipments |
| `goods_receipt_items` | `(purchase_order_item_id)` | Line progress |
| `stock_movements` | `(product_id, location_id, movement_date)`, `(project_id)` where not null, `(movement_type, movement_date)` | Ledger, project issue, adjustment report |
| `stock_reservations` | `(product_id, location_id)` where status = `active`; `(project_id)` | Available stock, project tab |
| `assets` | unique `(product_id, serial_number)`; `lower(serial_number)` | Serial search |
| `licenses` | `(expiry_date)` where status = `active` | Expiry queue and cron job |
| `action_items` | `(assigned_to, status, due_date)` | My tasks |
| `notifications` | `(user_id, read_at, created_at desc)`; unique `dedupe_key` | Bell, idempotency |
| `audit_logs` | `(table_name, record_id, occurred_at desc)`, `(actor_user_id, occurred_at desc)` | History tab, audit search |
| `documents` | partial index on each parent foreign key where not null | Documents tabs |
| `user_roles` | PK `(user_id, role_code)` | RLS helpers. This is the hottest lookup. |

At 5–15 users and an estimated low thousands of transactions a year, no partitioning, materialized views or caching layer is needed.

---

## 7. Entity relationship diagrams

The ERD is split by domain for readability. Lookup foreign keys to `currencies`, `units`, `categories` and `profiles` (`created_by`, …) are omitted except where they carry meaning.

### 7.1 Identity, master data, vendors, projects

```mermaid
erDiagram
  profiles ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  departments ||--o{ profiles : contains
  companies ||--o{ purchase_requests : buys
  companies ||--o{ purchase_orders : issues
  companies ||--o{ payments : pays
  projects ||--o{ project_members : has
  profiles ||--o{ project_members : joins
  profiles ||--o{ projects : manages
  vendors ||--o{ vendor_contacts : has
  vendors ||--o{ vendor_bank_accounts : "paid to"
  vendors ||--o{ vendor_categories : tagged
  categories ||--o{ vendor_categories : tags
  categories ||--o{ products : classifies
  units ||--o{ products : "stock unit"
```

### 7.2 Sourcing, approval, purchase order

```mermaid
erDiagram
  projects |o--o{ requirements : "has (null = internal)"
  requirements ||--|{ requirement_items : contains
  products |o--o{ requirement_items : references
  requirements ||--o{ rfqs : "sourced via"
  vendors ||--o{ rfqs : receives
  requirements ||--o{ quotations : receives
  vendors ||--o{ quotations : submits
  rfqs |o--o{ quotations : "answered by"
  quotations |o--o| quotations : supersedes
  quotations ||--|{ quotation_items : contains
  requirement_items |o--o{ quotation_items : "offered as"
  requirements ||--o{ technical_reviews : reviewed
  quotations |o--o{ technical_reviews : "reviewed revision"
  requirements ||--o{ purchase_requests : "awarded via"
  quotations ||--o{ purchase_requests : selected
  purchase_requests ||--|{ purchase_request_items : contains
  quotation_items ||--o{ purchase_request_items : "bought as"
  purchase_requests ||--o{ approvals : "decided by"
  purchase_requests ||--o| purchase_orders : authorizes
  vendors ||--o{ purchase_orders : receives
  purchase_orders ||--|{ purchase_order_items : contains
  purchase_request_items ||--o| purchase_order_items : "ordered as"
```

### 7.3 Finance, logistics, inventory, assets, licenses

```mermaid
erDiagram
  purchase_orders |o--o{ invoices : billed
  shipments |o--o{ invoices : "forwarder invoice"
  invoices ||--o{ payments : "paid by"
  vendors |o--o{ shipments : forwards
  shipments ||--|{ shipment_items : contains
  purchase_order_items ||--o{ shipment_items : "shipped as"
  purchase_orders ||--o{ goods_receipts : "received via"
  shipments |o--o{ goods_receipts : "arrives as"
  goods_receipts ||--|{ goods_receipt_items : contains
  purchase_order_items ||--o{ goods_receipt_items : "received as"
  goods_receipt_items |o--o{ stock_movements : creates
  products ||--o{ stock_movements : moves
  inventory_locations ||--o{ stock_movements : at
  projects |o--o{ stock_movements : "issued to"
  products ||--o{ stock_balances : "balance of"
  inventory_locations ||--o{ stock_balances : holds
  projects ||--o{ stock_reservations : reserves
  products ||--o{ stock_reservations : "reserved as"
  products ||--o{ assets : "serial unit of"
  goods_receipt_items |o--o{ assets : registers
  assets |o--o{ stock_movements : "moved as"
  projects |o--o{ assets : "allocated to"
  products ||--o{ licenses : "licensed product"
  purchase_order_items |o--o{ licenses : "bought as"
  licenses ||--o{ license_renewals : "renewed by"
  licenses ||--o{ license_credentials : "secured by"
  purchase_orders |o--o{ license_renewals : "renewal PO"
```

### 7.4 Coordination and platform

```mermaid
erDiagram
  activities ||--o{ activity_participants : includes
  profiles |o--o{ activity_participants : attends
  vendor_contacts |o--o{ activity_participants : attends
  projects |o--o{ activities : about
  vendors |o--o{ activities : about
  requirements |o--o{ activities : about
  activities |o--o{ action_items : generates
  profiles ||--o{ action_items : "assigned to"
  document_types ||--o{ documents : types
  documents |o--o| documents : supersedes
  profiles ||--o{ notifications : receives
  profiles |o--o{ audit_logs : performs
```

`documents` has an exclusive-arc foreign key (exactly one of 15 parents). It is not drawn, to keep the diagram legible.

---

## 8. Data integrity tests to write with the migrations

These form the pgTAP suite; see `TECHNICAL_ARCHITECTURE.md` §12.

1. A PO cannot be created unless the PR's current-revision approval is `approved`.
2. Editing PR lines or the PR header after submit fails.
3. An approver cannot decide their own PR. Rejecting without a comment fails.
4. Payments above the outstanding amount fail, including two concurrent payments.
5. Cumulative net invoices above the PO total fail. A duplicate vendor invoice number fails.
6. Receipt accepted quantity above the open quantity fails. The serial count must match.
7. A stock issue below zero fails, including concurrent issues. `stock_balances` equals Σ movements.
8. A quotation, invoice or payment currency mismatch with its parent fails (composite foreign keys).
9. Transfers produce exactly two movements with opposite deltas.
10. `renew_license` updates the expiry and the history atomically. A new expiry ≤ the old one fails.
11. Audit rows are written with the correct actor for each business table. Users cannot update or delete them.
12. No aggregate view sums across currencies (each groups by `currency_code`).
13. No stock or assets are created before inspection. Accepted + rejected = received.
14. A reservation above available stock fails. An issue cannot consume another project's reservation.
15. Credential secrets are never readable through tables, views, exports or audit rows. Each reveal writes an audit row.
16. A PO cannot be issued without its external number and a scanned PO document.
17. A PO's company equals its PR's company, and a vendor invoice's company equals its PO's company. An inactive company cannot be chosen on a new PR.
