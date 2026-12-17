# Implementation Plan

| | |
|---|---|
| Status | Draft for approval. **No implementation starts until the review findings are approved.** |
| Structure | PRD §10 milestones, kept in order, with tasks adjusted for the review findings. M0 and M1 are detailed (PRD §14). M2–M8 are outlined and will be refined at each milestone gate. |
| Rule | Each milestone ends usable and tested. Its decisions (`OPEN_DECISIONS.md`) are answered **before** its migrations are written. |

## Milestone gates

Every milestone follows the same gate:

1. **Decisions:** the milestone's open decisions are answered, or defaults are explicitly accepted.
2. **Schema review:** that milestone's slice of `DATABASE_SCHEMA.md` is confirmed.
3. **Build:** migrations, functions, RLS and pgTAP tests first; then UI.
4. **Verify:** all tests green. Role walkthrough on staging.
5. **Report:** changed files, migrations, tests, remaining issues (PRD §14 item 14).

```mermaid
flowchart LR
  M0[M0 Discovery & setup] --> M1[M1 Foundation & access]
  M1 --> M2[M2 Master data, projects, requirements]
  M2 --> M3[M3 Sourcing, quotations, technical review]
  M3 --> M4[M4 Purchase request & approval]
  M4 --> M5[M5 PO, invoice, payment]
  M5 --> M6[M6 Shipping, receiving, inventory, assets]
  M5 --> M7[M7 Licenses, dashboards, reports]
  M6 --> M7
  M7 --> M8[M8 Import, UAT, rollout]
```

**Optional reorder [Recommendation]:** if license-expiry tracking is the most urgent business pain, a *standalone* license register can be built right after M2:

- License records with manual entry and import
- Expiry views and notifications

Then link renewals to POs in M7. This costs little, because licenses only optionally reference PO lines.

---

## Milestone 0 — Discovery and project setup

**Goal:** business rules confirmed, accounts and repository ready, so that M1 can start without guesswork.

### Tasks

| # | Task | Owner | Output |
|---|---|---|---|
| 0.1 | Review meeting on `REQUIREMENT_REVIEW.md` and `OPEN_DECISIONS.md` §9 | BO, PL, dev lead | Decisions recorded in `OPEN_DECISIONS.md` (status column added) |
| 0.2 | Pre-M1 decisions D-12, D-26, D-06, D-28, D-34, D-43 | BO | **Done** (15 Dec 2026). Open follow-ups: Q-1 (offline approval meaning), Q-2 (MFA), Q-3 (prototype hosting). |
| 0.3 | Confirm the spend measures (D-47) and the import scope (D-31) early | MG, PL | Confirmed |
| 0.4 | Collect anonymized real examples: quotation, PO, vendor invoice, down-payment invoice, delivery note, AWB, license certificate | PL | `docs/samples/` (anonymized) |
| 0.5 | Validate field lists against the samples. Update `DATABASE_SCHEMA.md`. | Dev | Revised schema |
| 0.6 | Approve `IMPROVED_IA.md`. Low-fidelity wireframes for Home, Requirement detail, PR approval, PO detail, Receiving (arrival and inspection). | PL, dev | Wireframes (any tool) |
| 0.7 | `git init`. Create the company GitHub repository. Branch protection on `main`. PR template with a "migrations / RLS / tests" checklist. | Dev | Repository |
| 0.8 | Create one Supabase **Free** project in `ap-southeast-1` for the prototype (D-43). Staging, production and the paid plan are deferred to the M8 gate. | BO | Prototype project |
| 0.9 | Configure Supabase Auth: disable sign-up, set the redirect URLs, email + password, custom SMTP (or dashboard-created test users). MFA only if Q-2 adopts it. | Dev | Auth configured |
| 0.10 | Scaffold Next.js (App Router, TypeScript strict, Tailwind, shadcn/ui, ESLint, Prettier). Supabase CLI init. `.env.example`. Vitest and Playwright configs. | Dev | Running skeleton |
| 0.11 | CI pipeline: lint, typecheck, unit, local Supabase + pgTAP, build | Dev | Green CI on an empty app |

### Status (15 Dec 2026)

| Task | Status |
|---|---|
| 0.1–0.3 Decisions | Done. Open follow-ups Q-2, Q-3, Q-5 to Q-9 (`OPEN_DECISIONS.md` §0.4) |
| 0.4 Sample documents | Partly done: PO, proforma, MT103, draft AWB, AWB. Still wanted: quotation, standard invoice, delivery note, license certificate. |
| 0.5 Validate fields against samples | Done for the samples received (`SAMPLE_DOCUMENT_REVIEW.md`). New questions Q-10 to Q-13. |
| 0.6 Wireframes | Not started |
| 0.7 Git | Done locally: `main`, remote `origin` = `github.com/mohamadrifai-blip/project-bbc`. Repository-only identity (Mohamad Rifai, mohamad.rifai@asliri.id). First push by the owner. |
| 0.8 Supabase project | Created by the owner (Free plan), project ref `lysnvrwmixjdbhhuwsll`. Linking needs the owner's `supabase login` (see README). Local stack works. |
| 0.9 Hosted Auth settings | Waiting for 0.8. Local config already invite-only (`enable_signup: false`). |
| 0.10 Scaffold | Done: Next.js 16, TypeScript strict, Tailwind 4, shadcn/ui (Radix), ESLint, Prettier, Supabase CLI, Vitest, Playwright, `.env.example` |
| 0.11 CI | Done: `.github/workflows/ci.yml`. Runs when the repository is pushed to GitHub. |

