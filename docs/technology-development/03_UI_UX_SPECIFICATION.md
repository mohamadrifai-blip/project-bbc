# Technology Development Management: UI/UX specification (Phase 3)

Date: 17 Dec 2026. Inputs: the approved Phase 1 and 2 documents, `PRODUCT.md`, and the existing design system "Ledger, refined" (`docs/design/03_DESIGN_SYSTEM.md`, `03_TOKEN_SPECIFICATION.md`). Components are in [03_COMPONENT_SPECIFICATION.md](03_COMPONENT_SPECIFICATION.md). Static previews are in [previews/](previews/index.html).

## 1. Direction

- **No new visual direction.** The module uses the existing tokens, Geist, the ink-blue primary, tone chips with words, rules instead of boxes, mono record codes and tabular figures. No token is added or changed.
- **Mode: Operate.** People come here to find out what changed, what is stuck and what is due, then act. Familiar patterns win over novelty.
- **Initiative page layout: Status report** (chosen 17 Dec 2026 from three options). The summary reads like the weekly report management asks for, written from the records: progress, what changed in the last 7 days, what needs attention, and what is due in the next 14 days. Facts sit in the side column.
- **Signature element: the "Needs attention" list.** Each row names the problem, how long it has lasted and who owns it, with the tone word first. The same list appears on the overview, across initiatives.
- What stays out, as in the rest of the app:
  - KPI tiles, progress rings, gauges, charts without numbers, gradients and shadows on resting surfaces;
  - a single blended progress percentage (Phase 2 §4);
  - a Gantt editor with drag-to-reschedule. Re-planning is a form with a reason (workflow specification §4).

## 2. Navigation

| Where | What |
|---|---|
| Sidebar | New group **Development** between *Work* and *Logistics*: *Overview* (`/development`, icon `Telescope`; `Gauge` is already Management overview, and icons are one per meaning) and *Initiatives* (`/development/initiatives`, icon `FlaskConical`). The group is shown to project, rnd, developer, procurement, approver and admin. Shipping, warehouse and legal do not see it. |
| Count | *Initiatives* shows the viewer's own queue count, which works like the other nav counts: items needing attention on initiatives where they are on the team. |
| Breadcrumb | `← Initiatives` back link on the initiative pages; `← TD-2026-0004` on a session page. |
| Sub-navigation | Under the initiative header: Summary · Timeline · Tasks · Sessions · Criteria · Issues · Logs · Documents. Each is a link to its own route. The current one is underlined in primary and marked `aria-current="page"`. Each label carries a count, and a small warning dot with screen-reader text ("needs attention") when that area has an overdue, failing or blocking item. Under 768 px the bar scrolls sideways inside itself, with the current item kept in view. |
| Settings → Lists | Gains *Development stages* (rename and reorder only; the 10 codes are fixed), *Technology categories* and *Milestone templates*, for Admin. |

"Criteria" stays its own sub-page (Phase 2 left this open). It answers "are the requirements met?", which is the readiness question. Sessions answer "what happened at each demo".

## 3. Page specifications

The page anatomy (header, Next sentence, main column and side column at `xl`) is the existing detail-page anatomy. Only what is new or different is specified here.

### 3.1 Overview `/development` (preview: `overview.html`)

Audience: Approver and team leads, weekly. The page is read-only.

