# Technology Development Management: existing architecture audit (Phase 1)

Date: 17 Dec 2026. Inspected: the local database built from `supabase/migrations/` (21 tables touched below, read with `psql`), `src/`, `docs/` and `docs/design/`. No application code was changed.

## 1. Stack and patterns to keep

| Layer | What exists | Rule for the new module |
|---|---|---|
| App | Next.js 16 App Router, React server components, server actions in `actions.ts` per route, `ActionForm` + `ActionResult`/`fail()`, zod parsing | Same: one route folder per entity, actions validate with zod and return plain-language errors |
| Auth | Supabase Auth (invite only). `requireUser()`, `requireRole()` (shows "not found" for a forbidden page). Roles in `public.user_roles` | No new auth. New pages call `requireRole()` |
| Authorization | RLS on every public table (standing check in `supabase/tests/090_security.test.sql`). Helpers in schema `app` (`has_role`, `has_any_role`, `can_read_commercial`, `is_project_lead_or_member`), `SECURITY DEFINER` with `search_path=''`. TypeScript mirrors in `src/lib/auth/permissions.ts` (`NAV`, `CAN`) | New tables get RLS and a `can_read_…` helper; the TS mirror is convenience only |
| Workflows | State changes through `public.*` functions that call `app.require_role`, lock with `FOR UPDATE`, raise `23514` with user-facing messages | Stage and status changes go through functions, so reasons and history are enforced |
| History | `app.audit_row_change()` trigger writes `audit_logs` (before, after, changed columns, actor). Readable by Admin and Approver only (`AuditHistory` component) | Every new table gets the audit trigger. Status history that teams must see needs its own table (see §5) |
| Notifications | `public.notifications` with `dedupe_key`, `app.notify`, `app.notify_role`; daily `pg_cron` jobs (`due-notifications`, `nda-notifications`) | Overdue milestones, tasks and issues: one more daily job |
| Numbering | `app.next_document_number(prefix)` → `PREFIX-YYYY-NNNN` | Initiative `TD-…`, session `POC-…`, issue `ISS-…` (prefixes to confirm) |
| Files | One private bucket `documents`; one `documents` row per file or link, **exactly one parent column** (15 today), access classes `general`, `technical`, `commercial`, `financial`, `logistics`, `legal`; `create_document_upload`, `create_document_link`, `withdraw_document` (never delete, D-33) | Reuse. Add an `initiative` parent and document types (see §4) |
| Reports | `src/lib/reports.ts`: report registry with roles, filters, CSV export (formula-safe), print view | Add development reports to the registry |
| Tests | pgTAP (`supabase/tests`, 358 tests), Vitest unit + local integration, Playwright e2e on a production build | Same three layers |

## 2. Design system constraints (source of truth: `docs/design/03_DESIGN_SYSTEM.md`)

- **Rules, not boxes.** Sections are a heading and a 1 px rule; bordered boxes only for money summaries, dialogs, sheets, popovers and empty pages. The brief's "avoid unnecessary dashboard cards" agrees.
- **Detail page anatomy:** code + title + one primary action, a stage line, a "Next:" sentence, main column of sections, a side column (timeline, documents) at `xl`. Edit forms open in a **Sheet**; small frequent actions in a **Dialog**.
- **There is no Tabs component** in `src/components/ui`, and no detail page uses tabs today. The brief asks for 7 tabs on the initiative page. This is the main design conflict to settle in Phase 3 (options in `01_PRODUCT_DISCOVERY.md` §6).
- `StageLine` is hard-wired to the 8 procurement stations (`src/lib/stage.ts`). The initiative needs its own station list; the visual (dots, halo, labelled stations, "Stage 3 of 8" under `lg`) can be generalised rather than copied.
- Never colour alone; every chart has numbers. Status is a `StatusBadge` (dot + word).

## 3. Existing entities the module should reuse

