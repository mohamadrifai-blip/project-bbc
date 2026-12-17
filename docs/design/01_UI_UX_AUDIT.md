# 01 — UI/UX audit

Phase 1 of the UI/UX redesign. Audit only: no application code was changed.
Date: 16 Dec 2026. Build audited: `main` at `7a4342c` (Milestone 8), running locally against the seeded local Supabase.

> **Status note.** The brief says Milestone 5 is complete and Milestone 6 is in progress. The repository is further along: Milestones 6, 7 and 8 (shipping, receiving, inventory, assets, licenses, management overview, reports, import) are committed. This audit covers everything that is in the code today.

Companion documents:
- [01_SCREEN_INVENTORY.md](01_SCREEN_INVENTORY.md): every route, who can see it, and how it is built
- [01_ISSUE_PRIORITIZATION.md](01_ISSUE_PRIORITIZATION.md): the top 15 issues, ranked, with evidence and effort
- [screens/before/](screens/before/): 16 baseline screenshots used as evidence below

---

## 1. Method

### Skills, verified before use

| Skill | Installed? | How it was used |
|---|---|---|
| Be Ambitious | Yes (`~/.claude/skills/be-ambitious`) | Set the bar: judge each workflow by "who acts next, and can they tell?", not by surface polish |
| Impeccable v4.11 | Yes (`~/.claude/skills/impeccable`) | Ran `impeccable context` and followed the `audit` playbook (five technical dimensions, P0–P3) plus the critique rubric's Nielsen scoring. Ran `impeccable detect` on `src/app` and `src/components` |
| UI UX Pro Max | Yes (plugin) | Not used in Phase 1; its purpose (direction, palette, type) belongs to Phase 2 |
| **Web Design Guidelines** | **No.** It appears in the plugin catalog only, not installed | Not used. Its scope (WCAG, keyboard, responsive, touch targets) is covered here by Impeccable's audit checklist, with each claim measured in the browser rather than asserted |

Impeccable's `critique` command expects two isolated sub-agent assessments. This audit ran in one context instead, so treat the heuristic scores (§3) as a single reviewer's judgement. Everything a measurement can settle (contrast, focus, overflow, truncation) was measured.

### Evidence sources

1. **Source code.** All 55 `page.tsx` routes, the shared components in `src/components`, `globals.css`, `lib/status.ts`, `lib/format.ts`, `lib/auth/permissions.ts`.
2. **The running app.** Signed in as the seeded `procurement@example.test` user on `localhost:3000`. Checked at 1440×900 (desktop) and 390×844 (phone). Screens in `screens/before/`.
3. **Browser measurement.** Computed contrast ratios, focus-ring styles after real keyboard Tab presses, scroll widths, and row heights.
4. **Deterministic scan.** `impeccable detect --json src/app src/components` returned **0 findings** (exit 0). That rules out the generic tells it looks for, such as hard-coded colours, gradient text and nested-card patterns. It does not judge layout, hierarchy or workflow, which is where the problems below sit.

### Data caveat

The local database is small: 5 requirements, 7 quotations, 3 PRs, 8 POs, 2 invoices, 0 shipments, 1 receipt, 5 products. Screens look sparse partly for that reason. Problems that only appear at volume (truncation, scanning 200 rows, pagination) are judged from the code and stated as such.

---

## 2. Executive summary

The foundation is better than "generic". A previous pass ("Ledger", `docs/DESIGN.md`) already set up ink-blue tokens, a five-tone status system that pairs a word with a colour, tabular numbers, Geist and Geist Mono, a single `StatusBadge`, and restrained motion. Text contrast passes WCAG AA everywhere measured. Server-side role checks are consistent. A visual reskin alone would gain little.

**The real problem is that the interface shows records but not work.** Each screen answers "what is this record?" well and "what happens next, and who does it?" poorly:

