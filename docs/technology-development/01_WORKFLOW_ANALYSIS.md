# Technology Development Management: workflow analysis (Phase 1)

Date: 17 Dec 2026. Builds on `01_PRODUCT_DISCOVERY.md`. These are proposed workflows for validation, not a specification; Phase 2 turns the approved ones into `02_WORKFLOW_SPECIFICATION.md`.

## 1. Two dimensions: stage and status

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Active : create
  Active --> Paused : pause (reason)
  Paused --> Active : resume (reason)
  Active --> Completed : close after acceptance or with outcome (reason)
  Active --> Cancelled : cancel (reason)
  Paused --> Cancelled : cancel (reason)
  Completed --> Active : reopen (reason)
  Cancelled --> Active : reopen (reason)
```

- **Status** says whether the work is moving. Every change needs a reason and is kept in a history visible to the team (not only in the admin audit log).
- **Stage** says where the work is. It moves along an admin-managed list (default 10 stages below). Forward, skip and back moves are all allowed, each with a note.
- While **Paused**, overdue reminders stop and "days late" is not counted as the team's delay.
- **Completed** needs an **outcome** (Adopted, Adopted with conditions, Not adopted, Superseded) and, when the initiative passed through Acceptance, a recorded acceptance decision.

Default stages (from the brief): Idea / Exploration → Requirement definition → Technical assessment → Development planning → Development / POC → Testing & validation → Improvement / retest → Final evaluation → Acceptance → Handover / closure.

## 2. Flows by development type

The type sets defaults (suggested milestones, whether a vendor is required); it never blocks a stage.

| Type | Vendor | Typical path | Typical milestones |
|---|---|---|---|
| Internal development | None required | All stages; Development / POC is internal build | Requirements signed off, design reviewed, build complete, test pass, acceptance, handover |
| Vendor-assisted development | Required (developer) | Requirement definition → Planning → Vendor builds → Testing (internal) → Retest loop → Acceptance | Vendor plan agreed, vendor delivery 1…n, test pass, acceptance |
| Vendor POC / evaluation | Required (one or several suppliers) | Idea → Requirement definition (scenarios) → Demo / POC sessions → Final evaluation → decision; often no Handover | Scenarios agreed, demo held, POC complete, evaluation decision |
| Joint development | Required (partner) | As vendor-assisted, with tasks owned on both sides | Joint plan, internal delivery, partner delivery, integration test, acceptance |

```mermaid
flowchart LR
  A[Idea / exploration] --> B[Requirement definition\nacceptance criteria + scenarios]
  B --> C[Technical assessment]
  C --> D[Development planning\nmilestones, owners, dates]
  D --> E[Development / POC]
  E --> F[Testing & validation\nsession results per scenario]
  F -->|mandatory scenarios failed| G[Improvement / retest]
  G --> F
  F -->|all mandatory passed| H[Final evaluation]
  H --> I{Acceptance decision\nManagement}
  I -->|accepted| J[Handover / closure]
  I -->|accepted with conditions| G
  I -->|rejected| K[Close: not adopted]
  B -.->|POC type may skip| E
```

## 3. Milestones

- A milestone has: title, stage tag, owner, planned start/end, **baseline end** (first planned end, kept on re-plan), actual end, weight (default 1), status (Not started, In progress, Done, Skipped), depends-on (other milestones, finish-to-start).
- **Done** requires an actual date and, for milestones marked "evidence required", a linked document or session.
- A milestone cannot be marked Done while a dependency is not Done or Skipped (a cancelled or skipped dependency no longer blocks).
- **Overdue:** planned end passed, not Done or Skipped, initiative Active.
- **Re-plan:** change planned dates with a reason; slip = actual (or today) minus baseline, in days.
- Parallel work: milestones without dependencies run in parallel; nothing forces sequence.

## 4. Tasks (existing action items, extended)

```mermaid
stateDiagram-v2
  direction LR
  [*] --> NotStarted
  NotStarted --> InProgress
  InProgress --> Blocked : reason
  Blocked --> InProgress
  InProgress --> UnderReview
  UnderReview --> InProgress : changes needed
  UnderReview --> Completed : completion notes
  InProgress --> Completed : completion notes
  NotStarted --> Cancelled : reason
  InProgress --> Cancelled : reason
