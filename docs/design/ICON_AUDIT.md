# Icon audit

This audit is read only: no application code was changed while writing it. It inventories how the app shows icons today, says where an icon would help someone working in it and where it would only decorate, and proposes the mapping. The rules themselves are in [ICON_GUIDELINES.md](ICON_GUIDELINES.md); what was built is in [ICON_IMPLEMENTATION_REPORT.md](ICON_IMPLEMENTATION_REPORT.md).

> **Superseded by the guidelines:** this audit first proposed a 1.75 stroke. The brief sets 2 as the default unless there is a clear visual reason, and the screenshots gave none, so the guidelines keep 2. Where §5 below and the guidelines disagree, the guidelines win.

## 1. Foundation check

| Item | Finding |
|---|---|
| Impeccable skill | Installed (`~/.claude/skills/impeccable`). The context loader ran and loaded PRODUCT.md. Its `audit` playbook was read and used for the severity scale (P0–P3), for verifying every finding, and for listing what works. Surface mode is **Operate**: app UI used all day at a desk, where "scanability, consistency, native expectations … outrank expression". |
| `lucide-react` | Already a dependency (`^1.92.0`, installed 1.92.0). Nothing needs installing. |
| Other icon libraries | None. No emoji are used as icons. |
| Custom SVG | One: `brand-mark.tsx`, the product logo. That is a brand mark, not an interface icon, and stays as it is. |
| Lucide defaults (read from the installed source, `shared/src/build/buildLucideIconNode.mjs`) | Every icon gets the class `lucide` and `aria-hidden="true"` unless it is given an accessible name. Stroke is 2 and colour is `currentColor`. |
| All icon names proposed below | Checked against the installed package's exports. All exist. |
| Design system (Phase 3 docs) | **Has no icon specification.** Icons appear only in passing: Tooltip "for icon-only buttons", a button `has-[>svg]` padding rule, and "file-row list (icon, name, …)" for documents, which was never built. That missing spec is the root cause of what follows. |

## 1a. Modules inspected

Every route under `src/app/(app)` (52 pages) plus `login` and `auth/set-password`, read in source, and the shared components in `src/components`. The table follows the brief's checklist.

| Area | What was looked at | Icons today | Finding |
|---|---|---|---|
| Navigation | Sidebar (8 groups, 25 items), mobile menu sheet, header, back links, page headers | Menu icon on the mobile button only | Sidebar text-only (I-5); 31 `←` back links (I-3). No breadcrumbs or tabs exist in the app; back links play that role |
| Dashboard ("Needs you") | Waiting-work groups, "My open requirements", roles | None | Group headings carry no module cue, so the sidebar's icons don't connect to the work they point to (I-11) |
| Management overview | KPI link tiles, figure rows, month bars | None | Tiles are links with no navigation affordance (I-12) |
| Notifications | Header link with unread count; notifications list | None | Header link is text only and hidden below 640px (I-6) |
| Projects, vendors, products, locations | Lists, detail pages, create forms | None | "New …" actions without a create cue (I-6) |
| Requirements, RFQs, quotations, comparison, technical reviews | Detail page actions, sourcing panel, review panel, compare table | None | Workflow actions (submit, accept, reject, record quotation, compare) not distinguishable by shape (I-13) |
| Purchase requests, approvals, purchase orders | Lists with sortable columns, PR approval recording, PO detail | One `FileText` beside the signed PO file | Sort glyphs (I-3); approval and rejection actions text only (I-13) |
| Invoices, payments, financial summaries | Invoice detail, payment list, payment-state badges, ruled totals | None | File links (I-7); payment state uses the dot-and-word badge, which is right as is |
| Shipping, receiving, warehouse, inventory, movements, assets, licenses | Lists, detail pages, arrival and inspection forms, stock meter, asset moves, license credentials | None | Record arrival, accept services, issue, transfer without cues (I-13); credential secret field (I-14) |
| Reports | List of reports, report page, print | None | Print without icon (I-6) |
| Settings | Users, companies, lists, audit log | None | No issue beyond the sidebar |
| User profile | Name in the header, Sign out | None | There is no profile page; Sign out has no icon (I-6) |
| Forms | `form-fields.tsx`, native selects, date inputs, file inputs, password fields | Select chevron (Lucide) | Date inputs use the browser's own calendar control, which is consistent and accessible, so no icon is added. Password fields cannot be revealed (I-14) |
| Tables, filters, search | `ListToolbar`, chips, pagination, sort headers | None | Search field has no search cue (I-6); pagination glyphs (I-3). Tables have no row actions (rows open by their code link), so view/edit/delete/more icons would add controls that don't exist |
| Dropdown menus | `ui/dropdown-menu.tsx` | Lucide check, chevron, circle | Not used by any page yet; primitive already correct |
| Dialogs | `ConfirmAction`, `ui/dialog`, `ui/alert-dialog`, `ui/sheet` | Close `X` | Correct; close buttons have an `sr-only` name |
| Empty, error and success states | `EmptyState`, `EmptyRow`, `error.tsx`, `not-found.tsx`, `ActionForm` messages | None | Success and error messages differ by colour only (I-2) |

