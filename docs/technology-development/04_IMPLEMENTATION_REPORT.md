# Technology Development: Phase 4 implementation report

Status: **built and verified locally. Waiting for review.** Nothing is committed, pushed, deployed or applied to the hosted Supabase project.

This report covers what was built and in what order, what was verified and how, every change to existing behaviour, and where the build departs from the Phase 2 and 3 documents.

## 1. What was built, in the brief's order

| # | Brief item | Where it lives |
|---|---|---|
| 1 | Database schema and relationships | `supabase/migrations/20261217000500_dev_initiatives.sql`, `supabase/migrations/20261217000600_dev_work.sql` |
| 2 | Initiative management | Create (`/development/initiatives/new`), list (`/development/initiatives`), summary (`/development/initiatives/[id]`): edit details, team, vendors, linked records, stage moves, pause/resume, cancel/reopen, complete |
| 3 | Milestones and timeline | `/[id]/timeline`: plan table with baseline and slip, plan strip, dependencies, start/done/skip/reopen, re-plan with reason, filtered history |
| 4 | Tasks and action items | `/[id]/tasks`: tasks grouped by milestone. They are the existing `action_items`, so they also appear under Action items and Needs you. |
| 5 | POC and demo documentation | `/[id]/sessions`, `/[id]/sessions/[sid]` (plan, mark held, record a verdict per criterion, evaluate, amend with reason), `/[id]/criteria` (latest verdict, verdict trail, retire) |
| 6 | Progress logs | `/[id]/logs`: progress updates, vendor discussions, technical decisions (locked after 24 h), meetings and notes. They are the existing `activities`. |
| 7 | Technical documents | `/[id]/documents`: the existing documents store and `DocumentsPanel`, with 9 technical document types, team upload of technical files, owner withdraw, and milestone evidence |
| 8 | Overview dashboard | `/development`: figure row, active initiatives per stage, needs attention, due in 30 days, milestone completion, recent activity, type, vendor and text filters |
| 9 | Existing module integrations | Project and vendor pages: a "Development" section. Action item page: link to its initiative. Activity page: redirects initiative activities. Sidebar: Development group. Settings → Lists: technology categories. Notifications: reminders via the existing table and cron. |

Also in scope from Phase 2/3 and built: issues and risks (`/[id]/issues`, a risk can become an issue), acceptance request and decision with a readiness check, handover, loaned equipment, and audit history on every new table.

### New files

- **Database:** the two migrations above, plus `supabase/tests/140_development.test.sql` (63 pgTAP tests).
- **Library:**
  - `src/lib/development.ts`: pure rules (stage placement, attention items, readiness, history sentences);
  - `src/lib/development-data.ts`: server loaders (initiative with access flags, attention, stages).
- **Pages and actions:** `src/app/(app)/development/`, with:
  - `actions.ts`: all server actions, zod-validated, with DB errors turned into user messages;
  - `fields.tsx`: shared form fields;
  - 12 pages, 4 loading skeletons and a pass-through layout.
- **Reusable components:**
  - `src/components/form-panel.tsx`: `FormPanel`, a button that opens a form in a sheet or dialog; `ActionsMenu`, secondary actions behind one button;
  - `src/components/section-nav.tsx`: sub-page tabs with counts and an attention dot;
  - `src/components/development/`: `AttentionList`, `EventFeed`, `FigureRow`/`CompletionBars`, `PlanStrip`, `ProgressFigures`, `ReadinessChecklist`, `RelatedInitiatives`, `VerdictTrail`.
- **Tests:** `tests/unit/development.test.ts` (17 tests), `tests/e2e/development.spec.ts`.

## 2. Verification (all run on 17 Dec 2026, local only)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx next typegen && npx tsc --noEmit` | Clean (exit 0) |
| Lint | `npm run lint` | 0 errors. 2 warnings, both already there before this work: `docs/design/mockups/app.js`, `src/components/brand-mark.tsx` |
| Database tests | `npx supabase db reset && npx supabase test db` | 15 files, 421 tests, **PASS** (includes the 63 new) |
| Unit and integration tests | `npx vitest run` | 11 files, 125 tests, **pass** |
| End-to-end | `npx playwright test` (production build via `npm run build`) | 29 tests, **pass**. The full suite was run, not only the new spec. |
| Browser check | Dev server, signed in as the seed R&D and admin users | Described below |

**What the new e2e test covers.** R&D does the following:
- creates an internal initiative without the template;
- adds an overdue milestone and sees it flagged;
- adds a required criterion;
- plans a session, which refuses evaluation while the required verdict is missing, and refuses a "fail" without a note;
- records the verdict and evaluates the session;
- sees "C1 … failed its last test" under Needs attention;
- adds a task and logs progress.

Warehouse gets "Page not found" on the initiative. Procurement can read it but has no "New initiative" button.

**Browser check.** Done by hand on the dev server:
- the overview, list, create, summary and all eight sections of one initiative;
- setting a milestone's dates from the row menu: it was then flagged overdue, with a 7-day slip and an attention dot on its tab;
- adding a technology category as admin.

The console showed no errors on these pages.

## 3. Defects found during verification, and fixed

