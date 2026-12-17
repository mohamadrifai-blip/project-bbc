# 03 · Design system: "Ledger, refined" (Direction B)

This document is the rulebook for every screen in Phases 4 and 5. It builds on the existing Ledger system in `docs/DESIGN.md` and replaces it where they disagree; Phase 4 updates `docs/DESIGN.md` to point here.

The other Phase 3 documents:
- Tokens: [03_TOKEN_SPECIFICATION.md](03_TOKEN_SPECIFICATION.md)
- Every component, kept or new: [03_COMPONENT_INVENTORY.md](03_COMPONENT_INVENTORY.md)
- How to build it: [03_IMPLEMENTATION_GUIDE.md](03_IMPLEMENTATION_GUIDE.md)

## 1. Principles

These are the ones from PRODUCT.md, turned into rules a reviewer can check.

1. **Show the work, not only the record.** Every list of procurement records has a *Where it is* column (stage line) and a *Next* column (step and owner). Every detail page states the next step in one sentence under its header.
2. **One primary action per view.** One filled button per page header and per task row. Secondary actions are outline buttons. Destructive and rare actions go behind ⋯ and always confirm.
3. **Money is exact.** Currency is always shown, figures are tabular and right-aligned, and totals in different currencies are never added or converted. "Lowest" compares within one currency.
4. **Rules, not boxes.** Sections are a heading and a 1 px rule. A bordered box is allowed only for the money summary, a dialog or sheet, a popover, and the empty state of a whole page.
5. **Paper is the record of authority.** Signatures happen on paper and are recorded here. The UI shows them as dated stamps that link to the evidence document.
6. **Never colour alone.** Every tone comes with a word. Every stage dot comes with a label. Every chart comes with numbers.

## 2. Page anatomy

### List page

```
Breadcrumb                                              (top bar, 48 px)
H1 title                                   [Primary action]
[Chip · n] [Chip · n] [Chip · n] [All · n]      [Search…] [Filter]
──────────────────────────────────────────────────────────────────
Code ▲      For                 Vendor     Total      Where it is      Next
PR-…  r2    Door controllers    Delta…     1,600.00 USD ●●●●●◉○○ PO    ● Vendor ships · Vendor
──────────────────────────────────────────────────────────────────
1–6 of 6                                                ‹ 1 ›
```

- Chips are saved filters with live counts. The first chip is the role's own queue ("Needs you").
- Search covers every text column the table shows, not only the code. This addresses audit #11.
- Sort is by URL parameter on the columns marked ▲▼. Pagination is server-side, which fixes the silent truncation in audit #7. See the implementation guide, §6.

### Detail page

```
CODE · Record type
H1 plain-language name                  [Secondary] [Primary] [⋯]
amount · company · source
●───●───●───●───●───◉───○───○   (full-width stage line, lg+)
Next: one sentence saying who does what.
───────────────────────────────────────────────┬──────────────────
Section h2 · count            note             │ Timeline
table / facts / money summary                  │ dated stamps
                                               │ Documents
───────────────────────────────────────────────┴──────────────────
```

