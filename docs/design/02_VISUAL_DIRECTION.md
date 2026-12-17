# 02 · Visual direction: three options

Phase 2 of the UI/UX redesign. This document defines three directions, A, B and C. [02_VISUAL_COMPARISON.md](02_VISUAL_COMPARISON.md) measures them against each other, and [02_SELECTED_DIRECTION.md](02_SELECTED_DIRECTION.md) recommends one.

No application code changed in this phase.

## How the mockups were made

- **Where they live.** `docs/design/mockups/` holds one HTML page, one stylesheet and one data file. Open it with `?d=a|b|c` and `?s=dashboard|prs|compare|po|inventory`. It runs through the `design-mockups` entry in `.claude/launch.json`, a static server on 127.0.0.1:4310.
- **Screenshots.** The 15 frames are in `docs/design/screens/phase2/`, captured at 1440 × 900 full page with the project's Playwright.
- **Data.** The data comes from the **local seed database**: requirements, quotations, PR-2026-0002 and its two approvals, PO-X16G3, stock on hand and invoices.
  - A few rows are **illustrative**. They show states the seed lacks: a draft PR, a PR awaiting signature, a rejected PR, a product below minimum and one out of stock.
  - Each illustrative row has a † on screen and `illustrative: true` in `data.js`. None of them was written to the database.
- **Plain HTML on purpose.** The mockups are not React. They exist to compare directions cheaply. Phase 3 turns the chosen one into shadcn tokens and variants.

## Skills used, and what they actually contributed

| Skill | Installed | Used for | Kept | Rejected |
|---|---|---|---|---|
| UI UX Pro Max | yes | `--design-system` for three queries, plus `--domain` for charts, UX and the shadcn stack | Data-dense pattern (row highlight, filters), flat style (no shadows or gradients, 150–200 ms hover), status never shown by colour alone, bullet chart for target versus actual, stat instead of a chart under 4 points, bulk actions through a checkbox column | Landing-page patterns, glassmorphism, orange CTA, teal primary, Fira and Plus Jakarta pairings. They don't fit an internal ledger tool. A DataTable built on TanStack Table needs a **new dependency**; Phase 3 decides that. |
| Impeccable | yes (v4.11.0) | `PRODUCT.md` (init), Operate-mode rules, `concept-seed --scope direction --mode operate` | The world supplies only type, palette, density and one signature move. Nav model and controls stay conventional. The challengers' verdicts are below. | Nothing |
| Web Design Guidelines | **no**, not installed | Not used | — | Its scope was covered by Impeccable's audit rules and by measurement: contrast and overflow scripts. |

### Impeccable concept seed: how the roll and the brief were reconciled

Impeccable dealt a seed: `2ba98d7e3f216ab98b0e2adb92edda88`, assigned index 4. It asks for a list of seven "worlds" taken from the users' own surroundings, and the assigned one gets built.

The brief pins three named directions and the aesthetic (neutral surfaces, restrained blue). Impeccable's own rule is that a brief-pinned decision beats the roll. So:

- **Direction C** is the build from the roll.
- **Directions A and B** come from the brief's positions.

Here is the grounded list, ordered by how strongly it resonates with this team:

1. **The printed, signed purchase order**, with its boxed header fields and ruled totals. It becomes **A**.
2. **The approval stamp and signature register**: decisions are made on paper, then dated. It becomes **B's stamp**.
3. The bank remittance advice or statement of account.
4. **The departures board and railway timetable**: what leaves next, from where, and how late. *Assigned.* It becomes **C**.
5. The warehouse bin label.
6. The air waybill and shipping manifest.
7. The goods-received note, carbon copy.

Each challenger was fused against the users' needs and product clarity, then given a verdict:

