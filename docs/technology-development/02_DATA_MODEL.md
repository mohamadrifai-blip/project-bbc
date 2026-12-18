# Technology Development Management: data model (Phase 2)

Date: 17 Dec 2026. Approved Phase 1 decisions (17 Dec 2026), applied throughout:

| # | Decision |
|---|---|
| D1 | Reuse `action_items` (tasks) and `activities` (logs) |
| D2 | Initiatives are readable by the working roles; there is an optional Restricted flag |
| D3 | Approver records acceptance, optionally with the signed document |
| D4 | Scenario verdict plus optional weight |
| D5 | Video as links only |
| D6 | Summary page plus sub-pages |
| D7 | Project, R&D and Developer create initiatives |
| D8 | R&D and Developer act as one technical team |
| D9 | Number prefixes `TD-`, `POC-`, `ISS-` |

This is a design. Nothing here is migrated yet. Column types follow the existing conventions:
- `uuid` keys, `text` with `check` lists instead of enums.
- The audit columns `created_at`, `created_by`, `updated_at`, `updated_by`.
- `date` for calendar days (Asia/Jakarta) and `timestamptz` for moments.

## 1. Overview

**New tables (14):**
- Lists: `dev_stages`, `technology_categories`, `milestone_templates`
- Initiatives: `initiatives`, `initiative_members`, `initiative_vendors`, `initiative_links`, `initiative_events`
- Milestones: `milestones`, `milestone_dependencies`
- Tasks: `action_item_dependencies`
- Sessions and testing: `dev_sessions`, `test_scenarios`, `scenario_results`
- Issues: `dev_issues`
- Acceptance and handover: `acceptance_decisions`, `handovers`
- Loans: `loaned_items`

**Extended tables:** `action_items`, `activities`, `documents`. Additive columns only, plus wider `check` lists.

**New views:** `milestone_overview`, `scenario_latest`, `initiative_progress`.

```mermaid
erDiagram
  projects ||--o{ initiative_links : "linked by"
  requirements ||--o{ initiative_links : "linked by"
  rfqs ||--o{ initiative_links : "linked by"
  quotations ||--o{ initiative_links : "linked by"
  purchase_requests ||--o{ initiative_links : "linked by"
  purchase_orders ||--o{ initiative_links : "linked by"
  assets ||--o{ initiative_links : "linked by"
  initiatives ||--o{ initiative_links : has
  initiatives ||--o{ initiative_members : has
  profiles ||--o{ initiative_members : "is"
  initiatives ||--o{ initiative_vendors : involves
  vendors ||--o{ initiative_vendors : "takes part"
  vendor_contacts |o--o{ initiative_vendors : "PIC"
  technology_categories ||--o{ initiatives : classifies
  dev_stages ||--o{ initiatives : "current stage"
  initiatives ||--o{ initiative_events : "history"
  initiatives ||--o{ milestones : plans
  dev_stages ||--o{ milestones : "tagged"
  milestones ||--o{ milestone_dependencies : "depends on"
  initiatives ||--o{ action_items : "tasks (new FK)"
  milestones |o--o{ action_items : "task of"
  action_items ||--o{ action_item_dependencies : "depends on"
  initiatives ||--o{ activities : "logs (new FK)"
  activities ||--o| dev_sessions : "is a session"
  activities ||--o{ activity_participants : has
  initiatives ||--o{ dev_sessions : holds
  initiatives ||--o{ test_scenarios : "acceptance criteria"
  dev_sessions ||--o{ scenario_results : records
  test_scenarios ||--o{ scenario_results : "tested by"
  documents |o--o{ scenario_results : evidence
  initiatives ||--o{ dev_issues : registers
  initiatives ||--o{ acceptance_decisions : decided
  initiatives ||--o{ handovers : "handed over"
  initiatives ||--o{ loaned_items : borrows
  initiatives ||--o{ documents : "files (new parent)"
```

## 2. Lists (admin-maintained, in Settings → Lists)

### `dev_stages`

The configurable lifecycle (approved recommendation §4.8).

| Column | Type | Notes |
|---|---|---|
| code | text PK | `idea`, `requirements`, `assessment`, `planning`, `development`, `testing`, `retest`, `evaluation`, `acceptance`, `handover` (seeded) |
| name | text not null | "Idea / Exploration" … |
| sort_order | int not null | Order on the stage track |
| is_active | boolean default true | Deactivated stages stay on old records but cannot be chosen |

