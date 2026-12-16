# Requirement Review — Procurement Management System

| | |
|---|---|
| Status | Draft for business-owner review. Not approved. |
| Source reviewed | `docs/PRD.md` v1.0 (15 Dec 2026), read in full |
| Review date | 15 Dec 2026 |
| Companion documents | `OPEN_DECISIONS.md`, `IMPROVED_IA.md`, `DATABASE_SCHEMA.md`, `RLS_PERMISSION_MATRIX.md`, `TECHNICAL_ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md` |

**Labels used in every review document**

- **[Confirmed]**: a confirmed business decision listed in PRD §1.1.
- **[PRD]**: stated in the PRD but not marked as confirmed.
- **[Recommendation]**: proposed by this review. It needs business-owner approval.
- **[Assumption]**: a working assumption for prototyping only. It must not reach production unless it is confirmed.
- `D-xx` refers to a decision in `OPEN_DECISIONS.md`. `BR-xx` refers to a finding in this document.

---

## 1. Repository state (Step 1)

| Item | Finding |
|---|---|
| Files present | `docs/PRD.md` only |
| Git repository | **None.** The folder is not under version control. |
| Next.js project | None: no `package.json`, `next.config.*` or `src/` |
| Supabase configuration | None: no `supabase/` folder and no migrations |
| Environment files | None |
| Existing docs | `docs/PRD.md` only. This review overwrote nothing. |
| PRD location | `docs/PRD.md`, not the repository root |

Notes:

- PRD §14 also asks for `docs/TEST_STRATEGY.md`. The current brief does not list it. The test strategy is in `TECHNICAL_ARCHITECTURE.md` §12 and in each milestone of `IMPLEMENTATION_PLAN.md`. It can be split into its own file on request.
- PRD §14 asks for an implementation plan for Milestones 0–1 only. `IMPLEMENTATION_PLAN.md` details M0–M1 fully and outlines M2–M8.

---

## 2. Overall assessment

The PRD is well above average for an internal tool. It already contains the right instincts:

- Derived reports
- Immutable payments and stock movements
- Approval locking
- Separate currencies, never summed
- Private storage
- RLS
- A modular monolith

Its weaknesses fall into four areas.

1. **Lifecycle states are under-specified or overloaded.** The requirement status list mixes the requirement's own lifecycle with downstream PR, PO and receiving progress. PO, shipment, asset, project and vendor statuses are not defined at all. License statuses mix stored and time-derived states.
2. **Line-level links are missing in places where partial flows need them.** There are no purchase-request items and no shipment items. The receiving location is on the receipt header, but it belongs on each line. Without these, split awards, partial shipments and partial receiving cannot be traced line by line.
3. **Money rules stop at the happy path.** Down payments, withholding tax, over-invoicing, payment voids, payment currency and third-party freight and customs costs are not defined. In an Indonesian integrator context, these are everyday cases.
4. **The data-model drafts contradict themselves in several places** (§4). Examples:
   - ERD relationships differ from the table definitions.
   - There are three separate mechanisms for documents.
   - There are two separate tables for meetings and activities.

None of these are fatal. Most are resolved by the schema changes in `DATABASE_SCHEMA.md`. About ten need a business decision before the affected milestone. Four need a decision before Milestone 1 (§7).

---

## 3. Workflow map (Step 2)

| # | Stage | Owner role | Main record | Starts when | Ends when | Can be skipped? |
|---|---|---|---|---|---|---|
| 1 | Requirement intake | Project, Procurement, or any department | `requirements`, `requirement_items` | Need identified | Procurement accepts or rejects (D-36) | No |
| 2 | Sourcing | Procurement | `activities`, `rfqs` | Requirement accepted | Quotations received | RFQ optional (BR-06) |
| 3 | Quotation | Procurement | `quotations`, `quotation_items` | Vendor responds | Quotation recorded | No |
| 4 | Comparison | Procurement | derived view | ≥1 quotation | Vendor or lines selected | Single-quote allowed (D-35) |
| 5 | Technical review | R&D, Developer | `technical_reviews` | Procurement requests review | Accepted, accepted with changes, or rejected | If policy is `none` (D-05) |
| 6 | Purchase request | Procurement | `purchase_requests`, `purchase_request_items` | Reviews pass | Submitted | No |
| 7 | Approval | Management / Approver | `approvals` | Submitted | Approved or rejected | Only if D-01 adds thresholds |
| 8 | Purchase order | Procurement | `purchase_orders`, `purchase_order_items` | PR approved | Issued | No |
| 9 | Invoice | Procurement (D-12 confirmed) | `invoices` | Vendor bills | Recorded | No |
| 10 | Payment | Procurement records after offline payment approval (D-12 confirmed) | `payments` | Invoice due | Outstanding = 0 | No |
| 11 | Shipment | Shipping | `shipments`, `shipment_items` | PO issued | Delivered | Yes for services, licenses and local hand-delivery |
| 12 | Receiving / acceptance | Warehouse (goods), Procurement or Project (services) | `goods_receipts`, `goods_receipt_items` | Goods or service delivered | Accepted quantity posted | No: services post an acceptance (BR-43) |
| 13 | Stock and assets | Warehouse | `stock_movements`, `assets` | Receipt posted | Stock and assets created | Non-stock lines create no stock |
| 14 | License | Procurement | `licenses`, `license_renewals` | License line received | Active | Only for license lines |
| 15 | Close-out | Procurement | derived | All lines received or closed and invoices paid | Requirement `completed` | No |

```mermaid
flowchart LR
  REQ[Requirement] --> RFQ[RFQ optional]
  REQ --> Q[Quotation]
  RFQ --> Q
  Q --> TR[Technical review]
  Q --> PR[Purchase request]
  TR -->|gate| PR
  PR --> AP[Approval]
  AP -->|approved| PO[Purchase order]
  PO --> INV[Invoice] --> PAY[Payment]
  PO --> SHP[Shipment] --> GR[Goods receipt]
  PO --> GR
  GR --> SM[Stock movement]
  GR --> AS[Asset]
  GR --> LIC[License]
  LIC --> REN[License renewal]
```

---

## 4. PRD internal inconsistencies

