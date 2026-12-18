# Technology Development Management: workflow specification (Phase 2)

Date: 17 Dec 2026. Turns `01_WORKFLOW_ANALYSIS.md` into rules. The open questions from that document (§10) are settled with the approved recommendations:

| Question | Rule |
|---|---|
| Milestone done with open tasks | Allowed, with a warning |
| Task dependencies | Warn, don't block |
| Who moves the stage | Owners and the technical PIC |
| Technical decisions | Locked 24 h after creation |
| Acceptance | Required when closing with outcome Adopted |

**Team** means the three owners plus the members. **Owners** means `project_owner_id`, `rnd_owner_id` and `technical_pic_id`. Every refused transition raises a plain-language message (error code `23514`), and every recorded transition writes `initiative_events`.

## 1. Creating an initiative

| Step | Rule |
|---|---|
| Who | `project`, `rnd`, `developer` (D7) |
| Required | Title, business objective, development type, priority, at least one owner |
| Defaults | Status `active`, stage `idea`, creator added as a member, number `TD-YYYY-NNNN` |
| Templates | The type's milestone templates are copied as `not_started` milestones without dates, owned by the technical PIC (or else the first owner). The creator can untick templates on the form |
| Vendors and projects | Optional at creation; added any time by the team. Procurement may also add vendors and procurement links (permission matrix) |

## 2. Initiative status

| From | To | Who | Needs | Effect |
|---|---|---|---|---|
| active | paused | Owners | Reason | Reminders stop; overdue shown as "Paused" |
| paused | active | Owners | Reason | Reminders resume; dates are not shifted automatically (re-plan if needed) |
| active, paused | cancelled | Owners, Approver | Reason | Open tasks stay as they are (listed as "on a cancelled initiative"); no reminders |
| active | completed | Owners | Outcome (+ notes); `actual_completion_date` (default today) | If the outcome is `adopted` or `adopted_with_conditions`: there must be a current acceptance decision `accepted` or `accepted_with_conditions`. If `not_adopted` or `superseded`: no decision needed |
| completed, cancelled | active | Owners, Approver | Reason | `actual_completion_date` and `outcome` cleared; current acceptance decision gets `superseded_at`; event `reopened` |

Edge rules:
- A paused or cancelled initiative accepts logs and documents (people still write things down), but not new sessions or stage moves.
- A completed initiative is read-only except through reopen.

## 3. Stage

| Rule | Detail |
|---|---|
| Who | Owners and the technical PIC (the PIC is an owner); Approver may not move stages |
| Moves | To any active stage. Forward and skip need no reason; **backward needs a reason** (e.g. testing → retest is forward; testing → planning is backward) |
| Vendor rule | For `vendor_assisted`, `vendor_poc` and `joint`, moving beyond `planning` needs at least one active vendor |
| `acceptance` stage | Entering it does not record acceptance; it signals readiness. `request_acceptance` is offered there |
| `handover` stage | Needs a current accepted decision (accepted or with conditions) |
| Status | Only while `active` |

Stage and status are independent. Completing the initiative does not require being at `handover`: a POC that ends with "not adopted" closes from `evaluation`.

## 4. Milestones

| Transition | Who | Rule |
|---|---|---|
| create / edit text, owner, weight, stage tag | Team | Owner must be an active user |
| first planned dates | Team | `baseline_end` := `planned_end` |
| re-plan (dates change after first set) | Milestone owner or initiative owners | Reason; event `milestone_replanned` with old → new end |
| not_started → in_progress | Milestone owner, owners | Warning if a dependency is not done or skipped |
| → done | Milestone owner, owners | `actual_end` (≤ today); every dependency done or skipped (**hard rule**); evidence if `evidence_required`; warning (not refusal) if tasks of the milestone are still open; event `milestone_completed` |
| → skipped | Owners | Note required; counts as neither done nor planned in progress |
| done → in_progress (reopen) | Owners | Reason; `actual_end` cleared |

Dependencies are added by the team, stay within the same initiative, and may not form cycles. A dependency on a skipped milestone counts as satisfied.

## 5. Tasks (action items with `initiative_id`)

| From → To | Who | Needs |
|---|---|---|
| create | Team (Approver and Procurement: no) | Title, assignee (internal), due date optional; vendor responsibility needs the vendor contact |
| open → in_progress | Assignee, creator, owners | Warning if a predecessor is not done |
| any open state → blocked | Assignee, owners | `status_note` (what blocks it) |
| blocked → in_progress | Assignee, owners | — |
| in_progress → under_review | Assignee | — |
| under_review → done | Creator, owners, milestone owner | Completion notes |
| under_review → in_progress | Creator, owners | Note (what to change) |
| in_progress → done | Assignee, creator, owners | Completion notes |
| open, in_progress, blocked → cancelled | Creator, owners | `status_note` |

- Tasks without an initiative keep today's rules (assignee or creator updates; no `blocked` or `under_review` required). The widened status list is available to them, but the existing screens don't offer it.
- Condition tasks from an acceptance decision are created with the owners as assignee (first owner) and title "Condition: …".