```

- Mapping to the existing statuses: Not started = `open`, In progress = `in_progress`, Completed = `done`, Cancelled = `cancelled`; Blocked and Under review are new. Screens that do not know the new statuses treat them as open.
- **Assignee** is always an internal user (gets reminders). **Responsible party** is Internal or Vendor; when Vendor, a vendor contact is the PIC and the assignee is the internal follow-up owner.
- A task may link to a milestone; completing all tasks of a milestone does **not** complete the milestone (brief §6).
- Dependencies: a task cannot start while a predecessor is open (warning, not a hard block, to be confirmed in Phase 2).

## 5. Demo and POC sessions

```mermaid
sequenceDiagram
  participant RD as R&D / Project
  participant V as Vendor
  participant M as Management
  RD->>RD: Define acceptance criteria and scenarios (once per initiative)
  RD->>V: Schedule session (type, date, link, objectives, participants)
  V->>RD: Demonstrates / delivers POC build
  RD->>RD: Record per scenario: actual, verdict, evidence, evaluator
  RD->>RD: Session summary (features shown, versions, environment)
  alt mandatory scenarios failing
    RD->>V: Raise issues / vendor tasks, schedule retest
  else all mandatory passed
    RD->>M: Request acceptance decision
  end
```

- Session types: Product demo, POC session, Technical test, Retest, Acceptance test.
- Statuses: Planned → Held → Evaluated (results locked; corrections only through a new recorded amendment) or Cancelled.
- A session covers a chosen subset of scenarios; uncovered ones are "Not tested" for that session.
- **Latest verdict** of a scenario = verdict in the most recent Evaluated session that covered it.
- A Fail result offers "Raise issue" pre-filled with the scenario and session.

## 6. Issues and risks

| | Issue | Risk |
|---|---|---|
| Meaning | Something that has happened and blocks or degrades the work | Something that may happen |
| Fields beyond common | Root cause, resolution | Likelihood, mitigation, trigger |
| Lifecycle | Open → In progress → (Blocked) → Resolved → Closed | Open → Mitigating → Closed (or Occurred → becomes an issue) |

- Common: number, initiative, related milestone/task/session/scenario, severity (Critical, High, Medium, Low), impact, responsible party (internal or vendor), target and actual dates, evidence.
- Resolved needs a resolution note; Closed is confirmation by the reporter or owner.
- Open Critical or High issues appear on the initiative summary and block the readiness check for acceptance (they do not block recording a decision; Management may accept with conditions).

## 7. Progress logs (existing activities, extended)

- Entry types: Meeting, Vendor discussion, Progress update, Technical decision, plus the existing call, email, site visit, note.
- Each entry: date, author, participants (users, vendor contacts, external names), description, decisions, next steps (as action items), related milestone/task, attachments.
- **Not silently overwritten:** edits remain possible for the author, every edit is audited and the entry shows "Edited <date>"; Technical decision entries lock after 24 h (corrections as a new entry). To confirm in Phase 2.
- The **Timeline** view merges, by date: log entries, stage/status changes, milestone completions and re-plans, session results, issues raised/resolved, acceptance decisions.

## 8. Acceptance and handover

1. Readiness check (shown, not enforced): required milestones done, mandatory scenarios latest verdict Pass, no open Critical/High issues.
2. Owner requests acceptance (notifies Approvers).
3. Approver records **Accepted**, **Accepted with conditions** (conditions become tasks) or **Rejected** (reason), optionally attaching the signed acceptance document. This mirrors the existing PR decision pattern.
4. Handover: recipient (project, client contact, internal team), date, handover note, linked documents/assets/licenses. Then close with outcome Adopted.
5. Reopen after closure: reason; the previous decision stays in history; a new decision is needed to close again.

## 9. Notifications (daily job and on events)

| Event | Who |
|---|---|
| Task assigned / overdue | Assignee (overdue: daily, once per due date) |
| Milestone overdue | Milestone owner and initiative owners |
| Session scheduled tomorrow | Internal participants |
| Session held but not evaluated after 3 days | Evaluators |
| Critical issue raised | Initiative owners, Approvers |
| Acceptance requested / decided | Approvers / initiative owners |
| Paused initiatives | No overdue reminders |

## 10. Open workflow questions

1. May a milestone be Done while its tasks are still open? (Recommendation: yes, with a warning.)
2. Should task dependencies block or only warn? (Recommendation: warn.)
3. Who may change the stage: any team member or only owners? (Recommendation: owners and technical PIC.)
4. Lock window for technical decisions (24 h proposed).
5. Does every initiative need Acceptance, or only Vendor-assisted and Joint types? (Recommendation: required when the outcome is Adopted.)