| # | PRD location | Inconsistency | Resolution [Recommendation] |
|---|---|---|---|
| I-1 | §6.2 vs §6.3 `rfqs` | The ERD has `PROJECTS ||--o{ RFQS`. The table definition has `rfqs.requirement_id`. | An RFQ belongs to a requirement. Its project is derived. |
| I-2 | §6.2 vs §6.3 `quotation_items` | The ERD has `REQUIREMENTS ||--o{ QUOTATION_ITEMS`. The table definition has `requirement_item_id`. | Link at the requirement-item level. |
| I-3 | §3.3 step 1 vs §6.3 `purchase_requests` | "selected vendor quotation(s)" (plural) vs a single `selected_quotation_id` | One PR = one vendor = one quotation. A split award becomes several PRs (BR-16). |
| I-4 | §4.2 vs §4.6/§4.7 | Requirement statuses include `Awaiting Approval`, `Approved`, `Ordered` and `Partially Received`, which belong to the PR, PO and receipt | Narrow the requirement status. Derive progress (BR-01). |
| I-5 | §4.10 | `Expiring Soon` and `Expired` are statuses, but "90/60/30 are thresholds, not statuses". `Renewed` contradicts keeping renewal history on the same license. | Store `pending_activation`, `active` and `cancelled`. Derive expiry state (BR-54). |
| I-6 | §5.1, §6.3 | `vendor_activities`, `meetings` (which also has `activity_type`) and IA "Activities" vs "Meetings" all overlap | One `activities` table (BR-59) |
| I-7 | §6.3 | Three document mechanisms: `document_path` columns, `shipment_documents` and generic `attachments` | One `documents` table with typed parent foreign keys (BR-70) |
| I-8 | §6.3 | `unit_id` on requirement items, but free-text `unit` on quotation and PO items | `unit_id` everywhere (BR-05) |
| I-9 | §6.3 | `vendor_id` repeated on quotations, invoices, shipments and assets, where it can be derived from the parent | Drop it where derivable. Where kept for query speed, constrain it with a composite foreign key (see `DATABASE_SCHEMA.md` §2) |
| I-10 | §6.3 | `purchase_orders.project_id` duplicates the requirement's project, and conflicts with multi-project POs (§6.4 Q2) | Derive the project. Decide allocation in D-08. |
| I-11 | §6.3 | `goods_receipts.warehouse_location_id` is on the header, but lines can go to different locations | Location per receipt line |
| I-12 | §6.3 | Tax exists on both `quotation_items.tax_amount` and the quotation header: a double-count risk | Header-level tax only for MVP (BR-12) |
| I-13 | §6.3 | `purchase_requests.approved_at` duplicates the `approvals` record | Derive it from `approvals` |
| I-14 | §5.1 Settings | "Roles & Permissions" and "Approval Settings" imply configurable permissions and approval rules. §6.3 says a fixed role matrix is enough for MVP. | Fixed roles. Settings shows role *assignment* only (BR-18, D-01) |
| I-15 | §6.2 | `SHIPMENTS ||--o{ GOODS_RECEIPTS` implies a receipt always comes from a shipment, but `shipment_id` is nullable | Receipts belong to a PO. The shipment link is optional. |
| I-16 | §4.9 vs §6.3 | Movement types `StockIn`/`StockOut` have no type for opening balance, project issue or returns | Extended movement types (BR-47) |
| I-17 | §14 | The deliverables list differs from the current brief (`TEST_STRATEGY.md`) | See §1 |

---

## 5. Findings by area

Format: **Problem · Why it matters · Recommendation · Blocks MVP?**

"Blocks MVP" values:

- **Yes – before Mx**: the schema or behavior of that milestone cannot be finalized without it.
- **No**: can follow a documented default.

### 5.1 Requirements and intake

**BR-01 — Requirement status is overloaded**

- **Problem:** The 13 statuses in §4.2 mix the requirement's own lifecycle with the PR, approval, PO and receiving stages. One requirement can have several quotations, PRs and POs, some for some items only (split award, partial receiving). A single stored status cannot represent this, and it will drift from the child records.
- **Why it matters:** Reports and dashboards will disagree with detail pages. This breaks the PRD's own principle that reports are derived from transactions.
- **Recommendation:**
  - Store only `draft`, `submitted`, `in_progress`, `completed`, `rejected` and `cancelled` on the requirement.
  - Compute a **progress stage per item** from child records: Sourcing → Quoted → Under technical review → Awaiting approval → Approved → Ordered → Partially received → Received.
  - Roll the item stages up for display.
- **Blocks MVP:** Yes – before M2 (schema).

**BR-02 — Intake ownership undefined**

- **Problem:** The PRD does not say:
  - Who may create requirements: "Project users can create requirements" — only them?
  - Whether Procurement can reject or return a requirement, and what the `Rejected` requirement status means. The only rejection defined is the approver rejecting a PR.
  - Who creates **projects**.
- **Why it matters:** RLS insert policies and the first screens depend on it.
- **Recommendation:**
  - Any active user can create a requirement.
  - Procurement accepts it (`in_progress`) or rejects it with a comment.
  - Procurement, Project and Admin create projects.
- **Blocks MVP:** Yes – before M2 (D-36).

**BR-03 — Internal and non-project purchases must be explicit**

- **Problem:** `project_id` is nullable, but a null value cannot tell "internal purchase" apart from "forgot to link".
- **Why it matters:** This violates principle §1.2 ("explicitly identified internal/non-project").
- **Recommendation:** Add `is_internal boolean` with the check `(project_id IS NULL) = is_internal`.
- **Blocks MVP:** No.

**BR-04 — Item-level cancellation and partial fulfilment**

- **Problem:** No way is defined to drop one item from a requirement while the others continue.
- **Why it matters:** Close-out logic and the "completed" state stay ambiguous.
- **Recommendation:** `requirement_items.is_cancelled`, with a reason. A requirement is completable when every item is received, closed or cancelled.
- **Blocks MVP:** No.

**BR-05 — Units are inconsistent and have no conversion**

- **Problem:** Units are free text in some tables and a foreign key in others. Vendors quote per box while the warehouse counts per piece.
- **Why it matters:** Stock quantities become wrong.
- **Recommendation:**
  - `unit_id` foreign key on every line.
  - For stock-tracked products, the PO line must use the product's stock unit.
  - No unit conversion in MVP (D-39).
- **Blocks MVP:** No.

### 5.2 Sourcing, RFQ and quotations

**BR-06 — Quotations received without an RFQ**

