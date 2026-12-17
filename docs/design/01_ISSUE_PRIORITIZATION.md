# 01 — Issue prioritization: top 15

Ranked by user impact on the six core workflows, then by how many screens each issue touches. Evidence is a file and line, a screenshot in `screens/before/`, or a browser measurement. Full context is in [01_UI_UX_AUDIT.md](01_UI_UX_AUDIT.md).

**Severity** (Impeccable scale)
- **P0** blocks a task
- **P1** causes significant difficulty or breaks WCAG AA
- **P2** is an annoyance with a workaround
- **P3** is polish

No P0 issues were found: every workflow can be completed today.

**Complexity**
- **S**: a token, a component or one file, under a day
- **M**: a shared component plus several pages, 1–3 days
- **L**: a cross-module pattern, 3+ days

**Change type**
- **Visual**: presentation only. Reads data the page already loads, or data from existing views the role can already read
- **Functional**: changes queries or behaviour, but never schema, API, RLS or workflow rules. Listed separately so it can be approved separately, as the brief asks

---

## Summary table

| # | Issue | Sev. | Workflows hit | Cx | Type |
|---|---|---|---|---|---|
| 1 | Statuses don't show stage or who acts next | P1 | All six | M | Visual |
| 2 | Detail pages are stacks of cards and forms with no action hierarchy | P1 | PR approval, PO, shipment, invoice | L | Visual |
| 3 | Home doesn't prioritise work | P1 | All roles' daily start | M | Visual |
| 4 | Dense tables clip inside the narrow detail column | P1 | PO tracking, receiving, sourcing | S | Visual |
| 5 | Mobile navigation is a 21-link strip; notifications hidden | P1 | All on phone | M | Visual |
| 6 | Focus indicator nearly invisible | P1 (WCAG 1.4.11) | All, keyboard users | S | Visual |
| 7 | Lists truncate silently at 200–500 rows | P1 | All lists | M | **Functional** |
| 8 | Quotation comparison doesn't support the decision | P2 | Quotation comparison | M | Visual |
| 9 | Cost breakdowns written as arithmetic strings; currency missing | P2 | PR, PO, compare, invoices | S | Visual |
| 10 | No confirmation for destructive actions; no dialogs, menus or toasts | P2 | PR, PO, requirement, shipment cancel | M | Visual |
| 11 | Search is single-column; filters need "Apply"; no sort | P2 | All lists | M | Mixed |
| 12 | Activity history hidden from most roles and unreadable | P2 | PR approval, PO tracking | M | Visual |
| 13 | Inventory actions disconnected from the stock table | P2 | Inventory | M | Visual |
| 14 | Loading and empty states give no structure or next step | P2 | All | M | Visual |
| 15 | Internal references and generic tab titles in the UI | P3 | All | S | Visual |

---

## Details

### 1. Statuses don't show stage or who acts next · P1 · M · Visual

- **Evidence:**
  - All 5 requirements show "In progress" (screenshot 04). All 8 POs show "Issued" (screenshot 03).
  - `REQUIREMENT_STATUS.in_progress` covers RFQs, quotations, technical review, PR, signature, PO and receiving (`lib/status.ts`).
  - The PO list has no delivery or payment progress, though `po_line_progress` and `po_financial_summary` exist and are already read on the PO detail page.
- **User impact:** Procurement has to open each record to learn where it is. Project teams can't answer "when does my item arrive?" from a list. This is the biggest cause of "where is this at?" messages.
- **Recommendation:** add a derived **stage + next actor** to list rows and record headers. For example, Requirement: "Quotes 2/3 · review pending (R&D)". PO: "Received 1/3 lines · Paid 40%". Build it as a reusable `StageIndicator` or progress cell fed by existing views. Statuses in the database stay as they are.

### 2. Detail pages are card stacks with no action hierarchy · P1 · L · Visual

