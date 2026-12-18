# Technology Development Management: system design (Phase 2)

Date: 17 Dec 2026. The data model is in `02_DATA_MODEL.md`, transitions are in `02_WORKFLOW_SPECIFICATION.md`, and access is in `02_PERMISSION_MATRIX.md`.

## 1. Architecture

The module uses no new services, dependencies or storage. It follows the same layering as every existing module:

```mermaid
flowchart TB
  subgraph Browser
    P[Server-rendered pages\nsrc/app/(app)/development/**]
  end
  subgraph Next.js server
    A[Server actions\nzod validation · requireRole · fail()]
    L[src/lib/development/*\nprogress, readiness, labels]
  end
  subgraph Supabase Postgres
    F[Workflow functions public.*\nrequire_role / team check · FOR UPDATE · 23514 messages]
    T[(Tables + RLS\napp.can_read_initiative · app.is_initiative_team)]
    V[(Views security_invoker\nmilestone_overview · scenario_latest · initiative_progress)]
    E[(initiative_events · audit_logs)]
    N[(notifications)]
    C[[pg_cron: development-notifications 07:00 WIB]]
  end
  S[(Storage bucket documents)]
  P --> A --> F --> T
  A --> T
  P --> V
  F --> E
  T -. audit trigger .-> E
  C --> N
  A --> S
```

