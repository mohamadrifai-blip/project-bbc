# Technology Development Management: component specification (Phase 3)

Date: 17 Dec 2026. This document lists the components the module reuses, the one existing component it generalises, and the new components it adds. Screens are in [03_UI_UX_SPECIFICATION.md](03_UI_UX_SPECIFICATION.md). No new dependency, no new token, and no shadcn component that the app does not already have.

## 1. Reused as they are

| Component | Used for |
|---|---|
| `PageHeader`, `BackLink`, `Code` | Every page header and code link |
| `Section`, `Facts` | Every titled block; side-column facts |
| `Status` + new StatusMaps (§4) | Status, severity, verdict and type chips |
| `NextSentence` | The "Next:" line on the summary and session page |
| `ListToolbar`, `statusChips`, `Pagination`, `FilterForm`, `EmptyListRow` | Initiative list, overview filters, issues and tasks |
| `ActionForm`, `SubmitButton`, `ConfirmAction`, `ConfirmForm` | Every write, with inline results and confirmations |
| `Field`, `SelectField`, `NativeSelect`, `TextAreaField`, `Checkbox` | Forms in Sheets, dialogs and the create page |
| `Sheet`, `Dialog`, `AlertDialog`, `DropdownMenu`, `Tooltip` | Edit forms, actions, row menus |
| `ActionItemsTable`, `ActionItemFields` | Tasks, extended with the new columns (§3) |
| `DocumentsPanel`, `DocumentLink` | Documents sub-page and session evidence |
| `DecisionStamp` | The acceptance decision, extended with `accepted` (§3) |
| `EmptyState`, `ListSkeleton`, `DetailSkeleton`, `FormSkeleton` | Empty and loading states |
| `AuditHistory` | Field-level history, still Admin and Approver only |

## 2. Generalised: `StageLine`

Today `StageLine` and `src/lib/stage.ts` are fixed to the 8 purchase stations. A second copy for 10 development stations would duplicate the drawing, the accessible sentence and the states, so the component takes its stations as a prop instead:

```ts
StageLine({
  stage,            // { index, state: "active" | "failed" | "complete" | "off" }
  next,             // optional NextStep for the aria sentence
  variant,          // "compact" | "full"
  stations = STAGES // string[]; development passes DEV_STAGES from the dev_stages list
})
```

- The grid uses `grid-template-columns: repeat(n, minmax(0, 1fr))` instead of `grid-cols-8`.
- The compact variant draws n dots. With 10 dots at 7 px and 5 px gaps it is 120 px wide, which fits the list column.
- The development line has no *failed* state. A cancelled initiative uses `off` ("Cancelled at Development"). A paused one stays `active`, and the status chip says Paused.
- Purchase screens pass nothing and render exactly as today. A unit test covers both station sets.

## 3. Extended

| Component | Change |
|---|---|
| `ActionItemsTable` | Optional columns *Milestone*, *Responsible*, *Start*; status chips for `blocked` and `under_review`; the blocked note as sub-line; optional grouping by milestone with a "4 of 6 done" group header |
| `ActionItemFields` | Optional milestone, responsible party (Internal, Vendor, Joint), vendor contact and start date, shown only when an initiative is set |
| `DecisionStamp` | `decision: "approved" \| "rejected" \| "accepted" \| "accepted_with_conditions"`. The words are SIGNED, REJECTED, ACCEPTED and ACCEPTED*; the asterisk links to the conditions note |
| `DocumentsPanel` | Group by document type; version label and earlier versions folded; related milestone or session in the meta line |

## 4. Status maps (in `src/lib/status.ts`)

Tones follow the existing meanings: info = in progress, success = done, warning = needs care, danger = failing or blocked, neutral = not started or closed.

| Map | Values → tone |
|---|---|
| `INITIATIVE_STATUS` | active → info, paused → warning, completed → success, cancelled → neutral |
| `DEV_TYPES` | internal, vendor_assisted, vendor_poc, joint → neutral (word only) |
| `MILESTONE_STATUS` | not_started → neutral, in_progress → info, done → success, skipped → neutral ("Skipped") |
| `SESSION_STATUS` | planned → neutral, held → warning ("To evaluate"), evaluated → success, cancelled → neutral |
| `VERDICT` | pass → success, partial → warning, fail → danger, not_tested → neutral |
| `ISSUE_STATUS` / `RISK_STATUS` | open → info, in_progress → info, monitoring → info, resolved and closed → success, accepted → neutral |
| `SEVERITY` | critical → danger, high → warning, medium → neutral, low → neutral |
| `TASK_STATUS` additions | blocked → danger, under_review → info |
| `ATTENTION` | overdue → danger, failing → danger, blocked → danger, critical → danger, waiting_decision → warning, due_soon → warning |

