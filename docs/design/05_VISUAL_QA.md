# Phase 5: Visual QA

## Method

- A production build (`next build` + `next start`, port 3110) ran against the local Supabase seed. Pages were driven by a temporary Playwright script, which was deleted after use.
- Every page was opened as the Procurement seed user at five widths: 1440, 1280, 1024, 768 and 390.
- That is 37 pages × 5 widths = 185 page checks.

Each check recorded:

- HTTP status.
- Horizontal overflow: `scrollWidth − innerWidth` of the document.
- Number of `h1` elements.
- Tab title.
- Interactive elements with no accessible name.
- Duplicate `id`s.
- Console and page errors.

Further checks:

- **Roles:** Project and Warehouse users were spot-checked on the PO list, the PO detail and the invoices list.
- **Keyboard:** the skip link, and the two new confirmation dialogs on the PO and invoice pages.

Screenshots are in `docs/design/screens/phase5/` (80 files):

- `<page>-1440.png` and `<page>-390.png` for every page.
- `-768.png` for Needs you, requirement, purchase order and inventory.
- `purchase-orders-project-1440.png` and `purchase-orders-warehouse-1440.png` for the tracking view.

The pages are full-page captures. The sidebar is fixed to the window height, so below 900px it looks cut off in the images. In the browser it isn't.

## Results

| Check | Result |
|---|---|
| HTTP status | 200 on all 185 |
| Horizontal overflow | **0 px on all 185** after fix V1 |
| One `h1` per page | 185 / 185 |
| Tab title names the record | All 14 detail pages checked |
| Console or page errors | None |
| Unnamed interactive elements | 0, apart from V3 below. Radix's hidden checkbox inputs (`aria-hidden`) are excluded |
| Skip link | First Tab stop is "Skip to content". Enter moves to `#content` |
| Confirmation dialogs (PO cancel, payment void) | Focus moves into the dialog. An empty reason is blocked by native validation. Escape closes the dialog and focus returns to the trigger |
| Project and Warehouse on PO list and detail | No amount or currency in `main`. Stage and Next columns are shown |
| Project and Warehouse on `/invoices` | "Page not found", as before |
| Token contrast (`check-tokens.mjs --css`) | All pass |
| Stage rules cover every status (`check-stage-coverage.mjs --db`) | All covered |
| Impeccable `detect` on `src/app` and `src/components` | `[]`, no findings |

## Issues found, and what happened to them

| # | Issue | Evidence | Outcome |
|---|---|---|---|
| V1 | Products list overflowed 268px at 390. The table wrapper was a grid item without `min-width: 0`, so it grew to the table's width | QA run 1 | **Fixed** (`min-w-0`). 0px in run 2 |
| V2 | The stock meter compared one location's stock against the product's minimum. The view's `low_stock` compares the total across all locations. A product with 150 + 12 in stock showed "12 / 20" at one location | Screenshot `inventory-1440.png`, and the `stock_on_hand` view definition | **Fixed.** The meter now uses the product total, and the column is called "Product total vs minimum". It agrees with the "Low" badge and filter |
| V3 | Two forms on one page each give a Notes textarea `id="notes"`. On the PO page these are Record invoice and Order details; licenses has the same issue. The second label points at the first field | Duplicate-id check on PO and license pages at every width | **Not fixed. Existing issue.** The id comes from `form-fields.tsx`, which holds your uncommitted edits. The fix is to derive the id from `useId()` or the form, in that file |
| V4 | The PO list showed Outstanding without a currency, while USD and IDR orders share the list | Screenshot `purchase-orders-1440.png` | **Fixed.** The currency code follows each amount |
| V5 | The quotation detail tab read just "Quotation" | Title check | **Fixed.** It now reads "Vendor · revision N" |
| V6 | On detail pages where the user can't act and isn't admin or approver, the right column is empty. Example: a paid invoice seen by Procurement | Screenshot `invoice-1440.png` | Left as is. The column layout stays stable between states. Recorded in the rollout report, §4.5 |

## Notes by area

- **Typography:**
  - Record headers use the same three tiers everywhere: a small mono code, a 24px name, and a muted meta line.
  - Section headings are 14px semibold with a count and a 1px rule.
  - The only bold-on-bold left is the ruled totals, which is deliberate.
- **Spacing:**
  - Detail pages use one grid: `minmax(0,1fr) 22rem` with a 40px gap, on 14 pages.
  - Sections are 40px apart.
  - The settings detail pages keep their form-first `28rem 1fr` layout.
- **Tables:**
  - Lists sit in one bordered frame with the pager inside it.
  - Tables inside sections have no frame.
  - Each row with work for the current user is shaded (`row-selected`) and says "You" under Next. It never relies on colour alone.
- **Tablet (768) and phone (390):**
  - The two-column detail layout stacks below 1280.
  - Wide tables scroll inside their own frame, not the page.
  - Header actions wrap under the title.
  - The stage line compresses to "Stage n of 8 · Label" on phones, as specified.

## Correction and follow-up check

The first run was signed in as Procurement. That user can't open Settings, so the Settings → Companies, Settings → Users and audit-log captures showed "Page not found". The status was still 200, so they were counted as passing.

A follow-up run, after the polish in the rollout report §6, checked these pages properly:

- **Settings as admin:** Companies, Users, Audit log and Lists at all five widths. All four render, with 0px overflow. New captures are `settings-<page>-1440.png` and `-390.png`, which replace the earlier Companies and Users ones. The earlier `audit-log-1440.png` and `audit-log-390.png` still show the not-found page; the real page is `settings-audit-log-*`.
- **Overflow:**
  - The five lists with new chips, plus an empty filtered list, inventory and the four settings pages, at five widths: 60 checks, 0px overflow, no page errors.
- **Chips:** a chip moves to its status and keeps the other filters (`/receiving?type=…&status=posted`). The active chip has `aria-current="page"`. Captured in `vendors-chips-1440.png`.
- **Empty state:** a search with no results shows "Nothing matches these filters." under the table headers (`vendors-empty-1440.png`). "Show all" returns to the full list.
- **Loading:** with the purchase-orders data request delayed by 2.5s, the list skeleton and its "Loading purchase orders…" status appear at once (`purchase-orders-loading-1440.png`).
- **Tests:** unit 72/72 and e2e 17/17 after the polish.