- **Evidence:**
  - PR detail has 8 cards and 9 forms. Shipment detail has 6 and 9. PO detail has 5 and 4, plus a panel (screenshots 05, 08 and 09).
  - Order details are always an open edit form for Procurement (`purchase-orders/[id]/page.tsx:203`).
  - Close PO sits in the rail with its reason field always visible (`:240`).
  - Submit, Record signed PO, Record rejection and Recall are stacked with equal weight (`purchase-requests/[id]/page.tsx:501–602`).
  - Tables nest inside bordered `CardContent` inside shadowed `Card`s. 66 cards across 22 pages.
- **User impact:** the primary next step, such as "Record signed PO", has to be found among secondary and destructive actions. Reading a record means scrolling past edit forms. The page looks busy without being dense.
- **Recommendation:** one record layout pattern:
  1. A header with identity, stage, **one primary action** and an overflow menu for the rest
  2. A summary strip of key facts and money
  3. Sections divided by headings instead of cards, in read mode by default with Edit opening an inline form or sheet
  4. A right rail kept for context (timeline, related records), not for actions

### 3. Home doesn't prioritise work · P1 · M · Visual

- **Evidence:**
  - `page.tsx` renders sections in a fixed order with equal weight. Empty sections ("Nothing due.") keep their full height (screenshot 01).
  - The welcome text, email and role badges take the top of the page (`:88–93`).
  - Placeholder role cards are leftovers from earlier milestones (`:15`, "Placeholders until each module ships"). The approver card says "listed above" for content that may not be there.
- **User impact:** the first screen every user sees doesn't say what needs them today. With more data, the important queue (overdue payments, PRs awaiting signature) can sit below the fold.
- **Recommendation:** a work-queue Home:
  - A row of counts (needs you, overdue, due this week), each linking to a filtered list
  - Non-empty queues ordered by urgency
  - Empty queues collapsed into one line ("Nothing waiting on: reviews, receipts")
  - Remove the placeholder cards and the email

### 4. Dense tables clip in the narrow detail column · P1 · S · Visual

- **Evidence:**
  - At 1440×900 the PO "Shipping & receiving" table loses its Open and State columns (screenshot 08).
  - The requirement Quotations table loses its Status column (screenshot 16).
  - Cause: `main` is capped at `max-w-7xl`, plus a `24rem` rail (`layout.tsx:48`, `xl:grid-cols-[1fr_24rem]`), plus card padding and a nested table border.
- **User impact:** the right-most column is usually the status, and it is the one hidden. Users don't know the table scrolls.
- **Recommendation:**
  - Let detail pages use the full width
  - Put wide tables in full-width sections, not beside the rail
  - Narrow the rail, or move it below wide tables under 1536px
  - Add a scroll-shadow hint on overflow

### 5. Mobile navigation is a 21-link strip; notifications hidden · P1 · M · Visual

- **Evidence:**
  - At 390px, `CompactNav` renders 21 links in one row, 2,128px wide, with no group labels (screenshot 13, measured `scrollWidth`).
  - The active item is off-screen (screenshot 14, "Re…").
  - Notifications and the unread count use `hidden sm:flex` (`layout.tsx:32`).
- **User impact:** Shipping and Warehouse staff are the users most likely to be on a phone at a dock or a shelf. They can't find their pages or see notifications.
- **Recommendation:**
  - A menu button that opens a `Sheet` (shadcn) with the grouped nav
  - A notifications bell with its count, always visible
  - On phones, show list rows as stacked "cards" with status first, instead of a sideways-scrolling table

### 6. Focus indicator nearly invisible · P1 (WCAG 2.2 SC 1.4.11) · S · Visual

- **Evidence:**
  - `--ring: oklch(0.45 0.13 258 / 55%)` combined with `outline-ring/50` in the base layer gives about 27% alpha (`globals.css`).
  - After a real Tab press, a link shows a `1px auto` outline in that colour (screenshot 12). The estimated contrast against white is about 1.6:1, well under 3:1.
  - There is no skip link before 21 nav links.