| Brief asks for | Existing entity | Fit | Gap |
|---|---|---|---|
| Projects | `projects`, `project_members` (`project_role` free text), `is_project_lead_or_member()` | Good. Link many-to-many | None |
| Vendors, vendor PIC | `vendors`, `vendor_contacts` | Good | Vendor contacts cannot sign in (no vendor portal, PRD §2.2), so a vendor can be **responsible** for a task, never **assigned** a login task |
| Responsible team | `departments` (profiles carry `department_id`) | Good | Departments are free names; fine |
| Meetings, vendor discussions, participants | `activities` (types meeting, call, email, site_visit, vendor_visit, note, other; agenda, notes, decisions; visibility internal/commercial), `activity_participants` (user, vendor contact, or external name) | **Strong overlap** with "Meeting & Progress Logs" | No `initiative` link; no types for progress update or technical decision |
| Tasks / action items | `action_items` (title, description, assignee, due date, priority low/normal/high/urgent, status open/in_progress/done/cancelled, completion notes; links to activity, project, vendor, requirement, PO). Shown on Home and `/action-items` | **Strong overlap** with "Tasks" | No initiative or milestone link; no start date, team, vendor responsibility, dependencies; no Blocked / Under review status |
| Technical requirements | `requirements` + `requirement_items` | **Partial.** These are *purchase* needs (things to buy), with a project or internal flag | The brief's "technical requirements" of an initiative (what the technology must do) are a different thing: acceptance criteria. See discovery §4.2 |
| Technical reviews | `technical_reviews` (one per requirement, quotation and department rnd/developer; accepted / accepted with changes / rejected) | **Link only.** It is the price-free review of a vendor quotation before a PR | Not a POC evaluation; do not reuse for test results |
| Procurement | `rfqs`, `quotations`, `purchase_requests`, `purchase_orders` | Link | Commercial RLS must still apply: Project, R&D and Developer must not see amounts through an initiative |
| Equipment used | `assets` (serials), `products`, `stock_reservations` | Link assets to an initiative | An asset already has one `project_id`; an initiative link must not move or reserve it |
| Documents | `documents` | Good | See §4 |
| Confidentiality with a vendor | `ndas` (Legal's register, added 17 Dec 2026) | Useful link: "is there a signed NDA with this vendor?" | Read access to NDAs is Legal, Procurement, Approver, Admin only |
| Status history | `audit_logs` | Records every change | Only Admin and Approver can read it; the reason for a change is not captured |

## 4. Files: what fits and what does not

- **One parent per document.** A document can belong to the initiative, *or* to a session, *or* to a task, not several. "Related milestone" and "related demo session" are therefore best stored as extra, optional reference columns on the document (or by making the session itself the parent), not as more parents.
- **Versioning columns exist but are unused.** `documents.version` and `supersedes_document_id` are in the schema since M0; no screen uses them. "Version history where feasible" can use them without a schema change.
- **No video.** Allowed MIME types are PDF, images, Office, CSV and ZIP, up to **25 MB**. Demo videos cannot be uploaded today. The `link` type (added 17 Dec 2026) can point to a video kept elsewhere (company drive). Raising the limit or allowing `video/mp4` affects storage cost on the Free plan; decision needed.
- **Document categories:** existing types cover `datasheet`, `technical_proposal`, `meeting_minutes`, `photo`, `other`. Missing: technical requirements, specification, architecture diagram, API documentation, test report, demo report, product manual, technical drawing, final acceptance. These would be new rows in `document_types`, most with access class `technical` (all active users read; Procurement, R&D, Developer upload).

## 5. Authorization map (existing roles)

| Brief's role | Existing role | Note |
|---|---|---|
| Project team | `project` | Project leads are `projects.project_manager_id` or members |
| R&D team | `rnd`, `developer` | Two roles today, same rights in technical review except department |
| Procurement | `procurement` | Only role that writes commercial records |
| Manager | `approver` (Management / Approver) | Read-only on operations; records decisions |
| Administrator | `admin` | Configuration; reads commercial data (D-28) |
| — | `shipping`, `warehouse`, `legal` | Not named by the brief. Warehouse may need to see which assets are lent to a POC |

Things the new module must not loosen:

- `action_items` and `activities` (internal) are readable by **every active user**. If initiatives can be confidential, reusing them needs an extra rule (discovery §4.6).
- Commercial data (prices, PR/PO amounts) stays behind `can_read_commercial()`. Linking a PO to an initiative must show Project and R&D users only `po_tracking` fields.
- `audit_logs` stays Admin and Approver only. Team-visible history needs its own table.

## 6. Integration points (no existing behaviour changes needed)

| Module | Integration | Change to existing module |
|---|---|---|
| Projects | Initiative ↔ project links; a "Development" section on the project page | Additive section |
| Vendors | Initiative ↔ vendor links with PIC from `vendor_contacts`; section on vendor page | Additive section |
| Requirements | Initiative links requirements (and "Create requirement" from an initiative, as licenses do for renewals) | Additive |
| Technical reviews | Shown through the linked requirement | None |
| RFQs, quotations, PR, PO | Links, shown with the viewer's existing visibility | None |
| Assets | Initiative ↔ asset links ("used in") | Additive section on asset page |
| Activities, action items | Add optional `initiative_id` (+ `milestone_id`) columns | Additive columns; Home and `/action-items` keep working |
| Reports | New report entries | None |
| Home "Needs you" | Groups: my overdue tasks/milestones, sessions to evaluate, acceptances awaiting decision | Additive |

## 7. Risks found in the audit

1. **Tabs versus the design system** (no component, no precedent).
2. **Video files** blocked by MIME list and size limit.
3. **Overlap with `activities` and `action_items`**: building parallel tables would split "my tasks" across two lists, which the brief's "avoid duplicate records" forbids; reusing them means changing a shared table (additive columns, one extended status check).
4. **Visibility:** everything internal is readable by all active users today; R&D work may need tighter scoping.
5. **Free plan:** the hosted prototype is on the Free plan; more files and a third cron job are fine, large media is not.