1. **Header:** "Development overview". The description says that every figure links to the list behind it.
2. **Filters** (one `FilterForm` row, applied by URL): Status, Type, Project, Vendor, Category, Team member, From/To. "Clear" appears once any filter is set.
3. **Figures:** one ruled row of eight labelled numbers: Total, Active development, Active POC, Pending demonstrations, Completed, Overdue milestones, Open technical issues, Requiring attention. Each is a link to the filtered list. These are not tiles: a number, a label under it, and a 1 px divider. A figure above zero in "Overdue" or "Requiring attention" uses the warning or danger text tone and keeps its word.
4. **Where initiatives are:** the 10-station stage line, with the count of active initiatives under each station. A station's count links to the list filtered by that stage. Paused initiatives are counted in a line under the track ("2 paused"), not on a station.
5. **Needs attention** (signature): every active initiative with an overdue milestone, a failing mandatory criterion, an open critical issue, a task blocked more than 7 days, or acceptance requested without a decision. One row per problem: tone word, problem, initiative code and name, age, owner. Rows are sorted by severity, then age. Shows 10 rows, then "Show all n".
6. **Due in the next 30 days:** milestones, sessions and tasks with a date, in date order: date, what, initiative, owner, days left. Past-due items are in Needs attention, not here.
7. **Milestone completion:** one row per active initiative: code, name, a bar of done against planned, and the figures "3 of 7".
8. **Recent activity:** the last 15 `initiative_events` across readable initiatives: date, initiative code, the event sentence, who.

The layout is two columns at `xl` (sections 5 and 6 side by side, then 7 and 8) and one column below.

### 3.2 Initiative list `/development/initiatives` (preview: `initiatives.html`)

- **Header:** "Initiatives" with the primary action "New initiative" (project, rnd and developer only).
- **Chips:** *Mine* (team member or owner) · *Needs attention* · *Active* · *POC* · *Paused* · *Completed* · *All*. Each has a live count. The default is *Mine* for team roles and *Active* for others.
- **Search:** code, name, vendor name, project name.
- **Filters:** Type, Stage, Project, Vendor, Category, Owner.
- **Columns:**

| Column | Content |
|---|---|
| Code | `TD-2026-0004` as a `Code` link, sticky |
| Initiative | Name, with type and category on the sub-line. Restricted initiatives show a lock icon with the word "Restricted". |
| Owner | Main owner, with the technical PIC on the sub-line |
| Where it is | The compact 10-dot stage line with the stage name, or "Paused" or "Cancelled" in their tone |
| Progress | "3 / 7 milestones", with "5 / 8 criteria" on the sub-line |
| Next milestone | Name and date. Overdue shows "5 days late" in danger tone. "Waiting on M3" when blocked. |
| Attention | The worst open problem as a tone word plus a short phrase ("Overdue milestone"), or `—` |

- Sorted by attention, then next milestone date. Sortable by code, next milestone and stage.
- Under 640 px each row becomes a block: code and attention, name, then the stage and next milestone.

### 3.3 New initiative `/development/initiatives/new` (preview: not included; it follows the existing create pages)

One page form, one section per step, two columns at `md`:

1. **Basics:** Name (required), Development type (required: Internal development, Vendor-assisted development, Vendor POC, Joint development), Technology category, Priority, Description, Objective, Department.
2. **People:** Main owner (required, defaults to the creator), Project owner, R&D owner, Technical PIC. The help text says that owners can edit the initiative and anyone added later as a member can work on it.
3. **Dates:** Start date, Target completion.
4. **Vendors**, shown only for the vendor types: vendor, role and PIC from the vendor's contacts. Procurement can add more later.
5. **Links:** projects and requirements (multi-select).
6. **Plan:** choose a milestone template. A preview list shows the milestones it will create, with offsets turned into dates from the start date. "No template" is allowed.
7. **Restricted:** a checkbox with its consequence written beside it: "Only the team, management and admin will see this initiative."

Submit: "Create initiative" ("Creating…"). It lands on the new summary with the result message.

### 3.4 Initiative summary `/development/initiatives/[id]` (preview: `initiative.html`)

**Header** (`PageHeader`):
- **Code line:** `TD-2026-0004 · Vendor POC`.
- **H1:** the initiative name.
- **Meta line:** status chip, main owner, vendor names, and dates (`1 Oct 2026 – 28 Feb 2027`). The stage is not repeated here: the stage line below says it, or its short form "Stage 5 of 10 · Development" under `lg`.
- **Actions:**
  - Primary: **Log progress** (team), which opens a dialog.
  - Secondary: **Edit details** (owners), which opens a Sheet.
  - `⋯` menu: Move stage, Pause/Resume, Request acceptance, Complete, Cancel, and Reopen (Approver). Only the actions the viewer may take are listed. Each opens a dialog that asks for the reason the workflow requires.