- **User impact:** keyboard users lose their place, especially in tables full of links.
- **Recommendation:** a solid 2px ring in the full primary colour with a 2px offset on every focusable element, plus a "Skip to content" link with `main id="main"`.

### 7. Lists truncate silently at 200–500 rows · P1 · M · Functional

- **Evidence:**
  - Ten `.limit(200)`, seven `.limit(300)` and five `.limit(500)` calls across list pages, with no count shown.
  - `/settings/audit-log` is the only paginated list.
- **User impact:** once the team passes the cap (a year of PO lines, stock rows or movements), older records disappear from lists and search results without notice. Users will assume the data is lost.
- **Recommendation:** a shared `Pagination` and "N results" header, using `count: "exact"` and `.range()`.
  - This changes queries (read-only, same tables and RLS), so it is listed as functional.
  - No API contract or schema change.
  - The audit log's existing pattern can be generalised.

### 8. Quotation comparison doesn't support the decision · P2 · M · Visual

- **Evidence** (screenshots 07 and 14, `requirements/[id]/compare/page.tsx`):
  - No lowest-price marker per line or total.
  - Partial-coverage totals are not flagged (Charlie Readers quoted 1 of 2 items, yet its total sits alongside complete offers).
  - `TableHead`'s `uppercase` turns vendor names to capitals (`:72`).
  - The first column is not sticky.
  - "Create purchase request" is a small header link (`:76`).
- **User impact:** the comparison is a data dump. The buyer does the analysis by eye and could pick an incomplete offer.
- **Recommendation:**
  - A "lowest" marker within each currency group, and a coverage count ("2 of 2 items")
  - Sticky item column and header
  - Normal-case vendor headers
  - A clear "Create PR from this quotation" action row
  - A mobile layout that pivots to one card per vendor

### 9. Cost breakdowns as arithmetic strings; currency missing · P2 · S · Visual

- **Evidence:**
  - "− 0.00 + 0.00 + 0.00 + 0.00" on PR detail (`:237`), compare (`:128`) and PO detail (`:105`).
  - The PO list's Invoiced and Outstanding columns show amounts without a currency, next to a Total that has one (screenshot 03, where the IDR row reads "0.00").
- **User impact:** you can't tell which number is tax and which is shipping. In a list mixing USD and IDR, bare numbers can be misread across currencies, which the product rules (D-44) exist to prevent.
- **Recommendation:** a shared `FinancialSummary`:
  - Labelled rows for subtotal, discount, tax, shipping, other and total
  - Zero rows hidden
  - Currency on every money cell where rows can differ in currency
  - The same component on PR, PO, quotation and invoice pages

### 10. No confirmation for destructive actions; no dialogs, menus or toasts · P2 · M · Visual

- **Evidence:**
  - Only 7 shadcn primitives are installed (`components/ui`).
  - Cancel PR, PO, requirement and shipment use a native `<details>` and submit with one click (`purchase-requests/[id]/page.tsx:636`, `purchase-orders/[id]/page.tsx:244`). There are 22 `<details>` disclosures in all.
  - Results appear as text beside the submit button (`action-form.tsx`).
- **User impact:** an irreversible state change can be one mis-click away. Success can go unnoticed when the button is low on the page.
- **Recommendation:** add the shadcn `AlertDialog`, `Dialog`, `Sheet`, `DropdownMenu`, `Tooltip` and `Sonner`, all built on the existing `radix-ui` dependency:
  - Destructive actions go behind an AlertDialog that names the record and its consequence
  - Successes show a toast; errors stay inline
  - Keep `ActionForm`'s error handling

### 11. Single-column search, Apply-to-filter, no sort · P2 · M · Mixed

- **Evidence:**
  - The PR list searches `pr_number` only (`purchase-requests/page.tsx:28`). The PO and invoice lists likewise match one column.
  - Every `ListToolbar` filter needs an Apply click (`list-toolbar.tsx`).
  - No sortable column headers anywhere.