## 6. Progress logs (activities with `initiative_id`)

| Rule | Detail |
|---|---|
| Who writes | Team; Procurement may log `vendor_discussion` on initiatives with its vendors |
| Types | Meeting, call, email, site visit, vendor visit, vendor discussion, progress update, technical decision, note, other |
| Edit | Author only (existing rule); every edit audited; the entry shows "Edited <date>" from `updated_at` |
| Lock | `technical_decision`: no edits after 24 h; correct with a new entry that references it |
| Next steps | Follow-up action items, created from the entry (existing activity → action items), inheriting the initiative |
| Delete | Never (existing rule: no delete grant) |

## 7. Sessions and evaluation

```mermaid
stateDiagram-v2
  direction LR
  [*] --> planned
  planned --> held : record held (date, participants)
  planned --> cancelled : reason
  held --> evaluated : evaluate (summary, ≥1 result)
  planned --> evaluated : evaluate (when recorded after the fact)
  evaluated --> evaluated : amend result (reason, event)
```

| Rule | Detail |
|---|---|
| Create | Team; initiative `active`; vendor must be an active initiative vendor or empty |
| Scenarios covered | Chosen per session (default: all active mandatory scenarios not yet passed) |
| Results | Team member as evaluator (default: the person entering); `actual_result` required unless not tested; evidence optional, must be a file on the session |
| Evaluate | Needs `summary` and at least one result; sets `evaluated_at`/`by`; event `session_evaluated` with "n pass / m fail / k partial" |
| After evaluation | Results only via amendment (reason); session text fields still editable, audited |
| Fail result | Offers "Raise issue" (pre-filled: scenario, session, severity High) and "Create vendor task" |
| Late scenario | A scenario created after a session shows "Not tested" there; never counted as failed in history |
| Retired scenario | Hidden from new sessions and from progress; past results kept |

## 8. Issues and risks

```mermaid
stateDiagram-v2
  direction LR
  state Issue {
    [*] --> open
    open --> in_progress
    in_progress --> blocked : note
    blocked --> in_progress
    open --> resolved : resolution note + date
    in_progress --> resolved : resolution note + date
    resolved --> closed : confirmed
    resolved --> in_progress : not fixed (note)
    closed --> open : reopen (reason)
  }
  state Risk {
    [*] --> r_open
    r_open --> mitigating : plan
    mitigating --> r_closed : no longer a risk (note)
    r_open --> occurred : turns into an issue
    mitigating --> occurred : turns into an issue
  }
```

| Rule | Detail |
|---|---|
| Who | Team creates and updates; Procurement may create vendor-category issues on initiatives with its vendors; Approver reads |
| Occurred risk | Creates a linked issue (`from_risk_id`) in the same step; the risk shows "Occurred → ISS-…" |
| Critical issue | Notifies owners and Approvers on creation and on raise to critical |
| Responsible party | A vendor issue still has an internal owner |
| Readiness | Open (not resolved or closed) critical and high issues fail the readiness check |

## 9. Acceptance

| Step | Who | Rule |
|---|---|---|
| Request | Owners | Initiative active; stage `acceptance` or `evaluation`; readiness shown; event `acceptance_requested`; Approvers notified. A request is not required before a decision |
| Decide | Approver (D3) | One of accepted, accepted with conditions (conditions text, each line a task), rejected (reason). Optional signed document (`final_acceptance` type on the initiative). Readiness snapshot stored. Event `acceptance_decided` |
| Change of mind | Approver | A new decision supersedes the current one (old row kept, `superseded_at` set) |
| After rejection | Owners | Typical next step: stage back to `retest` (reason) or close as `not_adopted` |

## 10. Handover and closure

1. Handover needs a current accepted (or accepted-with-conditions) decision.
2. It records the recipient (project, client name, internal team), the date, a note, and the documents, assets or licenses handed over.
3. It writes the event `handed_over`. The stage moves to `handover` if it is not there already.
4. Close: set status `completed` with outcome `adopted` or `adopted_with_conditions`.

## 11. Loaned equipment

- The team records an item on receipt and sets `returned_on` on return.
- An item still unreturned when the initiative is completed or cancelled gives a warning on the close dialog, not a refusal.
- Reminders: 7 days before `return_due`, and daily while overdue.

## 12. Events written (team-visible history)

| Event | Written by |
|---|---|
| `created` | `create_initiative` |
| `status_changed` | `set_initiative_status` (except reopen) |
| `reopened` | `set_initiative_status` to active from completed/cancelled |
| `stage_changed` | `move_initiative_stage`, `record_handover` |
| `milestone_replanned`, `milestone_completed` | Milestone functions |
| `session_evaluated`, `result_amended` | Session functions |
| `acceptance_requested`, `acceptance_decided` | Acceptance functions |
| `handed_over` | `record_handover` |

The timeline view merges these events with log entries (activities), issue creations and resolutions (from the issue rows), and task completions (from `completed_at`). Field-level changes stay in the audit log for Admin and Approver.