| Challenger | Verdict | What it gave |
|---|---|---|
| Midnight transit diagram (wayfinding) | **Wins in B** | B's **stage line**: each record's eight procure-to-pay stages drawn as stations on one line. It answers audit issue #1, "where is it and who has it". |
| Crouwel grid specimen | Competitive, fused into A | A's **form grid**: header fields as ruled boxes on a 4-column grid. |
| Ikeda datamatics | Declined | Raise: *every figure carries its unit or currency and sits on a tabular baseline.* All three directions do this. |
| Doujin event catalog | Declined | Raise: *the record code is the handle.* PR, PO and REQ codes are always monospaced and always the link. |
| Emigré bitmap specimen | Declined | Raise: *one family, weights carry hierarchy.* No display face. |
| RW centre-rail reference setting | Declined | Raise: *hanging labels.* Facts sit in a two-column label/value list, not in cards. B's Details and C's side panel use it. |

---

## A · Modern Enterprise: "the commercial document"

The app reads like the paper it replaces: a dark navy rail, boxed field grids, a ruled totals block and uppercase section labels. It is the most familiar direction to anyone who has used SAP or Oracle, and the most formal.

| Aspect | Definition |
|---|---|
| **Palette** | Canvas `#f3f5f8` · surface `#fff` · text `#141c2b` · muted `#576274` (6.2:1 on white, 5.7:1 on canvas) · border `#e1e6ed` / strong `#c9d1dc` · primary `#1f4fa3` · rail `#0f1f3a` with active `#1c3560` and a `#7fb0ff` indicator |
| **Type** | IBM Plex Sans 400/500/600 and IBM Plex Mono. Page title 22/600. Section labels 13/600 uppercase, +0.05em. Table head 11 uppercase, +0.06em. |
| **Navigation** | 248 px dark rail with uppercase group labels and pill counts. A 56 px top bar holds the breadcrumb, global search, notifications and avatar. |
| **Page header** | Title with a subtitle line, actions on the right. On detail pages the status tag sits beside the actions. |
| **Tables** | 46 px rows, 36 px uppercase header on a tinted background, sortable headers, 14 px cell padding. The table always lives inside a bordered panel with a filter bar above it and a pagination footer below. |
| **Forms** | Header fields appear as a **printed form grid**: 4 columns of ruled boxes with uppercase micro-labels. Editing happens in place inside the box. |
| **Cards** | Bordered panels (4 px radius, no shadow), each with a titled header bar. Everything is panelled. |
| **Status** | Tinted tag with a 1 px border in the same hue, square corners (3 px). |
| **Charts** | Bar chart of commitment per month for USD, with IDR stated beside it and never converted. A KPI strip divided by vertical rules. |
| **Interaction** | Conventional: drop-down filter buttons, an Apply step, row actions in an overflow menu. The approval record is in a side panel. |
| **Signature** | Form grid plus the **double-ruled grand total**. |

## B · Refined Productivity: "signed and dated"

A quiet white workspace where the primary view is *what needs you*, and every record shows *where it is on the line*. It continues the current "Ledger" system (Geist, ink-blue) and fixes what the audit found.