- **Stage line:** the full 10-station stage line under the header at `lg` and up; below that, "Stage 5 of 10 · Development".
- **Next sentence:** "Next: POC session 2 with Delta Systems · 19 Dec · Adi (technical PIC)". The rule for choosing it, in order:
  1. a pending acceptance decision;
  2. an overdue milestone;
  3. the next planned session;
  4. the next free milestone.

**Sub-navigation** (§2).

**Main column, in this order:**
1. **Progress:** three figures side by side, each a fraction with its word and one secondary line:
   - "3 of 7 milestones", with "38 % by weight" only when weights differ;
   - "9 of 14 tasks", with "2 blocked";
   - "5 of 8 required criteria passed", with "1 failing · 2 not tested".
   Each has a thin bar under it. With no data, the figure reads "No milestones yet" and links to adding one.
2. **Since last week · 10–17 Dec:** `initiative_events` and logs from the last 7 days, newest first: date, sentence and who. Up to 8 rows, then "Show all on Timeline". If empty: "Nothing recorded since 10 Dec." Silence is a signal, so it is shown.
3. **Needs attention:** this initiative's problems (as on the overview), each with an action link (Open milestone, Open issue, Evaluate session). If empty: "Nothing overdue, failing or blocked."
4. **Due in the next 14 days:** milestones, tasks and sessions with dates.
5. **Readiness for acceptance:** shown from stage *evaluation* onward, or when acceptance is requested. A checklist of four items, each with a mark and a word ("Met" or "Not met"), and links to the failing items. An acceptance decision appears here as a `DecisionStamp` (ACCEPTED or REJECTED, with date) and the decider's note.

**Side column** (`xl`; stacked below the main column under `xl`):
- **Facts:** type, category, priority, department, dates (planned and actual), objective.
- **Team:** owners with their role labels, then members. Owners can manage members.
- **Vendors:** name, role, PIC and status. Procurement can add a vendor.
- **Linked records:** projects, requirements, RFQs, quotations, PRs, POs and assets, as code links. A PO shows its delivery status without amounts to roles that cannot read commercial data.
- **Restricted note**, when set: "Restricted: visible to the team, management and admin."

**States:**

| State | What changes |
|---|---|
| Paused | Status chip "Paused" (warning). A line under Next: "Paused since 2 Dec · reason". Overdue labels become "Paused". |
| Completed | Chip "Completed" (success), the outcome and completion date in the meta line, the decision stamp and handover summary first in the main column. Actions are limited to Log progress and Reopen (Approver). |
| Cancelled | Chip "Cancelled" (neutral), the reason under the header, and the stage line replaced by "Cancelled at Development". |
| Acceptance requested | The Next sentence reads "Awaiting acceptance decision · Management". For Approver, the primary action becomes **Record decision**. |
| No milestones | The Progress figure links to Timeline with "Add the first milestone"; Due in the next 14 days says so. |

### 3.5 Timeline `/…/[id]/timeline` (preview: `timeline.html`)

- **Plan table**, one row per milestone in plan order:
  - columns: code, name, owner, stage tag, planned start and end, actual end, slip, status;
  - a plan strip spans the dates of the initiative. Each milestone is a bar from planned start to planned end. A thin tick marks the baseline end when it differs, and a dot marks the actual end.
  - Today is a vertical 1 px line in primary.
  - The strip is decorative, with the dates written in the columns, and is hidden under 1024 px.
- **Dependencies** show as "After M3" in the name sub-line. A milestone that cannot finish shows "Waiting on M3".
- **Row actions** (`⋯`): Start, Mark done (asks for evidence when required), Skip (asks for a reason), Re-plan (new dates and a reason). Rows are not clickable; the name opens a Sheet with the milestone's detail and history.
- **Add milestone**, a secondary button, opens a Sheet.
- **Below the table, History:** all `initiative_events` and logs, newest first, grouped by month. Filters: All, Stage and status, Milestones, Sessions, Issues, Decisions.