- **Problem:** The PRD only models quotations reached via `rfq_id`. In practice, quotes arrive by WhatsApp, phone or vendor initiative.
- **Why it matters:** Forcing a fake RFQ adds data-entry friction. Users will skip the system.
- **Recommendation:**
  - The quotation links directly to `requirement_id` and `vendor_id`. `rfq_id` is optional.
  - If `rfq_id` is set, a composite foreign key ensures it is the same requirement and vendor.
- **Blocks MVP:** No.

**BR-07 — Quotation lines do not map one-to-one to requirement items**

- **Problem:** Vendors offer alternatives, bundles or extra lines such as installation.
- **Why it matters:** The comparison view becomes misleading.
- **Recommendation:**
  - `quotation_items.requirement_item_id` is nullable.
  - The comparison groups by requirement item. Unmatched lines are shown in an "Other / alternative lines" band.
  - The requirement item must belong to the same requirement as the quotation (trigger).
- **Blocks MVP:** No.

**BR-08 — Quotation revision rules**

- **Problem:** "Preserve previous versions" with no rule for which version is current.
- **Why it matters:** Two revisions could both be selected.
- **Recommendation:**
  - `supersedes_quotation_id` is UNIQUE, so the chain cannot branch.
  - Creating a revision marks the previous one `superseded` in the same transaction.
  - Only `active` quotations can be selected on a PR.
- **Blocks MVP:** No.

**BR-09 — Comparison across currencies and non-price factors**

- **Problem:** Comparing a USD quote with an IDR quote needs a conversion. Lead time and warranty are free text, so they cannot be sorted.
- **Why it matters:** The comparison cannot rank vendors by cost or lead time.
- **Recommendation:**
  - Show original currencies side by side.
  - Allow an *indicative* user-entered rate on the comparison screen only. It is not stored as a fact.
  - Add an optional `lead_time_days` integer next to the free-text term.
- **Blocks MVP:** No.

**BR-10 — Quotation validity expiry**

- **Problem:** No rule for a quotation that expires before submission, approval or PO.
- **Why it matters:** The PO price may no longer be honoured.
- **Recommendation:**
  - Warn at PR submission and record the acknowledgement on the PR.
  - Show an "expired quote" flag to the approver.
  - Do not hard-block (D-38).
- **Blocks MVP:** No.

**BR-11 — Where "selected quotation" and the rationale live**

- **Problem:** The PRD stores selection on the quotation (`status`) and also on the PR.
- **Why it matters:** Two sources of truth.
- **Recommendation:**
  - Selection is the PR's `quotation_id`. The rationale is `purchase_requests.selection_rationale`.
  - The quotation status only tracks `active`, `superseded` or `withdrawn`. "Selected" is derived.
- **Blocks MVP:** No.

**BR-12 — Header vs line amounts**

- **Problem:** Tax and discount exist at both line and header level. Vendor-stated totals can differ from computed totals by rounding.
- **Why it matters:** Double counting, and comparisons that do not match the PDF.
- **Recommendation:**
  - Line total = qty × unit price − line discount, as a generated column.
  - Header holds tax, shipping, other costs and a header discount.
  - Totals are computed in a view.
  - Optional `stated_total_amount` on the quotation, with a UI warning on mismatch.
- **Blocks MVP:** Yes – before M3.

### 5.3 Technical review

**BR-13 — When review is mandatory, and the gate rule**

- **Problem:** The flowchart gates the PR on technical acceptance. The PRD does not say:
  - Whether every purchase needs it (consumables? renewals?).
  - Which department (R&D, Developer, both).
  - Whether `Accepted with Changes` passes the gate.
- **Why it matters:** PR submission logic cannot be built.
- **Recommendation:**
  - Procurement sets `technical_review_policy` on the requirement: `none`, `rnd`, `developer` or `both`.
  - PR submission requires that, for each required department, the latest decided review on the selected quotation's revision chain is `accepted` or `accepted_with_changes`.
  - The approver sees "with changes" notes.
- **Blocks MVP:** Yes – before M3 (D-05).

**BR-14 — Review target and re-review after a revision**

- **Problem:** Reviews are keyed to `requirement_id` with an optional `quotation_id`. A price-only revision should not force a new technical review, but a spec change should.
- **Why it matters:** Either needless re-review or stale approvals.
- **Recommendation:**
  - The review targets a quotation revision. The gate evaluates the whole revision chain.
  - Procurement can request re-review, which creates a new `pending` review row.
  - Decided reviews are immutable. History = all rows.
- **Blocks MVP:** No.

**BR-15 — Reviewers would see prices**

- **Problem:** Quotation PDFs contain prices. If R&D and Developer read quotations, they see commercial data. §3.2 only says they cannot *edit* it.
- **Why it matters:** RLS design. Row-level security cannot hide columns.
- **Recommendation:**
  - Reviewers get a non-price "technical view" of quotation lines through a dedicated read model.
  - Vendors' datasheets and proposals are uploaded as `technical` documents. The priced quotation PDF is `commercial`.
- **Blocks MVP:** Yes – before M1 (RLS baseline, D-06).

### 5.4 Purchase request and approval

**BR-16 — Purchase-request items are missing**

- **Problem:** The PR has only a total. A split award (items 1–2 from vendor A, item 3 from vendor B) or a partial quantity cannot be expressed.
- **Why it matters:** The approval snapshot, PO generation and traceability all need lines.
- **Recommendation:**
  - Add `purchase_request_items`, copied from the selected quotation's lines (the subset and quantities are editable while in draft).
  - One PR = one vendor = one quotation. A requirement can have several PRs.
- **Blocks MVP:** Yes – before M4 (D-07).

**BR-17 — Approval lock mechanism**

- **Problem:** §6.3 offers "snapshot *or* guarantee" without choosing.
- **Why it matters:** Approved values could change silently, which is the PRD's top approval risk.
- **Recommendation:**
  - PR and PR items are editable only in `draft`. A database trigger enforces this.
  - Submitting writes an `approvals` row with a JSON snapshot of all commercial fields for the PR's current `revision`.
  - **Revise** on an approved PR without a PO moves it back to `draft`, increments `revision` and needs new approval.
  - **Recall** of a submitted PR marks the pending approval `withdrawn`.
  - PO creation verifies that the approval for the current revision is `approved`.
- **Blocks MVP:** Yes – before M4.

**BR-18 — Self-approval and segregation of duties**

