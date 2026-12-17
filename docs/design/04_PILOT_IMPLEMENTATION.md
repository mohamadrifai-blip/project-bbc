# Phase 4 — Pilot: Purchase requests

Direction B (Refined Productivity), as approved in Phase 2 and specified in Phase 3, applied to one module end to end. The work covers the list, the create form, the detail page, the approval history and the activity history. Business logic, schema, RLS, server actions and roles are unchanged. Every form on these pages posts to the same server action as before, with the same fields.

Evidence is in `04_REGRESSION_REPORT.md`. Screens are in `screens/phase4/before/` and `screens/phase4/after/`, captured at 1440 px and 390 px.

## 1. What changed, page by page

### List (`/purchase-requests`)

| Before | After | Audit issue |
|---|---|---|
| Status dropdown + Apply | Chips with live counts: All · Needs you · Draft · Awaiting signed PO · Approved · PO issued · Rejected · Cancelled. "Needs you" shows only for roles that own a PR step (Procurement: draft and rejected; Approver: submitted) | #3, #6 |
| Search on PR number only | One box searches PR number, requirement code or title, and vendor name | #11 |
| Raw status badge | **Where it is**: the 8-station stage line, compact, from `lib/stage.ts`. It follows the PR past approval into the PO (shipped, received, paid) | #1 |
| — | **Next**: the next step and who owns it; rows where the next step is yours are tinted and say "You" | #2 |
| — | **Age**: days at the current PR step (draft since created, submitted or rejected since submitted) | Phase 2 borrowing from C |
| `.limit(200)`, no sign of truncation | Pagination at 50 rows with "x–y of N" | #7 |
| Fixed order | PR column sorts by URL parameter, announced with `aria-sort` | — |
| Phones: a table scrolling sideways | Below `sm`: one block per request with code, total, title, vendor, stage, next | #9 |
| "No results" text | Empty state that says why and links to "Show all" | #13 |

### Create (`/quotations/[id]/purchase-request`)

- The header now has the requirement code (mono) above "New purchase request", a meta line (requirement · vendor · currency) and one sentence on what the page does.
- Cards became two numbered sections: **1. Lines** (count, plus a hint to untick or lower quantities) and **2. Company**. A line under the company select says nothing is sent until the PR is submitted.
- Quantity inputs are right-aligned and a fixed width. The 26 px horizontal overflow on phones is gone (measured 0).

### Detail (`/purchase-requests/[id]`)

- **Header.**
  - Code small and mono above the vendor name. Assistive tech reads the h1 as "PR-2026-0002 · Delta Access X16G3", the format the e2e suite asserts.
  - Meta "Revision N · company · currency · created by".
  - Status badge and warnings on the right.
  - Full 8-station stage line. Below `lg` it reads "Stage 6 of 8 · PO".
  - The sentence "**Next:** Vendor ships · Vendor".
- **Action first.** The one action the status allows opens the main column: Submit, Record decision (signed and rejected side by side, recall underneath), or Revise. It no longer sits in the side column below the fold. All ids, labels and buttons are unchanged.
- **Cancel** moved from a `<details>` at the bottom of a card to a header button, "Cancel…". It opens an AlertDialog naming the record and the consequence, with the reason required, "Cancel purchase request" as the destructive button and "Keep it" to back out. Focus moves into the dialog, Escape closes it and focus returns to the trigger.
- **Lines** keep the editable quantity forms. The totals table became **ruled totals**: a subtotal, components only when non-zero ("No discount, tax, shipping or other costs." otherwise), and a double rule above the total.
- **Request** is a definition list when read-only, with the same edit form on a draft.
- **Side column (xl and up):**
  - Purchase order: the PO number links to the PO, the status is a badge (it was raw text), and the signed scan is linked.
  - **Approval history**, as a timeline. Each revision has its total and a **decision stamp**: SIGNED or REJECTED with the date, as on paper. It also shows who submitted, signed and recorded it, the reason given, and "What was submitted".
  - Technical review.
  - **History**.