- The side column appears at `xl` (1280 px) and stacks below that.
- Edit forms do not sit on the page. "Edit details" opens a **Sheet**. Small, frequent actions ("Record payment", "Add shipment") open a **Dialog**. This fixes the stack of eight cards and nine forms (audit #2).
- A form that is the page's main job still lives on the page, with one section per step. The create pages work this way.

### Home: "Needs you"

- Tasks grouped by kind. Each row has the action, the record, a one-line context, its stage and one button.
- Groups with nothing in them fold into one sentence: "Nothing waiting on: …". They are never empty panels.
- "Waiting on others" follows. Spend figures come last and only for roles that can read commercial data.

## 3. Navigation

- The sidebar stays (`navFor(roles)` unchanged). Groups are in sentence case.
- "Home" is labelled **Needs you** and shows a count. Counts show on items whose queue is non-empty.
- The count uses `text-primary font-semibold` when the queue is the user's own, and `muted-foreground` otherwise.
- Under `lg`, the sidebar opens as a left **Sheet** from a menu button in the top bar. That replaces `CompactNav`, the 21-item strip (audit #5).
- A **skip link** ("Skip to content") is the first focusable element and targets `<main id="content">`.
- Global search is a top-bar field that filters by code across records, and the `/` key focuses it. A ⌘K command palette is **deferred**: it would add `cmdk`, and the search field covers the need for 5–15 users.
- Every page sets a `title` through metadata, with the template `%s · Procurement Hub` (audit #15).

## 4. Tables

| Rule | Spec |
|---|---|
| Row height | 44 px, one primary line plus an optional `text-xs muted` sub-line |
| Header | 36 px, sentence case, 12 px, `muted-foreground`, no fill; sticky inside its scroll container |
| Codes | `<Code>` link in the first column; the row itself is not clickable |
| Numbers | Right-aligned and `tabular`. Money as `1,600.00 USD`, with the currency code after it in `muted` |
| Empty cell | `—` in `muted-foreground`, never blank |
| Overflow | The table scrolls inside its own `overflow-x-auto` container, with the first column sticky. The page never scrolls sideways. |
| Under 640 px | Each row becomes a stacked block: code and status, title, then a pair of key figures |
| Hover | `bg-row-hover`. The current or selected row gets `bg-row-selected` |
| Empty table | One sentence plus the action that fills it, e.g. "No quotations yet. **Record quotation**" |
| Loading | Skeleton rows at the real row height (5 rows), no spinner |
| Bulk select | **Not added.** No workflow today needs it. Revisit if volume grows. |

## 5. Forms

- Labels go above fields. A required field has a visible "Required" in the label, not just an asterisk. Help text sits under the field in `text-xs muted`.
- Errors appear under the field, `aria-describedby` links them, and focus moves to the first error. The form-level error is the existing `ActionForm` alert.
- Selects stay **native** (`NativeSelect` and `SelectField`), keeping the recent change in the working tree. They're fast, accessible and work on mobile.
- Layout is one column inside dialogs and two columns at `md`+ on pages. Money and quantity inputs are right-aligned, with the unit or currency as an inline suffix.
- The submit button sits bottom-left, aligned with the fields. Cancel is a ghost button beside it. Pending text says what is happening ("Recording…").

## 6. Status, stage and decisions

| Element | Look | When |
|---|---|---|
| **StatusBadge** | 6 px dot plus word, `rounded-full`, tone background | A record's own status (PO *Issued*, invoice *Partially paid*) |
| **StageLine compact** | 8 dots, 7 px, 9 px connectors, label to the right in `text-table muted` | List rows (*Where it is* column) |
| **StageLine full** | 8 labelled stations across the content width | Detail page header, `lg`+. Under `lg` it is replaced by "Stage 6 of 8 · PO" |
| **NextStep** | Dot plus action in `font-medium`, owner on the sub-line; "You" when it is the viewer's role | *Next* column, the "Next:" sentence |
| **DecisionStamp** | Bordered, `rounded-sm`, 11 px caps word plus mono date (`SIGNED · 16·12·26`); success or danger tone; **not rotated** | Timeline entries for signatures and rejections, linking to the evidence document |

Station states:
- *Done*: filled with `stage-done`.
- *Current*: hollow with a 3 px `stage-current-halo` ring.
- *To do*: hollow with a `stage-todo` outline.
- *Failed*: hollow with a danger outline, used for a rejected PR at Signature.

The label always names the **current** step ("Signature", not "Signed").

How a stage is derived from existing data, per record type, is in the implementation guide, §5. It uses **no schema change**.

## 7. Money and quantities

- **MoneySummary**: one bordered box with 4 figures (Total · Invoiced · Paid · Not yet invoiced or Outstanding), each with its currency. Under it, one line lists any zero cost components: "No discount, tax, shipping or other costs."
- **RuledTotals**: a right-aligned block with subtotal, components and total. The grand total sits above a **double rule**. Used under line tables and in the print view.
- **StockMeter**: a bullet bar of on-hand against twice the minimum, with a 1.5 px tick at the minimum. The bar is ink, or `tone-warning-fg` when below minimum. The figures "6 / 10" always sit beside it, and there is no meter when no minimum is set.
- **ProgressFraction**: "0 / 8 received" plus a meter without a tick. Used on PO lines and shipments.

## 8. Feedback and states

| State | Pattern |
|---|---|
| Action result | The existing `ActionForm` inline message (`role="status"` or `alert`). There is no toast library. A dialog closes on success, and the page shows the result message at the top of the changed section for 6 s. |
| Destructive action | **AlertDialog** that names the record and its consequence. The button repeats the verb ("Cancel PO-X16G3"). It replaces the `<details>` reveal (20 uses). |
| Loading (route) | `loading.tsx` per segment, as a skeleton of the real layout. There is one generic `loading.tsx` at `(app)` today. |
| Error (route) | `error.tsx`: what happened in plain words, a retry button and a link home. No stack trace. |
| Not found / forbidden | Existing `not-found.tsx`. A forbidden record shows the same not-found page, so it doesn't reveal that the record exists (consistent with RLS). |
| Empty list | One sentence plus the action that fills it, or an explanation of why the user can't act ("Only Procurement records quotations"). |
| Truncated list | Never silent: the pagination footer always shows "x–y of N". |

## 9. Accessibility (WCAG 2.2 AA)

- **Focus**: 2 px solid ring in the `ring` colour (5.6:1) with a 2 px offset, on every interactive element, keyboard only (`focus-visible`).
- **Contrast**: every pair in the token spec is measured, and none is below 4.5:1 for text or 3:1 for UI parts.
- **Target size** ≥ 24 px. Controls are 40 px on coarse pointers.
- **Landmarks**: `header`, `nav[aria-label="Main"]`, `main#content`, and a skip link. One h1 per page. h2 per section.
- **Stage line**: `role="img"` with `aria-label="Stage 6 of 8: PO. Next: vendor ships."`. The dots are `aria-hidden`.
- **Tables**: `<th scope="col">`. Sortable headers are buttons with `aria-sort`. The sticky first column keeps the row's code visible while scrolling.
- **Dialogs and sheets** come from Radix: focus trap, Esc to close, focus returns to the trigger.
- **Status changes** announce through `role="status"`.
- **Motion** respects `prefers-reduced-motion` (token spec §7).

## 10. Writing

- Sentence case everywhere.
- Buttons are verb plus object ("Record payment", not "Submit").
- Status labels describe the state from the reader's side ("Awaiting signed PO").
- Empty states say what to do next.
- Never show internal decision IDs (D-09, BR-54) or milestone names in the UI (audit #15).
- Dates use the `16 Dec 2026` style, in Jakarta time, through `lib/format.ts`.

## 11. What the system deliberately leaves out

These were all considered and dropped on purpose:
- dark mode;
- a command palette (`cmdk`);
- TanStack Table and bulk selection;
- a toast library;
- charts on the home page;
- KPI tiles;
- rotated stamps;
- gradients, glass or shadows on resting surfaces;
- entrance animation on data.