- **Problem:** Users can hold several roles. The head of procurement may also be the approver. "Unless explicitly granted an exception" is undefined.
- **Why it matters:** The control is meaningless if the submitter approves their own request.
- **Recommendation:**
  - The database function rejects a decision where the approver is the PR's submitter or creator.
  - No exception mechanism in MVP (D-03).
- **Blocks MVP:** Yes – before M4.

**BR-19 — Approver assignment and availability**

- **Problem:** The approver is fixed or per request (Q2). There is no backup when the approver is away.
- **Why it matters:** A single approver on leave stops all purchasing.
- **Recommendation:**
  - Any active user with the `approver` role may decide.
  - Configure at least two approvers.
  - No delegation feature in MVP (D-02, D-04).
- **Blocks MVP:** Yes – before M4.

**BR-20 — Approval thresholds**

- **Problem:** The approval rule is open: all requests, or only above a threshold (Q1)?
- **Why it matters:** It determines the approval schema and the PR submission flow.
- **Recommendation:**
  - All PRs need one approval [PRD MVP assumption].
  - The schema keeps `step_no` so thresholds and levels can be added later without migration pain.
- **Blocks MVP:** Yes – before M4 (D-01).

**BR-21 — The "key commercial fields" list is not defined**

- **Problem:** §4.6 names price, vendor, currency, quantity and total. Payment terms, delivery terms, tax and shipping are not named.
- **Why it matters:** These fields can change cost materially.
- **Recommendation:** Lock everything on the PR and its items once it is submitted. Any change means revise and re-approve.
- **Blocks MVP:** No.

**BR-22 — Urgent, small or after-the-fact purchases**

- **Problem:** Not addressed. Real teams buy small items urgently, or buy first and seek approval afterwards.
- **Why it matters:** If the system cannot record reality, users bypass it.
- **Recommendation:**
  - MVP: same workflow, but RFQ is optional and a single quotation is allowed.
  - No retroactive-approval path until the business defines one (D-35).
- **Blocks MVP:** No.

### 5.5 Purchase order

**BR-23 — PR-to-PO cardinality and amount equality**

- **Problem:** The ERD says 1:0..1. There is no rule that the PO must equal the approved amount.
- **Why it matters:** The PO could exceed the approved value.
- **Recommendation:**
  - One approved PR produces at most one PO.
  - PO lines are generated from PR lines by a database function and cannot be edited.
  - No tolerance in MVP (D-09).
- **Blocks MVP:** Yes – before M5.

**BR-24 — PO statuses, amendment, cancellation and short-close are undefined**

- **Problem:** No PO status list. Nothing for a vendor that cannot deliver the remaining quantity, or for a price change after the PO.
- **Why it matters:** Open-PO value and "awaiting receipt" KPIs will be permanently wrong.
- **Recommendation:**
  - Stored status: `draft`, `issued`, `closed` or `cancelled`. Fulfilment is derived.
  - **Cancel** is allowed only with no posted receipts or invoices.
  - **Close** (short-close) records a reason, and remaining quantities stop counting as open.
  - A commercial change means cancel and revise the PR (D-41).
- **Blocks MVP:** Yes – before M5.

**BR-25 — Multi-project POs**

- **Problem:** §6.4 Q2 is unanswered.
- **Why it matters:** It changes the PO line schema.
- **Recommendation:**
  - MVP: a PO inherits a single project or internal flag from its requirement.
  - Consolidated buying across projects would need a `po_item_allocations` table later (D-08).
- **Blocks MVP:** Yes – before M5.

**BR-26 — PO document**

- **Problem:** "PO document upload" implies the PO is produced outside the system. It is not stated whether the system must *generate* a printable PO.
- **Why it matters:** It is a large UI item if required.
- **Recommendation:**
  - MVP: a print-styled PO page (browser "Save as PDF"), plus upload of the signed copy.
  - No PDF library (D-45).
- **Blocks MVP:** No.

### 5.6 Invoices and payments

**BR-27 — Down payments and advance payments**

- **Problem:** Payments must reference an invoice. Many vendors and principals require a down payment against a proforma invoice before shipping.
- **Why it matters:** These payments cannot be recorded, or get recorded wrongly.
- **Recommendation:**
  - `invoices.invoice_type` is `standard` or `down_payment`.
  - The final invoice is recorded at full value, with a field for the down-payment amount it deducts.
  - Confirm the real practice (D-10).
- **Blocks MVP:** Yes – before M5.

**BR-28 — Withholding tax**

- **Problem:** For services, the payer withholds income tax (Indonesian PPh 23), so the amount paid is less than the invoice total.
- **Why it matters:** The outstanding balance would never reach zero.
- **Recommendation:**
  - `invoices.withholding_tax_amount` (default 0).
  - Payable = total − withholding − down-payment deducted.
  - No tax engine (D-11).
- **Blocks MVP:** Yes – before M5.

**BR-29 — Over-invoicing, overpayment and duplicate invoices**

- **Problem:** "Handle overpayment explicitly" with no rule given. There is no duplicate-invoice check.
- **Why it matters:** Duplicate payment is the classic procurement loss.
- **Recommendation:**
  - UNIQUE `(vendor_id, lower(vendor_invoice_number))`.
  - The database function blocks a payment above the outstanding amount, with a row lock.
  - Block cumulative invoices above the PO payable total (D-13).
- **Blocks MVP:** Yes – before M5.

**BR-30 — Payment corrections**

- **Problem:** Payments are immutable, but typos happen.
- **Why it matters:** Without a correction path, users ask for deletes.
- **Recommendation:**
  - **Void** with a mandatory reason, recording who voided it and when.
  - Voided payments are excluded from balances. Re-enter the correct payment.
  - No update or delete.
- **Blocks MVP:** No.

**BR-31 — Payment authority**

- **Problem:** The PRD does not decide who records payments (Q14). There is no Finance role. It does not say whether payments need approval.
- **Why it matters:** The role list is a Milestone 1 artifact.
- **Recommendation:**
  - Procurement records payments in MVP.
  - If a separate finance person exists, add a `finance` role now. It is cheap in M1 and costly later.
  - No payment-approval step (D-12).
- **Resolution (15 Dec 2026):** Procurement records invoices and payments and uploads quotation, signed PO, invoice and payment proof. No Finance role. Payment approval happens offline (meaning to confirm, Q-1).
- **Blocks MVP:** Yes – before M1.

**BR-32 — Paying for undelivered goods**