### Deliverables

- Approved review documents
- Decision log
- Samples
- Wireframes
- Repository with a skeleton app and CI
- Supabase staging and production projects
- Vercel project

### Acceptance criteria (PRD M0, plus review additions)

- The business owner and procurement lead agree on the core workflow, approval rules (D-01 to D-04) and pre-M1 decisions.
- PO, invoice, receiving and license examples are available and mapped to the schema.
- `npm run dev` and `supabase start` work locally from a fresh clone, following the README.
- CI runs on pull requests.

### Testing requirements

- CI executes an empty pgTAP suite and one Vitest and one Playwright smoke test, proving the pipeline works.

---

## Milestone 1 — Foundation and access control (proposed first implementation milestone)

**Goal:** a secure, empty application shell on which every later module is built. Authentication, roles, RLS conventions, audit, documents and numbering are proven with tests before any business module exists.

### Dependencies

- M0 complete
- D-12, D-26, D-06, D-28, D-34 and D-43 answered (done). Q-1 answered before M4. Q-2 answered before production.

### Tasks

**Database (migrations + pgTAP in the same pull request)**

| # | Task |
|---|---|
| 1.1 | Extensions: `pgcrypto` (UUID), `pg_trgm`, `pg_cron` (enable; jobs arrive later). Schema `app` for helpers. |
| 1.2 | Tables: `profiles`, `departments`, `roles` (seeded), `user_roles`, `currencies` (seeded: IDR, USD, SGD, EUR, … confirm), `units`, `categories`, `document_types` (seeded), `documents`, `notifications`, `audit_logs`, `document_sequences` |
| 1.3 | Trigger: create `profiles` on `auth.users` insert. Triggers: `set_updated_at`, `updated_by`. |
| 1.4 | Helpers: `app.is_active_user`, `app.has_role`, `app.has_any_role`, `app.can_read_commercial`, `app.require_role`, `app.can_read_document` (parent checks are added as modules arrive) |
| 1.5 | Generic audit trigger function `app.audit_row_change()`, attached to all M1 business tables. `audit_logs` grants: select only by policy (Admin, Approver). No DML for `authenticated`. |
| 1.6 | `next_document_number(type)` with a row lock |
| 1.7 | RLS policies for every M1 table. Revoke all from `anon`. CI check: every `public` table has RLS enabled. |
| 1.8 | Storage: private bucket `documents` (size and MIME limits). `storage.objects` policies (select via `documents`; insert only for a matching `pending_upload` row). |
| 1.9 | `seed.sql`: one synthetic user per role (local only), master lists |

**Application**

| # | Task |
|---|---|
| 1.10 | Supabase clients: `server.ts`, `browser.ts`, `admin.ts` (server-only). Lint rule against importing `admin.ts` elsewhere. |
| 1.11 | Middleware session refresh. Login page (email + password). `/auth/confirm` route for invites. Sign-out. MFA screens only if Q-2 adopts MFA. |
| 1.12 | `getCurrentUser()` (verified user + profile + roles, cached per request). `requireUser`, `requireRole`. Inactive → sign out. |
| 1.13 | App shell: sidebar (role-filtered from the permission map), top bar, page header, breadcrumbs, empty, error and loading states, `error.tsx` and `not-found.tsx` |
| 1.14 | Shared components: data table (server pagination, filters in URL), status badge, money and date display, confirmation dialog, file uploader (signed upload flow), audit history panel |
| 1.15 | `ActionResult` type and DB-error mapping (`lib/errors`) |
| 1.16 | Settings: Users & roles (invite through the admin client, deactivate + ban, assign roles), Departments, Categories & units, Currencies, Audit log viewer |
| 1.17 | Notifications bell (read, mark read). Generation comes later. |
| 1.18 | Home page skeleton with role panels as placeholders. Management overview route guarded. |
| 1.19 | Apply migrations to the Free prototype project. Document the release procedure (migrations → app). |

### Status (16 Dec 2026)

Built and tested locally: 1.1–1.13, 1.15–1.18, plus Settings → Companies (Q-10, pulled forward from M2).

| Not yet | Why |
|---|---|
| 1.14 shared data table and file uploader UI | Done in M2 (list toolbar, requirements table, documents panel) |
| 1.19 apply to the hosted project | Needs the owner's go-ahead; steps in `docs/RELEASE.md` |
| `pg_cron` | No scheduled jobs yet |
| Editing list names | Lists support add and deactivate; rename later if needed |

### Deliverables

- Signed-in app shell on staging
- User administration
- Role-based navigation
- RLS baseline
- Audit log
- Document upload and download infrastructure
- Numbering
- Full test harness
- `README.md` (local setup)
- `docs/RELEASE.md` (deploy steps)

### Acceptance criteria (PRD M1, made testable)

1. Users can sign in and out. Public sign-up is impossible. An invited user can set credentials.
2. A user with no roles sees only Home and their own notifications.
3. Unauthorized access fails through every path:
   - by URL (page returns not found or forbidden)
   - by direct PostgREST call with the user's JWT
   - by RPC
   - with the `anon` key
