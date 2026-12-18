# Technology Development Management: product discovery (Phase 1)

Date: 17 Dec 2026. Method: the *Be Ambitious* skill (`~/.claude/skills/be-ambitious`), applied to the brief in the request of 17 Dec 2026 and to the audit in `01_EXISTING_ARCHITECTURE_AUDIT.md`. Items marked **[Decision needed]** are listed again in §8.

## 1. The goal beyond the goal

The brief asks for a place to *record* development work. What management actually needs from it is to **decide, on evidence, whether a technology goes forward**: keep funding it, buy it from the vendor, send the vendor back to fix it, accept it, or stop. Records are the means. A good module makes those decisions faster and harder to get wrong.

Ambition types used (from the skill):

- **Altitude** (the work serves decisions people hold meetings about):
  1. Record everything in one place.
  2. Show every initiative's evidence against its acceptance criteria, so go/no-go and acceptance are decided from results, not opinion.
  3. Catch slipping initiatives and unkept vendor commitments before the monthly meeting, without anyone compiling a status report.

  This plan aims at rung 2 in the MVP and builds the data rung 3 needs: dated commitments, planned versus actual dates, and slip history.
- **Depth** (do it the way a test and quality professional would): acceptance criteria are defined once per initiative and tested in every session, so results are comparable across retests. The rawest material is the scenario result with its evidence file, not a percentage someone typed.
- **Range** was used lightly. An engineering programme manager supplied the milestone and slip method (planned vs actual, baseline kept). A QA lead supplied the test case model (scenario → expected → actual → verdict → evidence). A procurement auditor supplied the rule that vendor promises are dated, owned and kept on record.
- **Outside judge for this design:** §3 must answer each of management's ten questions with a concrete query against the proposed data. A question that needs a person to type a summary is a failed design point.

## 2. Who uses it and for what

| Person (existing role) | Comes to the module to… | Needs on screen first |
|---|---|---|
| Project lead (`project`) | Start an initiative for a client need; follow progress; chase vendor commitments | Next milestone, overdue items, vendor tasks |
| R&D / Developer (`rnd`, `developer`) | Plan milestones, run POCs, record test results, raise issues, write progress updates | Scenarios not yet passed, open issues, my tasks |
| Procurement (`procurement`) | See which vendors are in evaluation, what may need buying; link RFQs, quotes, PR, PO | Vendor involvement, linked procurement records |
| Management (`approver`) | Portfolio view, risks and delays; decide acceptance and stop/continue | Initiatives needing attention, acceptance requests |
| Admin (`admin`) | Stage list, document types, user roles | Configuration only |

## 3. Management's questions, answered from data (the outside judge)

| Question from the brief | Answered by | Typed summary needed? |
|---|---|---|
| What technologies are being explored or developed? | Initiatives with status Active or Paused, grouped by category and development type | No |
| Who owns each initiative? | Owner fields (project owner, R&D owner, technical PIC) | No |
| Which vendors are involved? | Initiative ↔ vendor links, with role (developer, POC supplier, partner) and PIC | No |
| What is the current development stage? | Current stage on the initiative, changed only through a recorded transition | No |
| What milestones have been completed? | Milestones with status Done and an actual date | No |
| What tasks remain outstanding? | Tasks not Done or Cancelled, by assignee and responsible party | No |
| What issues or blockers exist? | Issues and risks with status Open, In progress or Blocked, by severity | No |
| What were the results of previous demos and tests? | Session results per scenario, latest and history | No |
| Are the technical requirements being fulfilled? | Acceptance criteria (scenarios) with their latest verdict: n of m passed, failures listed | No |
| Is it ready for acceptance or handover? | Readiness check: required milestones done, mandatory scenarios passed, no open Critical/High issues, acceptance decision recorded | No |

All ten pass. The last one depends on the **mandatory scenario** flag and the **acceptance decision** record proposed below. Without them it would fail.

## 4. Challenges to the brief's assumptions

### 4.1 Tasks and logs already exist: reuse, don't duplicate

The PMS already has **action items** (assignee, due date, priority, status, completion notes, shown on Home) and **activities** (meetings with internal and vendor participants, decisions, attachments). Building separate "initiative tasks" and "progress logs" would give people two task lists and two meeting logs.

