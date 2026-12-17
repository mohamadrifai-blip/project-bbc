# 03 · Component inventory

This document lists every component the redesign touches: what exists, what changes, what is added, and in which phase. The usage counts come from `grep` over `src/app` on 16 Dec 2026.

How to read the **Action** column:
- **Keep**: no change.
- **Restyle**: classes or variants change; the API stays.
- **Extend**: new optional props; existing calls keep working.
- **Add**: a new file.
- **Retire**: callers move away from it during rollout.

## 1. shadcn/ui primitives (`src/components/ui/`)

| Component | Today | Action | Change | Phase |
|---|---|---|---|---|
| `button.tsx` | 6 variants, 8 sizes | Restyle | `default` hover → `bg-primary-hover`; `destructive` hover → `bg-destructive-hover`; default size `h-8` (32 px) with `pointer-coarse:h-10`; `lg` becomes `h-9`; focus becomes `focus-visible:ring-2 ring-ring ring-offset-2`. Variant names are unchanged. | 4 |
| `input.tsx` | `border-input` (1.4:1) | Restyle | Through the token only (`--input` becomes 3.6:1); `h-8`; the same focus ring | 4 |
| `checkbox.tsx` | Radix | Restyle | Through the token only | 4 |
| `label.tsx` | Radix | Keep | — | — |
| `table.tsx` | Uppercase head, `bg-muted/70` header | Restyle | Head: sentence case, 12 px, `h-9`, no fill. Row: `h-11`, `hover:bg-row-hover`, `data-[state=selected]:bg-row-selected`. Cell: `text-table px-3`. The container keeps `overflow-x-auto`. Add a `sticky` prop on the first column. | 4 |
| `badge.tsx` | 2 uses | Keep | `StatusBadge` stays the status component; `Badge` is used only for counts | — |
| `card.tsx` | **83 uses in 37 files** | Restyle, then retire per page | `shadow-sm` removed, `rounded-lg`, `py-5`. Pages move from Card to `Section` during rollout (principle 4). Card stays for the money summary and empty states. | 4–5 |
| `dialog.tsx` | — | **Add** (`npx shadcn add dialog`) | Uses the installed `radix-ui` | 4 |
| `alert-dialog.tsx` | — | **Add** | Replaces the 20 `<details>` reveals for destructive actions | 4 |
| `sheet.tsx` | — | **Add** | Edit forms; mobile navigation | 4 |
| `dropdown-menu.tsx` | — | **Add** | The ⋯ row and page action menu | 4 |
| `tabs.tsx` | — | **Add** | Only where a page has independent views (Settings, Reports). Not used to hide a detail page's sections. | 5 |
| `tooltip.tsx` | — | **Add** | Icon-only buttons, plus the stage dot label on hover (the label is also in `aria-label`) | 4 |
| `alert.tsx` | — | **Add** | Page-level notices, e.g. "Two currencies, totals never converted" on comparison | 4 |
| `skeleton.tsx` | — | **Add** | `loading.tsx` layouts | 4 |
| `separator.tsx` | — | **Add** | Section rules, menus | 4 |
| `select.tsx` (Radix) | — | **Not added** | Native selects stay (design system §5) | — |
| `command.tsx` | — | **Not added** | It would need `cmdk`; deferred | — |
| `sonner` / toast | — | **Not added** | It would add a dependency; inline results are used instead | — |

All the added primitives come from shadcn's registry and import from the `radix-ui` package that is already installed. **No new runtime dependency.** Check with `git diff package.json` after each `shadcn add`.

## 2. Shared app components (`src/components/`)

| Component | Uses | Action | Change | Phase |
|---|---|---|---|---|
| `page-header.tsx` | 54 | Extend | Optional `code`, `meta`, `stage` and `next` props. `title` becomes the plain-language name. Actions keep their slot. Margin `mb-6`. List pages use the `text-xl` title; detail pages use `text-2xl`. | 4 |
| `status-badge.tsx` | 22 (+ 71 via `Status`) | Keep | Already matches the spec: dot, word and tone | — |
| `status.tsx` | 71 | Keep | — | — |
| `code.tsx` | 27 | Keep | — | — |
| `list-toolbar.tsx` | 15 | Extend | Optional `chips` (`{label, href, count, active}`); filters submit on change, so the Apply button goes away (with JS; Apply stays inside `<noscript>`). Add `sort`, `page`, `range` helpers next to `param` and `ilike`. | 4 |
| `action-form.tsx` | 83 | Extend | Optional `onSuccess` so a dialog can close. `submitPendingLabel`. The rest is unchanged. | 4 |
| `form-fields.tsx` | Field 155, SelectField 85, TextAreaField 44 | Restyle | Visible "Required"; `aria-describedby` for help and error text; `suffix` for units and currency. **Wait until your uncommitted change to this file is committed** before Phase 4 edits it. | 4 |
| `sidebar-nav.tsx` | 1 | Restyle and extend | Sentence-case groups; `count` per item; `CompactNav` becomes `MobileNav` (Sheet) | 4 |
| `audit-history.tsx` | 16 | Replace in place | Becomes `ActivityTimeline` (below), same props, same role gate (admin, approver). Raw JSON diffs turn into field-level sentences. | 4 |
| `documents-panel.tsx` | 12 | Restyle | File-row list (icon, name, class, size, uploader, date); upload goes into a Dialog | 5 |
| `receiving-progress.tsx` | 1 (2 calls) | Restyle | `ProgressFraction` per line; status through `RECEIVED_STATE`/`SHIPMENT_STATUS` labels (today it shows the raw `status.replace("_"," ")`); ETA through `formatDate` | 5 |
| `purchase-orders-panel.tsx` | — | Restyle | Uses `StageLine` and `NextStep` columns | 4 |
| `requirements-table.tsx` | — | Restyle | Adds *Where it is* and *Next* | 5 |
| `action-items.tsx` | 3 | Restyle | `NewActionItem` `<details>` becomes a Dialog | 5 |
| `brand-mark.tsx` | — | Keep | — | — |