4. Role assignments change the allowed operations without a re-login (roles are read per request).
5. A deactivated user loses access immediately for data. Their session cannot refresh.
6. Inserting, updating or deleting a row in any audited table creates an `audit_logs` row with the correct actor. No user, including Admin, can modify or delete audit rows.
7. A document uploaded with access class `commercial` cannot be downloaded by a non-commercial role (signed URL creation fails).
8. Two concurrent `next_document_number('PO')` calls never return the same number.
9. CI is green: lint, typecheck, unit, pgTAP, integration, build.

### Testing requirements

| Level | Tests |
|---|---|
| pgTAP | RLS for every M1 table × every role (allowed and denied). Helper functions with an inactive user. Audit trigger actor capture and immutability. Storage policy per access class. Sequence concurrency. |
| Integration | Per-role JWT calls to the PostgREST endpoints of M1 tables. Admin invite flow with the service role is mocked or run locally. |
| Unit | Permission map against the matrix fixture. Error mapping. Zod schemas for user and master forms. |
| E2E | Sign in as each seeded role → correct sidebar. Admin invites and deactivates a user. Admin can read but not edit a PO and an invoice. |

---

## Milestone 2 — Master data, projects, requirements

**Decisions:** D-32, D-36, D-37, D-44, Q-10 answered. Open: Q-5 (bank details).

| Area | Tasks |
|---|---|
| Database | `companies` (Q-10), `vendors`, `vendor_contacts`, `vendor_categories`, `vendor_bank_accounts`, `products`, `inventory_locations`, `projects`, `project_members`, `requirements`, `requirement_items`. Requirement functions (submit, accept, reject, cancel, complete). Trigram index. RLS. Audit. |
| UI | Settings → Companies. Vendor list, detail and create (with duplicate suggestions). Products. Locations. Project list and detail (Overview, Requirements, Team, Documents). Requirement list and detail (Overview, Items, Documents, History). Home panel "Requirements awaiting acceptance". |

**Acceptance criteria:**

- Duplicate vendor codes and tax IDs are rejected. Similar names are suggested.
- Requirements are linked to a project or explicitly internal (the check constraint holds).
- Only Procurement can create projects (D-36).
- Any active user can create a requirement. Procurement accepts or rejects it with a comment, and sets the mandatory technical review (D-05).
- Search and filter on all master lists.
- Admin maintains companies; an inactive company cannot be chosen on new records (Q-10).

**Tests:**

- pgTAP for RLS, the internal/project check, transition rules and the cancel rule.
- E2E: a Project user creates a requirement with two items, and Procurement accepts it.

### Status (16 Dec 2026)

Built and tested locally: every database and UI task above. Migration `20261216000200_master_data_projects_requirements.sql`; 28 pgTAP tests in `020_master_data_requirements.test.sql`; 4 E2E tests in `requirements.spec.ts` (project creation is Procurement-only, requirement with two items accepted, similar vendor flagged, file upload, download and class hiding).

How it works, where the plan left it open:

- A requirement is saved as a draft first, then items are added one at a time, then it is submitted. Items can change while it is a draft or awaiting acceptance; after acceptance they are frozen (database trigger).
- Similar vendor names are checked when saving a new vendor. The user can tick "This is a new vendor" to save anyway.
- Attachments: vendors, projects and requirements. Each role sees only the access classes it may read; the upload list offers only the types the user may upload. Files go up to 25 MB.
- Change history on a record is shown to Admin and Approver only, as the audit log is (matrix row 2). Contact, bank account, team and item changes appear on their parent record.
- Forms keep what was typed when saving fails (applies to all forms, M1 included).

| Not yet | Why |
|---|---|
| "Inactive company cannot be chosen" | Companies are first chosen on PRs and POs (M4–M5); the rule lands there |
| Cancel blocked by an open PR/PO (BR-70) | Needs PRs and POs (M4) |
| Document number and date on uploads | Added with the documents that need them (quotations, M3) |
| Search on Locations | The list is short; added if it grows |

## Milestone 3 — Sourcing, quotations, technical review

**Decisions:** D-05, D-06, D-07, D-35 (no fast path), D-38, D-39 answered.

| Area | Tasks |
|---|---|
| Database | `rfqs`, `quotations`, `quotation_items`, `technical_reviews`, `activities`, `activity_participants`, `action_items`. `create_quotation_revision`, review functions. `quotation_totals` view. `quotation_technical_lines` tracking view. Same-requirement triggers. |
| UI | Requirement tabs: Sourcing, Quotations (entry starts from requirement items), Comparison matrix, Technical review. Reviewer Home queue. Activities and action items (list, detail, inline creation). Document types `quotation`, `technical_proposal`, `datasheet`. |

**Acceptance criteria (PRD M3, plus review additions):**

- Multiple vendors and quotations per requirement, with multi-line quotations.
- The original currency and terms are preserved.
- Revisions keep history, and only one revision is active.
- The comparison shows matched and unmatched lines and does not auto-select.
- Reviewers never receive price fields (verified at the API).
- Technical review history is visible.

**Tests:**

- pgTAP: revision chain uniqueness, the composite foreign key between RFQ and quotation, the tracking view column list, the review department/role check, and decided-review immutability.
- E2E: three quotations plus an R&D review.

### Status (16 Dec 2026)

Built and tested locally: every database and UI task above. Migration `20261216000300_sourcing_quotations_reviews.sql`; 36 pgTAP tests in `030_sourcing.test.sql`; 3 E2E tests in `sourcing.spec.ts` (three quotations in two currencies with a revision and the comparison; an R&D review where no price reaches the page; an action item from an activity closed by its assignee).