- Statuses are too coarse to drive work. All five live requirements read **"In progress"**. All eight POs read **"Issued"**, whether or not anything has shipped, arrived or been paid.
- Home is a stack of equal-weight sections. Most are empty, the welcome header takes the top of the page, and placeholder role cards are left over from earlier milestones.
- Detail pages stack 5 to 8 cards, each with its own form. Reading, editing and destructive actions share one level of hierarchy. The PR page alone has 8 cards and 9 forms.
- Dense tables are squeezed into a narrow main column at 1440px and lose their right-most columns, often the status. On phones, navigation becomes a 2,128px-wide strip of 21 links.

**Audit health score (Impeccable audit rubric): 14/20, the low end of "Good".** The technical base is sound. The work is mostly in hierarchy, workflow visibility and responsive layout.

**Usability (Nielsen, single reviewer): 23/40, "Acceptable".** The weakest heuristics are flexibility and efficiency, visibility of system status, and recognition rather than recall.

---

## 3. Scorecards

### 3.1 Technical audit (Impeccable `audit`, 0–4 each)

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 | Text contrast passes AA (5.1–12.7:1 measured). The focus ring is too faint, at about 27% alpha (issue #6). No skip link. `<main>` has no id |
| 2 | Performance | 3 | Server components with parallel queries. Not profiled. Lists fetch up to 500 rows with no paging (issue #7) |
| 3 | Theming | 3 | Tokens used consistently, no hard-coded colours (detector clean). The dark theme is still shadcn's default and has no tone tokens. Latent only, because there is no dark toggle |
| 4 | Responsive | 2 | No page-level horizontal overflow on phones, but the mobile nav doesn't work as navigation, the notifications link is hidden below 640px, and desktop tables clip (issues #4, #5) |
| 5 | Implementation integrity | 3 | Coherent system (one `StatusBadge`, one `PageHeader` on 52 of 55 pages), but `Fact` is defined in 4 files, and raw status strings bypass the status map in 2 places |
| | **Total** | **14/20** | **Good (low end)** |

### 3.2 Usability (Nielsen heuristics, 0–4 each)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | "In progress" and "Issued" hide where a record actually is. Form results appear beside a submit button that may be off-screen |
| 2 | Match with the real world | 3 | Good domain language ("Awaiting signed PO", Incoterms, OUR/SHA/BEN). Undermined by internal references such as "(D-38)" and "(Milestone 4)" |
| 3 | User control and freedom | 2 | Cancel and close have no confirmation step. Status changes have no undo. "Recall to draft" sits next to "Record signed PO" |
| 4 | Consistency and standards | 3 | Strong token and status consistency. Inconsistent: raw statuses in 2 places, list rows styled two ways on Home, "State" vs "Status" column names |
| 5 | Error prevention | 2 | Destructive actions use a native `<details>` disclosure instead of a confirm step. Inline quantity edits save one row at a time |
| 6 | Recognition rather than recall | 2 | Users must open a record to learn its stage. Generic browser-tab titles on 9 detail routes. No breadcrumbs beyond a single back link |
| 7 | Flexibility and efficiency | 1 | No sorting, no bulk actions, no saved views, no keyboard shortcuts, no global search. Filters need an extra "Apply" click |
| 8 | Aesthetic and minimalist design | 2 | Restrained palette, but every block is a shadowed card, tables nest inside bordered cards inside cards, and empty sections take full space |
| 9 | Error recovery | 3 | `ActionForm` keeps what was typed on error and shows the server's message with `role="alert"`. Good |
| 10 | Help and documentation | 3 | Every page has a one-line description saying what it is for. Good practice, sometimes too long |
| | **Total** | **23/40** | **Acceptable** |

---

## 4. Workflow walkthroughs

Each workflow was traced from code and, where seed data allowed, in the running app.

### 4.1 Quotation comparison (`/requirements/[id]/compare`), screenshots 07 and 14

**Works:** currencies are never mixed, and a warning appears when quotations differ in currency. Quantity mismatches get a "Quantity differs" badge. Technical review and vendor status sit in the same grid. Printed-total mismatches are flagged.

**Fails the decision:**
- Nothing points out the cheapest offer per line or overall, even within one currency. The buyer has to compare 2,400.00 with 2,210.00 by eye.
- Totals with partial coverage look like complete ones. In the seed data, Charlie Readers did not quote "Card pack", yet its total sits in the same row as complete offers, with no "1 of 2 items" note.
- Vendor names are forced to upper case, because `TableHead` applies `uppercase` to everything inside it ("ALPHA READERS X184G").
- "Create purchase request", the decision itself, is a small text link in the column header.
- The first column isn't sticky. On a phone you see one vendor at a time and lose the row labels as you scroll.
- The cost line shows "− 0.00 + 0.00 + 0.00 + 0.00": a sum written out as a string, unlabelled.
- The page can only be reached from the requirement page. There is no list of "requirements with quotations ready to compare".

### 4.2 Purchase request approval (`/purchase-requests/[id]`), screenshots 05 and 06

The process is deliberately paper-based: the approver signs a paper PO and Procurement records the result. The UI follows that faithfully.

**Works:** the revision history keeps each submitted snapshot. The technical-review gate is shown before submit. The approver list excludes the creator and the submitter (BR-18), and the database checks this too.

**Fails:**
- **8 cards and 9 forms on one page.** In a draft, each line has its own Save button. The "Request" card is a full edit form. The right rail holds Submit, Record signed PO, Record rejection and Recall, with equal visual weight.
- The approver role sees the page read-only, with no summary of what they are being asked to sign: no total vs quotation, no expired-quote warning near the top, no single "decision summary" block.
- Approval history is a list of bordered boxes with a sentence of metadata each ("Submitted … by … signed by … on …, recorded by …"). It reads as prose, not as a timeline.
- The PO card shows `po.status` as raw text ("issued"), not a badge (`page.tsx:455`).
- On the PR list (screenshot 02), search matches **PR number only** (`page.tsx:28`), not vendor or requirement.

### 4.3 Purchase order tracking (`/purchase-orders`, `/purchase-orders/[id]`), screenshots 03, 08 and 09

**Works:** the commercial view and the tracking view are split by role (D-26), so non-commercial roles never see prices. Per-line shipped, inspected, accepted and open quantities come from `po_line_progress`. The financial summary shows PO total, invoiced, paid and outstanding.

**Fails:**
- The list's only status is "Issued" for 8 of 8 POs. There is no column for delivery progress ("2 of 3 lines received") or payment progress, though both exist in views (`po_line_progress`, `po_financial_summary`).
- Invoiced and Outstanding have no currency code in the list, while Total does (screenshot 03, IDR row).
- On the detail page at 1440px, the 9-column "Shipping & receiving" table is clipped inside its card: **Open and State are cut off** (screenshot 08).
- For Procurement, "Order details" is always an open edit form (screenshot 09) rather than facts with an Edit action.
- "Close PO", with a reason field and button, is always visible in the right rail above history. It is a consequential action presented like a routine one.

### 4.4 Invoice and payment tracking (`/invoices`, `/payments`, `/invoices/[id]`), screenshot 11

**Works:** due and overdue filters, payment state badges, overdue invoices highlighted in danger red on Home. Amounts stay in their own currency.

**Fails:** "Record invoice" is a collapsed `<details>` at the bottom of the PO's Invoices card. It contains 11 fields with spacer `<div />`s for layout, and the result message appears beside the submit button, far from the table it updates. There is no aging view (0–30, 31–60, 61–90 days) for Finance, although the data (`invoice_balances.is_overdue`, `due_date`) supports one.

### 4.5 Shipment and receiving (`/shipments/[id]`, `/receiving/new`, `/receiving/[id]`)

No seeded shipments, so this is judged from code.

- The shipment detail page has 6 cards and 9 forms, including a Save button and a Remove button on **every item row** (`shipments/[id]/page.tsx:116,124`).
- Status changes ("Mark in transit", "Mark delivered", "Back to in transit") are bare buttons. There is no visual progress from planned to in transit to delivered, and no ETA vs actual.
- On the PO page, shipment status is printed as `s.status.replace("_", " ")` and ETA as a raw ISO date (`receiving-progress.tsx`). Elsewhere the app uses `StatusBadge` and `formatDate`.

### 4.6 Inventory management (`/inventory`, `/inventory/movements`), screenshot 10

**Works:** the on-hand, reserved, available and minimum columns are right-aligned and tabular. Low stock is flagged with a word, not just a colour. Serial items link to their assets.

**Fails:**
- Five stock actions (reserve, issue, return, transfer, adjust) are separate `<details>` forms **below** a table of up to 500 rows. With real data they are far off-screen, and none can be started from a row ("issue this product from this location").
- The row link goes to movements. There is no product-level stock view across locations.
- The "Any level / Low stock only" select is a toggle disguised as a dropdown.

---

## 5. Cross-cutting findings

### 5.1 Navigation and information architecture

- The sidebar has 21 links in 8 groups for Procurement. Group order (Work, Logistics, Inventory, Finance, Reports, Master data, Settings) is sensible. RFQs, Quotations, Technical reviews and Approvals have **no entry points of their own**: they live inside requirement and PR pages. That fits the record-centric model, but it means a reviewer's queue and the approver's queue exist only on Home.
- There are no counts or badges in the nav. Work waiting for you is visible only on Home.
- There are no breadcrumbs. 31 pages use a hand-written "← parent" link instead, in two styles.
- 9 detail routes leave the browser tab as plain "Procurement Hub" (`requirements/[id]`, `vendors/[id]`, `projects/[id]`, `products/[id]`, `reports/[id]` and 4 settings pages). With several records open, the tabs can't be told apart.

### 5.2 Typography and spacing

- The type scale in DESIGN.md (24, 16, 14 and 12px) is followed. The page title (24px semibold) has little contrast with card titles (16px semibold) because every section is wrapped in a card with its own heading. The result reads as flat.
- Four arbitrary sizes (`text-[11px]`, `text-[13px]`, `text-[15px]`) sit outside the scale.
- Spacing is generous for a data tool: the page header has `mb-8`, cards have `py-6` and `gap-6`, and tables sit inside `CardContent` with another border. About 120px of chrome comes before the first table row on detail pages.

### 5.3 Colour

- Text contrast was measured in the browser and passes AA: body muted text 5.51:1, table headers 5.24:1, sidebar group labels 5.14:1 at 11px, status badges 7.1–7.4:1.
- Primary blue is used for links, active nav, primary buttons, the notification count and bar charts, so it does not signal "act here".
- The dark theme in `globals.css` is the untouched shadcn default: neutral greys, near-white primary, and no `--tone-*` overrides. It is unused (no toggle), but turning it on would break status badges.

### 5.4 Tables

- **Good:** 40px rows, tabular numbers, right-aligned amounts, muted uppercase headers, an overflow container.
- **Missing:** sorting, sticky header, sticky first column, column alignment for status, row selection and bulk actions, row hover actions, result count, pagination.
- **Silent truncation:** list queries cap at `.limit(200)` (10 places), `.limit(300)` (7) and `.limit(500)` (5) with no "showing N of M". Only the audit log paginates. Records beyond the cap disappear without notice.
- `TableHead`'s `uppercase` changes any content placed in a header, such as vendor names on the compare page.

### 5.5 Forms

- **Good:** native selects (keyboard- and mobile-friendly), every field has a `<label>`, server errors come back via `role="alert"`, and input is kept on error.
- **Weak:** no visible required-field marking. Layout spacing uses empty `<div />` and `<div className="sm:col-span-2" />` (PO, invoice and PR forms). Numbers use `type="number"` with no currency adornment. Long forms such as Record invoice (11 fields) have no grouping. The success message sits beside the button, not near the data that changed.

### 5.6 Filters and search

`ListToolbar` keeps filters in the URL, which makes them shareable: good. But every filter change needs "Apply", there are no active-filter chips or "clear all", and search fields match one column only (PR number, PO number, vendor invoice number).

### 5.7 Status indicators

The best-designed part of the system: one component, five tones, always a word plus colour, and a central map in `lib/status.ts`. The gaps are expressiveness (no stage or progress beyond a single label) and two bypasses (`purchase-requests/[id]/page.tsx:455`, `components/receiving-progress.tsx`).

### 5.8 Dialogs, drawers and feedback

Only seven shadcn primitives are installed (badge, button, card, checkbox, input, label, table). So there are **no dialogs, sheets, dropdown menus, tabs, tooltips or toasts**:

- Destructive actions (cancel PR, PO, requirement or shipment) rely on 22 native `<details>` disclosures and need no confirmation.
- Secondary actions can't move into an overflow menu, so they all render inline.
- Feedback is a line of text beside the submit button.

### 5.9 Empty, loading and error states

- **Empty:** a muted sentence, usually inside a table row ("No purchase requests match."). There is no next action, except on Home ("Create one from a quotation", which links nowhere).
- **Loading:** one `loading.tsx` for the whole app, which shows "Loading…" as plain text. The layout jumps when content arrives. No skeletons.
- **Error:** one generic `error.tsx` ("Something went wrong") with a retry, and one `not-found.tsx`. These are adequate.

### 5.10 Accessibility

- **Pass:** `lang="en"`, one `<h1>` per page, `nav aria-label`, `aria-current="page"` on the active nav item, labelled inputs, `role="search"` on toolbars, `role="alert"`/`role="status"` on results, `CardTitle` rendered as a real `<h2>`, and reduced motion respected.
- **Fail or risk:** the focus ring is about 27% alpha (`--ring` is already 55% alpha and `outline-ring/50` halves it again). On a link it renders as a 1px blue hairline (screenshot 12), estimated at about 1.6:1 against white, below the 3:1 non-text minimum (WCAG 1.4.11). There is no skip link past 21 nav links. Sidebar links are 32px tall (fine). Native `<details>` summaries work by keyboard.

### 5.11 Responsive behaviour

Phone (390×844), screenshots 13 and 14:
- The sidebar becomes a single horizontal strip of all 21 links (scroll width 2,128px), with no group labels. The active page is not scrolled into view.
- Notifications and the unread count are hidden below 640px (`hidden sm:flex`).
- Tables scroll sideways inside their container. On the PO list, Total and Status are off-screen on a phone, so the most important columns are the hardest to reach.

Desktop (1440×900):
- `main` is capped at `max-w-7xl` and detail pages add a 24rem right rail. The main column ends up about 550px wide, which clips 9-column tables (screenshots 08 and 16).

---

## 6. What to keep

These are good decisions and should survive the redesign unchanged:

1. **The status model:** one `StatusBadge`, five semantic tones, always a word, and a central map. Extend it; don't replace it.
2. **Currency discipline:** amounts carry ISO codes, are never converted silently, and IDR figures are labelled with the rate source.
3. **Role-split views** (commercial vs tracking PO pages, price-free review views). These are product truth, not styling.
4. **`ActionForm`'s error handling:** input kept on error, server message announced.
5. **URL-backed filters.**
6. **Restrained motion** (DESIGN.md §5) and tabular numbers.
7. **One-line page descriptions** saying what a page is for. Shorten them and keep them.

---

## 7. Recommendations for Phase 2

These shape the design direction. They are not implementation.

1. **Design for "next step", not "status".** Every list row and record header should answer: what stage is this at, what is blocking it, and who acts next. The data is already in existing views (`po_line_progress`, `po_financial_summary`, `technical_reviews`, `invoice_balances`, `license_overview`), so this is presentation and needs no backend change.
2. **Replace card stacks with a record layout:** a header (identity, stage, primary action and an overflow menu), a summary strip, then sections divided by headings rather than shadowed cards. Read mode by default, editing on demand.
3. **Make Home a work queue:** counts of what needs you first, with empty queues collapsed to a single line.
4. **Build tables for scale:** a result count, pagination, sortable headers, a sticky first column, and status near the left.
5. **Add the missing shadcn primitives** (Dialog/AlertDialog, Sheet, DropdownMenu, Tabs, Tooltip, Sonner). All are shadcn on Radix and `radix-ui` is already a dependency, so this adds no new UI library.

Phase 2 will test these against three visual directions and mock the five named screens.