### `technology_categories`

`id`, `name` (unique, case-insensitive), `is_active`. The seed is left empty: categories come from the R&D lead, and inventing them would be inventing a business requirement.

### `milestone_templates`

Seeded starting points per development type. They are copied into an initiative when it is created and never linked back afterwards. The editor is deferred.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| development_type | text | Same list as `initiatives.development_type` |
| stage_code | text FK `dev_stages` | |
| title | text | |
| weight | numeric(5,2) default 1 | |
| evidence_required | boolean default false | |
| sort_order | int | |

## 3. Initiatives

### `initiatives`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_number | text unique, default `''` | Set by trigger: `TD-YYYY-NNNN` (`app.next_document_number('TD')`) |
| title | text not null | Non-blank |
| description | text | |
| business_objective | text not null | The reason it exists; required so "why" is always answered |
| technology_category_id | uuid FK | Optional until categories exist |
| development_type | text not null | `internal`, `vendor_assisted`, `vendor_poc`, `joint` |
| priority | text not null default `normal` | `low`, `normal`, `high`, `urgent` (same list as requirements) |
| status | text not null default `active` | `active`, `paused`, `completed`, `cancelled`. Changed only by `set_initiative_status()` |
| stage_code | text FK `dev_stages` not null default `idea` | Changed only by `move_initiative_stage()` |
| is_restricted | boolean default false | Restricted: team, Approver and Admin only |
| start_date, target_completion_date | date | target ≥ start |
| actual_completion_date | date | Set when Completed; cleared on reopen |
| outcome | text | `adopted`, `adopted_with_conditions`, `not_adopted`, `superseded`; required when Completed |
| outcome_notes | text | Lessons learned |
| project_owner_id | uuid FK profiles | Internal project owner |
| rnd_owner_id | uuid FK profiles | R&D owner |
| technical_pic_id | uuid FK profiles | |
| department_id | uuid FK departments | Responsible team |

Checks:
- `status = 'completed'` ⇔ `actual_completion_date` and `outcome` are both set.
- At least one of the three owner fields is set. Every initiative has a responsible person (principle 2).
- Vendor types (`vendor_assisted`, `vendor_poc`, `joint`) need at least one active `initiative_vendors` row before the stage can pass `planning`. This is enforced in `move_initiative_stage()`, not by a check constraint, because a vendor may be chosen during exploration.

### `initiative_members`

Columns: `initiative_id`, `user_id` (PK together), `member_role` (free text, e.g. "Network engineer"), `added_at`, `added_by`.

The **team** of an initiative means the three owners plus its members. It decides who may write (see `02_PERMISSION_MATRIX.md`).

### `initiative_vendors`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_id, vendor_id | uuid FK | Unique pair while active |
| vendor_role | text | `developer`, `poc_supplier`, `partner`, `supplier` |
| vendor_contact_id | uuid FK vendor_contacts | Vendor PIC; must belong to the vendor (trigger) |
| status | text default `active` | `active`, `withdrawn`. A vendor changed midway is withdrawn, never removed |
| withdrawn_reason | text | Required when withdrawn |

### `initiative_links`

One table for links to existing records. It follows the `documents` pattern of one target column per row.

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_id | uuid FK | |
| project_id, requirement_id, rfq_id, quotation_id, purchase_request_id, purchase_order_id, asset_id | uuid FK each | `num_nonnulls(...) = 1` |
| note | text | Why it is linked ("demo unit", "licence purchase") |

Unique per initiative and target. A link reveals only that a record exists and its number. The record's own RLS still decides what the viewer sees. A Project user sees a linked PO's progress through `po_tracking`, without amounts, and a linked quotation as "Quotation (restricted)".

### `initiative_events`

The team-visible history. It is append-only and complements `audit_logs`, which only Admin and Approver can read.

| Column | Type | Notes |
|---|---|---|
| id | bigint identity PK | |
| initiative_id | uuid FK | |
| event_type | text | `created`, `status_changed`, `stage_changed`, `milestone_replanned`, `milestone_completed`, `session_evaluated`, `result_amended`, `acceptance_requested`, `acceptance_decided`, `handed_over`, `reopened` |
| from_value, to_value | text | e.g. `paused` → `active`, `testing` → `retest` |
| reason | text | Required for status changes, backward stage moves, re-plans, amendments and reopen |
| ref_id | uuid | The milestone, session or decision concerned |
| actor_id | uuid default `auth.uid()` | |
| occurred_at | timestamptz default `now()` | |