How it works, where the plan left it open:

- RFQs and quotations can be added only once Procurement has accepted the requirement (status in progress). A quotation recorded against a sent RFQ marks the RFQ responded.
- Quotation entry starts from the requirement's items: tick what the vendor quoted and type the prices. Extra or alternative lines are added on the quotation afterwards.
- Lines of a superseded or withdrawn quotation cannot change (trigger). "Create revision" copies the active one; withdrawing needs a reason (new column `withdraw_reason`).
- Reviews: Procurement requests one per department in the requirement's policy, for all quotations or one. The department decides; "accepted with changes" and "rejected" need the required changes. A decided review cannot change; a re-review is a new request. There is no separate "in review" status.
- Reviewers read `quotation_technical_lines` (owned by the role `app_tracking`, created by the migration) and the technical documents on quotations. They cannot read quotations, lines or totals.
- The comparison shows active revisions per requirement item in each quotation's own currency, with unmatched items ("Not quoted"), extra lines, charges, terms and review status. It highlights nothing and chooses nothing; the choice is made on the purchase request (M4).
- Activities link optionally to a project, vendor or requirement (the PO link comes with POs in M5). Participants are staff, vendor contacts or outside people. Action items notify their assignee; Home lists the reviews and action items waiting for the user.
- Card titles are now real headings (accessibility).

| Not yet | Why |
|---|---|
| `activities.purchase_order_id`, `action_items.purchase_order_id` | POs arrive in M5 |
| Line edits locked once a PR references the quotation | Done in M4: lines lock once a submitted, approved or rejected PR uses the quotation |
| Overdue action item notifications | Needs `generate_due_notifications()` and `pg_cron` (M7) |

## Milestone 4 — Purchase request and approval

**Decisions:** answered. Every PR needs one approval from the fixed approver; the vice approver covers absence; no self-approval. Approval is signed on paper and recorded by Procurement (Q-13).

| Area | Tasks |
|---|---|
| Database | `purchase_requests`, `purchase_request_items`, `approvals`. Submit, recall, decide and revise functions. Snapshot. Draft-only lock triggers. `purchase_request_totals`. |
| UI | Create a PR from the comparison or the quotation (choose lines and quantities). PR detail with the approval snapshot and revision history. **Record signed PO** (approval + PO in one step) and **Record rejection** (Q-13). "Awaiting signed PO" filter. Home panels. |

**Acceptance criteria (PRD M4):**

- A PR cannot become a PO before approval (proved fully in M5).
- Rejection requires a comment.
- Approved data cannot change. Any change requires revise and re-approval, with the snapshot per revision kept.
- No self-approval.
- The technical-review gate is enforced.
- Approval actions are audited.

**Tests:**

- pgTAP: every transition, every refusal, and concurrency (approve vs recall).
- E2E: approve, then reject → revise → approve.

### Status (16 Dec 2026)

Built and tested locally: every database and UI task above. Migration `20261216000400_purchase_requests_approval.sql`; 44 pgTAP tests in `040_purchase_requests.test.sql`; 1 E2E test in `purchase-requests.spec.ts` (submit refused by the review gate; revision 1 rejected with a reason; revised with a new quantity; revision 2 signed; the PO issued with its scan; the approver sees it read-only).

How it works, where the plan left it open:

- A PR is created from one active quotation (the quotation page or the comparison): tick lines and set quantities. Prices come from the quotation and cannot be edited; a line discount is prorated to the quantity. Whole-quote charges are copied and editable while draft. The form shows how much of each requirement item is already on other PRs.
- Submit checks: at least one line, the quotation still active, the requirement in progress, the vendor not blocked, the company active, justification and vendor rationale given, every department in the review policy has a latest decision of accepted or accepted with changes (for this quotation or for all), and an expired quotation acknowledged (D-38). The PR number (`PR-YYYY-NNNN`) is assigned on first submit.
- Submitting freezes the revision and writes an `approvals` row with a JSON snapshot (lines, charges, totals, terms, review results, the expiry flag). Approval rows cannot be changed once decided, or deleted.
- **Record signed PO** (Procurement): who signed, signing date, PO number and date, and the scan, in one step. The database checks the signer holds the Approver role, is active, and did not create or submit the PR (BR-18); that the signing date is not in the future; that the scan is a `po_signed` document on this PR; and that the PR still matches its snapshot. It then marks the approval approved, issues the PO with the PR's lines and charges unchanged (D-09), and moves the scan to the PO. The requester is notified.
- **Record rejection** needs the reason; the PR creator is notified. **Revise** opens the next revision as a draft; **Recall** (while awaiting the signature) marks the approval withdrawn and also opens the next revision, so each submission keeps its own record.
- Any active user with the Approver role can be chosen as signer; that covers the fixed approver and the vice approver (Q-13) without a separate setting.
- Concurrency: every workflow function locks the PR row first, so a recall and a recorded decision cannot both succeed. pgTAP runs in one session, so the test proves the order (a recall after approval is refused), not two sessions racing.
- `purchase_orders` and `purchase_order_items` exist from this milestone because recording the signed PO creates the PO. PO lines cannot be changed. Commercial roles read them on the PR page; PO screens come in M5.
- A requirement with a draft or submitted PR, or an issued PO, cannot be cancelled (BR-70).
- Nav: "Purchase requests" for Procurement, Approver and Admin. Home: Procurement sees open PRs (draft, awaiting signature, rejected); the Approver sees those awaiting a signed PO.