| Aspect | Definition |
|---|---|
| **Palette** | Canvas and surface `#fff` · side `#f8f9fa` · text `#17191e` · muted `#626a77` (5.5:1 on white, 5.2:1 on the sidebar) · border `#eceef2` / strong `#dcdfe5` · primary `#2c54c4` · ink `#2c4aa0` for the stage line and the selected chip, which is filled black |
| **Type** | Geist 400/500/600 and Geist Mono. Already shipped in the app, so nothing new to install. Page title 20–22/600 at −0.015em. Section heads 13/600 in sentence case. Table head 12 in sentence case. |
| **Navigation** | 232 px light sidebar with a ⌘K search field on top. Groups in sentence case. **"Home" becomes "Needs you" with a count.** A 48 px top bar holds only the breadcrumb and notifications. |
| **Page header** | Record code above, **plain-language name** as the title, and one meta line (amount · company · source). One primary action, then secondary actions, then a ⋯ menu for destructive ones (close, cancel). |
| **Tables** | 44 px rows with no outer frame; the table sits directly on the page. Quick-filter **chips with counts** (Needs you / Awaiting signature / Signed / All), a filter field and one Filter button. Two signature columns: **Where it is** (stage line) and **Next** (action plus who owns it). |
| **Forms** | Details shown as a label/value list. Edit opens a sheet or dialog from "Edit details", so the page stops being a stack of forms (audit issue #2). |
| **Cards** | Almost none. Sections are separated by a heading and a 1 px rule. The only boxed element is the money summary. |
| **Status** | Coloured dot plus text, in normal text colour. Decisions on the timeline are drawn as **dated stamps** (SIGNED 16·12·26, REJECTED) to show that paper signatures were recorded. |
| **Charts** | Only where they answer a question: the money summary is figures, not a chart, and stock is a **bullet bar against the minimum** with a tick at the minimum. No decorative charts on the dashboard. |
| **Interaction** | Inbox model: each task row has its one action button. Empty queues fold into one line ("Nothing waiting on: …") instead of empty panels. Destructive actions sit behind ⋯ and a confirmation. |
| **Signature** | The **stage line**: 8 stations, done in ink, the current one ringed, the label beside it. It appears small in rows and full width on detail pages, with "Next: …" in a sentence underneath. |

## C · Data-centric Operations: "the departures board"

A dense, top-bar operations console. Every list answers *what's next, who has it and how long it has waited*, using facets and a split-view detail panel. It is the fastest for scanning many rows and the most different from today's layout.

| Aspect | Definition |
|---|---|
| **Palette** | Canvas `#f2f3f5` · surface `#fff` · text `#121518` · muted `#586170` (6.3:1 on white, 5.6:1 on canvas) · border `#e2e5e9` · primary `#1e48b8` · top bar `#16191d` with active indicator `#5b8cff` |
| **Type** | Inter 400–700 and JetBrains Mono. Base 13 px. Page title 16/600. Uppercase 10.5 px labels. Mono for codes and ages. |
| **Navigation** | A 44 px dark **top bar of 7 modules** with counts, plus a 38 px **sub-tab bar** per module. No sidebar. The `/` key focuses search. |
| **Page header** | Compact: title, record count, then tools on the right (search, columns, export, primary action). |
| **Tables** | 34 px rows, 30 px uppercase header, checkbox column for bulk actions, configurable columns. Signature columns **Next / Who / Age**, with age in mono. On a list page, the rows go between a **faceted filter rail** (counts per value) and a **detail panel**. |
| **Forms** | Edits happen in the side panel or inline. The header reads as a key-value list in the side panel. |
| **Cards** | KPI tiles (5 across) on dashboard and detail pages. Bordered boxes with 10.5 px uppercase titles. |
| **Status** | Solid tinted uppercase tag (`ISSUED`, `LOW`, `OUT`) at 10.5 px. |
| **Charts** | KPI tiles; a **meter with a minimum tick** in inventory rows and the PO "received 0 / 8". |
| **Interaction** | Click a row to fill the detail panel without leaving the list. Facets replace drop-downs. Bulk select. Keyboard first. |
| **Signature** | The **departures board**: one "Next actions" table across all open records, with mine highlighted and other people's dimmed. |

---

## What all three share (not up for choice)

These come from the audit and the brief, whichever direction is chosen:

- Semantic tones (neutral, info, success, warning, danger), never shown by colour alone.
- Money always carries its currency. Totals in different currencies are never added together, and "lowest" compares within one currency only.
- Record codes are monospaced and are the link.
- 2 px focus ring in the primary colour (fixes audit #6). A skip link. Tabular figures.
- No gradients, no glass, no decorative illustration. Hover 150 ms, no entrance animation on data.
- shadcn/ui and Radix stay the foundation. Every direction maps onto tokens, variants and layout, and none needs a new component library.
