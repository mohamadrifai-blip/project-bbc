# Technology Development: regression report (Phase 5)

Date: 18 December 2026. Local environment only. This report covers what the module changed outside its own folders, and whether the existing modules still work. Every result is from a run during this phase.

## 1. Result

On a freshly reset local database, with the final code:

| Suite | Existing tests (before this module) | New tests | Result |
|---|---|---|---|
| Database (pgTAP), files `000`–`130` | 358 in 14 files | — | All pass |
| Database (pgTAP), files `140`–`150` | — | 111 in 2 files | All pass |
| End-to-end (Playwright, production build) | 29 in 12 files | 2 | All 31 pass |
| Unit (Vitest) | 108 in 10 files | 17 in 1 file | All 125 pass |
| TypeScript, lint, production build | — | — | Clean; lint has 2 warnings in untouched files |

One existing page broke during Phase 4 (section 3, R1) and was fixed then; the full suites have passed since. No existing test was weakened. Two existing end-to-end specs were changed in test setup only (section 4).

## 2. Existing code the module changed, and what covers it

### 2.1 Database (migrations `20261217000500`, `20261217000600`)

The module extends existing tables instead of duplicating them (no new project, vendor or task tables).

| Change to an existing object | Why | Covered by | Result |
|---|---|---|---|
| `action_items`: new columns `initiative_id`, `milestone_id`, `start_date`, `department_id`, `responsible_party`, `vendor_contact_id`; widened status list; policies `visible_read`, `active_insert`, `owner_update` replaced | Initiative tasks are action items | `030_sourcing` (action items from activities), `sourcing.spec` "an activity's action item reaches the assignee", `notifications.spec` | Pass |
| `action_items` `visible_read`: an assignee always sees their own task (Phase 5 fix D1) | Workflow spec §4: the assignee moves the task | `150` tests 16, 21–22; tasks without an initiative keep today's rule (`030_sourcing`) | Pass |
| `activities`: new columns `initiative_id`, `milestone_id`, `action_item_id`; new types; `visible_read` and `own_insert` replaced; guard trigger | Logs and sessions are activities | `030_sourcing` (commercial activity hidden from Project users), `sourcing.spec` | Pass |
| `documents`: `initiative_id` parent; `can_read_access_class` lets all active users read `technical`; `can_upload_class_to` and `withdraw_document` extended for initiatives | Files reuse the existing documents and storage | `010_foundation` (access classes), `020`, `120_document_links`, `requirements.spec` "a file attached to a vendor … hidden from roles outside its class" | Pass |
| Notifications: new types and a daily `pg_cron` job `development-notifications` | Reminders | `140` reminders section; `notifications.spec` | Pass |

Existing RLS was changed only where the module needs it, and each change is listed in `04_IMPLEMENTATION_REPORT.md` §4. Authentication and the sign-in flow are unchanged.

### 2.2 Shared components

| File | Change | Pages affected | Covered by | Result |
|---|---|---|---|---|
| `src/components/page-header.tsx` | Title breaks long words (Phase 5, D3) | Every page with a header | All 31 e2e tests read headings by name; browser check at 375 px of home, vendors, purchase orders, projects and settings/lists | Pass; no page got wider |
| `src/components/section.tsx` | Grid column `minmax(0,1fr)` (Phase 5, D3) | Home, vendors, purchase orders, invoices, shipments, licenses, NDAs, products, settings | No caller sets its own columns (checked by search); full e2e suite; browser check at 375 px of home, vendors, purchase orders, projects, settings/lists | Pass |
| `src/components/documents-panel.tsx` | Optional `addClasses` and `withdrawClasses`, default empty | Every documents panel | `requirements.spec` (vendor files and links), `ndas.spec`, `photos.spec` | Pass; existing callers pass neither, so behaviour is unchanged |
| `src/components/decision-stamp.tsx` | Adds acceptance decisions | Purchase requests, technical reviews | `purchase-requests.spec`, `sourcing.spec` | Pass |
| `src/components/stage-line.tsx` | Optional `stations` for more than 8 stages | Requirements, purchase orders, shipments | `requirements.spec`, `purchase-requests.spec`, `inventory.spec` | Pass |
| `src/components/sidebar-nav.tsx`, `icons.ts`, `src/lib/auth/permissions.ts` | Development group for its roles | Navigation for all roles | `tests/unit/permissions.test.ts` (menus per role; warehouse, shipping and legal lack Development), `access.spec` | Pass |
| `src/lib/status.ts`, `src/lib/documents.ts` | New maps; initiative parent | Status chips, documents | Unit tests, full e2e | Pass |

### 2.3 Existing pages

| File | Change | Covered by | Result |
|---|---|---|---|
| `action-items/[id]/page.tsx` | Names the FK in the `activities` embed; shows the initiative link | `sourcing.spec:108`; `development.spec` (Warehouse opens its task) | Pass |
| `activities/page.tsx`, `activities/[id]/page.tsx` | Session activities redirect to their session page; FK named | `sourcing.spec` | Pass |
| `projects/[id]/page.tsx`, `vendors/[id]/page.tsx` | Development section, hidden for roles outside Development | `development.spec` (vendor page lists the initiative); `requirements.spec` (vendor page) | Pass |
| `purchase-orders/[id]/page.tsx` | Linked initiatives | `finance.spec`, `inventory.spec`, `purchase-requests.spec` | Pass |
| `settings/lists/page.tsx`, `actions.ts` | Technology categories list | `admin.spec`; browser as admin (Phase 4) | Pass |

## 3. Regressions found

| ID | When | Regression | Cause | Fix | Proof |
|---|---|---|---|---|---|
| R1 | Phase 4 | The action item page showed "Page not found" | The new `activities.action_item_id` made the `activities(...)` embed on `action_items` ambiguous (two foreign keys between the tables), and PostgREST refused the query | Named the FK: `activities!action_items_activity_id_fkey(...)`. A scan of `pg_constraint` found no other table pair with two foreign keys that an existing query embeds | `sourcing.spec:108` passes |

No regression was found in Phase 5.

## 4. Changes to existing tests

| File | Change | Why |
|---|---|---|
| `tests/unit/permissions.test.ts` | Expected menus include Development for its roles; a new test that Warehouse, Shipping and Legal do not get it | The menu changed on purpose |
| `tests/e2e/finance.spec.ts`, `tests/e2e/inventory.spec.ts` | Vendor-code suffix is random instead of the current millisecond | Two parallel workers starting in the same millisecond created the same vendor, and one test failed (seen twice in this phase). Test setup only; no assertion changed |

## 5. Working-tree changes not part of this module

`src/app/(app)/vendors/actions.ts` (a form field that is not sent counts as empty) and a new test in `tests/e2e/requirements.spec.ts` ("a bank account with a SWIFT code can be added to a vendor") appeared during this phase and were not made by this module's work. They were in the tree for the final runs, and that test passes.

## 6. Pre-existing issues noticed, not fixed

- `/action-items` is 570 px wide on a 375 px screen: the "Add an action item" form inside its `<details>` does not shrink. The page is unchanged by this module.
- `motion.spec` M1/M2/M7 failed once under full-suite load and passed on every rerun. Timing noise.
- The database tests need a fresh `npx supabase db reset`: run after the end-to-end tests, several existing files (`010`, `020`, `030`, `060`, `070`) fail on the extra data. This was already the case before this module.