**Recommendation:** extend the existing tables with an optional link to an initiative (and to a milestone). Add only what is missing:
- For tasks: start date, team, vendor responsibility, dependency, and the statuses Blocked and Under review.
- For logs: the activity types Progress update and Technical decision.

Existing screens keep working. **[Decision needed: D1]**

### 4.2 "Technical requirements" are two different things

Existing *requirements* are **purchase needs** (things to buy). An initiative's technical requirements are **what the technology must do**. These should be modelled as **acceptance criteria**, each tested by scenarios.

**Recommendation:**
- Acceptance criteria and their test scenarios belong to the initiative.
- Purchase requirements are only linked, for anything that must be bought.

### 4.3 Scenarios belong to the initiative, results belong to sessions

The brief puts test scenarios inside each demo session. A team that writes the scenario again for every retest loses comparability: "Is the requirement fulfilled?" can then only be answered by reading every session.

**Recommendation:**
- Define scenarios once per initiative (expected result, mandatory or not, optional weight).
- Each session records a result per scenario it covered: actual result, verdict Pass / Fail / Partial / Not tested, evidence, evaluator.

This gives history across sessions and retests for free, and a "latest verdict" per scenario.

### 4.4 Stage and status are two things

Where the work is (**stage**: Idea … Handover) is not the same as whether it is moving (**status**: Active, Paused, Completed, Cancelled). Mixing them is what makes rigid workflows.

**Recommendation:**
- Status changes need a reason.
- Stage can move forward, skip or go back, each move recorded with a reason.
- **Acceptance** is a decision record (accept, accept with conditions, reject) by Management, not a stage someone ticks.

### 4.5 Progress must not be a typed percentage

**Recommendation:** show three separate figures, each with the numbers behind it:
- **Milestones:** done ÷ planned, optionally weighted, e.g. "4 of 9 milestones · 52 % by weight".
- **Tasks:** done ÷ open + done, excluding cancelled.
- **Acceptance criteria:** mandatory scenarios passed ÷ mandatory scenarios. This is the figure that says whether the technology works.

Do not combine them into a single number, and do not allow a manual overall percentage. The brief allows one only "if justified", and no justification exists yet.

### 4.6 Confidentiality is undecided

Today every active user reads internal activities, action items, projects and technical documents. R&D initiatives may be sensitive (client tenders, vendor roadmaps under NDA). **[Decision needed: D2]**

**Recommendation:**
- Initiatives readable by Project, R&D, Developer, Procurement, Approver and Admin.
- An optional **Restricted** flag limits an initiative to its team members, Approver and Admin.
- Commercial amounts keep their current protection everywhere.

### 4.7 Vendors cannot be assigned login tasks

There is no vendor portal (PRD §2.2). Model vendor commitments as tasks with **vendor responsibility**:
- The **responsible party** is the vendor, with a vendor contact as PIC.
- An **internal follow-up owner** receives the reminders.

This keeps vendor accountability without a portal.

### 4.8 Configurable lifecycle without a workflow engine

**Recommendation:**
- An admin-editable **stage list** seeded with the brief's 10 stages.
- Each initiative uses the stages that apply to it (skips allowed).
- **Milestones** are free per initiative, tagged with a stage and optionally depending on other milestones (finish-to-start only).
- **Milestone templates per development type** help start quickly. Changing a template never changes existing initiatives.

**Not recommended:**
- Gantt charts.
- Dependency types other than finish-to-start.
- Automatic rescheduling.

### 4.9 Scoring

Evaluation criteria with weighted scores are useful when comparing **several vendors** for the same need (a POC bake-off). For a single-vendor POC, pass/fail per scenario is clearer. **[Decision needed: D4]**

**Recommendation:**
- MVP: verdict per scenario plus an optional weight. The session summary shows the weighted pass rate.
- Later, if bake-offs are frequent: side-by-side vendor comparison per scenario (reusing the quotation-comparison layout).

### 4.10 Things missing from the brief

1. **Acceptance decision record:** who accepted, when, with which conditions, linked to evidence (the final acceptance document). Paper may be the authority, as for POs (design principle 5). **[Decision needed: D3]**
2. **Handover:** to whom (a project, a client, operations), what is handed over (documents, assets, credentials via Licenses), and the date.
3. **Baseline dates:**
   - Keep each milestone's first planned date when it is re-planned. Otherwise "delayed" cannot be measured, and vendor slips disappear.
   - Show slip in days.