**Checklist from the brief:**

1. **Missing icons:** I-2, I-5 to I-9 and I-11 to I-14.
2. **Emoji:** none found.
3. **Placeholder icons:** none. The browser's disclosure triangle and the text glyphs are the nearest thing (I-3, I-4).
4. **Inconsistent styles:** font glyphs next to Lucide line icons (I-3, I-4).
5. **Inappropriate semantics:** none in the 7 existing icons.
6. **Icon-only buttons without a name:** none. The menu button has `aria-label`, dialog closes have `sr-only` text, and pagination links have `aria-label`.
7. **Repeated implementations to standardise:** 31 hand-written back links (I-3), 14 disclosure summaries (I-4), and the module-to-icon choice, which must be the same in the sidebar, dashboard and actions (I-11).

## 2. Inventory: what the app uses today

**Lucide icons: 7 uses.**

- 5 are inside shadcn primitives: the select chevron, dialog and sheet close buttons, dropdown checks and the checkbox.
- 2 are in app code: `MenuIcon` on the mobile menu button, and one `FileTextIcon` next to the signed-PO file on the purchase request page.

**Text characters standing in for icons:**

| Glyph | Where | Count |
|---|---|---|
| `←` | "Back to …" links above record headers | 31 |
| `‹` `›` | Pagination previous and next | 2 |
| `↑` `↓` `↕` | Sortable column headers (purchase requests) | 3 states |
| Browser's own `▶` marker | `<details>` disclosures ("Add an item", "Record invoice", …) | 14 |

**Drawn with CSS, and right as they are:**

- The dot in each status badge.
- The stage-line stations.
- The "Next" bullet.
- The notification count.

**Arrows that are part of the content, not icons, and stay:**

- `→` in audit history ("Status: Draft → Submitted") and in license renewals (old date → new date).
- `×` in quantity × price.

## 3. Findings

### P1: Major

**I-1. No icon specification in the design system.**
- Location: `docs/design/03_*`.
- Impact: every icon added so far was improvised: one file icon on one page, chevrons only inside shadcn parts. Without size, stroke, colour and usage rules, the next 50 icons will drift the same way.
- Recommendation: add the specification in §5 to the design system before any icon goes in.

**I-2. Form results signal success and failure by colour alone.**
- Location: `action-form.tsx` (the message after every submit, app-wide).
- Impact: "Saved." and an error differ only in green or red text. The words help, but many errors don't say they are errors ("Amount is more than the outstanding…"). The design rule "never colour alone" (Phase 3) is broken in the most-used component.
- Standard: WCAG 1.4.1, use of colour.
- Recommendation: a leading `CircleCheck` for a success message and `CircleAlert` for an error, 16px, in the message's own colour. The roles `status` and `alert` stay.

### P2: Minor

**I-3. Text glyphs used as interface icons.**
- Location: 31 back links (`←`), pagination (`‹ ›`), sort headers (`↑ ↓ ↕`).
- Impact:
  - These glyphs come from the font, so their weight, size and vertical alignment differ from the Lucide chevrons in the same views. `‹ ›` are especially small and light at 14px.
  - Screen readers can announce the `←` in back-link names ("left arrow Requirements").
- Recommendation:
  - `ArrowLeft` for back links.
  - `ChevronLeft` and `ChevronRight` for pagination. The existing `aria-label`s stay.
  - `ArrowUp` and `ArrowDown` for an active sort, and `ChevronsUpDown` for a sortable column. `aria-sort` stays.

**I-4. Disclosures use the browser's triangle.**
- Location: 14 `<details>`.
- Impact: a filled, platform-dependent triangle sits next to Lucide's line chevrons on the same page.
- Recommendation:
  - Hide the native marker and use `ChevronRight`, rotating to point down when open.
  - Respect `motion-safe`.
  - Keep `<summary>` text exactly as it is, because the e2e tests open disclosures by that text.

**I-5. The sidebar is 23 text-only links in 8 groups.**
- Location: `sidebar-nav.tsx`.
- Impact: Procurement users jump between Requirements, Purchase requests, Purchase orders, Invoices and Payments all day. With text only, every jump is a read. A consistent icon in front of each label makes the list scannable by shape (as in Linear), and costs no width.
- Recommendation: one 16px icon per item, muted, turning to foreground when the item is active. The mapping is in §6.