## 3. New domain components (`src/components/`)

Each one is a server component unless marked *client*. None of them fetches data; pages pass data in.

| Component | Props (sketch) | Replaces | Used on | Phase |
|---|---|---|---|---|
| `Section` | `title`, `count?`, `aside?`, `children` | Most of the 83 `Card` uses | All detail pages | 4 |
| `StageLine` | `stage: Stage` (`{index, state: "active"\|"failed"\|"complete"\|"off", label}`), `variant: "compact"\|"full"` | Nothing (new information) | Lists, detail headers, home | 4 |
| `NextStep` | `step: {action, owner, mine}` | Nothing | Lists, detail headers, home | 4 |
| `AgeCell` | `since: string` (date) | Nothing | Work lists | 4 |
| `DecisionStamp` | `decision: "approved"\|"rejected"`, `date`, `href?` | Text rows in the approval history | Timeline | 4 |
| `ActivityTimeline` | Same props as `AuditHistory`, plus `approvals?` | `AuditHistory` | PR, PO, invoice, requirement details | 4 |
| `MoneySummary` | `currency`, `figures: {label, amount}[]`, `note?` | Arithmetic cost strings (audit #9) | PR, PO, invoice | 4 |
| `RuledTotals` | `currency`, `rows`, `total` | Same | Under line tables; print | 4 |
| `FilterChips` | `chips` | Status drop-downs on work lists | Lists (through `ListToolbar`) | 4 |
| `Pagination` | `page`, `pageSize`, `total`, `searchParams` | `.limit(200)` / `.limit(500)` with no notice (audit #7) | All lists | 4 (PR list), 5 |
| `EmptyState` | `message`, `action?` | Bare "No x." cells | Lists, sections | 4 |
| `ConfirmAction` *(client)* | `title`, `consequence`, `confirmLabel`, `action` | `<details>` cancel/close forms | PR, PO, invoice, receipts | 4 |
| `RowActions` *(client)* | `items` | Inline secondary buttons | Lists, headers | 4 |
| `MobileNav` *(client)* | `groups` | `CompactNav` | Layout | 4 |
| `SkipLink` | — | — | Layout | 4 |
| `QuotationComparison` | `items`, `quotes` (per-currency lowest computed in the page) | The current comparison table | Requirement comparison | 5 |
| `StockMeter` | `onHand`, `minimum` | Text-only minimum | Inventory, product detail | 5 |
| `ProgressFraction` | `done`, `total`, `unit` | Raw quantities | PO lines, shipments, receiving | 5 |
| `FileList` | `files` | Documents panel rows | Every documents section | 5 |

## 4. Pure helpers (`src/lib/`)

| File | Export | Purpose | Phase |
|---|---|---|---|
| `lib/stage.ts` **(new)** | `stageOfRequirement`, `stageOfPurchaseRequest`, `stageOfPurchaseOrder`, `STAGES` | Pure functions from already-loaded rows to `Stage` and `NextStep`. Mapping in the implementation guide, §5. Unit-tested with vitest. | 4 |
| `lib/format.ts` | `formatAge` **(add)** | "0 d", "26 d" from a date in Jakarta time | 4 |
| `lib/status.ts` | — | Unchanged. The stage helpers read it. | — |

## 5. Retired during rollout

| Thing | Count today | Replaced by |
|---|---|---|
| `<details>` disclosure forms | 20 in 10 files | `ConfirmAction` (destructive), `Dialog` (create/add), `Sheet` (edit) |
| `CompactNav` | 1 | `MobileNav` |
| Card-per-section on detail pages | ~73 `CardHeader` | `Section` |
| Apply button on filter bars | 15 | Submit on change, with Apply kept in `<noscript>` |
| Uppercase table heads | all tables | Sentence case |