- **Simple edits** (an initiative's general fields, milestone details, scenario text, issue fields) are direct `update` calls under RLS, with zod validation in the action. These follow the licenses and NDAs pattern.
- **Anything with a rule or history** goes through a `SECURITY DEFINER` function that checks the role and team, locks the row, validates, writes `initiative_events`, and notifies.

## 2. Database functions

| Function | Purpose | Who |
|---|---|---|
| `app.can_read_initiative(id)` | Read rule (permission matrix §2) | Used by RLS |
| `app.is_initiative_team(id)` | Owners or members | Used by RLS and functions |
| `app.is_initiative_owner(id)` | One of the three owners | Functions |
| `create_initiative(...)` | Insert, add the creator as a member, copy milestone templates for the type, write the `created` event | Project, R&D, Developer |
| `set_initiative_status(id, status, reason, outcome, outcome_notes)` | Pause, resume, cancel, complete, reopen (workflow §2) | Owners (complete also needs acceptance rules) |
| `move_initiative_stage(id, stage, reason)` | Any move; a reason is required when going back; the vendor rule applies | Owners and technical PIC |
| `replan_milestone(id, planned_start, planned_end, reason)` | Keeps the baseline; writes an event | Milestone owner or initiative owners |
| `set_milestone_status(id, status, actual_end, note)` | Checks dependencies and evidence | Milestone owner or initiative owners |
| `evaluate_session(id, summary)` | Planned/held → evaluated; locks results; writes an event | Team |
| `amend_scenario_result(result_id, verdict, actual, reason)` | Change after evaluation | Team |
| `request_acceptance(id, note)` | Writes an event; notifies Approvers | Owners |
| `decide_acceptance(id, decision, conditions, reason, document_id)` | Snapshots readiness; creates condition tasks; writes an event | Approver |
| `record_handover(id, ...)` | Handover row and event | Owners |
| `app.generate_development_notifications()` | Daily reminders (§6) | pg_cron only |

Guard triggers:
- Baseline is immutable; `initiative_events` is immutable.
- Dependencies stay within one initiative and have no cycles.
- Related records belong to the same initiative.
- The technical-decision lock (24 h).
- The session's vendor must be on the initiative.
- An evaluated session's results are locked.

## 3. Routes and screens

The sidebar gets a new **Development** group with *Overview* and *Initiatives*. Lists are managed in Settings → Lists.

| Route | Screen |
|---|---|
| `/development` | Overview dashboard: counts, attention list, deadlines, filters (brief §4A) |
| `/development/initiatives` | Initiative list with filters, stage track and next milestone per row |
| `/development/initiatives/new` | Create form (type, owners, vendors, projects; milestone template preview) |
| `/development/initiatives/[id]` | Summary: header, stage track, three progress figures, next milestone, failing mandatory scenarios, open critical and high issues, readiness, links |
| `…/[id]/timeline` | Milestones (planned vs actual with baseline) and the merged event timeline |
| `…/[id]/tasks` | Initiative tasks with status, assignee, responsible party and dependencies |
| `…/[id]/sessions` and `…/[id]/sessions/[sid]` | Sessions list; session workspace (details, participants, per-scenario results, evidence) |
| `…/[id]/criteria` | Acceptance criteria (scenarios) with latest verdict and history across sessions |
| `…/[id]/issues` | Issues and risks register |
| `…/[id]/logs` | Progress logs (activities of this initiative) |
| `…/[id]/documents` | Documents by category, with versions and related milestone or session |

- The sub-pages sit under one sub-navigation bar (decision D6; the exact look is Phase 3).
- Criteria are a separate sub-page because they answer "are requirements fulfilled?", which the brief places under POC & Demos. Phase 3 may merge them into that tab.
- Existing pages gain read-only **Development** sections:
  - project detail: initiatives linked to the project;
  - vendor detail: initiatives, sessions and open vendor tasks;
  - asset detail: "used in";
  - requirement detail: linked initiatives.

## 4. Progress calculation (brief §6)

These are three independent figures, always shown with their counts. There is no single blended percentage and no manual override.

| Figure | Formula | Shown as |
|---|---|---|
| Milestones | `Σ weight(done) / Σ weight(not skipped)`. With all weights at 1 this is a plain count | "4 of 9 milestones · 52 % by weight" (the weight part only when weights differ) |
| Tasks | `done / (all − cancelled)` | "12 of 20 tasks done · 3 blocked" |
| Acceptance criteria | `mandatory scenarios with latest verdict pass / active mandatory scenarios`; weighted pass rate over all active scenarios as secondary | "5 of 7 mandatory criteria passed · 1 failing, 1 not tested" |

Rules:
- A *partial* verdict counts as not passed and is listed separately. *Not tested* counts as not passed.
- A completed task never completes a milestone. A completed milestone never moves the stage. Moving the stage never completes the initiative.
- With no milestones, no tasks or no scenarios, the figure reads "No milestones yet", "No tasks" or "No criteria defined", never 0 % or 100 %.
- **Next milestone:** the earliest `planned_end` among milestones that are not done or skipped and have no open dependency. If none is free: "Waiting on: <milestone>".
- **Readiness for acceptance:** all milestones before the `acceptance` stage are done or skipped, every active mandatory scenario's latest verdict is pass, and there are no open critical or high issues. It is shown as a checklist with each failing item linked. It is advisory: Management may still decide, and the snapshot records what was true at the time.
- **Overdue:** milestone or task past its date, not done, cancelled or skipped, and initiative `active`. Paused initiatives show "Paused" instead of overdue.

## 5. Overview dashboard data (brief §4A)

Every figure is a filtered count that links to the list behind it.

| Figure | Definition |
|---|---|
| Total initiatives | All in the filter |
| Active development | Status active, development type `internal`, `vendor_assisted` or `joint` |
| Active POC | Status active, type `vendor_poc`, or stage `development` with a POC session in the last 30 days |
| Pending demonstrations | Sessions `planned`, plus sessions `held` but not evaluated |
| Completed initiatives | Status completed (in the date range, by `actual_completion_date`) |
| Overdue milestones | `milestone_overview.is_overdue` |
| Open technical issues | `dev_issues` kind issue, open statuses |
| Requiring attention | Active initiatives with any of: overdue milestone, failing mandatory criterion, open critical issue, blocked task older than 7 days, acceptance requested without a decision |

Visuals:
- Initiatives by status and by stage: a stage track with counts per station.
- Milestone completion: bars with numbers.
- Upcoming deadlines: next 30 days.
- Outstanding action items.
- Recent activity timeline: the last events across initiatives.

There are no chart cards. Each visual is a section with a rule, per the design system. The final layout is Phase 3.

Filters are project, vendor, development type, technology category, team, status and date range. The date range applies to start or completion dates and event dates.

## 6. Notifications (`development-notifications`, daily at 00:00 UTC = 07:00 WIB)

Deduplicated with `dedupe_key`, in the same style as `generate_due_notifications`.

| Notification | Recipient | Dedupe key |
|---|---|---|
| Task overdue | Assignee | `dev-task-overdue:<task>:<due_date>` |
| Milestone overdue | Milestone owner + initiative owners | `dev-ms-overdue:<ms>:<planned_end>:<user>` |
| Session tomorrow | Internal participants | `dev-session:<session>:<date>:<user>` |
| Session held, not evaluated for 3 days | Initiative owners | `dev-session-eval:<session>:<user>` |
| Loaned item due back within 7 days or overdue | Initiative owners | `dev-loan:<item>:<return_due>:<user>` |

Event-driven notifications, sent from the functions:
- Task assigned: the existing `notify_action_item_assignee`.
- Critical issue raised: owners and Approvers.
- Acceptance requested: Approvers.
- Acceptance decided: owners.

Paused, completed and cancelled initiatives get no reminders.

## 7. Reports (added to `src/lib/reports.ts`)

| Report | Rows | Filters | Roles |
|---|---|---|---|
| Development status | One per initiative: stage, status, owners, the three progress figures, next milestone | Type, category, project, vendor, team, status | Initiative readers |
| Milestone progress and delays | One per milestone: planned, baseline, actual, slip days, owner | Initiative, overdue only, date range | Initiative readers |
| Vendor development progress | One per initiative and vendor: vendor tasks open and overdue, sessions, latest verdicts, open vendor issues | Vendor, date range | Initiative readers |
| POC evaluation results | One per session and scenario: verdict, evaluator, date | Initiative, vendor, session type | Initiative readers |
| Open issues and risks | One per open issue or risk | Severity, kind, category, vendor | Initiative readers |
| Outstanding action items | Initiative tasks not done | Assignee, responsible party, overdue | Initiative readers |
| Completion history | Completed or cancelled initiatives: outcome, dates, acceptance decision, lessons | Date range, outcome | Initiative readers |

Every report runs as the viewer, so restricted initiatives drop out automatically. CSV export and print use the existing engine. Delayed initiatives are a filter of the status report (any overdue milestone).

## 8. Application code layout

```
src/app/(app)/development/
  page.tsx                              overview
  initiatives/page.tsx, new/page.tsx
  initiatives/[id]/{page,layout}.tsx    summary + sub-navigation
  initiatives/[id]/{timeline,tasks,sessions,criteria,issues,logs,documents}/page.tsx
  initiatives/[id]/sessions/[sid]/page.tsx
  actions/*.ts                          one file per entity
src/lib/development/
  progress.ts     formulas of §4 as pure functions (unit-tested against the view)
  readiness.ts    readiness checklist
  labels.ts       status/type/verdict maps (added to src/lib/status.ts style)
src/components/
  stage-track.tsx generalised from stage-line.tsx (stations passed in); the procurement StageLine keeps its API
  sub-nav.tsx     route-based sub-navigation (Phase 3)
```

- `DocumentsPanel` gets the `initiative` parent and optional `related*` selectors.
- `ParentType` and `COLUMN` gain `initiative`.

## 9. Integration details

| Module | Mechanism | Guarantee |
|---|---|---|
| Projects | `initiative_links.project_id`; filter on overview | Project records unchanged |
| Vendors and contacts | `initiative_vendors`, `vendor_contact_id` on tasks, issues, participants | No vendor copies |
| Requirements | Link; "Create requirement" from an initiative creates a normal draft requirement and links it, as license renewal does | Procurement flow unchanged |
| Technical reviews | Read through the linked requirement | Unchanged |
| RFQ, quotation, PR, PO | Links; detail shown through existing views and RLS | No amounts for non-commercial roles |
| Assets | Links ("used in"); no change to location, status or reservation | Inventory unchanged |
| NDAs | Vendor section shows "Signed NDA with vendor until …" for roles that can read NDAs | NDA access unchanged |
| Licenses | Handover may link licenses (later; the link column can be added when needed) | — |
| Home "Needs you" | Groups: my initiative tasks (already there as action items), milestones I own that are overdue, sessions to evaluate, acceptance decisions (Approver) | Additive |

## 10. Migration and rollout plan (Phase 4)

1. **Migration 1:** lists, initiatives, members, vendors, links, events, helpers, RLS, numbering, audit triggers.
2. **Migration 2:** milestones, dependencies, templates (seeded), views.
3. **Migration 3:** `action_items` and `activities` extensions (additive columns; widened checks; the three policy clauses), dependencies.
4. **Migration 4:** sessions, scenarios, results, issues, acceptance, handovers, loans, document parent and types, `can_read_document` update.
5. **Migration 5:** notification job, report helpers.

Every migration is additive, and existing rows keep `initiative_id` null. Rollback means dropping the new objects and restoring the three policies and checks from the previous migration.

## 11. Testing plan

| Layer | Tests |
|---|---|
| pgTAP | Numbering; RLS per role and the Restricted flag (including existing `action_items`, `activities` and `documents` with an initiative link); every transition and guard in the workflow spec; baseline immutability; cycle refusal; evidence rule; result lock and amendment; readiness snapshot; notifications dedupe; `090_security` stays green |
| Vitest unit | `progress.ts` and `readiness.ts` edge cases (no milestones, all skipped, partial verdicts, late-added scenario) |
| Integration | The view figures equal `progress.ts` for the same seeded initiative |
| Playwright | Create → plan milestones → session with results → issue → request and decide acceptance → handover; restricted initiative invisible to a non-member; Project user sees a linked PO without amounts |
| Regression | Full existing suites; `/action-items`, Home and activities unchanged for rows without an initiative |

## 12. Performance

The user base is 5 to 15 people with tens of initiatives.

- Indexes on every `initiative_id` foreign key.
- Partial indexes for open tasks and issues.
- `milestone_overview` and `initiative_progress` are plain views. If they ever slow down (hundreds of initiatives), they can become functions filtered by initiative.

## 13. Design check performed

On 17 Dec 2026 the core formulas were run against the local database. The run was a throwaway transaction, rolled back, with no migration; the script is in the session scratchpad. The fixture had 2 initiatives, 5 milestones (one skipped, one depending on an open one), 5 scenarios (one retired, one added after the sessions) and 3 sessions (one planned, not evaluated). The results matched the hand-calculated values:

- **Latest verdict:**
  - A failed scenario that passed on retest reads pass.
  - A result from a session that has not been evaluated is ignored.
  - A late scenario reads not tested.
  - A retired scenario is excluded.
- **Milestones:** 1 of 3 (skipped excluded), 25 % by weight. The overdue flag is set only on the active initiative, and the dependency block count is right.
- **Acceptance criteria:** 2 of 3 mandatory passed; weighted pass rate 40 %.

One defect was found and fixed in `02_DATA_MODEL.md` §12: slip days were shown for skipped milestones and for paused initiatives.