## 5. New components

All live in `src/components/development/` unless they are generic. Each is a server component unless it says otherwise.

### 5.1 `SectionNav` (generic, `src/components/section-nav.tsx`)

The sub-navigation bar under a record header.

| Prop | Type |
|---|---|
| `label` | string, used as the `aria-label` of the `nav` |
| `items` | `{ href, label, count?, attention?: boolean }[]` |
| `current` | href of the current item |

- Look: text links, `text-sm`, 40 px tall, a 1 px bottom rule across the content width. The current item is `font-medium text-foreground` with a 2 px primary underline. Others are `text-muted-foreground`, and turn foreground on hover.
- The count sits after the label in `tabular muted`. The attention dot is 6 px in `tone-danger-fg`, with `sr-only` text "needs attention".
- Under 768 px it scrolls horizontally (`overflow-x-auto`, no visible scrollbar), and the current item scrolls into view on load.
- It is plain links, so no client JavaScript except the scroll-into-view.
- Generic on purpose: another record type with sub-pages can use it later, but nothing else changes now.

### 5.2 `ProgressFigures`

The three figures on the summary and the list sub-lines.

| Prop | Type |
|---|---|
| `milestones` | `{ done, planned, weightPct? }` |
| `tasks` | `{ done, total, blocked }` |
| `criteria` | `{ passed, mandatory, failing, notTested }` |
| `href` | base path for the links |

- Three columns at `md` and up, stacked below. Each column has:
  - the fraction in `text-lg font-semibold tabular` ("3 of 7");
  - its noun ("milestones");
  - a 4 px meter (`bg-muted` track, `bg-stage-done` fill, `rounded-full`);
  - one muted secondary line.
- A blocked or failing count in the secondary line uses the danger text tone with its word.
- An empty set renders the "No milestones yet" sentence and a link, not a zero meter.
- The meter is `aria-hidden`, because the fraction is the information.
- It reuses the `ProgressFraction` meter style from the design system (§7) rather than a new bar.

### 5.3 `AttentionList` (the signature element)

| Prop | Type |
|---|---|
| `items` | `{ kind: keyof ATTENTION, problem: string, href: string, initiative?: { code, name, href }, since: Date, owner?: string, action?: string }[]` |
| `limit` | number, default 10 |
| `emptyText` | string |

- **Row:** a `ul` of 44 px rows, each made of:
  - the tone word in a chip ("Overdue", "Failing", "Blocked", "Critical", "Decision");
  - the problem sentence in `font-medium` ("M4 Integration test, 5 days late");
  - on the overview, the initiative code and name;
  - the age ("5 days");
  - the owner;
  - an optional action link at the right ("Open milestone").
- **Order:** severity, then age.
- **Overflow:** past `limit`, it ends with "Show all n" linking to the filtered list.
- **Empty:** one sentence in muted text.

### 5.4 `EventFeed`

Used for "Since last week", Timeline history and the overview's recent activity.

| Prop | Type |
|---|---|
| `events` | `{ at: Date, sentence: ReactNode, actor?: string, initiative?: { code, href } }[]` |
| `groupBy` | `"none" \| "month"` |
| `emptyText` | string |

- **Layout:** each row is a date column (`text-xs tabular muted`, 64 px wide, `16 Dec`), then the sentence, then the actor in muted.
- **Content:** sentences come from `initiative_events` and are written in the past tense: "Session POC-2026-0002 evaluated: 5 pass, 1 fail".
- **No markers:** there are no timeline dots or connecting lines. Dates in a column do that job.

### 5.5 `PlanStrip` (CSS only, no client code)

The decorative strip in the timeline's plan table.

| Prop | Type |
|---|---|
| `range` | `{ start: Date, end: Date }` of the initiative |
| `planned` | `{ start, end }` |
| `baselineEnd?` | Date |
| `actualEnd?` | Date |
| `today` | Date |
| `state` | milestone status plus overdue |

- **Track:** a 1 px track. The planned bar is 6 px tall, positioned with percentage `left` and `width`.
- **Bar colour:**
  - `stage-done` when done;
  - `primary` at 40 % when in progress;
  - `stage-todo` outline when not started;
  - `tone-danger-fg` when overdue.
- **Marks:** the baseline end is a 1 × 10 px tick in `muted-foreground`. The actual end is a 7 px dot. Today is a 1 px `primary` line, drawn once per table as a column overlay.
- **Accessibility:** `aria-hidden`. Hidden under 1024 px. Dates and slip are in their own columns.

### 5.6 `VerdictPicker` (client)

The per-criterion control in the session evaluation table.