Rows are written only by workflow functions. There are no update or delete grants, and a trigger refuses both.

## 4. Milestones

### `milestones`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_id | uuid FK | |
| title | text not null | |
| description | text | |
| stage_code | text FK `dev_stages` | Optional tag; places it on the timeline |
| owner_id | uuid FK profiles not null | Every milestone has an owner |
| planned_start, planned_end | date | end ≥ start |
| baseline_end | date | Copied from the first `planned_end` and never changed afterwards (trigger) |
| actual_end | date | Required when `done` |
| weight | numeric(5,2) default 1, > 0 | |
| evidence_required | boolean default false | Done needs an active document with `related_milestone_id` = this milestone, or an evaluated session linked to it |
| status | text default `not_started` | `not_started`, `in_progress`, `done`, `skipped` |
| status_note | text | Required for `skipped` |
| sort_order | int | |

Changing `planned_end` after it was first set requires `replan_milestone()`, which records the reason in `initiative_events`.

### `milestone_dependencies`

Columns: `milestone_id`, `depends_on_id` (PK together). Both milestones belong to the same initiative, a milestone cannot depend on itself, and a trigger refuses cycles using a recursive check. Dependencies are finish-to-start only.

## 5. Tasks: `action_items` extended (D1)

| New column | Type | Rule |
|---|---|---|
| initiative_id | uuid FK initiatives | Optional; existing rows stay null |
| milestone_id | uuid FK milestones | Must belong to the same initiative |
| start_date | date | ≤ due_date |
| department_id | uuid FK departments | Responsible team |
| responsible_party | text default `internal` | `internal`, `vendor` |
| vendor_contact_id | uuid FK vendor_contacts | Required when `vendor`; its vendor fills the existing `vendor_id` |
| status_note | text | Required for `blocked` and `cancelled` |

- **Status list:** widened from `open`, `in_progress`, `done`, `cancelled` to also include `blocked` and `under_review`. The labels are: Not started = `open`, In progress, Blocked, Under review, Completed = `done`, Cancelled.
- **Assignee:** `assigned_to` stays the internal person who gets reminders. For a vendor task, this is the follow-up owner.
- **Existing screens:** the Home page and `/action-items` treat the two new statuses as open.
- **Attachments:** documents already accept an `activity` parent. For tasks, the `related_action_item_id` reference column on `documents` (§9) attaches files to an initiative task without adding a new parent.

### `action_item_dependencies`

Columns: `action_item_id`, `depends_on_id`. Same initiative, no self-reference, no cycles. A dependency **warns** when a task starts before its predecessor is done; it does not block (workflow spec §4).

## 6. Progress logs: `activities` extended (D1)

| Change | Detail |
|---|---|
| New columns | `initiative_id` (FK), `milestone_id` (FK, same initiative), `action_item_id` (FK, same initiative) |
| New activity types | `progress_update`, `vendor_discussion`, `technical_decision`, `demo_session` (the last only through sessions) |
| Lock | A `technical_decision` cannot be edited 24 hours after creation (trigger); a correction is a new entry |

Participants (`activity_participants`), decisions, follow-up action items and attachments all work unchanged.

## 7. Demo and POC sessions

### `dev_sessions`

A session **is** an activity with type `demo_session`, so participants, notes, decisions, attachments and timeline come from the activity. This table holds only what is specific to a session, in a 1:1 relationship.

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| activity_id | uuid FK activities, unique, not null | Title, date and time (`occurred_at`), participants, notes, decisions |
| session_number | text unique | `POC-YYYY-NNNN` |
| initiative_id | uuid FK | Must equal the activity's `initiative_id` |
| vendor_id | uuid FK vendors | Must be an active `initiative_vendors` row, or null for an internal test |
| session_type | text | `product_demo`, `poc`, `technical_test`, `retest`, `acceptance_test` |
| status | text default `planned` | `planned`, `held`, `evaluated`, `cancelled` |
| location, meeting_url | text | `meeting_url` must be http(s) |
| objectives | text | |
| features_demonstrated, technical_capabilities | text | |
| product_versions, environment | text | Software versions; hardware and software used |
| summary | text | Required to evaluate |
| milestone_id | uuid FK milestones | Optional; can count as evidence for that milestone |
| evaluated_at, evaluated_by | | Set by `evaluate_session()` |

Screenshots and reports are documents on the activity. Videos are `link` documents (D5).