**I-6. Actions you recognise by their icon have none.**
- Location:
  - Upload, in the documents panel.
  - Print, on reports.
  - Draft AWB sheet.
  - Sign out.
  - The Notifications link.
  - The search field.
  - "New …" page actions.
  - "Log activity".
- Impact: these are the conventional, scan-by-shape actions. Without icons they look the same as save buttons.
- Recommendation: a leading icon on these only. Primary "do the work" buttons stay text-only: Save, Record payment, Submit, Approve, Issue, Close PO. The icon goes before the label, at 16px with a 6px gap, using the existing `has-[>svg]` padding.

**I-7. Files have no file affordance.**
- Location:
  - The document list in `documents-panel.tsx`.
  - Payment-proof links on the invoice page.
  - Invoice PDFs.
- Impact:
  - A file link looks the same as a link to a record, so users can't tell "opens a download" from "goes to a page".
  - Phase 3 already planned an icon here.
  - The one file icon that exists, on the purchase request page, is inconsistent with the rest.
- Recommendation: a leading `FileText` on each file name, 16px, muted. Reuse it on the purchase request page.

**I-8. Notices have no icon.**
- Location: the only `Alert` in use (different currencies on the comparison page), and the warning-style inline notes (cancelled reasons, voided payments).
- Recommendation: `Info` for information and `TriangleAlert` for a warning. `ui/alert.tsx` already reserves the grid column for a leading svg.

**I-9. Saving shows no progress cue.**
- Location: `SubmitButton`, which switches to "Saving…".
- Recommendation: add a 16px `LoaderCircle` with `motion-safe:animate-spin`. Reduced motion leaves it still, and the text change keeps the state clear.

**I-11. The dashboard doesn't reuse the module icons.**
- Location: "Needs you" group headings.
- Impact: once the sidebar carries icons, the same module showing up in a "Needs you" group should carry the same icon, so a glance connects the waiting work to where it lives.
- Recommendation: an optional `icon` on `Section`, used for the dashboard groups only, taken from the same module map as the sidebar.

**I-12. KPI tiles on the management overview are links without an affordance.**
- Recommendation: a trailing `ChevronRight`, muted, at the tile's top right. It says "opens the list behind this figure", which the page description promises.

**I-13. Workflow actions all look the same.**
- Location: submit, accept, reject, approve, record quotation, compare, create purchase request, record invoice, record payment, record arrival, accept services, inspection, issue, transfer, delete draft.
- Impact: the brief asks for icons that help users understand these steps. One consistent icon per workflow step, the same wherever that step appears, lets someone spot the step's button on any page.
- Recommendation: a leading icon from a shared action map on these buttons only. Generic Save, Search, Apply and Cancel stay text only, and so do the "Cancel…" and "Withdraw…" triggers: the dialog behind them carries the warning.

**I-14. Password fields can't be revealed.**
- Location: login, set password (two fields), the license credential secret.
- Recommendation: an eye toggle inside the field (`Eye` / `EyeOff`), named by hidden text rather than `aria-label`. An `aria-label` containing "password" would also match the e2e tests' `getByLabel("Password")`.

### P3: Polish

**I-10. Icon-only buttons have no visible name.**
- Location: the mobile menu button and the dialog close buttons.
- They have `aria-label`, so this is not an accessibility failure.
- Recommendation: a Tooltip on hover or focus, which Phase 3 asked for. Touch users keep the label.

## 4. Where icons don't go (decided, not missed)

Following Impeccable's Operate guidance ("brand lives in precise details") and the Phase 2 rule against decoration:

- **Section headings, page titles, empty states and the "Needs you" groups.** An icon there adds no information. The count and the wording do the work.
- **Status badges and the stage line.** They already have one consistent marker: a dot, or stations. Adding per-status icons would create a second, competing code.
- **Table cells and figures.** Money, quantities and dates stay clean.
- **Primary action buttons.** One clear verb is enough. Icons on every button flatten the hierarchy.
- **The brand mark.** It is unchanged.

## 5. Proposed icon specification (for the design system)

| Rule | Value |
|---|---|
| Library | `lucide-react` only, imported one icon at a time (`import { ArrowLeft } from "lucide-react"`). No custom SVG or emoji, and no text glyphs as icons |
| Size | `size-4` (16px) next to 14px text: buttons, links, nav, messages. `size-3.5` (14px) next to 12–13px meta text. Never larger in the app UI |
| Stroke | **1.75**, set once in `globals.css` on the `lucide` class. Geist at 14px is light, and Lucide's default 2 reads heavier than the text beside it. Pick by looking at screenshots of 1.75 against 2 |
| Colour | `currentColor`, so the icon inherits its label's colour. Muted where the label is muted. Status colours only in messages and notices |
| Alignment | `inline-flex items-center` with `gap-1.5` in links and `gap-2` in buttons, plus `shrink-0`. The icon always comes before the label, except the disclosure chevron and "Show all"-style forward links |
| States | Icons follow the control's state, so there are no separate icon hover colours. The disclosure chevron rotates 90° when open (`motion-safe`, 150ms) |
| Accessibility | Decorative by default: Lucide adds `aria-hidden`. Icon-only controls need `aria-label` and a Tooltip, and keep a hit target of at least 32px (24px minimum, WCAG 2.5.8). Meaning never depends on the icon alone |
| Where | §3 I-2 to I-9 and §6. Not in the places listed in §4 |

