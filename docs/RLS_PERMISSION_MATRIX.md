# RBAC and RLS Permission Matrix

| | |
|---|---|
| Status | Draft. D-06, D-12, D-26, D-28 and D-34 were **confirmed** by the business owner on 15 Dec 2026 (`OPEN_DECISIONS.md` §0). Other entries are **[Recommendation]**. |
| Inputs | PRD §3, §9.3, `DATABASE_SCHEMA.md`, `OPEN_DECISIONS.md` |

## 1. Principles

1. **Deny by default.** RLS is enabled on every table in the `public` schema. The `anon` role has no grants on any business table. Each table has an explicit policy per operation.
2. **Three enforcement layers, each with one job:**
   - **PostgreSQL RLS:** which rows a user can see or directly write.
   - **PostgreSQL functions and constraints:** business invariants and workflow transitions (approval gate, balances, immutability). These hold even if the application has a bug.
   - **Next.js server code:** authenticates the session, validates input (Zod), checks the role for a fast and friendly error, and orchestrates uploads. It is **never the only guard.**
3. **UI hiding is convenience, not security** (PRD §3.2).
4. **Roles are additive.** A user with several roles gets the union of their permissions, *except* where segregation-of-duties rules apply. Example: a user cannot approve a PR they created or submitted, whatever their roles.
5. **No service-role key in user flows.** User actions run with the user's JWT, so RLS and `auth.uid()` in audit triggers work. The service role is used only for inviting users and in scheduled jobs.
6. **Inactive users have no access.** Every helper returns false when `profiles.is_active = false`. Their auth account is also banned through the admin API on deactivation.

## 2. Role definitions

| Role code | Name | Purpose | Commercial data? |
|---|---|---|---|
| `admin` | Admin | Users, role assignments, master lists, audit review. Trusted role. | **Read only** (D-28 confirmed). Admin cannot create, change or approve commercial records unless also given `procurement` or `approver`. |
| `procurement` | Procurement | Vendors, sourcing, quotations, PR, PO, invoices, payments (D-12), licenses | **Yes** |
| `rnd` | R&D | Technical reviews (department `rnd`) | No (D-06) |
| `developer` | Developer | Technical reviews (department `developer`) | No (D-06) |
| `project` | Project | Projects, requirements, progress tracking, technical reviews (department `project`, D-05 revised 18 Dec 2026) | No (D-26) |
| `shipping` | Shipping | Shipments and logistics documents | No |
| `warehouse` | Warehouse | Receiving, stock movements, locations, assets | No |
| `approver` | Management / Approver | PR decisions, management overview, all reports (read-only on operations) | **Yes** |
| `legal` | Legal | NDA register: incoming and outgoing NDAs, their files and expiry. Added 17 Dec 2026 | No |

"Commercial data" means:

- Quotation prices and charges
- PR and PO amounts
- Invoices and payments
- License renewal costs
- Commercial and financial documents
- Activities marked `commercial`

`COMMERCIAL_READ_ROLES = {procurement, approver, admin}` (who can **read** cost, D-26 + D-28).
`COMMERCIAL_WRITE_ROLES = {procurement}` (who records commercial and financial data, D-12). The approver writes only decisions.

There is no `finance` role (D-12 confirmed). Payment approval happens outside the system; Procurement records each payment and uploads the proof.

## 3. Permission matrix

Legend:

| Code | Meaning |
|---|---|
| **R** | Read all rows |
| **r** | Restricted read: through a non-commercial tracking view or column subset (§5) |
| **C** | Create |
| **U** | Update |
| **D** | Delete. Drafts only; there is never a hard delete of transactions. |
| **A** | Approve or decide |
| **o** | Own records only (creator, assignee or reviewer) |
| **fn** | Only through a database function; there is no direct table write |
| **—** | No access |