4. **Outcome when closing:**
   - Adopted (and bought?), not adopted, superseded, or cancelled, with lessons learned.
   - Without this, "completion history" reports cannot say what came of the work.
5. **NDA check:** for a vendor initiative, show whether a signed NDA exists with the vendor (Legal's register), visible to roles that may read NDAs.
6. **Equipment on loan:** POC hardware lent by a vendor is not a company asset. Recording it as an asset would pollute inventory. Track loaned items as a simple list on the initiative (item, serial, vendor, return due); link real assets when they are company-owned.
7. **Video evidence:** uploads are blocked today (no video MIME type, 25 MB limit). Use links for videos in the MVP. **[Decision needed: D5]**

## 5. Edge cases to design for

- An initiative with no vendor; with several vendors in a bake-off; with the vendor changed midway.
- An initiative linked to no project (internal research) or to several projects.
- A milestone re-planned three times (baseline kept, slip shown).
- A dependency on a cancelled milestone (dependency no longer blocks).
- A retest after a failed session: same scenarios, new results, history kept.
- A scenario added late, after earlier sessions: shows as "Not tested" in those sessions, not as failed.
- An initiative paused for months: overdue reminders stop while paused.
- A reopened initiative after handover: reason recorded, acceptance decision kept in history, a new one is needed.
- A user who leaves (deactivated): ownership is visible and flagged for reassignment; their records remain.
- A vendor contact removed: past participation still shows the name.
- Documents withdrawn, never deleted (D-33).
- A linked PO viewed by a Project user: progress without amounts.

## 6. Initiative page: tabs or sections **[Decision needed: D6]**

The brief asks for 7 tabs. The design system has no tabs and uses a long page of ruled sections, with a side column for timeline and documents. Options:

| Option | For | Against |
|---|---|---|
| A. Tabs as asked (URL-addressable, `?tab=`) | Matches the brief; each tab loads only its data; scales to large initiatives | New component and pattern; summary and context hidden behind clicks |
| B. One page of sections (existing pattern) | Consistent with every other detail page | Very long page for a large initiative |
| C. **Summary page + sub-pages** for heavy areas (Tasks, POC & demos, Issues, Logs, Documents), each a section with "View all" | Consistent with the design system; deep links; each list gets filters | Not "tabs" literally |

**Recommendation:** C, presented as a sub-navigation under the header (looks like tabs, works as routes). The Overview keeps the summary, the next milestone, failing scenarios and open Critical/High issues visible together. This is to be decided with Impeccable in Phase 3.

## 7. Recommended MVP scope

**In:**
- Initiatives with links to projects, vendors, requirements, procurement records and assets.
- Stage list and milestones with dependencies and baselines.
- Tasks (via action items) and progress logs (via activities).
- Sessions, scenarios and results.
- An issues and risks register, documents, and status/stage history.
- Overview with filters, Home groups, reminders and six reports.

**Later:**
- Multi-vendor comparison view.
- Milestone templates editor (seeded templates in MVP).
- Weighted criteria scoring beyond a single weight.
- Larger media storage.

**Out:**
- Gantt charts and automatic rescheduling.
- Vendor portal.
- Manual overall percentage.
- Time tracking and costs. Spend stays in PR/PO, read through existing commercial rules.

## 8. Decisions needed before Phase 2

| # | Question | Recommendation |
|---|---|---|
| D1 | Reuse `action_items` and `activities` (additive columns, two extra task statuses) or build separate tables? | Reuse |
| D2 | Who reads initiatives; is a Restricted flag needed? | All six working roles read; optional Restricted flag |
| D3 | Final acceptance: who decides, and is a signed paper document the authority? | Approver decides in the system, with the signed acceptance document attached when the client or vendor requires one |
| D4 | Scoring: per-scenario verdict with optional weight, or full weighted criteria now? | Verdict + optional weight now |
| D5 | Demo videos: links only, or allow video uploads (size limit, storage plan)? | Links only for MVP |
| D6 | Initiative page: tabs, sections, or summary + sub-pages? | Summary + sub-pages |
| D7 | Who may create initiatives: Project and R&D only, or Procurement too? | Project, R&D, Developer |
| D8 | Should R&D and Developer stay two roles here, or act as one "technical team"? | Treat both as technical team |
| D9 | Number prefixes: `TD-` initiatives, `POC-` sessions, `ISS-` issues and risks? | As proposed |