- **Problem:** There is no invoice, receipt and PO matching.
- **Why it matters:** The company may pay for goods it never received.
- **Recommendation:**
  - The PO page shows ordered, received, invoiced and paid per line and per header.
  - The UI warns when the invoiced amount is greater than the received value.
  - No formal three-way match in MVP.
- **Blocks MVP:** No.

**BR-33 — Third-party costs**

- **Problem:** Freight forwarder fees, import duty and VAT, and bank charges are not billed by the PO vendor.
- **Why it matters:** Landed cost and spend are understated.
- **Recommendation:**
  - MVP: record forwarder or customs services as their own requirement and PO to that vendor, linked to the same project.
  - Bank charges are out of scope (D-40).
- **Blocks MVP:** No.

### 5.7 Multi-currency

**BR-34 — Base currency, rate source and rate date**

- **Problem:** The PRD forbids implicit rates but does not say:
  - The base currency (IDR is implied).
  - Who enters rates.
  - Which date applies (PO date or payment date).
- **Why it matters:** Consolidated reports are impossible or inconsistent.
- **Recommendation:**
  - Base currency is IDR.
  - Optional `exchange_rate_to_base` and `exchange_rate_date` are entered on the **PO** (commitment) and on the **payment** (actual). They are a snapshot on the transaction. No rate table.
  - Reports show per-currency totals, plus an IDR total for rated records with an "N records unconverted" indicator (D-14).
- **Blocks MVP:** Yes – before M5.

**BR-35 — Paying in a different currency**

- **Problem:** A USD invoice may be paid from an IDR account.
- **Why it matters:** "Amount" becomes ambiguous.
- **Recommendation:**
  - `payments.amount` is always in the invoice currency (enforced).
  - Optional `paid_currency_code` and `paid_amount` hold the actual bank debit (D-15).
- **Blocks MVP:** Yes – before M5.

**BR-36 — Summing unlike currencies**

- **Problem:** Totals could add amounts in different currencies.
- **Why it matters:** This is the PRD's own risk "Multi-currency totals become misleading".
- **Recommendation:**
  - Every aggregate query groups by `currency_code`.
  - Test this explicitly.
- **Blocks MVP:** No.

### 5.8 Shipping

**BR-37 — Shipment lines are missing**

- **Problem:** "Linked to one or more PO items" has no table behind it.
- **Why it matters:** Partial shipments cannot show what is in which box.
- **Recommendation:**
  - Add `shipment_items(shipment_id, purchase_order_item_id, quantity_shipped)`.
  - Same-PO integrity through a composite foreign key.
- **Blocks MVP:** Yes – before M6.

**BR-38 — Shipping scope**

- **Problem:** The PRD does not say:
  - Whether Shipping also handles **outbound** delivery from the warehouse to client sites.
  - Whether a forwarder consolidates several POs into one shipment.
  - Whether customs clearance is a tracked stage.
- **Why it matters:** It decides the shipment schema and the Shipping role's permissions.
- **Recommendation:**
  - MVP: inbound only, one PO per shipment.
  - Customs is a free-text note or document type (D-16, D-40).
- **Blocks MVP:** Yes – before M6.

**BR-39 — Shipment statuses are undefined**

- **Problem:** None listed.
- **Why it matters:** Dashboards and filters need fixed values.
- **Recommendation:**
  - `planned`, `in_transit`, `delivered` or `cancelled`.
  - ETA changes are kept by the audit log.
- **Blocks MVP:** No.

### 5.9 Receiving

**BR-40 — Receipt location and source**

- **Problem:** The location is on the header. Receipts without a shipment (hand delivery) are unclear.
- **Why it matters:** Split putaway cannot be recorded.
- **Recommendation:**
  - `location_id` per receipt line.
  - A receipt belongs to a PO. The shipment link is optional, with a same-PO constraint.
- **Blocks MVP:** No.

**BR-41 — Rejected goods and over-receipt**

- **Problem:** `quantity_rejected` exists, but nothing happens to it afterwards.
- **Why it matters:** Open quantities and the vendor follow-up are unclear.
- **Recommendation:**
  - Only accepted quantity creates stock.
  - Rejected quantity stays open on the PO line, so a replacement can be received against it.
  - The database function blocks accepted quantity above ordered quantity.
  - The vendor-return workflow is out of MVP (D-42).
- **Blocks MVP:** No.

**BR-42 — Direct-to-site delivery**

- **Problem:** Integrators often have goods delivered straight to the client site. They never enter the warehouse.
- **Why it matters:** Forcing stock-in and stock-out distorts the warehouse. Skipping receipt loses traceability.
- **Recommendation:**
  - `goods_receipts.receipt_type = direct_to_site`. It is posted by Warehouse, Project or Procurement.
  - It creates **no stock movement**, but does register serial assets against the project (D-17).
- **Blocks MVP:** Yes – before M6.

**BR-43 — Completion signal for services and licenses**

- **Problem:** "Skipped with a recorded reason" is vague.
- **Why it matters:** The PO can never show as "fully received".
- **Recommendation:**
  - The same receipt record, with `receipt_type = service_acceptance`, confirms delivery of services and licenses.
  - It creates no stock. License lines can create the license record.
  - One uniform "delivered" signal.
- **Blocks MVP:** No.

**BR-44 — Receipt corrections**

- **Problem:** A wrong quantity was posted.
- **Why it matters:** Immutable movements need a correction path.
- **Recommendation:**
  - `void_goods_receipt`, allowed only if the stock it created is still on hand.
  - It writes `receipt_void` reversing movements.
  - Otherwise, use an adjustment with a reason.
- **Blocks MVP:** No.

**BR-45 — When serial numbers are captured**

- **Problem:** At receipt or later (Q9)?
- **Why it matters:** Untracked serials are lost forever.
- **Recommendation:** For `serial` products, posting a receipt requires exactly N unique serial numbers for N accepted units. Assets are created in the same transaction (D-19).
- **Blocks MVP:** Yes – before M6.

### 5.10 Warehouse

**BR-46 — Non-negative stock under concurrency**

- **Problem:** "Prevent stock-out beyond available" is racy if implemented as "SELECT sum, then INSERT".
- **Why it matters:** Two parallel issues can both pass the check.
- **Recommendation:**
  - A `stock_balances` projection maintained by trigger in the same transaction, with `CHECK (quantity >= 0)` and a row lock.
  - Movements remain the source of truth.
  - A reconciliation query is a test.