| Not yet | Why |
|---|---|
| PO list, PO detail, PO tracking view, legacy POs | M5 |
| A second approval step (`step_no` > 1) | Not required today; the column is there if management adds one |

## Milestone 5 — PO, invoice, payment

**Decisions:** all answered (D-08, D-09, D-10, D-11, D-13, D-14, D-15, D-41, D-45, D-47).

| Area | Tasks |
|---|---|
| Database | `purchase_orders`, `purchase_order_items`, `invoices`, `payments`. PO functions (create from PR, issue, cancel, close). `record_invoice`, `cancel_invoice`, `record_payment`, `void_payment`. Views: `purchase_order_totals`, `po_financial_summary`, `invoice_balances`, `po_tracking`. |
| UI | PO detail (Lines, Invoices & payments, Documents, History). External PO number and scanned-PO upload before issue (no print view). Invoice list, detail and record. Payment drawer with proof upload. Void. Payment-due Home panel. Tracking view for non-commercial roles. |

**Acceptance criteria (PRD M5):**

- The PO is linked to an approved PR. Its lines equal the PR lines.
- Multiple invoices per PO and multiple payments per invoice.
- Down payment and withholding are handled per D-10 and D-11.
- Outstanding balances reconcile.
- Over-invoicing, overpayment and duplicate invoices are blocked.
- Amounts are never summed across currencies.

**Tests:**

- pgTAP: concurrency on payments, the composite currency foreign keys, the cancel rules, the `po_tracking` columns.
- Integration: a non-commercial role cannot read invoices or payments.
- E2E: PO → invoice → two partial payments → paid.

### Status (16 Dec 2026)

Built and tested locally: every database and UI task above. Migration `20261216000500_po_invoices_payments.sql`; 44 pgTAP tests in `050_po_invoices_payments.test.sql`; 2 integration tests in `tests/integration/finance.test.ts` (run only against the local Supabase); 1 E2E test in `finance.spec.ts`.

How it works, where the plan left it open:

- POs are created and issued by **Record signed PO** (M4), so there is no separate issue step for new POs. After issue, Procurement fills in the vendor reference, expected delivery, ship via/to, notes and the optional commitment rate (D-14). Amounts and lines cannot change. **Close** (short-close, D-41) and **Cancel** need a reason. Cancel is refused while the PO has invoices; the receipt check is added with receipts in M6.
- **Record invoice** on the PO: number, type (standard or down payment), dates, subtotal, VAT, other charges, the printed total (must add up), optional withholding tax (D-11), down payment deducted (D-10), and the PDF. The database refuses:
  - a duplicate number from the same vendor, ignoring case (BR-29);
  - a net invoiced amount over the PO total (D-13);
  - deducting more down payment than was invoiced on the PO and not yet deducted.

  A cancelled invoice frees its number, so the corrected one can be recorded.
- **Record payment** on the invoice: amount (up to the outstanding, D-13), date (not in the future), method, paying company (defaults to the billed company), bank reference, remittance text, charge bearer, optional actual rate (D-14) and the proof. A proof can be attached later; a posted payment without one is flagged. Payments are never edited: **Void** with a reason. An invoice with posted payments cannot be cancelled; a down-payment invoice that a later invoice deducts cannot be cancelled first.
- Every amount carries its currency; nothing is summed across currencies. `po_financial_summary` gives per PO: total, invoiced (net of down payments), not yet invoiced, paid and outstanding.
- `po_tracking` (owned by `app_tracking`) gives Project, Shipping and Warehouse the PO header and lines with no prices, totals, rates or invoices. They see the same PO pages in tracking form, and POs on requirement and project pages.
- Concurrency: `record_invoice` locks the PO row; `record_payment`, `void_payment` and `cancel_invoice` lock the invoice. The integration test sends two payments at once that together would overpay; exactly one is accepted.
- Activities and action items can link to a PO (deferred from M3); the PO page lists its activities.
- Nav: Purchase orders (commercial roles and Project, Shipping, Warehouse), Invoices and Payments (commercial roles). Home: payments due in 14 days or overdue (Procurement).
- "Record payment" is a panel on the invoice page rather than a drawer; the app has no drawer component yet.

| Not yet | Why |
|---|---|
| Forwarder invoices on shipments (`invoices.shipment_id`, D-40) | Shipments arrive in M6 |
| Shipped, received and rejected quantities per PO line; PO fulfilment state | Receipts arrive in M6 |
| Cancel PO also checks receipts | M6 |
| Legacy PO import | M8 |
| Payment-due notifications | Need `generate_due_notifications()` and `pg_cron` (M7) |
| Spend views (committed, invoiced, paid) | Reports, M7 |

## Milestone 6 — Shipping, receiving, inventory, assets

**Decisions:** answered. Open: Q-7 (who inspects), Q-9 (forwarder invoices).