- **User impact:** "find the Delta Access PR" fails unless you know the PR number. Every filter costs an extra click and a page load.
- **Recommendation:**
  - Visual: apply filters on change, active-filter chips, "Clear", and sortable headers driven by URL parameters.
  - Functional: widen search with `or(...)` across vendor and requirement fields. This is a read-only query change.

### 12. Activity history hidden from most roles and unreadable · P2 · M · Visual

- **Evidence:**
  - `AuditHistory` returns `null` unless the user is Admin or Approver (`audit-history.tsx`).
  - Where shown, it prints raw column names and JSON (`discount_amount: 0 → 100`).
  - PR approval history is a separate list of prose sentences (screenshot 06).
- **User impact:** Procurement, the main actor, can't see a timeline of their own record (submitted, signed, PO issued, invoiced, received). Approvers see developer-format diffs.
- **Recommendation:** a role-safe `ActivityTimeline` built from facts the user can already read: approvals, the record's own timestamps, linked PO, invoice, receipt and shipment events. Use human labels for fields. RLS on `audit_logs` stays as it is: the detailed audit diff remains Admin and Approver only, behind a "Show field changes" disclosure.

### 13. Inventory actions disconnected from the stock table · P2 · M · Visual

- **Evidence:**
  - Five stock-action `<details>` forms render below a table capped at 500 rows (`inventory/page.tsx`, screenshot 10).
  - Each re-asks for product and location the user was just looking at.
- **User impact:** for a warehouse user, issuing stock means scrolling past the whole table and re-selecting the product. That is slow and error-prone.
- **Recommendation:**
  - Row actions (Issue, Transfer, Adjust, Reserve) open a `Sheet` with product and location already filled
  - A toolbar button for actions not tied to a row
  - Available quantity shown in the sheet

### 14. Loading and empty states give no structure or next step · P2 · M · Visual

- **Evidence:**
  - One `(app)/loading.tsx` shows plain "Loading…" for every route.
  - Empty states are a muted sentence in a table row (`purchase-requests/page.tsx:57`, and others).
  - Home's "Create one from a quotation" is plain text, not a link (`page.tsx:134`).
- **User impact:** the layout jumps on every navigation. New users and empty filters get no route forward.
- **Recommendation:**
  - Per-segment `loading.tsx` with table and record skeletons that match the final layout
  - An `EmptyState` component (one sentence, plus one action where the role may act, plus "Clear filters" when filtered)

### 15. Internal references and generic tab titles in the UI · P3 · S · Visual

- **Evidence:**
  - At least 15 user-visible strings cite decision IDs: "(D-38)" `purchase-requests/[id]/page.tsx:294`, "(D-09)" and "(D-41)" in `purchase-orders/[id]/page.tsx:112,241`, "(D-14)" and "(D-11)" in field hints, "(D-17)" on inventory.
  - "Once purchase orders exist (Milestone 4)" (`requirements/[id]/page.tsx:217`).
  - 9 detail routes have no record-specific `<title>`.
- **User impact:** the copy reads like a spec rather than a tool. Several open tabs all say "Procurement Hub".
- **Recommendation:**
  - Remove decision IDs from UI copy (keep them in code comments)
  - Rewrite the milestone line
  - `generateMetadata` with the record code ("PR-2026-0002 · Purchase request")

---

## Suggested sequencing (for Phase 2 and 3 planning, not approved work)

| Wave | Issues | Why first |
|---|---|---|
| Foundations (Phase 3) | 6, 10, 9, 14, and 4's layout rule | Tokens and shared components that every later screen uses |
| Pilot: Purchase requests (Phase 4) | 1, 2, 12, 11, and 7 for the PR list | Exercises the record layout, stage indicator, timeline, financial summary and list pattern on one module |
| Rollout (Phase 5) | 3, 5, 8, 13, 15, then 7 and 11 on every list | Applies the proven patterns module by module |

**Functional changes needing separate sign-off:** #7 (paginated queries) and the search half of #11 (wider search fields). Both are read-only query changes with no schema, RLS, API or workflow change.