- **Page title** is the record ("PR-2026-0002 · Delta Access X16G3 · Procurement Hub"), not "Purchase request" for every tab (audit #15).

### Activity history (shared `AuditHistory`)

Change lines are now readable everywhere the component is used, not raw JSON:

```
before:  selection_rationale: null → "Only quotation that meets the spec"
after:   Selection rationale: — → "Only quotation that meets the spec"
```

The rules: column names become sentence case, a trailing `_id` is dropped, empty values show as a dash, and long text is cut at 80 characters. Visibility is unchanged (Admin and Approver, by RLS).

### States

- `purchase-requests/loading.tsx` and `[id]/loading.tsx` show skeletons in the shape of the page. The pulse runs only under `motion-safe`, and an sr-only `role="status"` is announced.
- The app-wide `error.tsx` gained a "Go to Home" link next to "Try again".

## 2. Shared pieces (reusable for Phase 5)

| Piece | File | Notes |
|---|---|---|
| Tokens | `app/globals.css` | Input border 3:1, stronger ring, `primary-hover`, `destructive-hover`, `row-hover`, `row-selected`, `stage-*`, `text-table` (13/18). The `check-tokens.mjs --css` contrast checker passes |
| Focus | `globals.css`, `ui/button.tsx`, `ui/input.tsx` | 2 px solid outline with 2 px offset on every focusable element |
| Table | `ui/table.tsx` | Header fill and uppercase removed, 44 px rows, 13 px text, row hover and selected tokens. **Applies to every table in the app** |
| shadcn primitives | `ui/dialog`, `alert-dialog`, `sheet`, `dropdown-menu`, `tooltip`, `alert`, `skeleton`, `separator` | Added with `npx shadcn add`. No new dependencies (`radix-ui` was already installed). `package.json` and the lockfile are unchanged |
| App shell | `app/(app)/layout.tsx`, `sidebar-nav.tsx` | Skip link; `main#content`; sidebar from `lg` up; below `lg` a menu button opens the nav in a Sheet (replaces the cramped compact strip) |
| Stage | `lib/stage.ts`, `lib/stage-data.ts` | Rules P1–P10, R1–R6, Q1–Q10 from guide §5, 34 unit tests. The data loader reads with the user's session, so RLS limits it as it limits the pages |
| Domain components | `section`, `stage-line`, `next-step`, `money` (RuledTotals), `decision-stamp`, `empty-state`, `pagination`, `confirm-action` | Built on shadcn and tokens only |
| Extended (opt-in props, old callers unchanged) | `ActionForm` (`onSuccess`, `extraActions`), `PageHeader` (`code`, `meta`, `stage`, `next`), `ListToolbar` (`chips`, `keep`), `AuditHistory` and `DocumentsPanel` (`variant="section"`) | Other modules keep the card look until Phase 5 |

## 3. Deviations from the Phase 3 spec, and why

1. **Controls stay at 36 px, not 32 px.** `NativeSelect` sets its height in `components/form-fields.tsx`, which has your uncommitted edits. I didn't touch that file, so inputs and buttons stay at 36 px to match it. Change in Phase 5 once that file is committed.
2. **The "Required" marker and unit suffix in form fields are deferred**, for the same reason (`form-fields.tsx`).
3. **"Home" → "Needs you", and the `%s · Procurement Hub` title template, are deferred to Phase 5.** The template would double the suffix on the 50+ pages that already write it. Pilot pages keep the existing format.
4. **No toast.** Results stay inline (`role="status"` or `alert`) next to the button that caused them, as today. No new dependency.
5. **The list's Age column counts only PR steps.** Once a PO exists the PO pages own its age; the column shows "—" there.

## 4. Functional changes (kept separate from the visual ones)

These change behaviour, not only looks. Commit them on their own (`fix:` / `feat:`) so they can be reviewed apart from the visual work:

- **List pagination** replaces `.limit(200)`. Rows past 200 were invisible before.
- **Wider search**: PR number, requirement and vendor.
- **Sort** on the PR column.
- **"Needs you" chip** (a read-only filter; no new permissions).
- **Readable audit lines**: same data, different text.

None of them touches a server action, the schema or a policy.

## 5. Found, not fixed (outside the visual scope)

- **Cancelling a draft that was never submitted fails** with `new row for relation "purchase_requests" violates check constraint "purchase_requests_check"`. The constraint requires `status = 'draft' OR pr_number IS NOT NULL`, and `cancel_purchase_request` sets `cancelled` on a draft that has no PR number yet. This bug was already there before the pilot: the old `<details>` form called the same RPC. The new dialog shows the error in place and stays open. Cancelling a rejected PR works (verified, §3 of the regression report). The fix is a migration (relax the check to allow `cancelled`, or give drafts a number when cancelled). It is a backend change, so it was left out of this visual pilot.