| Prop | Type |
|---|---|
| `name` | string |
| `criterion` | `{ code, name }`, used to label the group |
| `value` | verdict or null |
| `disabled` | boolean |

- **Structure:** a native `fieldset` with four radio inputs, styled as a segmented group: a 32 px tall control with 1 px `input` border, `rounded-md`, and options split by 1 px rules.
- **Selected option:** its tone background and foreground, plus `font-medium`. Unselected options are `muted-foreground`.
- **Words:** Pass, Partial, Fail, Not tested, always visible. Under 640 px the group wraps to 2 × 2.
- **Keyboard:** native radio behaviour (arrows move, Space selects). The focus ring is on the group's selected option.
- **Saving:** a change submits the row's `ActionForm` (with `SubmitOnChange`). The row shows "Saved" or the error through `role="status"`. When Fail or Partial is chosen without a note, the note field opens and is focused, and the error names it.

### 5.7 `VerdictTrail`

The last results of one criterion across sessions.

| Prop | Type |
|---|---|
| `results` | `{ verdict, session: { code, heldAt } }[]`, oldest first, max 5 |

- Each mark is an 18 px square with `rounded-sm` and its tone background. It carries a letter: P (pass), ~ (partial), F (fail) or – (not tested). It has a `title` and `sr-only` text: "POC-2026-0002, 16 Dec: Pass".
- A missing session (the criterion was added later) is an empty outlined square: "Not part of POC-2026-0001".

### 5.8 `ReadinessChecklist`

| Prop | Type |
|---|---|
| `checks` | `{ label, met: boolean, detail?: string, href?: string }[]` (the four readiness rules) |
| `decision?` | `{ decision, at, by, note, documentHref? }` |

- A list of four rows, each with a `Check` or `X` icon, the word "Met" or "Not met" in its tone, the rule, and the detail with a link ("2 criteria not passed: C4, C7").
- A recorded decision renders the `DecisionStamp`, the decider, the note and the signed document link above the checks.
- The snapshot rule is spelled out in a muted line: "Checked when acceptance was requested on 12 Dec; today's state may differ."

### 5.9 `StageCounts` (overview)

`StageLine` in its `full` variant with a count under each station label (`text-sm font-semibold tabular`, linked). It is composed from `StageLine` plus a counts row in the same grid, not a fork. Paused and cancelled totals go in a muted line under it.

### 5.10 `FigureRow` (overview)

| Prop | Type |
|---|---|
| `figures` | `{ label, value: number, href, tone?: "warning" \| "danger" }[]` |

- **Layout:** one row, wrapping at `md`, divided by 1 px vertical rules, with no box. Each figure is the number in `text-2xl font-semibold tabular` and the label under it in `text-xs muted`.
- **Tone:** an above-zero figure with a tone colours the number. The label carries the meaning, for example "Overdue milestones".
- **Rule check:** this is not a KPI tile. There are no borders, no icons and no trend arrows.

### 5.11 `CompletionBars` (overview)

| Prop | Type |
|---|---|
| `rows` | `{ code, name, href, done, planned }[]` |

- A table-like list: code, name, a 120 px meter (as in §5.2), and "3 of 7".
- Sorted by the share done, lowest first among active initiatives, so the ones behind are on top.

## 6. Forms and dialogs

These forms reuse `ActionForm` and the field components. Field order follows the workflow specification.

| Form | Fields |
|---|---|
| Log progress | Type (Progress update, Vendor discussion, Technical decision, Meeting, Note), Date, Summary (required), Milestone, Task, Attachments |
| Move stage | Current stage (read-only), To stage, Reason (required when moving backward or skipping a stage) |
| Re-plan milestone | Planned start, Planned end, Reason (required); the baseline is shown read-only |
| Mark milestone done | Actual end (defaults to today), Evidence document (required when the milestone requires evidence), Note |
| Plan session | Type, Title, Date and time, Place or link, Vendor, Participants (people, vendor contacts, external names), Criteria in scope (defaults to all active) |
| Raise issue or risk | Kind, Title, Description, Category, Severity (issue) or Likelihood and Impact (risk), Owner, Milestone, Session, Vendor |
| Record decision | Decision (Accept, Accept with conditions, Reject), Note (required unless Accept), Signed document (optional). The readiness checklist is shown read-only above the fields. |

## 7. Tests the components need (Phase 4)

| Component | Test |
|---|---|
| `StageLine` | Renders 8 and 10 stations, and `aria-label` sentences for both |
| `ProgressFigures` | Empty sets show sentences, not 0 % |
| `VerdictPicker` | Keyboard selection; Fail without note shows the error and focuses the note |
| `AttentionList` | Ordering by severity, then age |
| `SectionNav` | `aria-current` on the current item; screen-reader text for attention |