| # | Module / table(s) | Admin | Procurement | R&D | Developer | Project | Shipping | Warehouse | Approver |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Users, `user_roles`, departments | R C U (deactivate) | R | R | R | R | R | R | R |
| 2 | Currencies, units, categories, document types | R C U | R | R | R | R | R | R | R |
| 2b | Companies (Q-10) | R C U (deactivate) | R | R | R | R | R | R | R |
| 3 | Vendors, contacts, vendor categories | R | R C U (deactivate) | R | R | R | R | R | R |
| 3b | Vendor bank accounts (D-37) | R | R C U | — | — | — | — | — | R |
| 4 | Products | R | R C U | R | R | R | R | R C U | R |
| 5 | Inventory locations | R C U | R | R | R | R | R | R C U | R |
| 6 | Projects, members | R | R C U | R | R | R, U(o: PM or member) | R | R | R |
| 7 | Requirements, items | R | R C U, accept or reject (fn), D(draft, o) | R | R | R C U(o, draft), submit (fn), D(draft, o) | R | R | R |
| 8 | RFQs | R | R C U, D(draft) | — | — | — | — | — | R |
| 9 | Quotations, quotation items | R | R C U, revise (fn) | r (`quotation_technical_lines`) | r (same) | r (same) | — | — | R |
| 10 | Technical reviews | R | R, request (fn) | R, decide (fn, dept = rnd) | R, decide (fn, dept = developer) | R, decide (fn, dept = project) | — | — | R |
| 11 | Purchase requests, items | R | R C U(draft), D(draft), submit / recall / revise, record signed PO or rejection (fn) | — | — | r (code and status only, via progress) | — | — | R |
| 12 | Approvals | R | R, record (fn) | — | — | — | — | — | R |
| 13 | Purchase orders, items | R | R, create / issue / cancel / close (fn) | — | — | r (`po_tracking`) | r (`po_tracking`) | r (`po_tracking`) | R |
| 14 | Invoices | R | R, record / cancel (fn) | — | — | — | — | — | R |
| 15 | Payments | R | R, record / void (fn) | — | — | — | — | — | R |
| 16 | Shipments, shipment items | R | R C U | — | — | R | R C U | R | R |
| 17 | Goods receipts, items | R | R, record service acceptance (fn) | — | — | R | R | R, record arrival / complete inspection / void (fn) | R |
| 18 | Stock movements, balances, reservations | R | R, reserve / release (fn) | R | R | R | R | R, reserve / release / issue / return / transfer / adjust (fn) | R |
| 19 | Assets | R | R U | R | R | R | R | R C U | R |
| 20 | Licenses | R | R C U, renew (fn) | R | R | R | — | — | R |
| 21 | License renewals | R | R, (fn) | — | — | — | — | — | R |
| 22 | License credentials (D-23) | reveal (fn) | C U, reveal (fn) | — | — | — | — | — | — |
| 23 | Activities, participants | R (incl. commercial) | R C U(o) (incl. commercial) | R C U(o) (internal) | R C U(o) (internal) | R C U(o) (internal) | R C U(o) (internal) | R C U(o) (internal) | R C U(o) (incl. commercial) |
| 24 | Action items | R | R C, U(o) | R C, U(o) | R C, U(o) | R C, U(o) | R C, U(o) | R C, U(o) | R C, U(o) |
| 25 | Documents | by access class (§4) | | | | | | | |
| 26 | Dashboards | Home + Management overview | Home + Management overview | Home | Home | Home | Home | Home | Home + Management overview |
| 27 | Reports and CSV export | All | All | 6, 8, 9 | 6, 8, 9 | 6, 8, 9, 10 (no amounts) | 6, 10 (no amounts) | 6, 7, 8 | All |
| 28 | Audit logs | R | — | — | — | — | — | — | R |
| 29 | Notifications | own | own | own | own | own | own | own | own |

Notes:

- **Action items (row 24):** U(o) means the assignee or the creator. Only those two can close the item.
- **Activities (row 23):** U(o) means the creator. A `commercial` activity is created by Procurement or Approver and read by `COMMERCIAL_READ_ROLES`.
- **Admin (rows 8–15, 21, 26, 27):** read only (D-28). Any write needs the `procurement` or `approver` role as well, and role grants are audited.
- **Project users (row 6):** read **all** projects (D-26 confirmed). Only Procurement creates projects (D-36). Project users may update projects they manage or belong to.
- **Credentials (row 22):** reveal rights are an assumption (Q-8). The secret is never readable through a table or view.
- **Inspection (row 17):** done by Warehouse [Assumption; Q-7].
- **Report numbers** refer to the report table in `IMPROVED_IA.md` §4.14.
- **NDAs (added 17 Dec 2026):** Legal creates and updates; Procurement, Approver and Admin read (`app.can_read_ndas()`); every other role sees nothing. Never deleted; a finished NDA is terminated or cancelled. Assumption, to confirm with Legal.

## 4. Document access by access class

Storage access is decided by the `documents` row, never by the folder path (PRD §9.5).