| Area | Tasks |
|---|---|
| Database | `shipments` (multi-PO), `shipment_items`, `goods_receipts`, `goods_receipt_items`, `stock_movements`, `stock_balances` (trigger), `stock_reservations`, `assets`. `record_goods_arrival`, `complete_inspection`, `void_goods_receipt`, `reserve_stock`, `release_reservation`, `issue_stock` (with PIC), `return_stock`, `transfer_stock`, `adjust_stock`. Forwarder invoices on shipments. Views: `po_line_progress`, `stock_on_hand`. |
| UI | Shipments (list, detail, items, documents). Record arrival and Complete inspection pages (vendor or generated serials). Reservations. Receiving list. Stock on hand. Movements ledger. Issue, return, transfer and adjust actions. Asset list and detail. Home panels for Shipping and Warehouse. |

**Acceptance criteria (PRD M6):**

- One PO can have multiple shipments, with shipped quantities.
- Partial receiving works, and rejected quantity stays open.
- A receipt creates its stock movements and assets atomically, or nothing.
- Stock on hand = Σ movements.
- Stock never goes negative, even concurrently.
- Adjustments require a reason.
- Serial assets are registered individually with unique serials.
- Service acceptances create no stock. Stock enters only after inspection.
- Reservations reduce available stock; another project cannot issue reserved stock.
- One shipment can carry lines from several POs. Forwarder invoices are recorded against the shipment.

**Tests:**

- pgTAP: over-receipt, serial count, negative stock under concurrency, the transfer pair, void rules, reconciliation.
- E2E: two switches received with serials → assets → issue one to the project.

### Status (16 Dec 2026)

Built and tested locally: every database and UI task above. Migration `20261216000600_shipping_receiving_inventory.sql`; 72 pgTAP tests in `060_shipping_receiving_inventory.test.sql`; 1 integration test in `tests/integration/inventory.test.ts` (local Supabase only); 1 E2E test in `inventory.spec.ts`. Q-7 and Q-9 follow their recommendations until answered: Warehouse inspects; forwarder invoices have no in-system approval and are not split across POs.

How it works, where the plan left it open:

- **Shipments** are created and edited by Procurement and Shipping; Admin, Project, Warehouse and Approver read them. Items are lines of issued POs, from any number of POs, while the shipment is planned or in transit. The forwarder must be a `logistics` vendor. The shipment holds the draft AWB data; **Draft AWB sheet** is a print-styled page of it. Legs link through "previous leg" (Q-12). A shipment with receipts cannot be cancelled.
- **Receiving, step 1 — Record arrival** (Warehouse): from the PO, the shipment, or Receiving. Lines are pre-filled with the quantity still to receive (ordered − accepted − awaiting inspection; rejected quantity stays open). Over-receipt is refused. One receipt per PO; a multi-PO shipment gets one receipt per PO.
- **Step 2 — Complete inspection** (Warehouse): accepted and rejected per line (they must add up to what arrived), location, condition and notes. Serial lines take the vendor serials, one per unit, or none and the system generates `GR-YYYY-NNNN-<line>-<n>`. Stock movements and assets are posted in one transaction, or nothing. Receipt movements record the unit cost (D-21) but nothing values stock.
- **Service acceptance** (Procurement): non-stock and license lines only; posted at once; no stock.
- **Void receipt**: with a reason. Posted stock is taken back out, so it must still be on hand; its assets are retired. Cancel PO is now also refused while a receipt is not voided (D-41).
- **Stock**: `stock_movements` is never edited or deleted; `stock_balances` is kept by a trigger that updates (and locks) the balance row and refuses a negative balance. The integration test sends two issues at once that together would go below zero; exactly one is accepted. pgTAP reconciles balances with the ledger, and serial balances with the assets at each location.
- **Reservations** (Warehouse and Procurement) are for bulk products. A project's issue uses its own reservation first, then unreserved stock, never another project's reservation. Transfers move only unreserved stock.
- **Issue, return, transfer, adjust** (Warehouse): bulk quantities on Stock on hand; serial units one by one on the asset page. An issue needs the PIC (D-17); a return cannot exceed what the project was issued; a transfer is always an out/in pair; an adjustment needs a reason category and reason. Units found by count are registered with their serials; units lost are written off (retired) from the asset page.
- **Assets**: one per serial unit, unique per product and serial (ignoring case). Ownership defaults to client project when the PO came from a project requirement, otherwise company (D-22). Warehouse and Procurement edit tag, ownership, condition, notes, and in stock / allocated to a project / in repair; location and deployment change only through stock actions. An asset allocated to one project cannot be issued to another.
- A quotation line now takes the catalogue product of its requirement item, so PO lines carry the product's tracking type. Before this, every line became non-stock.
- PO page: a "Shipping & receiving" panel per line (ordered, shipped, awaiting inspection, accepted, rejected, open, state) with the PO's shipments and receipts, for all PO roles.
- Nav: Logistics (Shipments, Receiving) for all roles except R&D and Developer; Inventory (Stock on hand, Stock movements, Assets) for every role. Home: incoming shipments with ETA within 14 days (Shipping); receipts awaiting inspection, PO lines awaiting receipt and low stock (Warehouse).

| Not yet | Why |
|---|---|
| Shipment documents beyond the shared panel (e.g. a customs checklist) | Not specified |
| Low-stock and ETA notifications | Need `generate_due_notifications()` and `pg_cron` (M7) |
| Licenses (§3.11) | M7 |
| Opening-balance import of stock and assets | M8 |

## Milestone 7 — Licenses, dashboards, reports

**Decisions:** answered. Open: Q-6 (consolidated currency), Q-8 (who may reveal credentials).