## 6. Proposed sidebar mapping

| Item | Icon | Why |
|---|---|---|
| Needs you | `Inbox` | Work waiting on you |
| Management overview | `Gauge` | Read-only status |
| Notifications | `Bell` | Convention |
| Requirements | `ClipboardList` | A list of needs |
| Purchase requests | `FileSignature` | Raised for a paper signature |
| Purchase orders | `ShoppingCart` | The order itself |
| Projects | `FolderKanban` | Grouped work |
| Activities | `MessageSquareText` | Meetings, calls and notes |
| Action items | `ListTodo` | Tasks |
| Shipments | `Truck` | Convention |
| Receiving | `PackageCheck` | Arrival and inspection |
| Stock on hand | `Boxes` | Stock |
| Stock movements | `ArrowLeftRight` | In and out |
| Assets | `HardDrive` | Serial hardware |
| Licenses | `KeyRound` | Software keys |
| Invoices | `Receipt` | Convention |
| Payments | `Banknote` | Money out |
| Reports | `ChartColumn` | Reports |
| Vendors | `Store` | Suppliers |
| Products | `Package` | Catalogue item |
| Locations | `Warehouse` | Storage places |
| Users & roles | `Users` | Convention |
| Companies | `Building2` | Legal entities |
| Lists | `ListChecks` | Reference lists |
| Audit log | `History` | Change history |

Other icons proposed in §3:

- Back: `ArrowLeft`.
- Pagination: `ChevronLeft`, `ChevronRight`.
- Sort: `ArrowUp`, `ArrowDown`, `ChevronsUpDown`.
- Disclosure: `ChevronRight`.
- Messages: `CircleCheck`, `CircleAlert`.
- Notices: `Info`, `TriangleAlert`.
- Saving: `LoaderCircle`.
- Actions: `Upload`, `Printer`, `LogOut`, `Search`, `Plus`, `FileText`.

## 7. Risks for implementation

- **E2E selectors.** Lucide icons are `aria-hidden`, so link and button names don't change. Examples: "Issue" exact, `summary` "Record invoice", "Upload". Exact-text status checks are not touched.
- **`form-fields.tsx`.** Its select chevron is already Lucide. A search icon inside the input belongs in `ListToolbar`, so that file needn't change.
- **Server components.** Lucide icons render on the server. The existing `FileTextIcon` in a server page proves this works here. The stroke is set by CSS, not through `LucideProvider`, which needs React context.
- **Bundle.** Each icon is imported on its own, about 30 icons in all. The cost is small.

## 8. Summary

| Severity | Count | Items |
|---|---|---|
| P0 | 0 | — |
| P1 | 2 | No icon spec (I-1). Form results use colour alone (I-2) |
| P2 | 11 | Text-glyph icons (I-3), native disclosure markers (I-4), text-only sidebar (I-5), missing action icons (I-6), files without a file icon (I-7), notices without icons (I-8), no saving cue (I-9), dashboard without module cues (I-11), KPI tiles without an affordance (I-12), workflow actions alike (I-13), password reveal (I-14) |
| P3 | 1 | Tooltips for icon-only buttons (I-10) |

What already works:

- One library, already installed.
- No emoji and no stray SVG.
- shadcn primitives already use Lucide correctly.
- The status code (dot plus word) and the stage line are consistent and must not get a second marker.
- The button component already handles icon padding and sizing.

## 9. Implementation priorities

1. **Foundation:** one icon map (modules, workflow actions, states), `BackLink`, the disclosure chevron. Everything else draws from these, which is what keeps the set consistent (I-1, I-3, I-4).
2. **Feedback:** form result icons, the saving spinner and notice icons (I-2, I-8, I-9). These are the accessibility fixes.
3. **Navigation and dashboard:** sidebar, header, "Needs you" groups and KPI tiles (I-5, I-6, I-11, I-12).
4. **Workflow and module actions:** I-6, I-7 and I-13.
5. **Forms:** search field cue and password reveal (I-6, I-14).
6. **Tooltips for icon-only controls (I-10):** after review, not needed. Every icon-only control (menu, close, previous and next page, password reveal) is a universal symbol and has a name, and the brief asks for tooltips on ambiguous controls only.