### `test_scenarios`

These are the acceptance criteria. They belong to the initiative, not to a session.

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_id | uuid FK | |
| ref | text | Short code within the initiative, e.g. `S-04`, set by trigger |
| criterion_group | text | Optional grouping ("Performance", "Integration") |
| title | text not null | The scenario |
| requirement_text | text | The technical requirement it proves |
| expected_result | text not null | |
| is_mandatory | boolean default true | Mandatory scenarios drive readiness |
| weight | numeric(5,2) default 1, > 0 | D4 |
| status | text default `active` | `active`, `retired` (with reason). Never deleted, because results refer to it |

### `scenario_results`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| session_id | uuid FK dev_sessions | |
| scenario_id | uuid FK test_scenarios | Same initiative; unique per session |
| actual_result | text | Required unless `not_tested` |
| verdict | text not null | `pass`, `fail`, `partial`, `not_tested` |
| remarks | text | |
| evidence_document_id | uuid FK documents | Must be an active document on the session's activity |
| evaluator_id | uuid FK profiles not null | |
| recorded_at | timestamptz | |

Once the session is `evaluated`, results change only through `amend_scenario_result()`, which requires a reason and writes `initiative_events`. Scenarios a session did not cover have no result row and read as "Not tested" for that session.

## 8. Issues and risks

### `dev_issues`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| issue_number | text unique | `ISS-YYYY-NNNN` |
| initiative_id | uuid FK | |
| kind | text not null | `issue`, `risk` |
| title, description | text | Title not blank |
| category | text | `technical`, `integration`, `performance`, `security`, `vendor`, `schedule`, `resource`, `other` |
| severity | text not null | `critical`, `high`, `medium`, `low` |
| impact | text | |
| likelihood | text | Risks only: `high`, `medium`, `low` |
| root_cause | text | Issues |
| plan | text | Resolution plan for an issue, mitigation for a risk |
| responsible_party | text default `internal` | `internal`, `vendor` |
| owner_id | uuid FK profiles not null | Internal owner, also for vendor items |
| vendor_contact_id | uuid FK | Required when vendor |
| milestone_id, action_item_id, session_id, scenario_id | uuid FK | Optional relations, same initiative |
| target_date, resolved_date | date | `resolved_date` required for resolved and closed issues |
| status | text | Issues: `open`, `in_progress`, `blocked`, `resolved`, `closed`. Risks: `open`, `mitigating`, `occurred`, `closed` |
| resolution_note | text | Required for `resolved` (issue) and `closed` |
| from_risk_id | uuid FK dev_issues | Set when an occurred risk is turned into an issue |

Evidence files are documents with parent `initiative_id` and `related_issue_id` (§9).

## 9. Documents extended

| Change | Detail |
|---|---|
| New parent column | `initiative_id`, added to the `documents_one_parent` check (now 16 parents) |
| New reference columns (not parents) | `related_milestone_id`, `related_action_item_id`, `related_issue_id`. Each must belong to the same initiative as the document's parent (the initiative, or the session's activity) |
| Description | New column `description` (text) |
| Versions | Use the existing `version` and `supersedes_document_id`: "Upload new version" withdraws nothing, links the new row to the old one, and the list shows the latest with its history |
| New document types (`technical` class) | `tech_requirements`, `tech_specification`, `architecture_diagram`, `api_documentation`, `test_report`, `demo_report`, `product_manual`, `technical_drawing`, `final_acceptance`. Existing types reused: `meeting_minutes`, `datasheet`, `photo`, `link`, `other` |

The brief's category list maps one to one onto these types. Access class `technical` means every active user can read the file, but `app.can_read_document()` also requires `can_read_initiative()` for an initiative parent, and for an activity parent whose activity belongs to an initiative (§11).

## 10. Acceptance, handover and loans

### `acceptance_decisions`

| Column | Type | Rule |
|---|---|---|
| id | uuid PK | |
| initiative_id | uuid FK | |
| decision | text | `accepted`, `accepted_with_conditions`, `rejected` |
| conditions | text | Required for `accepted_with_conditions`; each condition also becomes a task |
| reason | text | Required for `rejected` |
| readiness_snapshot | jsonb | The readiness check at decision time: milestones, mandatory scenarios, open critical and high issues |
| evidence_document_id | uuid FK documents | Signed acceptance document, when one exists (D3) |
| decided_by | uuid not null | An Approver |
| decided_at | timestamptz | |
| superseded_at | timestamptz | Set when the initiative is reopened |

