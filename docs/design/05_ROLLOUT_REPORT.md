# Phase 5: Rollout report

The design system approved in Phase 3, already proven on Purchase requests in Phase 4, is now on every module. This report says what changed, where, and what was left as it was. The visual results are in [05_VISUAL_QA.md](05_VISUAL_QA.md). The test results are in [05_REGRESSION_REPORT.md](05_REGRESSION_REPORT.md).

Nothing was deployed. Nothing was committed. No database migration, RLS policy, server action or API route was changed.

## 1. Shell-wide changes

| Change | Where | Why |
|---|---|---|
| Browser tab titles use one template: "Record · Procurement Hub" | `src/app/layout.tsx`, 46 page titles | Audit #15: every tab read "Procurement Hub" |
| Each record shows its own name in the tab (`generateMetadata`) | 14 detail pages: PO, invoice, requirement, quotation, vendor, project, product, shipment, receipt, asset, license, activity, action item, purchase request (reports already had one) | Same issue. Lookups go through the user's session, so RLS still decides what is found |
| Home is renamed "Needs you" and rebuilt as a work queue | `(app)/page.tsx`, nav label in `permissions.ts` | Audit #1: Home was a list of links, not the user's work |
| Error and not-found pages lead back to "Needs you" | `(app)/error.tsx`, `(app)/not-found.tsx` | Consistency |

### "Needs you"

- It shows one group per thing waiting on the user: reviews, acceptance, purchase requests, payments due, action items, shipments, inspection, receipt, low stock, licenses.
- Each group carries a count and a "View all" link.
- Groups with nothing in them fold into one line: "Nothing waiting on: …".
- It ends with "My open requirements", then what each of the user's roles is for.
- All the queries run in parallel.
- The group headings the e2e tests look for are unchanged.

## 2. Shared components

| Component | Change |
|---|---|
| `Section` (new in Phase 4) | Now used by every page. About 30 boxed `Card`s became `Section`s by script. The PO Lines and Activities cards were converted by hand. Sections are no longer named landmark regions (see the regression report, finding R1) |
| `ui/card.tsx` | No shadow, 20px padding. Kept for the few true cards, such as report tiles |
| `ConfirmAction` | New `size` prop. New sibling `ConfirmForm` for actions that redirect and take no fields |
| `DocumentsPanel` | Section layout by default. "Withdraw" is now a confirmation dialog; its wording was checked against the `withdraw_document` RPC. The upload button is the secondary style |
| `AuditHistory` | Section layout by default |
| `StageLine` | Labels are drawn with CSS (`data-label`), and the meaning sits in `aria-label`. This keeps status words such as "Received" or "Paid" from appearing twice in the page text. The e2e tests depend on that |
| `ReceivingProgress` | Section with a count. The shipment status is a badge. ETA dates use the shared date format |
| `PurchaseOrdersPanel` | Section with a count. Each PO row shows where it is and what comes next, instead of a bare status badge |
| `RequirementsTable` | Rewritten. The project and requester sit on a second line under the title. It can show "Where it is" and "Next" columns. Callers now handle the empty case |
| `ListToolbar` | Status chips with counts (`statusChips`), a filter that applies when a select changes (`SubmitOnChange`), always a "Search" button, and a full-width search on phones |
| `Pagination` (new in Phase 4) | Now on 16 lists |
| `StockMeter` (new) | A bar of the product's total stock against its minimum, with a tick at the minimum and the figures beside it. Specified in Phase 3 §StockMeter |
| `stage-data.ts` | New `loadRequirementFacts`, the requirement counterpart of `loadPoFacts` |

## 3. Modules

The order follows the brief. "Header" means the record header from Phase 3: code, name, meta line, and where the module has a workflow, the full stage line and the "Next:" sentence.

| Module | List | Detail |
|---|---|---|
| Vendors | Paginated, unboxed rows | Header (code, name, legal name), section layout, tab title |
| Projects | Paginated | Header (code, name, client). The requirements section has an empty state. POs show their stage. Tab title |
| Products | Paginated. Fixed a 268px overflow on phones | Section layout, tab title |
| Requirements | Status chips with counts, priority and scope filters, Where it is / Next columns, pagination, empty state | Header, stage line, Next sentence, and one primary action per state. Cancel and delete are dialogs. The aside holds Complete and History |
| Quotations | — | Withdraw is a dialog. Totals are ruled. Tab title |
| Comparison | — | Sticky first column. "Lowest" is marked only within one currency, and only when at least two quotes share it. A notice appears when currencies differ. Summary rows are ruled |
| Technical reviews | — | Review entries are a left-ruled list |
| Purchase requests | Phase 4 pilot | Phase 4 pilot |
| Purchase orders | Where it is / Next columns for both role views. Money keeps its currency (total, invoiced, outstanding). Paginated | Header with the full stage line and Next. Lines are a Section with ruled totals. Cancel is a dialog with a required reason. Short-close stays a plain form, because it isn't destructive (invoices can still be recorded). Tab title |
| Invoices | Paginated | Cancel invoice and Void payment are dialogs with a required reason. Section layout, tab title |
| Payments | Paginated | — |
| Shipments | Paginated | Header (shipment number, forwarder, AWB, dates). Cancel shipment is a dialog. Tab title |
| Goods receiving | Paginated | Header (receipt number, type, PO and shipment links). Tab title |
| Inventory | Paginated. The "Product total vs minimum" column is a stock meter | — |
| Stock movements | Paginated | — |
| Assets | Paginated | Header (serial, product). Write-off is a dialog with reason fields. Issue and Transfer stay as disclosures. Tab title |
| Licenses | Paginated | Header (product, reference, expiry). Tab title |
| Overview, Reports | Duplicate local Section removed. Wider spacing | — |
| Activities, Action items | Paginated | Tab titles |
| Settings | Section layout. The logic of your uncommitted settings files was not touched | — |