### 3.6 Tasks `/…/[id]/tasks`

- Reuses the action-item table with extra columns: Milestone, Responsible (Internal, Vendor or Joint, with the vendor contact), Start, Due, Status.
- Status chips include *Blocked* (danger) and *Under review* (info).
- Grouped by milestone, with a group header showing "4 of 6 done". Tasks without a milestone come last.
- Chips: *Mine*, *Open*, *Blocked*, *Overdue*, *Done*, *All*.
- **Add task** opens a Sheet. Status changes run from the row's status menu. Blocked asks for a note, which shows as the sub-line.

### 3.7 Sessions `/…/[id]/sessions` and the session page (preview: `session.html`)

- **List:** code (POC-2026-0002), title, type (Demo, POC, Technical review, Retest), date, vendor, status, and the result summary "5 pass · 1 partial · 1 fail · 1 not tested". Primary: **Plan session**.
- **Session page** (`/…/sessions/[sid]`): header with code, title, status chip, date and place, and vendor. Primary action, by status:

  | Status | Primary action |
  |---|---|
  | Planned | **Mark held** |
  | Held | **Mark evaluated** |
  | Evaluated | None; results can be amended one at a time with a reason |

- **Main column, Evaluation table:** one row per active criterion.
  - Columns: criterion code and name, mandatory word, previous verdict (from the last evaluated session), this session's verdict, note and evidence.
  - The verdict is a **segmented radio group** of Pass, Partial, Fail and Not tested. Each option has its word and the tone of the selected option. Keyboard: arrow keys move inside the group, Tab moves to the next row.
  - The note is required for Fail and Partial. Evidence is an optional document from this session.
  - Results save per row, with a status message per row ("Saved").
  - **Mark evaluated** is disabled until every mandatory criterion has a verdict. The reason sits beside the button: "2 required criteria have no verdict".
- **Below the table, in three columns:** participants (internal, vendor contacts, external names), minutes and evidence, and scope. The evaluation table takes the full width because it is the page's job; a side column would squeeze the criterion names.

### 3.8 Criteria `/…/[id]/criteria`

- Table: code (`C1`…), criterion, mandatory word, weight (shown only when weights are in use), latest verdict chip, and a verdict trail.
- The verdict trail shows the last 5 sessions as small letter marks (P, ~, F, –), oldest to newest. Each mark carries its tone and a title naming the session and date. The letters keep the meaning without colour.
- Retired criteria sit below a "Retired" sub-heading, in muted text.
- **Add criterion** opens a Sheet. Editing a criterion that already has results asks whether to retire it and add a new one instead (workflow specification §7).

### 3.9 Issues and risks `/…/[id]/issues`

- Chips: *Open issues* · *Open risks* · *Closed* · *All*.
- Columns: code (ISS-2026-0007), title, kind, category, severity (or likelihood × impact for risks, written as words), status, owner, age, linked milestone or session.
- Severity critical and high use the danger and warning tones with their word.
- **Raise issue** is the primary action and opens a Sheet. Status changes run from the row menu and ask for a resolution note when closing.

### 3.10 Logs `/…/[id]/logs`

- A reverse-chronological feed of the activities linked to the initiative: type label, date, title, author, summary (first 3 lines with "More"), and attachments.
- Filter by type.
- A technical decision shows "Locked" with the time after its 24-hour edit window.
- **Log progress** (the same dialog as on the summary) is the primary action: type, date, summary, an optional milestone or task, and attachments.

### 3.11 Documents `/…/[id]/documents`

- Reuses `DocumentsPanel` with the initiative parent, grouped by document type.
- Each row shows version ("v3"), the related milestone or session, uploader and date. Older versions fold under the newest ("2 earlier versions").
- Upload offers the new technical document types. Links are for video (D5).

### 3.12 Existing pages (read-only additions)

