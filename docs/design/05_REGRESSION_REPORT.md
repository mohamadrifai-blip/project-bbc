# Phase 5: Regression report

## Final results

All on the final working tree, 17 Dec 2026.

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | Clean |
| Lint | `npx eslint src` | 0 errors, 0 warnings |
| Unit tests | `npx vitest run tests/unit` | 72 / 72 passed (5 files) |
| End-to-end | `npx playwright test` (production build, local Supabase) | **17 / 17 passed** |
| Token contrast | `node docs/design/tokens/check-tokens.mjs --css src/app/globals.css` | All checks pass |
| Stage coverage | `node docs/design/tokens/check-stage-coverage.mjs --db` | Every status value covered |
| Impeccable | `npx impeccable detect --json src/app src/components` | `[]` |

The e2e suite runs the real workflows across roles:

- requirement → quotations → technical review → comparison → purchase request → signature → PO;
- PO → invoice → two partial payments → paid, with overpayment and over-invoicing refused;
- shipment → receipt → inspection → stock → asset issue;
- action items;
- vendor documents and their visibility by class;
- R&D reviewing without seeing prices;
- Project users tracking a PO without any amounts.

## What is unchanged

- **Database:** no migration, schema, view, function, RLS policy or seed was changed. `git status supabase` is clean. Every new query uses the user's own session client, so RLS still applies.
- **Server actions:**
  - No action in any `actions.ts` was changed.
  - The new dialogs call the same bound actions with the same field names (`reason`, `reason_category`, `comment`).
  - Native `required` validation is unchanged.
- **Auth and roles:** `requireRole`, `requireUser`, `canReadCommercial` and the NAV role lists are unchanged. The only change in `permissions.ts` is the label "Home" → "Needs you".
- **API routes and document download:** not touched. The e2e test confirms that a document download still answers 307 to a signed storage URL.

## Regressions found during the phase, and their fixes

| # | Failure | Cause | Fix |
|---|---|---|---|
| R1 | 2 e2e failures (finance, sourcing): strict-mode clash, ``getByLabel('Amount')`` and ``getByLabel('Status', {exact:true})`` each found 2 elements | `Section` had `aria-labelledby`, which made every section a landmark named after its heading. A section titled "Amounts" or "Status" then matched the label lookup, and so would a screen reader's label search | `Section` no longer names itself. Sections are still reached through `h2` heading navigation. A page with 8–10 named regions was noisy anyway |
| R2 | 1 e2e failure, vendor documents: the vendor link wasn't found on `/vendors` | The vendor list is now paginated (50 a page). Earlier local runs left 60 vendors, so this run's vendor was on page 2. Before, the list cut off silently at 200 | The test now opens `/vendors?q=V<suffix>`, the search a person would use. **This is a test change caused by a functional change.** It is listed in the rollout report, §5 |

There was no regression in workflow behaviour.

## Changes to tests

| File | Change | Why |
|---|---|---|
| `tests/unit/permissions.test.ts` | "Home" → "Needs you" (4 places) | Nav label renamed |
| `tests/e2e/requirements.spec.ts` | The vendor test searches instead of scanning page 1 | R2 |

No assertion was loosened or removed.

## Known risks

1. **Paged lists and the e2e suite:**
   - The inventory test adds a product and then expects its link on `/products`. Products are sorted by name, 50 a page, and there are 11 today.
   - After about 40 more local runs, the new product may land on page 2 and the test fails, the same way as R2.
   - Fix when it happens: open `/products?q=<name>`, or clean up test data between runs.
2. **Cancelling a never-submitted purchase request draft** is still refused by the database (`purchase_requests_check`). This was found in Phase 4. It is a backend issue, out of scope, and not fixed.
3. **Duplicate `id="notes"`** (visual QA issue V3) is an existing issue, kept for your edits in `form-fields.tsx`.
4. **The new confirmation dialogs** for void payment and cancel PO were tested by keyboard and validation, but not submitted: confirming would cancel or void records in the local seed. The e2e suite doesn't cover these actions, before or after this phase. They submit the same server actions, with the same fields, as the old disclosures.

## Test data

- The e2e runs and the QA script used the local seed database only.
- No production data was read or changed.
- The QA script only read pages. It didn't submit any form.
- The e2e runs leave their usual records behind (vendors, POs and so on, with a random suffix).