## 4. Deliberate deviations from the design system

1. **Non-destructive disclosures stay as `<details>`.** "Add an item", "Record invoice", "Add an RFQ", "Reserve for a project", "Issue to a project" and "Transfer" add or move things and are easy to undo. The e2e tests also open them by their summary text. Only destructive actions moved to dialogs: cancel PO, cancel invoice, void payment, cancel shipment, write off asset, withdraw document, withdraw quotation, cancel requirement, delete draft. Every `<details>` now uses the same padding (`px-4 py-3`).
2. **Status filters that default to a subset stay as dropdowns.** Examples: "Open (not cancelled)" on shipments and the license expiry filters. Chips need a true "All", and these lists mean "open" by default.
3. **Stage labels are drawn with CSS.** See Section 2.
4. **`form-fields.tsx` was not changed.** It holds your uncommitted edits. Its inputs stay 36px with no required marker. It also gives two Notes fields on one page the same `id` (see the visual QA report, issue V3).
5. **History is visible only to admin and approver roles.** That is existing behaviour of `AuditHistory`. For other roles, the aside on some detail pages is empty.
6. **The PO panel on requirement and project pages shows the stage instead of the status badge.** The status word is still in the stage line's accessible name.
7. **One string changed in a file you are editing.** The Phase 5 title cleanup also removed " · Procurement Hub" from the title in `settings/audit-log/page.tsx`. The template now adds that suffix. Nothing else in that file was touched.

## 5. Visual changes and functional changes

The brief asks for these to be kept apart. These changes affect behaviour, not only looks, and should be committed separately from the visual work:

| Functional change | Files |
|---|---|
| Pagination, 50 per page, replaces the silent `limit(200)` and `limit(100)` | 16 list pages |
| Status chips with counts, plus filters that apply on change | `list-toolbar.tsx`, requirements list |
| Per-record tab titles (one extra small query per detail page) | 14 detail pages |
| "Needs you" queue (new queries, read only) | `(app)/page.tsx` |
| Nav label "Home" becomes "Needs you" | `permissions.ts` and its unit test |
| The vendor e2e test finds its vendor by search, because the list is paginated | `tests/e2e/requirements.spec.ts` |

Everything else is visual: layout, spacing, sections, headers, dialogs in place of disclosures, stage lines, money formatting and the stock meter.

## 6. Follow-up polish (after Phase 5)

Done after the Phase 5 report, on `main`:

- **Status chips with live counts** on Vendors, Projects, Purchase orders, Payments and Receiving, as well as Requirements and Purchase requests.
  - The counts respect the list's other filters, such as vendor type or receipt type, and RLS.
  - On Purchase orders they come from the same source as the view the user sees: the PO table for commercial roles, one tracking row per PO for the others.
  - Lists whose default is a subset keep their dropdown: Shipments ("Open"), Assets ("Not retired"), Action items ("Open and in progress") and Licenses ("Not cancelled"), as in §4.2.
- **Empty states everywhere:**
  - On 13 lists, `EmptyListRow` reads "No vendors yet." when the list is unfiltered. Filtered, it reads "Nothing matches these filters." with a "Show all" link.
  - On 9 tables inside pages (items, quotations, PO invoices and others), `EmptyRow` keeps the existing sentence in the shared empty-state style.
  - The table headers stay in both cases, so the page doesn't change shape.
- **Loading skeletons:**
  - 36 route `loading.tsx` files use three shared shapes from `src/components/page-skeletons.tsx`: `ListSkeleton`, `DetailSkeleton` and `FormSkeleton`.
  - Lists, records and "New …" forms each get their own. Otherwise a list skeleton would flash before a form, because `loading.tsx` wraps every route below it.
  - Overview, Reports and Settings keep the app-wide "Loading…" line.

Still not done:

- **Invoices list and payments list** have no Where it is / Next column. Invoice state is already a single badge there.
- **Duplicate `id="notes"`** in `form-fields.tsx`: see the visual QA report, V3.