- **Project detail:** a section "Development · n" listing linked initiatives (code, name, stage, attention).
- **Vendor detail:** "Development · n": initiatives, upcoming sessions and open vendor tasks.
- **Requirement detail:** "Linked initiatives".
- **Asset detail:** "Used in".
- **Home ("Needs you"):** for team roles, a group "Development" with their overdue milestones, sessions to evaluate and blocked tasks. For Approver, "Acceptance decisions waiting".

## 4. Actions: where each one lives

| Action | Opens | Who |
|---|---|---|
| Log progress | Dialog | Team; Procurement on its vendors (vendor discussion only) |
| Edit details, owners, restricted | Sheet | Owners |
| Move stage | Dialog (from stage, to stage, reason when backward or skipping) | Owners |
| Pause, resume, complete, cancel, reopen | Dialog with reason | Owners; Approver for cancel and reopen |
| Add or re-plan milestone | Sheet | Team; re-plan by milestone owner or owners |
| Mark milestone done or skipped | Dialog (evidence or reason) | Milestone owner or owners |
| Add task, change status | Sheet, row menu | Team; assignee or owners |
| Plan session, mark held or evaluated | Sheet, header button | Team |
| Record verdict | Inline in the evaluation table | Team |
| Add criterion | Sheet | Team |
| Raise issue, update | Sheet, row menu | Team; Procurement for vendor issues |
| Request acceptance | Dialog with readiness checklist | Owners |
| Record decision | Dialog (Accept, Accept with conditions, Reject; note; optional signed document) | Approver |
| Record handover, loaned items | Sheet | Owners, team |

A viewer who cannot take an action does not see its button. Where the reason is useful, the empty state says who can act: "Only the initiative team can add milestones."

## 5. States and feedback

As in design system §8:
- **Results:** `ActionForm` inline result messages.
- **Destructive actions:** AlertDialog confirmations naming the record.
- **Loading:** `loading.tsx` skeletons per route, at real row heights.
- **Not allowed:** a restricted or unreadable initiative shows the standard not-found page.
- **Empty sections:** one sentence and the action, never an empty box.

## 6. Responsive

| Width | Behaviour |
|---|---|
| ≥ 1280 | Two-column body with the side column |
| 1024–1279 | One column; side sections follow the main ones; stage line full; plan strip shown |
| 768–1023 | Stage line becomes "Stage 5 of 10 · Development"; plan strip hidden; sub-navigation scrolls |
| < 640 | Tables become stacked blocks; the verdict group wraps to two rows of two; dialogs become full-height sheets |

## 7. Accessibility

- One h1, with an h2 per section.
- The sub-navigation is a `nav` with `aria-label="Initiative sections"` and `aria-current="page"`.
- The stage line is one `role="img"` with a full sentence ("Stage 5 of 10: Development. Next: POC session 2, 19 Dec.").
- Every tone has a word. Warning dots have screen-reader text. Verdict trail marks have letters and titles.
- The verdict group is a `radiogroup` with a label naming the criterion. Per-row save results announce through `role="status"`.
- The plan strip is `aria-hidden`; its information is in the date columns.
- Focus ring, target size and contrast follow the token spec. No new colour pairs are introduced.

## 8. Words

| Use | Not |
|---|---|
| Initiative | Project (that word is taken), R&D item |
| Session (demo, POC, technical review, retest) | Meeting (that is an activity type) |
| Criterion / criteria | Test case, KPI |
| Verdict: Pass, Partial, Fail, Not tested | OK/NG, ✓/✗ alone |
| Issue, Risk | Bug, ticket |
| Log progress | Add update, Post |
| Needs attention | Alerts, Red flags |
| Readiness for acceptance | Score |

Dates follow `17 Dec 2026`. Ages read "5 days", "3 weeks". Codes always use their prefix (TD-, POC-, ISS-, M1, C1).

## 9. Previews

Static HTML previews in `docs/technology-development/previews/` use the live token values and synthetic, clearly labelled data. They show the overview, the list, the summary, the timeline and a session evaluation, at 1440 px and 390 px. They are design references, not code to copy: Phase 4 builds the screens from the existing components.