1. **A regression in an existing page.**
   - The migration adds `activities.action_item_id`. That gives `action_items` and `activities` two foreign keys between them.
   - So the action item page's `activities(id, title)` embed became ambiguous, and the page showed "Page not found" to everyone.
   - Caught by the existing e2e test `sourcing.spec.ts › an activity's action item reaches the assignee`. Fixed by naming the key: `activities!action_items_activity_id_fkey`.
   - Every pair of tables with more than one foreign key path was then listed from `pg_constraint`. No other embed is affected.
2. **The new Logs page showed no entries.** Its `action_items(...)` embed was ambiguous in the same way. Fixed the same way.
3. **The 10-station stage line overlapped its labels** below about 1280 px. It now draws only from the `xl` breakpoint, and shows "Stage n of 10 · Name" below that. The overview's stage counts follow the same rule.
4. **The header showed "— – —"** when an initiative had no dates.
5. **Figure rows** left a grey block when the last row was not full.
6. **Technology categories could not be added.** The form pointed admins to Settings → Lists, which had no such list. It is now there, using the existing list pattern and the RLS and grants from the migration (admin only).

## 4. Changes to existing behaviour

Each change below is required by the approved Phase 2 documents (`02_DATA_MODEL.md`, `02_PERMISSION_MATRIX.md`, `02_WORKFLOW_SPECIFICATION.md`). Rows without an initiative behave exactly as before.

### Database

- **`action_items`**
  - New nullable columns: `initiative_id`, `milestone_id`, `start_date`, `department_id`, `responsible_party`, `vendor_contact_id`, `status_note`.
  - New statuses `blocked` and `under_review`.
  - Policies `visible_read`, `active_insert` and `owner_update` were replaced. The initiative case is added; the old conditions are unchanged.
  - `set_action_item_status` keeps its signature. In addition, initiative owners may change status, and blocked or cancelled needs a note.
- **`activities`**
  - New nullable columns: `initiative_id`, `milestone_id`, `action_item_id`.
  - Four new types.
  - Policies `visible_read` and `own_insert` were replaced (initiative case added).
  - Initiative activities are always internal.
- **`documents`**
  - New nullable columns: `initiative_id` and `related_*`.
  - The one-parent check now has 16 parents.
  - 9 new document types.
  - `can_read_document`, `can_attach_to`, `create_document_upload`, `create_document_link` and `withdraw_document` were replaced. The initiative case is added, and the existing cases keep their logic.
- **Notifications:** a new cron job `development-notifications`. The existing `generate_due_notifications` is unchanged.

### App

- **Navigation:** a "Development" group (Overview, Initiatives) for project, R&D, developer, procurement, approver and admin. `tests/unit/permissions.test.ts` was updated to expect it, and checks that warehouse, shipping and Legal do not get it.
- **`sidebar-nav.tsx`:** the current link is now the longest matching href. This also fixes `/inventory` being marked current on `/inventory/movements`.
- **`stage-line.tsx`:**
  - new optional `stations` prop (default: the purchase line, unchanged);
  - a cancelled initiative reads "Cancelled at X";
  - lines longer than 8 stations wait for `xl`.
- **`documents-panel.tsx`:** two optional props, `addClasses` and `withdrawClasses`, default empty. Existing callers are unchanged.
- **`decision-stamp.tsx`:** adds acceptance words: Accepted, Accepted*, Rejected.
- **Activities, activity detail and PO pages:** labels and filters use `ALL_ACTIVITY_TYPES`, so the new types show proper names.
- **Settings → Lists:** a "Technology categories" list.

## 5. Where the build departs from the Phase 2/3 documents

| Topic | Document says | Built | Why |
|---|---|---|---|
| Risk statuses | monitoring / accepted | open, mitigating, occurred, closed | The approved data model; "occurred" is set only by turning the risk into an issue |
| Responsible party | includes "Joint" | internal or vendor | Data model; a joint task is two tasks |
| Sidebar count badges | counts on nav items | none | The app has no nav-count mechanism; adding one is outside this module |
| Template date preview | dates offset from the start date on create | template creates undated milestones | Offsets were never specified, and inventing them would be inventing requirements. Dates are set on the Timeline. |
| Verdict entry | inline picker per row | one small dialog per criterion | Reuses `FormPanel`; no new client component. Fine at the expected size (tens of criteria). |
| Session participants | managed on the session | shown read-only | The existing RLS lets only the activity's creator manage participants, and initiative activities redirect to the session page. Changing it needs a decision (§7). |
| Milestone template editor | — | not built | Deferred in Phase 2 |

## 6. Known limits

- Overdue reminders for **tasks** come from the existing job. They also fire for tasks of a paused initiative. Milestone reminders skip paused initiatives.
- Pages ignore a failed read and render it as empty, like the rest of the app. That is why the two ambiguous embeds in §3 looked like empty lists rather than errors. The e2e test and the foreign-key check cover today's queries.
- Not checked on a phone-sized screen. The layout uses the existing responsive patterns, and the timeline and list tables scroll sideways.
- The Home page ("Needs you") shows initiative tasks because they are action items. It does not yet show the Development attention items.

## 7. For review

1. Should session participants be editable by the initiative team, not only the session's creator? This needs a change to the existing `activity_participants` policy.
2. Should the Home page get a "Development" group with the viewer's attention items?
3. Should overdue reminders for tasks pause with their initiative? This would change the existing reminder job.
4. Which technology categories should exist? The list is empty on purpose.

Next step after approval: Phase 5 (QA). It produces `05_QA_REPORT.md` and `05_REGRESSION_REPORT.md`, with a fresh typecheck, lint, build and full test run.