These rows are immutable apart from `superseded_at`.

### `handovers`

Columns:
- `id`, `initiative_id`
- `recipient_type`: `project`, `client`, `internal_team`
- `project_id`, `recipient_name`, `department_id`
- `handover_date`, `note`
- `created_by`

Linked documents, assets and licenses are listed through `initiative_links` and documents.

### `loaned_items`

Vendor equipment on loan. It is not a company asset, so it stays out of inventory.

Columns:
- `id`, `initiative_id`, `vendor_id`
- `description`, `serial_number`, `quantity` default 1
- `received_on`, `return_due`, `returned_on`
- `condition_note`

An item is "overdue to return" when `return_due` < today and `returned_on` is null.

## 11. Changes to existing access rules (documented requirement)

The Restricted flag (D2) only works if rows linked to a restricted initiative are hidden everywhere. Three existing policies gain one clause each. Rows with `initiative_id IS NULL`, which means every existing row, behave exactly as today.

| Table | Existing read rule | Added |
|---|---|---|
| `action_items` | Active users; activity visible | `and (initiative_id is null or app.can_read_initiative(initiative_id))` |
| `activities` | Active users; internal or commercial reader | Same clause |
| `documents` (via `app.can_read_document`) | Access class, then parent | `and (d.initiative_id is null or app.can_read_initiative(d.initiative_id))`; for an activity parent, the activity's initiative |

Write rules for initiative-linked tasks and logs are in `02_PERMISSION_MATRIX.md` §3.

## 12. Derived views (`security_invoker`)

### `milestone_overview`

One row per milestone, with:
- `is_overdue`: `planned_end` < today, status not `done` or `skipped`, and the initiative is `active`.
- `slip_days`: `coalesce(actual_end, today) − baseline_end` when positive. It is null for skipped milestones, and null while the initiative is paused, completed without that milestone, or cancelled. A done milestone keeps its final slip. (Found by the Phase 2 formula check: skipped and paused milestones were otherwise reported as late.)
- `blocked_by`: count of dependencies that are not `done` or `skipped`.

### `scenario_latest`

One row per active scenario: the verdict in the most recent **evaluated** session that has a result for it, plus that session's date, or `not_tested`.

### `initiative_progress`

One row per initiative. The formulas are in `02_SYSTEM_DESIGN.md` §4.

| Column | Meaning |
|---|---|
| `milestones_done`, `milestones_planned` | Counts, excluding skipped |
| `milestone_weight_done`, `milestone_weight_planned` | Weighted equivalents |
| `tasks_done`, `tasks_open` | Excluding cancelled |
| `mandatory_passed`, `mandatory_total` | Mandatory acceptance criteria |
| `weighted_pass_rate` | |
| `overdue_milestones`, `overdue_tasks` | |
| `open_critical_high` | Open critical and high issues |
| `next_milestone_id` | Earliest not-done milestone with no open dependency |
| `ready_for_acceptance` | Boolean |

## 13. Proof: management's ten questions as queries

This is the outside check from Phase 1, now against the concrete model. Every answer is a query, with no typed summary.

| Question | Query sketch |
|---|---|
| What is being explored or developed? | `initiatives where status in ('active','paused')` grouped by `technology_category_id`, `development_type` |
| Who owns each? | `initiatives.project_owner_id, rnd_owner_id, technical_pic_id` + `initiative_members` |
| Which vendors? | `initiative_vendors where status='active'` join `vendors`, `vendor_contacts` |
| Current stage? | `initiatives.stage_code` join `dev_stages`; history in `initiative_events where event_type='stage_changed'` |
| Milestones completed? | `milestones where status='done'` (with `actual_end`, `slip_days` from `milestone_overview`) |
| Tasks outstanding? | `action_items where initiative_id=$1 and status not in ('done','cancelled')` |
| Issues and blockers? | `dev_issues where status in ('open','in_progress','blocked','mitigating')` order by severity; plus `action_items where status='blocked'` |
| Results of previous demos and tests? | `scenario_results` join `dev_sessions` (`status='evaluated'`) order by session date |
| Technical requirements fulfilled? | `scenario_latest where is_mandatory` → `mandatory_passed / mandatory_total`, failures listed |
| Ready for acceptance or handover? | `initiative_progress.ready_for_acceptance` + latest `acceptance_decisions where superseded_at is null` + `handovers` |