| Access class | Read | Upload (on parents the role can write) | Withdraw |
|---|---|---|---|
| `general` | All active users | Any role that can update the parent | Uploader, or Procurement |
| `technical` | All active users | Procurement, R&D, Developer, Project | Uploader, or Procurement |
| `commercial` | Procurement, Approver (D-27), Admin (D-28) | Procurement | Procurement |
| `financial` | Procurement, Approver, Admin (D-28) | Procurement | Procurement |
| `logistics` | Procurement, Shipping, Warehouse, Project, Approver | Shipping, Warehouse, Procurement | Uploader, or Procurement |
| `legal` | Legal, Procurement, Approver, Admin (the NDA register's readers) | Legal | Legal (not Procurement) |

The read rule also requires that the user can read the **parent** record. For example, a `general` document on a commercial activity is readable only by `COMMERCIAL_READ_ROLES`. This is implemented in `app.can_read_document(doc)`, which checks the access class first (cheap) and then the parent.

## 5. Restricted data: how column-level hiding works

RLS filters **rows**, not columns. The common Supabase connection role `authenticated` serves every app user, so PostgreSQL column grants cannot vary by app role. Commercial columns are hidden in two ways:

1. **Base tables containing commercial columns are readable only by `COMMERCIAL_READ_ROLES`.** This covers `quotations`, `quotation_items`, `purchase_requests`, `purchase_request_items`, `approvals`, `purchase_orders`, `purchase_order_items`, `invoices`, `payments` and `license_renewals`.
2. **Tracking views** expose a reviewed, price-free subset to the other roles:
   - **`po_tracking`:** PO number, vendor name, project, status, dates, and per line: description, quantities, and progress. No prices, totals, rates or invoices.
   - **`quotation_technical_lines`:** quotation ID, vendor name, revision, and lines: description, specifications, quantity, unit, product. No prices, charges or terms.

   Tracking views run with **owner rights**: no `security_invoker`, a dedicated owner role, `security_barrier = true`. Each includes `WHERE app.is_active_user() AND app.has_any_role(<allowed roles>)` in the view itself. Supabase's linter flags security-definer views. These two are documented exceptions, with pgTAP tests asserting their exact column lists.

The alternative, splitting commercial columns into separate tables, was rejected. It would add a join to every commercial query and double the write paths.

## 6. Sensitive data handling

| Data | Handling |
|---|---|
| Procurement commercial data | Base tables are restricted to Procurement, Approver and Admin (§5, D-26, D-28). Exports go through the same queries, so they inherit RLS. |
| Vendor quotation documents | `commercial` access class. Technical datasheets and proposals are uploaded separately as `technical` (D-06). |
| Invoices and payment proofs | `financial` class. Only Procurement records invoices and payments and uploads quotation, signed PO, invoice and payment proof (D-12). Payment approval is outside the system. Payments are immutable, with void and reason only. |
| License credentials | **Stored** (D-23 confirmed) as Supabase Vault secrets referenced by `license_credentials`. No direct grants. `reveal_license_credential(id)` is a definer function for Procurement and Admin [Assumption; Q-8]. Each reveal is written to `audit_logs`. Secrets never appear in exports or audit data. |
| Warehouse stock adjustments | Only through `adjust_stock()` (Warehouse role), with a mandatory reason and category. Movements are immutable. An adjustment report is available to Management. |
| Purchase approval | Decided on paper by management (Q-13) and **recorded** by Procurement only through `record_signed_po()` or `record_rejection()`. The named approver must hold the `approver` role (fixed or vice, D-02, D-04) and not be the PR's creator or submitter. Approval needs the scanned signed PO; rejection needs a comment. The snapshot is immutable. |
| Audit logs | Written only by the audit trigger (`SECURITY DEFINER`). No insert, update or delete grant for `authenticated`. Read by Admin and Approver. The audit log contains commercial before and after values; this is acceptable because Admin may read commercial data (D-28). |
| Role assignments | Admin only. Audited. The Management overview shows recent role changes, so an Admin granting themselves `procurement` is visible. |
| Personal data | Profiles (name, email) are readable by all active users (needed for pickers). Vendor contact details are readable by all active users. No other personal data is stored. |
| Vendor bank details | Optional (D-37). Separate `vendor_bank_accounts` table: read by Procurement, Approver and Admin; written by Procurement; every change audited. |
| Seed and test data | Synthetic only. No production data in development (PRD §9.3). |

## 7. Where each rule is enforced

| Rule | RLS | DB function / constraint / trigger | Server (Next.js) |
|---|---|---|---|
| A user sees only the modules or rows their roles allow | ✔ | | Mirror check for friendly 403 and UI hiding |
| Commercial columns hidden from non-commercial roles | ✔ (base tables) | Tracking views | Uses the tracking view for those roles |
| Only drafts are editable (requirement, PR, quotation lines) | ✔ (update policy predicates `status = 'draft'`) | ✔ lock triggers (defense in depth) | Disable the edit UI |
| Status transitions | | ✔ only through functions (`status` excluded from the UPDATE column grant) | Calls the function and maps the error |
| PO only from an approved PR | | ✔ `create_purchase_order` | |
| Re-approval after a change | | ✔ draft-only edits + revision + snapshot check | |
| No self-approval | | ✔ function + CHECK | Hide the buttons |
| Rejection comment required | | ✔ CHECK | Zod |
| Technical review gate | | ✔ `submit_purchase_request` | Show unmet reviews |
| Reviewer department matches role | ✔ (insert/update predicate) | ✔ function | |
| No overpayment, no over-invoicing, no duplicate invoice | | ✔ functions + unique index | Show the remaining amount |
| No negative stock | | ✔ `stock_balances` CHECK | Show the available quantity |
| Over-receipt prevention, serial count, inspection before stock | | ✔ `record_goods_arrival`, `complete_inspection` | Prefill the open quantity |
| Currency consistency across parent and child | | ✔ composite foreign keys | Currency fields read-only |
| Immutability (payments, movements, receipts, approvals, audit) | ✔ (no update or delete policies) | ✔ revoked grants + guard triggers | |
| Blocked vendor not usable | | ✔ functions | Filter pickers |
| File type and size | Storage bucket config (`allowed_mime_types`, `file_size_limit`) | `documents` CHECK | Zod before requesting an upload URL |
| Document read authorization | ✔ `documents` + `storage.objects` policies | `app.can_read_document()` | Signed URL issued with the **user** client |
| Input shape and format | | Types + CHECKs | ✔ Zod (primary) |
| Export respects permissions | ✔ (same queries) | | Route handler uses the user client |
| Inactive user locked out | ✔ helpers check `is_active` | | Middleware signs out. The auth user is banned. |

## 8. RLS implementation pattern

### 8.1 Helper functions (schema `app`, not exposed through the API)

| Function | Returns |
|---|---|
| `app.is_active_user()` | Whether a profile exists with `id = auth.uid()` and `is_active` |
| `app.has_role(code text)` | Active and holds the role |
| `app.has_any_role(codes text[])` | Active and holds any of the listed roles |
| `app.can_read_commercial()` | `has_any_role('{procurement,approver,admin}')` (D-26, D-28). Writes still check `has_role('procurement')`. |
| `app.require_role(codes text[])` | Raises `insufficient_privilege` if the caller holds none of the roles. Used at the top of every workflow function. |
| `app.can_read_document(documents)` | Access class + parent visibility |

All helpers are `STABLE`, `SECURITY DEFINER` and `SET search_path = ''`. Execute is granted to `authenticated` only.

### 8.2 Policy style

Wrap helper calls in `(select …)` so that PostgreSQL evaluates them once per statement, not once per row. This is the Supabase-recommended performance pattern.

Example policy shapes (illustrative, not migrations):

```text
quotations SELECT  USING ( (select app.can_read_commercial()) )
quotations INSERT  WITH CHECK ( (select app.has_role('procurement')) )
quotations UPDATE  USING ( (select app.has_role('procurement')) AND status = 'active' AND NOT referenced_by_non_draft_pr )

requirements SELECT USING ( (select app.is_active_user()) )
requirements UPDATE USING ( status = 'draft' AND (requested_by = auth.uid() OR (select app.has_role('procurement'))) )

action_items UPDATE USING ( assigned_to = auth.uid() OR created_by = auth.uid() )

payments  SELECT   USING ( (select app.can_read_commercial()) )
payments  (no INSERT, UPDATE or DELETE policy; record_payment / void_payment are SECURITY DEFINER)
```

### 8.3 Storage policies (`storage.objects`, bucket `documents`, private)

- **SELECT:** `EXISTS (SELECT 1 FROM public.documents d WHERE d.storage_path = name AND app.can_read_document(d))`
- **INSERT:** allowed only when a `documents` row with this `storage_path` exists in `pending_upload` status and was created by `auth.uid()`. The row is created first by the server action, which checks the upload right on the parent.
- **UPDATE and DELETE:** none. Files are immutable; a new version means a new object.

## 9. Authorization tests (per PRD §11.3)

For every role, using real JWTs against local Supabase:

| Area | Tests |
|---|---|
| Reads | Allowed and denied reads per row of §3, including that tracking views do not expose price columns |
| Writes | Allowed and denied writes per row of §3, called directly through PostgREST and RPC (not through the UI) |
| Storage | Signed URL creation for each access class |
| Workflow | Self-approval denied. If MFA is adopted (Q-2): approver without MFA (AAL1) denied through `auth.jwt()->>'aal'`. |
| Inactive users | Deactivated user denied everywhere |
| Anonymous | `anon` key denied everywhere |
| Exports | CSV export as a non-commercial role contains no amount columns |