| Area | Tasks |
|---|---|
| Database | `licenses`, `license_renewals`, `license_credentials` (Supabase Vault), `renew_license`, `reveal_license_credential`. Views: `license_overview`, `spend_committed`, `spend_invoiced`, `spend_paid`, and the report views. `generate_due_notifications()` scheduled daily in `pg_cron` (Asia/Jakarta). |
| UI | License list, detail and renewals ("Start renewal" creates a requirement). Management overview. Completed Home panels. The 10 reports, with filters, print view and CSV export (filters and timestamp in the header). Recharts. |

**Acceptance criteria (PRD M7):**

- Perpetual licenses have no expiry date.
- Licenses appear in the correct 90/60/30-day windows.
- Reminders are created exactly once per threshold.
- Every report total reconciles with its drill-down list.
- Exports respect permissions and active filters.
- Management can view everything without edit rights.

**Tests:**

- pgTAP: the renewal atomicity and the notification idempotency.
- Reconciliation: report totals = Σ detail rows per currency.
- Integration: CSV exports per role.

### Status (16 Dec 2026)

Built and tested locally. Migration `20261216000700_licenses_reports.sql`; 41 pgTAP tests in `070_licenses_reports.test.sql`; integration tests in `tests/integration/reports.test.ts` (local Supabase only); unit tests in `tests/unit/reports.test.ts`. Q-6 and Q-8 follow their recommendations until answered: amounts per currency with an IDR figure from recorded rates; Procurement and Admin may reveal credentials.

How it works, where the plan left it open:

