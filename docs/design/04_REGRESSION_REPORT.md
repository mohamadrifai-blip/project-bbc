# Phase 4 — Functional regression report

Pilot: Purchase requests. Run on 16 Dec 2026, local Supabase (127.0.0.1:55321) with the seed users. No production data was touched.

## 1. Automated suites

| Check | Before the pilot | After the pilot |
|---|---|---|
| `npm run typecheck` | clean | clean |
| Unit tests (vitest) | 38 passed, 4 files | **72 passed, 5 files** (+34 for `lib/stage.ts`) |
| E2E (Playwright, production build on :3100) | 17/17 | **17/17** |
| ESLint | — | 0 errors in `src`. One warning, in the Phase 2 mockup script `docs/design/mockups/app.js`, outside the app |
| Token contrast, `check-tokens.mjs --css` | — | all checks pass |
| Stage rule coverage, `check-stage-coverage.mjs --db` | — | every status value covered |
| Impeccable `detect --json src/app src/components` | — | `[]` (no findings) |

### The one e2e failure on the way, and its fix

The first post-change run had 14/17 passing. The three failures (`purchase-requests`, `finance`, `inventory`) all had one cause: `getByLabel('Buying company')` matched two elements. The new section heading "2. Buying company" labels its `<section>` through `aria-labelledby`. The heading became "2. Company" and the suite went back to 17/17. The app was not broken: the clash was between a label and a heading. Still, it is the kind of ambiguity a screen-reader user meets too, so the fix belongs in the app, not in the test.

### What the e2e suite pins on these pages (all still pass)

- Headings `Draft purchase request · <vendor>` and `PR-YYYY-NNNN · <vendor>`, read through the sr-only separator.
- Buttons Save changes, Submit for signature, Record signed PO, Record rejection, Revise.
- Ids `#po-approver` and `#reject-approver`; labels PO number, Scanned signed PO, Reason given, Justification, Why this vendor.
- Labels "Quantity, line 1 (0 removes it)" (submitted with Enter) and Buying company.
- "USD 1,600.00" shown exactly once after a quantity change.
- `Revision 2 ·` meta.
- Approval texts: `Revision 2 · USD 1,600.00`, `Revision 1 · USD 2,000.00`, "Reason: Order 8 now, not 10".
- `Signed` exactly once.
- Purchase order heading, the `signed-po.pdf` link and the `PO-…` link.
- Role access to the module (`access.spec.ts`).

## 2. Layout

Horizontal overflow (`scrollWidth − innerWidth`), signed in as Procurement:

| Page | 1440 | 1280 | 1024 | 768 | 390 |
|---|---|---|---|---|---|
| List | 0 | 0 | 0 | 0 | 0 |
| List, empty result | — | 0 | 0 | 0 | — |
| Detail (PR-2026-0002) | 0 | 0 | 0 | 0 | 0 |
| Create (Bravo quotation) | 0 | 0 | 0 | 0 | **0** (before: 26) |

## 3. Manual checks with a script (Playwright against the dev server)

| Check | Result |
|---|---|
| First Tab on a page | "Skip to content"; Enter moves focus to `main#content` |
| Cancel dialog opens | Title "Cancel this draft purchase request?", focus inside the dialog |
| Escape | Closes it; focus returns to "Cancel…" |
| Confirm with an empty reason | Blocked by `required`; dialog stays open |
| Confirm on a rejected PR (PR-2026-0010, made for this test: draft → submit → reject) | Dialog closes; the page shows "Cancelled: UI pilot check" |
| Confirm on a never-submitted draft | The server returns the check-constraint error. The dialog stays open and shows it. **This bug was there before the pilot**: see §4 |
| Search "zzzz" | Empty state "No purchase requests match." with "Show all" |
| Stage on the list vs the SQL check from Phase 3 | PO-X16H2 → Received · Record invoice / payment (You); PO-X16DS → PO · Vendor ships. Both match `02_SELECTED_DIRECTION.md` (correction section) |

Records created in the local database by these checks: one purchase request for the Bravo quotation (PR-2026-0010, now cancelled) and a still-open draft (`c25a9385…`, left by a cancel that failed). Both are local test data like the e2e suite's own records.

## 4. Known issue found during the run (not caused by the pilot)

`cancel_purchase_request` on a draft that was never submitted violates `purchase_requests_check` (`status = 'draft' OR pr_number IS NOT NULL`). Not caused by the pilot: the RPC, the constraint and the server action are unchanged, and the old `<details>` form called the same action with the same field. This was established from the code; it was not re-run on `main`. The fix is a migration, so it was left out of the visual work. See `04_PILOT_IMPLEMENTATION.md` §5.

## 5. Not changed (checked by diff)

- `purchase-requests/actions.ts`: no changes.
- `supabase/migrations/`: no changes.
- `lib/auth/*`: no changes.
- `package.json` and the lockfile: no changes.
- `components/form-fields.tsx`, `settings/audit-log/page.tsx` and `settings/users/user-fields.tsx` carry your uncommitted edits and were left untouched.