- **Blocks MVP:** No (design note).

**BR-47 — Incomplete movement types**

- **Problem:** No opening balance, project issue, return from project, or atomic transfer pair.
- **Why it matters:** Go-live and project consumption cannot be recorded.
- **Recommendation:**
  - Types: `opening_balance`, `receipt`, `receipt_void`, `issue`, `issue_return`, `transfer_out`, `transfer_in`, `adjustment_in` and `adjustment_out`.
  - `issue` records `project_id`.
  - A transfer is a single function writing both rows with a shared `transfer_group_id`.
- **Blocks MVP:** Yes – before M6.

**BR-48 — Adjustment control**

- **Problem:** The PRD requires a reason only.
- **Why it matters:** Adjustments are the main stock-fraud vector.
- **Recommendation:**
  - A mandatory reason, plus a reason category: count correction, damage, loss or other.
  - Show them in the management report.
  - No approval step in MVP (D-29).
- **Blocks MVP:** No.

**BR-49 — Reservation and valuation**

- **Problem:** Q8 (reservation) is open. "Inventory" reports could mean quantity or value.
- **Why it matters:** Valuation needs a costing method.
- **Recommendation:**
  - No reservation in MVP.
  - Quantity-only reporting.
  - Capture `unit_cost` and `currency_code` on receipt movements, so valuation can be added later (D-20, D-21).
- **Blocks MVP:** No.

**BR-50 — Serial items tracked twice**

- **Problem:** Serial items exist both as quantity in stock and as asset records.
- **Why it matters:** They will diverge.
- **Recommendation:**
  - For `serial` products, each movement row carries `asset_id` with quantity ±1.
  - The asset's location and status are updated in the same function.
- **Blocks MVP:** No.

**BR-51 — Minimum stock level**

- **Problem:** `products.minimum_stock` is global, but stock sits in several locations.
- **Why it matters:** A per-location threshold would need different data.
- **Recommendation:** Compare the minimum with the total across locations in MVP.
- **Blocks MVP:** No.

### 5.11 Hardware assets

**BR-52 — Meaning of "asset"**

- **Problem:** It is unclear whether these are company-owned equipment (laptops, test gear) or serial-tracked goods bought **for client projects** and delivered to the client. Asset statuses are not defined.
- **Why it matters:** It changes statuses, reports ("asset register" vs "project delivery register") and who can see them.
- **Recommendation:**
  - One `assets` table for any serial-tracked unit, with `ownership` = `company` or `client_project`.
  - Statuses: `in_stock`, `allocated`, `deployed`, `in_repair`, `retired`.
  - History comes from the audit log and stock movements (D-22).
- **Blocks MVP:** Yes – before M6.

**BR-53 — Legacy assets without a PO**

- **Problem:** Imported assets have no PO.
- **Why it matters:** The vendor and purchase link are missing.
- **Recommendation:** `purchase_order_item_id` is nullable. `vendor_id` is set only when no PO link exists.
- **Blocks MVP:** No.

### 5.12 Software licenses

**BR-54 — License status model**

- **Problem:** See I-5.
- **Why it matters:** Stored time-based statuses go stale daily.
- **Recommendation:**
  - Stored: `pending_activation`, `active` or `cancelled`.
  - Derived: `expiring_soon` (≤ 90 days, D-25), `expired` and `perpetual`.
  - Renewals stay on the same license.
- **Blocks MVP:** Yes – before M7.

**BR-55 — Renewal path**

- **Problem:** It is unclear whether paid renewals go through requirement, PR and approval. The PRD does not say how the current expiry is updated.
- **Why it matters:** Renewals are spend and should be approved. The expiry date and the history can diverge.
- **Recommendation:**
  - Paid renewals follow the normal workflow (D-24).
  - `renew_license()` inserts the renewal row and updates `licenses.expiry_date` atomically.
  - The renewal links to its PO.
- **Blocks MVP:** No.

**BR-56 — Credentials**

- **Problem:** "Only if necessary, encrypted".
- **Why it matters:** Storing secrets adds encryption, key handling, reveal auditing and a breach impact.
- **Recommendation:**
  - **Do not store credentials in MVP.**
  - Store a `credential_reference`: the location in the company password manager.
  - If storing is mandatory, use Supabase Vault plus a reveal function with an audited read (D-23).
- **Blocks MVP:** Yes – before M7. The default removes the blocker.

**BR-57 — Reminder delivery**

- **Problem:** There is no scheduler, no recipient definition and no de-duplication.
- **Why it matters:** Without them, reminders don't fire, or they fire every day.
- **Recommendation:**
  - A daily `pg_cron` job creates notifications at 90, 60 and 30 days.
  - It is idempotent through `notifications.dedupe_key = license:{id}:{expiry}:{threshold}`.
  - Recipients: the license `owner_id` (a new field, [Recommendation]) and all Procurement users.
  - In-app only (D-30).
- **Blocks MVP:** No.

**BR-58 — Seat assignment**

- **Problem:** The PRD does not track which user or client uses each seat.
- **Recommendation:** Out of MVP. Record the quantity only.
- **Blocks MVP:** No.

### 5.13 Meetings, activities and action items

**BR-59 — Three overlapping concepts**

- **Problem:** See I-6.
- **Why it matters:** Duplicate screens. "Vendor interaction history" is split across two tables.
- **Recommendation:**
  - One `activities` table: type meeting, call, email, visit or note, with optional project, vendor, requirement and PO links.
  - `activity_participants` holds internal users, vendor contacts and free-text externals.
- **Blocks MVP:** No.

**BR-60 — Confidential notes**

- **Problem:** Vendor negotiation notes contain prices.
- **Why it matters:** Activities are otherwise readable by everyone.
- **Recommendation:** `activities.visibility` = `internal` or `commercial`. Commercial activities are readable only by commercial roles.
- **Blocks MVP:** No.

**BR-61 — Action item rules**

- **Problem:** The PRD does not say who can edit or close an item, how overdue is defined, or who is notified.
- **Recommendation:**
  - The creator or assignee updates. The assignee or creator closes, with completion notes.
  - Overdue = `due_date < today` and the status is open.
  - Notify the assignee on assignment and on the overdue day.
- **Blocks MVP:** No.

### 5.14 Reporting and dashboards

**BR-62 — "Purchase value" is undefined (important)**