- **Licenses** (Procurement writes; Admin, R&D, Developer, Project and Approver read; Shipping and Warehouse do not see them). The product must be tracked as a license. A perpetual license has no expiry and every other type must have one (database check). After creation the type and expiry are fixed; the expiry changes only through **Record renewal**, which inserts the renewal and moves the expiry in one transaction. Renewals cannot be edited and carry the cost, so only commercial roles see them. **Start renewal** creates a draft requirement (same product, seats as quantity, needed by the current expiry) for the PR → approval → PO path (D-24).
- **Expiry state** comes from the `license_overview` view on the Jakarta calendar: current, ≤ 90, ≤ 60, ≤ 30 days, expired, perpetual. The license list filters by it.
- **Credentials** (D-23): the secret is stored with `vault.create_secret`; `license_credentials` keeps only the label, username and Vault id, and the Vault id is not granted to users. Procurement stores and replaces secrets; Procurement and Admin reveal them. Each reveal writes an audit row with action `reveal` and no secret.
- **Reminders**: `app.generate_due_notifications()` runs daily at 07:00 Jakarta time (`pg_cron`, 00:00 UTC). It sends license reminders at the current threshold (90, 60 or 30 days) to the owner and every active Procurement user, invoice reminders to Procurement 7 days before the due date and when overdue, and overdue action-item reminders to the assignee. Each reminder's `dedupe_key` names the record, the date and the threshold, so running the job again creates nothing; a renewal moves the expiry date, so the next cycle reminds again.
- **Spend views** (D-47): `spend_committed` (issued and closed POs by PO date), `spend_invoiced` (recorded invoices, net of down payments, by invoice date), `spend_paid` (posted payments by payment date). Each row has its own currency and `amount_base`, the IDR figure: the amount itself for IDR, else the PO's commitment rate (committed, invoiced) or the payment's actual rate (paid), else null, shown as "unconverted". Security invoker, so only commercial roles see rows.
- **Reports**: the 10 reports of IA §4.14 under Reports, each listed only for the roles in matrix row 27. Each page has filters in the URL, its measure, totals per currency computed from the rows shown, a print view (the app's navigation is hidden in print) and **Export CSV**. The CSV route runs the same query with the user's own client and starts with the report, measure, filters, generation time and user. Cells that start with `=`, `+`, `-` or `@` are prefixed so spreadsheets don't run them. For non-commercial roles the project and license reports have no amount columns. A failed query shows as an error, never as an empty report.
- **Management overview** (Approver, Procurement, Admin): period (default: the current quarter), project and vendor filters. Spend per measure per currency with the IDR figure and unconverted count; committed by month; top vendors and projects; approvals waiting; outstanding and overdue payables; open PO value not yet invoiced; late POs, shipments in transit, goods awaiting inspection; low stock and adjustments by reason; licenses by window and expired-but-active; recent role changes (Admin, Approver). Every figure links to the report or list behind it.
- **Home**: licenses expiring within 90 days (Procurement: all; other license roles: the ones they own), low stock for Procurement, incoming shipments now also for Warehouse.
- Nav: Management overview (commercial roles), Licenses (license roles), Reports (all roles). The sidebar now scrolls when it is taller than the window.

| Not yet | Why |
|---|---|
| Category filter on the overview and spend reports | Spend is per PO or invoice, and a PO can span categories; needs a rule for splitting |
| Requirement funnel by derived stage (IA §4.2 "Pipeline") | `requirement_item_progress` view is not built yet |
| Low-stock and ETA notifications | Not in `generate_due_notifications()` as specified (DATABASE_SCHEMA §5); needs a decision on recipients |
| Recharts | The single trend chart is plain HTML bars; no chart library added |
| Admin audit log page shows a reveal as "Changed" | That page has uncommitted local edits; left untouched |

## Milestone 8 — Import, UAT, production rollout

**Decisions:** D-31, D-33.

| Area | Tasks |
|---|---|
| Data | CSV templates. Import scripts (idempotent, with a dry-run mode and a validation report) for vendors, products, locations, opening stock, licenses, assets and legacy open POs. Data cleansing with Procurement and Warehouse. |
| Quality | Full E2E of the PRD §11.4 scenario on staging. Role and permission test pass. Security review (Supabase advisors, RLS coverage check, the service-role key audit). Backup and **restore drill**, including a Storage copy. |
| Rollout | User guide (per role, short). Training session. Production migration and import. Go-live checklist. A 2-week hypercare window. |

**Acceptance criteria (PRD M8):**

- Core workflows pass UAT.
- No open critical authorization or data-integrity defects.
- The backup and restore procedure is documented and tested.
- Procurement completes a real transaction end-to-end in production.

### Status (16 Dec 2026)

Built and tested locally: everything in M8 that does not need staging, production, real data or people. Migration `20261216000800_data_import.sql`; 20 pgTAP tests in `080_data_import.test.sql` and 6 standing security checks in `090_security.test.sql`; integration tests of the import CLI in `tests/integration/import.test.ts`; unit tests in `tests/unit/import.test.ts`.

- **Import (D-31)**: header-only templates in `import/templates/`, the developer-run script `scripts/import.mjs` (`npm run import -- <folder>`), and `public.import_batch()` (service role only). All files of a batch are applied in dependency order in one transaction, or none. Dry run is the default: real constraints, then rollback, with a per-row report CSV. Rows whose key exists are skipped, so re-runs are safe; existing records are never updated. Applying to a hosted project needs `--confirm-host=<host>`. Real import files are ignored by git. How to use it: `docs/IMPORT.md`.
- **Security review, automated**: every public table has RLS; every view is security invoker except the two tracking views; every definer function pins `search_path`; anonymous users have no grants; never-deleted records have no delete grant. The service-role key audit is recorded in `docs/GO_LIVE.md` §2.
- **Documents**: `docs/UAT.md` (PRD §11.4 scenario, role pass, imported-data checks, severity rules, sign-off), `docs/USER_GUIDE.md` (per role), `docs/GO_LIVE.md` (prerequisites, security review, backup and restore drill including a Storage copy, cut-over checklist, hypercare).

| Not yet | Why |
|---|---|
| Staging and production projects, paid plan, SMTP | Owner's decision and accounts (D-43) |
| UAT, role pass and E2E on staging | Needs staging and the role holders |
| Supabase advisors review | Run on staging (`docs/GO_LIVE.md` §2) |
| Backup and restore drill | Needs a Pro-plan staging project; procedure written, not yet run |
| Data cleansing, production import, training, hypercare | Needs real data and people |
| Rule for partly received open POs | To decide with Procurement and Warehouse (`docs/IMPORT.md`) |
| Self-service password reset | Not built; administrators send resets from the Supabase dashboard |

---

## Business rules that need automated tests (summary)

1. PO only from an approved PR (current revision). No self-approval. Rejection needs a comment.
2. Any change after submit requires a revision and re-approval. The snapshot is immutable.
3. Technical review gate per the requirement policy.
4. Same-parent integrity (vendor, requirement, PO, currency) through composite foreign keys.
5. Invoice outstanding = payable − Σ posted payments. No overpayment. No over-invoicing. No duplicate invoice.
6. Payment and stock movement immutability (void and reversal only).
7. Partial receipt: accepted ≤ open quantity. Rejected quantity stays open. Serial count matches.
8. Stock non-negative under concurrency. Balances = Σ movements.
9. Non-stock lines (services, licenses) create no stock. Stock enters only after inspection. Reservations are respected on issue.
10. License expiry state derivation. Perpetual licenses. Renewal atomicity. Reminder idempotency.
11. No cross-currency sums in any aggregate.
12. Every role's allowed and denied reads and writes, including tracking views, storage and exports.

## Out of scope for this plan

Everything in PRD §2.2 (non-goals), plus the deferrals in `REQUIREMENT_REVIEW.md` §8.

## Addition: NDA register for Legal (17 Dec 2026)

Requested after M8: "add feature for internal legal team to manage NDA letter, both from outside company or to inside company". Built on recommendation, to be refined with Legal.

- New role `legal`. Migration `20261217000400_ndas.sql`: table `ndas` (number `NDA-YYYY-NNNN`, direction incoming/outgoing, mutual/one-way, our company, other party with optional vendor link, purpose, project, requester, owner, status draft → in review → awaiting signature → signed → terminated/cancelled, signing/effective/expiry/termination dates, confidentiality survival, governing law, signatories). Audited, never deleted.
- Access: Legal writes; Procurement, Approver and Admin read; everyone else sees nothing. Files use a new `legal` access class (types NDA draft, Signed NDA), uploaded and withdrawn only by Legal.
- Daily reminders (`nda-notifications` cron) 90/60/30 days before a signed NDA expires, to Legal and the owner. Home shows NDAs in progress and expiring.
- Pages `/ndas`, `/ndas/new`, `/ndas/[id]`. Tests: `supabase/tests/130_ndas.test.sql` (20), `tests/unit/ndas.test.ts`, `tests/e2e/ndas.spec.ts`.
- Open: who else should read NDAs (Project leads?), whether "inside company" also means NDAs signed by employees (supported today as an outgoing NDA with a person), and whether signing needs the signed copy attached first.
