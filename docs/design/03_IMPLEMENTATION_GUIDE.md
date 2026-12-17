# 03 · Implementation guide

This document says how Phases 4 and 5 apply the design system. It covers file order, variants, the stage-derivation rules, and the guardrails that keep it a visual change.

## 1. Guardrails (from the brief, as checks)

| Rule | How it is checked |
|---|---|
| No schema, RLS, API or server-action change | `git diff --stat supabase/ src/app/**/actions.ts src/lib/auth` is empty for visual commits |
| No new runtime dependency | `git diff package.json` shows nothing under `dependencies` |
| Visual and functional changes kept apart | Separate commits. Functional ones are marked `fix:` and listed in the regression report: pagination (audit #7), search columns (#11), confirm dialogs (#10) |
| Roles unchanged | The existing Playwright role specs pass; nav snapshot per role (`navFor`) is unchanged except labels |
| Stage data read with the user's session | The stage helpers take rows the page already loaded through the RLS-bound Supabase client. They never use a service-role client. |
| Your uncommitted edits | `settings/audit-log/page.tsx`, `settings/users/user-fields.tsx` and `form-fields.tsx` are not touched until you commit them |

## 2. Order of work (Phase 4 pilot: purchase requests)

1. **Tokens**: apply token spec §8 to `globals.css`. Run `node docs/design/tokens/check-tokens.mjs --css src/app/globals.css`; it must report 0 failures.
2. **Primitives**: run `npx shadcn add dialog alert-dialog sheet dropdown-menu tooltip alert skeleton separator`, then check `git diff package.json`. Restyle `button`, `table` and `input` per the component inventory §1.
3. **Shell**: add the skip link, `main#content`, `MobileNav`, the "Needs you" label and the metadata title template `%s · Procurement Hub` (check `node_modules/next/dist/docs/app/api-reference/functions/generate-metadata.md`).
4. **Helpers**: `lib/stage.ts` with vitest cases for every row in §5. `formatAge`.
5. **Domain components**: Section, StageLine, NextStep, AgeCell, DecisionStamp, ActivityTimeline, MoneySummary, RuledTotals, FilterChips, Pagination, EmptyState, ConfirmAction, RowActions.
6. **Pilot pages**: `purchase-requests/page.tsx` (list), `purchase-requests/new`, `purchase-requests/[id]` (detail, approval history, activity timeline), plus `loading.tsx` and `error.tsx` for the segment.
7. **Proof**: before and after screenshots, Playwright role runs, contrast and overflow scripts at 1440, 1280, 1024, 768 and 390 px.

## 3. Variant code

### Button (`ui/button.tsx`), the only lines that change

```ts
// base: replace focus classes
"focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
// variants
default:     "bg-primary text-primary-foreground hover:bg-primary-hover",
destructive: "bg-destructive text-white hover:bg-destructive-hover focus-visible:ring-destructive",
outline:     "border border-border bg-background hover:bg-accent hover:text-accent-foreground",
// sizes
default: "h-8 px-3 has-[>svg]:px-2.5 pointer-coarse:h-10",
lg:      "h-9 px-4 has-[>svg]:px-3",
icon:    "size-8 pointer-coarse:size-10",
```

`outline` uses `border-border`, not `border-input`. A button's label already identifies it, so it doesn't need the 3:1 input border.

### Table (`ui/table.tsx`)

```ts
TableHeader: "[&_tr]:border-b [&_tr]:hover:bg-transparent"            // no fill
TableHead:   "h-9 px-3 text-left align-middle text-xs font-medium text-muted-foreground whitespace-nowrap"   // no uppercase
TableRow:    "border-b hover:bg-row-hover data-[state=selected]:bg-row-selected"
TableCell:   "h-11 px-3 align-middle text-table whitespace-nowrap"
```

### Global focus (`globals.css`)

Change `outline-ring/50` to `outline-ring`, and add `:focus-visible { outline-width: 2px; outline-offset: 2px; }` in the base layer, so links and native controls get the same ring.

## 4. Component recipes

```tsx
// List row (purchase requests)
<TableRow>
  <TableCell><Link href={`/purchase-requests/${pr.id}`}><Code>{pr.pr_number ?? "Draft"}</Code></Link>{pr.revision > 1 && <span className="text-muted-foreground"> r{pr.revision}</span>}</TableCell>
  <TableCell className="whitespace-normal">{req.title}<span className="block text-xs text-muted-foreground"><Code>{req.requirement_code}</Code></span></TableCell>
  <TableCell>{vendor.name}</TableCell>
  <TableCell className="text-right tabular">{formatAmount(total)} <span className="text-muted-foreground">{currency}</span></TableCell>
  <TableCell><StageLine stage={s.stage} variant="compact" /></TableCell>
  <TableCell><NextStep step={s.next} /></TableCell>
</TableRow>
```

```tsx
// Detail header
<PageHeader
  code={<Code>PO-X16G3</Code>} title="Delta Access X16G3"
  meta={<>USD 1,600.00 · EX-ID · from <Code>PR-2026-0002</Code> r2</>}
  stage={<StageLine stage={s.stage} variant="full" />}
  next={s.next}                                  // renders "Next: …" sentence
  actions={<><Button variant="outline">Edit details</Button><Button>Record invoice</Button><RowActions items={[close, cancel]} /></>}
/>
```

`StageLine` markup: an outer `<span role="img" aria-label="Stage 6 of 8: PO. Next: vendor ships.">`, then `<i aria-hidden>` dots, then a visible label. Under `lg`, the full variant renders the text "Stage 6 of 8 · PO".

## 5. Stage and next-step derivation (no schema change)

The eight stations are `0 Requirement · 1 Quotations · 2 Review · 3 PR · 4 Signature · 5 PO · 6 Received · 7 Paid`.

**How rules are applied:**
- Rules are evaluated top-down. The first match wins.
- Inputs are only columns and views that exist today, read through the user's session.
- If the user's role can't read a child record (for example, a project user can't read PRs), the helper stops at the last station it can prove. It shows the label **"With Procurement"** and the owner "Procurement".

**Outcome values:**
- `state`:
  - `active` is normal.
  - `failed` shows a danger outline on the current station.
  - `complete` shows all stations done.
  - `off` means not on the line (cancelled): only the StatusBadge shows.
- `owner` is a role or party, never a person. The exception is "Requester", shown when the requester's own action is needed. `mine` is true when the viewer has that role.

### 5.1 Purchase order (`purchase_orders`, `po_line_progress`, `po_financial_summary`)

| # | Condition | Station | State | Next step | Owner |
|---|---|---|---|---|---|
| P1 | `po.cancelled` | — | off | — | — |
| P2 | `po.closed` | 7 | complete | — | — |
| P3 | `po.draft` | 5 | active | Issue PO | Procurement |
| P4 | `po.issued`, all lines `received_state = received`, `invoice_count > 0`, `not_invoiced = 0`, `outstanding = 0` | 7 | active | Close PO | Procurement |
| P5 | `po.issued`, all lines received | 6 | active | Record invoice / payment | Procurement |
| P5b | `po.issued`, any line has `quantity_pending_inspection > 0` | 5 | active | Inspect received goods | Warehouse |
| P6 | `po.issued`, a shipment for this PO is `delivered` and lines are not all `received` | 5 | active | Receive goods | Warehouse |
| P7 | `po.issued`, some lines `partially_received` or `received` | 5 | active | Receive remaining | Warehouse |
| P8 | `po.issued`, a shipment `in_transit` for this PO | 5 | active | In transit | Shipping |
| P9 | `po.issued`, a shipment `planned` for this PO | 5 | active | Shipment planned | Shipping |
| P10 | `po.issued`, all lines `not_received`, no shipment | 5 | active | Vendor ships | Vendor |

Shipments that are `cancelled` are ignored. Receipts count only when `posted`; `pending_inspection` and `voided` receipts don't move a line to received. Verified: `po_line_progress` sums accepted quantities with `FILTER (WHERE g.status = 'posted')` and excludes voided receipts.

Paid before received (a down payment) stays at 5. The stage is the *later* of receipt and payment, never the earlier.

### 5.2 Purchase request (`purchase_requests`, `approvals`)

| # | Condition | Station | State | Next step | Owner |
|---|---|---|---|---|---|
| R1 | `pr.cancelled` | — | off | — | — |
| R2 | `pr.approved` and its PO is readable | its PO's stage | | its PO's next step | |
| R3 | `pr.approved`, PO not readable or not created | 5 | active | Issue PO | Procurement |
| R4 | `pr.submitted` | 4 | active | Sign on paper, then Procurement records it | Approver |
| R5 | `pr.rejected` | 4 | failed | Revise or cancel | Procurement |
| R6 | `pr.draft` | 3 | active | Submit for signature | Procurement |

### 5.3 Requirement (`requirements`, `quotations`, `technical_reviews`, children above)

| # | Condition | Station | State | Next step | Owner |
|---|---|---|---|---|---|
| Q1 | `requirement.cancelled` | — | off | — | — |
| Q2 | `requirement.rejected` | 0 | failed | — | — |
| Q3 | `requirement.completed` | 7 | complete | — | — |
| Q4 | `requirement.draft` | 0 | active | Submit requirement | Requester |
| Q5 | `requirement.submitted` | 0 | active | Accept requirement | Procurement |
| Q6 | `requirement.in_progress`, a readable non-cancelled PR exists | stage of the furthest-behind PR | | its next step | |
| Q7 | `requirement.in_progress`, an `active` quotation has a review `pending` | 2 | active | Review quotation | R&D or Developer (reviewer department) |
| Q8 | `requirement.in_progress`, active quotations, none pending | 2 | active | Choose a quotation | Procurement |
| Q9 | `requirement.in_progress`, no `active` quotation | 1 | active | Record quotations | Procurement |
| Q10 | Viewer can't read quotations or PRs | last provable | active | With Procurement | Procurement |

Quotations with status `superseded` or `withdrawn` never count as active. Review statuses `accepted`, `accepted_with_changes` and `rejected` all count as "done reviewing". A rejected review does not block Q8, because Procurement decides.

### 5.4 Not on the line

These records show their StatusBadge, plus a NextStep where one applies.

| Record | Status values | Next step · owner |
|---|---|---|
| Invoice (`payment_state`) | `unpaid`, `partially_paid` | Record payment · Procurement |
| | `paid`, `cancelled` | — |
| Receipt | `pending_inspection` | Inspect · Warehouse |
| | `posted`, `voided` | — |
| Shipment | `planned` | Book or dispatch · Shipping |
| | `in_transit` | Track · Shipping |
| | `delivered` | Receive goods · Warehouse (until posted) |
| | `cancelled` | — |
| License (`expiry_state`) | `expiring_90`, `expiring_60`, `expiring_30`, `expired` | Renew · License owner |
| | `active`, `perpetual`, `cancelled` | — |
| Line (`received_state`) | `not_received`, `partially_received`, `received` | Shown as ProgressFraction, not a stage |
| Quotation | `active` counts; `superseded`, `withdrawn` never count | — |
| Review | `pending` blocks; `accepted`, `accepted_with_changes`, `rejected` are done | — |

Assets, stock, vendors, products and projects have no stage line.

`tokens/check-stage-coverage.mjs` checks that every status value in `lib/status.ts` and in the database `CHECK` constraints appears in these tables.

### 5.5 Checked against the seed data

The PO rules were run in SQL against the 8 seed POs as the seeded procurement user (`set local role authenticated` with that user's JWT claims, inside a read-only transaction). The views return **no rows** for a superuser because they are gated by `app.has_any_role(...)`, which confirms the stage must be computed from the user's own session.

| PO | Lines | Money | Rule | Station · next |
|---|---|---|---|---|
| PO-X16G3, PO-X16DS, IPX0VVC-PO-001, IT-PO-MXPX0VVD, RP-MXPX0VVD-1/2/3 | none received | various | P10 | 5 · Vendor ships |
| PO-X16H2 | all received | not invoiced | P5 | 6 · Record invoice / payment |

Two cases correct the Phase 2 mockups, which were drawn before these rules existed:
- **PO-X16DS** is paid in full (USD 2,000.00) but nothing has been received, so it sits at **5 · Vendor ships**. The mockup showed PR-2026-0001 as "Paid · Done".
- **PO-X16H2** is fully received, so it sits at **6 · Record invoice**. The mockup listed it under "Awaiting shipment".

`lib/stage.ts` gets one vitest case per row of this table.

## 6. Lists: search, sort, pagination (functional, kept separate)

These change queries, not data. They go in their own `fix:` commits.

- `?q=` searches every text column shown, through `.or()` of `ilike` on the joined columns, using the existing `ilike()` escape.
- `?sort=col.asc|desc` maps through an allowlist per page to `.order()`. An unknown column falls back to the default.
- `?page=n` maps to `.range((n-1)*size, n*size-1)` with `{ count: "exact" }`. It replaces `.limit(200)` and `.limit(500)`. Page size is 50.
- Chip counts use `head: true, count: "exact"` queries per chip. At this volume that costs ≤ 5 small queries.

## 7. Verification each phase reruns

| Check | Command or tool | Pass |
|---|---|---|
| Token contrast and CSS parity | `node docs/design/tokens/check-tokens.mjs --css src/app/globals.css` | 0 failures |
| Stage coverage | `node docs/design/tokens/check-stage-coverage.mjs` | 0 missing |
| Types | `npm run typecheck` | clean |
| Unit tests, including `lib/stage.ts` | `npm test` | green |
| Roles and workflows | `npm run test:e2e` | green, same count as before |
| Page overflow | Playwright `scrollWidth − innerWidth` at 1440, 1280, 1024, 768 and 390 px | 0 everywhere |
| Text contrast on rendered pages | Script from Phase 2 (walks every text node) | No text below 4.5:1 |
| Impeccable | `npx impeccable detect --json src/app src/components` | 0 findings |
| Keyboard | Tab through the pilot pages: skip link first, ring visible, dialogs trap and return focus | Manual, screenshots |