- **Problem:** Spend could mean approved PR, issued PO, invoiced or paid. Dates could be by PO, invoice or payment date.
- **Why it matters:** Management will see different numbers in different reports. The PRD requires that "Report figures must reconcile".
- **Recommendation:** Define three measures. Each report states which it uses.
  - **Committed** = issued and closed POs (cancelled excluded), by PO date.
  - **Invoiced** = recorded invoices, by invoice date.
  - **Paid** = posted payments, by payment date.
- **Blocks MVP:** Yes – before M7. Confirm it at M0 so that M5 data supports it (D-47).

**BR-63 — Filter sources**

- **Problem:** Lines without a product have no category. The PO has no department.
- **Why it matters:** The category and department filters in §7.3 return partial results.
- **Recommendation:**
  - Add a `category_id` on requirement items, copied to quotation, PR and PO lines. It defaults from the product.
  - Department comes from the requirement.
- **Blocks MVP:** No.

**BR-64 — Export formats**

- **Problem:** XLSX and PDF need libraries.
- **Why it matters:** Each adds a dependency and maintenance.
- **Recommendation:**
  - MVP: CSV (UTF-8 with BOM, so Excel opens it) and print-styled pages for PDF.
  - XLSX only if the business requires it (D-46).
- **Blocks MVP:** No.

**BR-65 — Separate management view**

- **Problem:** One dashboard serves seven roles.
- **Why it matters:** Each role sees mostly irrelevant tiles.
- **Recommendation:**
  - A role-aware **Home**: "My work" queues.
  - A separate **Management overview** page (see `IMPROVED_IA.md`).
- **Blocks MVP:** No.

### 5.15 Cross-cutting

**BR-66 — Document numbering**

- **Problem:** Codes are required, but no format is given (requirement, RFQ, PR, PO, receipt, shipment). The PRD does not say whether PO numbers must be gap-free.
- **Why it matters:** Users read these codes every day. Auditors may require gap-free PO numbers.
- **Recommendation:**
  - `PREFIX-YYYY-NNNN` per type and per year.
  - A row-locked counter table issues the number at the moment of *issue*, not at draft (D-32).
- **Blocks MVP:** Yes – before M2.

**BR-67 — Document versioning rules**

- **Problem:** "Preserve document versions" with three storage mechanisms (I-7).
- **Why it matters:** Authorization by parent is impossible to keep consistent.
- **Recommendation:**
  - One `documents` table: exactly one parent foreign key, an `access_class`, a `version`, and `supersedes_document_id`.
  - Files are never overwritten. A new version = a new object.
- **Blocks MVP:** Yes – before M1 (platform table).

**BR-68 — Audit actor capture**

- **Problem:** Audit triggers use `auth.uid()`. If server code uses the service-role key, the actor becomes null.
- **Why it matters:** The audit trail is useless.
- **Recommendation:**
  - All user-initiated writes go through the **user-scoped** Supabase client.
  - The service role is only for inviting users and for jobs.
  - Trigger-based audit on all business tables.
- **Blocks MVP:** Yes – before M1.

**BR-69 — Data migration and go-live**

- **Problem:** Import is Q13, but stock needs opening balances. Existing licenses and vendors need loading. Open legacy POs have no approval history.
- **Why it matters:** Go-live without opening data means a parallel spreadsheet forever.
- **Recommendation:**
  - Developer-run CSV import scripts (not a UI) for vendors, products, locations, opening stock (`opening_balance` movements), active licenses and assets.
  - Legacy open POs are imported with `is_legacy = true` and an import note instead of an approval (D-31).
- **Blocks MVP:** Yes – before M8. Agree the scope at M0.

**BR-70 — Cancellation cascade**

- **Problem:** The PRD does not say what happens to quotations, PRs and POs when a requirement is cancelled.
- **Why it matters:** Orphaned open PRs and POs.
- **Recommendation:**
  - A requirement can be cancelled only if it has no PR in `submitted` or `approved` without PO, and no open PO.
  - Otherwise, close those first.
- **Blocks MVP:** No.

**BR-71 — Lost updates**

- **Problem:** Two users edit the same vendor or draft PR.
- **Why it matters:** One user's changes are silently lost.
- **Recommendation:** Optimistic concurrency. Edit forms submit the `updated_at` they loaded, and the update fails if it has changed.
- **Blocks MVP:** No.

**BR-72 — Time zone and date semantics**

- **Problem:** Due and expiry dates shift by a day if they are stored as timestamps.
- **Why it matters:** Wrong reminders and wrong overdue flags.
- **Recommendation:**
  - Business dates (due, expiry, required-by, ETA) are `date`. Events are `timestamptz`.
  - The business time zone is `Asia/Jakarta` (D-44).
- **Blocks MVP:** No.

**BR-73 — Vendor master gaps**

- **Problem:**
  - Principal vs distributor is not modelled, although the PRD says "vendor/principal".
  - Vendor status values are undefined.
  - It is unclear whether a blocked vendor can still be used.
  - Duplicate detection is "search first" only.
  - Tax ID and bank details are not mentioned.
- **Why it matters:** Duplicate vendors fragment the purchase history. Bank details are a fraud target.
- **Recommendation:**
  - `vendor_type`: principal, distributor, reseller, service_provider, logistics.
  - `status`: active, inactive or blocked. Blocked vendors cannot receive new RFQs, PRs or POs.
  - Trigram similarity search on name at create.
  - Do **not** store bank account details in MVP (D-37).
- **Blocks MVP:** No.

**BR-74 — User offboarding**

- **Problem:** A deactivated user may own requirements or action items.
- **Recommendation:**
  - Deactivation blocks sign-in and RLS access (`profiles.is_active`).
  - Admin reassigns open items. A list of "items owned by inactive users" helps.
- **Blocks MVP:** No.

**BR-75 — Authentication method**

- **Problem:** Not specified. Options: email and password, magic link, Google or Microsoft SSO, MFA.
- **Why it matters:** M1 is built on it.
- **Recommendation:**
  - Invite-only (public sign-up disabled).
  - Company SSO if the company uses Google Workspace or Microsoft 365. Otherwise email and password.
  - MFA (TOTP) required for Admin and Approver (D-34).
- **Resolution (15 Dec 2026):** invite-only confirmed. Email and password assumed. MFA still open (Q-2).
- **Blocks MVP:** Yes – before M1.

---

## 6. Module dependencies

