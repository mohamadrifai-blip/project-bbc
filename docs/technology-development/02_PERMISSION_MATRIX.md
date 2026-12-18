# Technology Development Management: permission matrix (Phase 2)

Date: 17 Dec 2026. The module uses the existing roles (no new roles, no new authentication), plus one **record-level** relationship: the initiative's **team** (three owners and members). The database enforces every rule (RLS and workflow functions); `src/lib/auth/permissions.ts` mirrors them for navigation and buttons only.

## 1. Role mapping (brief §9)

| Brief | Existing role | In this module |
|---|---|---|
| Project team | `project` | Creates initiatives, owns as project owner, plans, tracks vendor commitments |
| R&D team | `rnd`, `developer` (D8: one technical team) | Creates initiatives, owns as R&D owner or PIC, runs sessions, records results and issues |
| Procurement | `procurement` | Reads initiatives, adds vendors and procurement links, logs vendor discussions, raises vendor issues |
| Manager | `approver` | Reads everything incl. restricted, decides acceptance, may cancel or reopen |
| Administrator | `admin` | Reads everything incl. restricted; maintains stages, categories, document types; no project work unless also given a working role |
| — | `shipping`, `warehouse`, `legal` | No access to the module (sees only an asset's "used in" line if they can read the asset) |

Write rights within an initiative come from the **team**, not from the role alone: an R&D user who is not on an initiative's team reads it (if not restricted) but does not change it.

## 2. Read rule: `app.can_read_initiative(id)`

```
active user and (
     has_any_role(admin, approver)
  or is_initiative_team(id)
  or (not is_restricted and has_any_role(project, rnd, developer, procurement))
)
```

It applies to the initiative and to every row hanging off it:
- members, vendors, links, events, milestones and dependencies;
- sessions, scenarios and results;
- issues, acceptance decisions, handovers and loans;
- the three existing tables (`action_items`, `activities`, `documents`), through the clause in `02_DATA_MODEL.md` §11.

Linked records keep their own rules. A Project user who can read an initiative still cannot see a linked quotation's prices, a PR, or PO amounts. An NDA appears only to the roles that can already read NDAs.

## 3. Matrix

Legend:
- **R**: read
- **C**: create
- **U**: update
- **T**: team members of that initiative
- **O**: owners of that initiative
- **own**: rows the user created or is assigned to
- **—**: no access

"Readers" are the roles in §2.

| # | Object / action | project | rnd, developer | procurement | approver | admin | others |
|---|---|---|---|---|---|---|---|
| 1 | Initiatives: read | R | R | R | R (+restricted) | R (+restricted) | — |
| 2 | Initiatives: create | C | C | — | — | — | — |
| 3 | Initiatives: edit general fields, owners, restricted flag | O | O | — | — | — | — |
| 4 | Members: add / remove | O | O | — | — | — | — |
| 5 | Status: pause, resume, complete | O | O | — | — | — | — |
| 6 | Status: cancel, reopen | O | O | — | C | — | — |
| 7 | Stage: move | O | O | — | — | — | — |
| 8 | Vendors on initiative: add / withdraw | T | T | C/U | — | — | — |
| 9 | Links to projects, requirements, assets | T | T | — | — | — | — |
| 10 | Links to RFQ, quotation, PR, PO | — | — | C (D-12: procurement records) | — | — | — |
| 11 | Milestones: create, edit, dependencies | T | T | — | — | — | — |
| 12 | Milestones: re-plan, status | Milestone owner, O | Milestone owner, O | — | — | — | — |
| 13 | Tasks (action items on an initiative): create | T | T | — | — | — | — |
| 14 | Tasks: update status | own, O | own, O | — | — | — | — |
| 15 | Progress logs: create | T | T | C (`vendor_discussion`, own vendors) | — | — | — |
| 16 | Progress logs: edit | own (24 h lock for decisions) | own | own | — | — | — |
| 17 | Sessions: create, edit, evaluate | T | T | — | — | — | — |
| 18 | Scenarios (acceptance criteria): create, edit, retire | T | T | — | — | — | — |
| 19 | Results: record, amend | T | T | — | — | — | — |
| 20 | Issues and risks: create, update | T | T | C (category vendor, own vendors) | — | — | — |
| 21 | Acceptance: request | O | O | — | — | — | — |
| 22 | Acceptance: decide | — | — | — | C | — | — |
| 23 | Handover, loaned items | O / T | O / T | — | — | — | — |
| 24 | Documents on initiative: upload, link, new version | T | T | T only if member | — | — | — |
| 25 | Documents: withdraw | Uploader, O | Uploader, O | Uploader | — | — | — |
| 26 | Initiative history (`initiative_events`) | R | R | R | R | R | — |
| 27 | Field-level audit log | — | — | — | R | R | — |
| 28 | Stages, technology categories, document types (Settings → Lists) | — | — | — | — | C/U | — |
| 29 | Overview dashboard, reports | R | R | R | R | R | — |

Notes:

- **Procurement "own vendors"** means vendors that are active on that initiative. Procurement cannot change technical results, milestones or the lifecycle.
- **Approver** stays read-only on operations (existing D-28 and PRD stance). Approvers record decisions and may cancel or reopen, which management does.
- **Admin** reads for audit and support. Admin writes only configuration, unless the person also holds a working role.
- **Restricted initiatives** are visible to their team, Approver and Admin only. Procurement on a restricted initiative must be added as a member to work on it.
- **Team membership** is managed by owners. Owners always count as team even if they are not listed in `initiative_members`.
- **Deactivated users** lose all access through `is_active_user()`. Their records remain, and ownership shows "(inactive)" with a prompt to reassign.

## 4. Documents

| Type | Class | Read | Upload |
|---|---|---|---|
| Technical types (requirements, specification, architecture, API, test report, demo report, manual, drawing, final acceptance) | `technical` | Initiative readers (class rule + initiative rule) | Team members with a role allowed for `technical` (project users get `technical` upload on initiatives they are team of: see below) |
| Meeting minutes, photo, other, link | `general` | Initiative readers | Team |

The existing upload rule for `technical` is Procurement, R&D and Developer only. Project-team owners must also upload requirement and acceptance documents. The design therefore extends `app.can_attach_to('initiative', id)` to require the team. For an initiative parent only, `create_document_upload` checks the team instead of the class upload roles. Uploads elsewhere are unchanged.

## 5. Changes to existing authorization (documented requirement)

| Object | Change | Why | Effect on existing rows |
|---|---|---|---|
| `action_items` read and update | Read: + initiative clause. Update of an initiative task: + owners of the initiative | Restricted flag; owners manage team tasks | None for rows without `initiative_id` |
| `activities` read and insert | Read: + initiative clause. Insert with `initiative_id`: team, or Procurement with type `vendor_discussion` on an initiative with its vendors | Restricted flag; team-only logging | None for rows without `initiative_id` |
| `app.can_read_document` | + initiative clause (direct parent, or the parent activity's initiative) | Restricted flag | None for documents outside initiatives |
| `app.can_attach_to`, `create_document_upload`, `create_document_link` | New parent `initiative`; team rule for that parent | Project owners upload technical documents on their initiatives | None |
| `action_items.status` check | + `blocked`, `under_review` | Brief's task statuses | Existing values unchanged |
| `activities.activity_type` check | + `progress_update`, `vendor_discussion`, `technical_decision`, `demo_session` | Brief's log types | Existing values unchanged |

`supabase/tests/090_security.test.sql` must stay green. It checks that every table has RLS, views are invoker, definer functions pin `search_path`, there are no anonymous grants, and there are no delete grants on kept records. New pgTAP tests must cover every row of §3 for at least one allowed and one refused role, and every change in §5.