```mermaid
flowchart TD
  F[M1 Foundation: auth, roles, RLS helpers, audit, documents, numbering]
  MD[Master data: currencies, units, categories, products, locations]
  V[Vendors]
  P[Projects]
  R[Requirements]
  Q[RFQ / Quotations]
  T[Technical reviews]
  PR[Purchase requests + approvals]
  PO[Purchase orders]
  I[Invoices + payments]
  S[Shipments]
  G[Goods receipts]
  ST[Stock]
  A[Assets]
  L[Licenses + renewals]
  C[Activities + action items]
  RP[Dashboards + reports]
  F --> MD & V & P & C
  MD --> R
  P --> R
  V --> Q
  R --> Q --> T
  Q --> PR
  T --> PR
  PR --> PO
  PO --> I
  PO --> S --> G
  PO --> G
  MD --> ST
  G --> ST
  G --> A
  G --> L
  PO --> L
  PO & I & ST & A & L --> RP
```

Key dependency facts:

- Reports depend on everything. They are last, but their **measure definitions (BR-62)** must be fixed early so that earlier tables capture the needed fields.
- Licenses depend on POs and receipts only for *purchased* licenses. A standalone license register (manual entry plus import) can ship before M5 if early license-expiry value is wanted. That is an optional reorder; see `IMPLEMENTATION_PLAN.md`.
- Activities and action items depend only on the foundation and can be built at any time.

---

## 7. MVP blockers summary

Decisions needed **before Milestone 1** (they affect roles, RLS or the auth baseline). **All answered on 15 Dec 2026**; see `OPEN_DECISIONS.md` §0, including open follow-ups Q-1 to Q-3:

| Decision | Topic |
|---|---|
| D-12 | Is there a separate Finance role or person? Who records payments? |
| D-26 / D-06 / D-28 | Who may see commercial data: Project, R&D/Developer, Admin? |
| D-34 | Authentication method and MFA |
| D-43 | Hosting and accounts: Vercel and Supabase plan and region, company-owned |

Decisions needed **before their milestone** (with recommended defaults):

| Milestone | Decisions |
|---|---|
| M2 | D-32 numbering, D-36 intake ownership |
| M3 | D-05 review policy, D-07 split award, D-35 fast path, D-38 quote expiry |
| M4 | D-01 threshold, D-02 approver assignment, D-03 self-approval, D-04 delegation |
| M5 | D-08 multi-project PO, D-09 PO tolerance, D-10 down payment, D-11 withholding, D-13 over-invoice, D-14 rates, D-15 payment currency, D-41 PO close |
| M6 | D-16 shipping scope, D-17 direct-to-site, D-19 serial capture, D-22 asset meaning |
| M7 | D-23 credentials, D-24 renewal path, D-25 expiring threshold, D-30 notifications, D-46 export, D-47 spend measures (confirm D-47 at M0) |
| M8 | D-31 import scope, D-33 retention |

---

## 8. Requirements recommended for simplification or deferral

| PRD item | Recommendation | Reason |
|---|---|---|
| `permissions` / `role_permissions` tables | Defer. Use fixed roles plus a policy matrix in SQL helpers and TS. | 8 roles and 15 users. Configurable permissions add a whole admin UI and testing surface. |
| Settings → "Roles & Permissions" editor | Replace with role **assignment** only | Same |
| Settings → "Approval Settings" | Remove until thresholds are confirmed (D-01) | Nothing to configure with one approval step |
| Separate "Sourcing" module | Merge into requirement detail (RFQs, activities) | It has no entity of its own |
| Separate "Approvals" and "Purchase Requests" lists | Keep a PR list only; approval is recorded on the PR (Q-13) | Avoids a duplicate list |
| `shipment_documents` table | Merge into `documents` | One document mechanism |
| XLSX and PDF export | CSV plus print styles first | No dependencies |
| Email notifications | In-app first | No email provider or templates needed |
| License credential storage | Reference only | Removes encryption scope |
| PO item project allocations | Defer unless D-08 = yes | Schema complexity |
| Stock reservation and valuation | Defer; capture unit cost | Needs a costing policy |
| Location transfers | **Keep**: small, and needed if there is more than one location | — |
| Multi-level approvals | Defer; keep `step_no` | PRD §2.2 non-goal |

---

## 9. Additional risks (beyond PRD §12)

| Risk | Mitigation |
|---|---|
| Data-entry burden (requirement → quotation lines → PR lines → PO lines) drives users back to spreadsheets | Copy lines forward automatically. Quotation entry starts from requirement items. PO is generated, not typed. |
| A single approver is a bottleneck | Vice approver (D-04). The "Awaiting signed PO" list shows request age. |
| Admin can grant themselves any role | Role changes are audited. A Management-visible "role changes" report. |
| Security-definer functions bypass RLS if written carelessly | Fixed `search_path`, explicit role checks, pgTAP tests per function |
| A cross-currency sum slips into a report | Reports are SQL views grouped by currency. Reconciliation tests. |
| Scope creep from the 15 open questions | `OPEN_DECISIONS.md` with defaults. Decide per milestone gate. |

---

## 10. Decisions applied (15 Dec 2026)

The business owner answered every D-xx decision. `OPEN_DECISIONS.md` §0 records each answer and the rule that follows from it; the findings above keep their original wording. Answers that changed this review's recommendations:

| Finding | Change |
|---|---|
| BR-13 | Technical review is mandatory for every requirement (no `none` policy) |
| BR-26 | The PO is prepared by another team: external PO number, scanned upload, no print view |
| BR-33, BR-38 | Shipments can carry several POs; forwarder invoices are recorded against the shipment |
| BR-35 | Payment currency must equal the PO currency |
| BR-41, BR-42 | Two-step receiving with inspection. No direct-to-site receipts; issues to projects record the PIC. |
| BR-45 | Vendor serials are used when present; otherwise the system generates one |
| BR-49 | Stock reservation for projects is in scope |
| BR-56 | License credentials are stored (Supabase Vault, audited reveal) |
| BR-73 | Vendor tax ID and bank details are stored, both optional |
| BR-17, BR-19 | Management approves on paper; Procurement records the decision with the signed PO scan (Q-13). No approval inbox. |
| BR-38 | Shipments hold the draft AWB data sent to the forwarder; transit legs via Singapore are linked shipments (Q-11, Q-12) |

Open follow-ups Q-2 to Q-9 are listed in `OPEN_DECISIONS.md` §0.4.
