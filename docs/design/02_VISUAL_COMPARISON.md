# 02 · Visual comparison

This document compares the three directions defined in [02_VISUAL_DIRECTION.md](02_VISUAL_DIRECTION.md) on the same five screens and the same data. Anything measurable was measured with a script, not judged by eye. The judgement calls are marked as such.

## The frames

All frames are 1440 px wide, full page, in `screens/phase2/`.

| Screen | A · Modern Enterprise | B · Refined Productivity | C · Data-centric Operations |
|---|---|---|---|
| Dashboard | [a-1](screens/phase2/a-1-dashboard.png) | [b-1](screens/phase2/b-1-dashboard.png) | [c-1](screens/phase2/c-1-dashboard.png) |
| Purchase requests | [a-2](screens/phase2/a-2-purchase-requests.png) | [b-2](screens/phase2/b-2-purchase-requests.png) | [c-2](screens/phase2/c-2-purchase-requests.png) |
| Quotation comparison | [a-3](screens/phase2/a-3-quotation-compare.png) | [b-3](screens/phase2/b-3-quotation-compare.png) | [c-3](screens/phase2/c-3-quotation-compare.png) |
| PO detail | [a-4](screens/phase2/a-4-po-detail.png) | [b-4](screens/phase2/b-4-po-detail.png) | [c-4](screens/phase2/c-4-po-detail.png) |
| Inventory | [a-5](screens/phase2/a-5-inventory.png) | [b-5](screens/phase2/b-5-inventory.png) | [c-5](screens/phase2/c-5-inventory.png) |

The before screenshots from Phase 1 are in `screens/before/` for side-by-side review.

## Measured

| Check | A | B | C | How |
|---|---|---|---|---|
| Text contrast, lowest in any frame | 5.50:1 | 4.65:1 | 4.50:1 → **fixed to 6.22:1** | Script walks every text node against its effective background, in all 15 frames |
| Muted text on its usual surface | 5.7–6.2:1 | 5.2–5.5:1 | 5.6–6.3:1 | WCAG formula |
| White on primary (buttons) | 7.8:1 | 6.6:1 | 7.9:1 | WCAG formula |
| Horizontal overflow at 1280 px | **3 of 5 frames** (5–45 px) | 0 of 5 | 0 of 5 | `scrollWidth − innerWidth` |
| Horizontal overflow at 1024 px | **5 of 5** (100–301 px) | 3 of 5 (51–144 px) | 1 of 5 (202 px, split view) | Same |
| Table row height | 46 px | 44 px | 34 px | CSS |
| Fixed chrome (rail or bar) | 248 px side + 56 px top | 232 px side + 48 px top | 44 + 38 px top, plus a 220 px facet rail on lists | CSS |
| Bordered boxes on PO detail | 6 panels | 1 (money summary) | 9 (5 KPI tiles + 4 boxes) | Count |
| New dependencies needed | 0 (font swap to Plex) | 0, or `cmdk` if ⌘K is kept (Geist already installed) | 0 (font swap to Inter), and TanStack Table if sortable bulk tables are used | — |

The single sub-AA result was C's logo mark: white on `#2f6bff` at 4.50:1, which rounds to just below the threshold. It was changed to `#2456d6` and the frames were captured again. All three directions now pass AA on text.

## How each answers the Phase 1 top 15

✔ means the mockup shows the fix, ◐ partly, ✕ not addressed. Issues the mockups can't show are left out: #7 silent truncation is functional; #15 tab titles and IDs is copy.

| # | Issue | A | B | C |
|---|---|---|---|---|
| 1 | Stage and next actor invisible | ◐ stage bar in the dashboard only | ✔ stage line plus a **Next** column on every list and detail page | ✔ Next / Who / Age columns |
| 2 | Detail pages are a stack of cards and forms | ◐ fewer panels, still panelled | ✔ sections; edits move into a sheet | ◐ tiles and boxes |
| 3 | Home not prioritised | ✔ "Needs you" panel | ✔ the inbox *is* home | ✔ "Next actions" board |
| 4 | Tables clip | ✕ worst overflow | ◐ fine at 1280, clips at 1024 | ◐ fine at 1280; split view clips at 1024 |
| 5 | Mobile navigation (21 items in a strip) | ✕ no change shown | ◐ sidebar becomes a sheet and ⌘K | ✔ 7 modules fit a phone bar |
| 6 | Focus ring | ✔ shared | ✔ shared | ✔ shared |
| 8 | Comparison unclear | ✔ | ✔ plus "show differences only" | ✔ plus pivot and export |
| 9 | Cost strings and missing currency | ✔ ruled totals | ✔ | ✔ |
| 10 | No confirmations | ◐ ⋯ menu | ✔ destructive actions behind ⋯ | ◐ |
| 11 | Search, filter, sort | ✔ filter bar | ✔ chips with counts | ✔ facets with counts |
| 12 | Activity history raw | ◐ list | ✔ timeline with stamps | ✔ compact log |
| 13 | Inventory actions buried | ✔ toolbar | ✔ row action when below minimum | ✔ actions in the detail panel |
| 14 | Empty states | ◐ one line | ✔ empty queues fold into one sentence | ◐ footer line |

Totals, counting ✔ = 1 and ◐ = ½: **A 8.5 · B 12 · C 11** (of 13).

## Judgement against the brief and PRODUCT.md

*These are design judgements, not measurements.*

| Criterion | A | B | C |
|---|---|---|---|
| "Neutral surfaces, restrained blue" | Navy rail is heavier than "restrained" | Closest match | Dark top bar; blue used sparingly |
| "Avoid excessive cards" | Panels everywhere | Fewest boxes | KPI tiles plus boxes |
| "Data-dense without clutter" | Spacious, tall rows | Dense where it matters (lists), calm detail pages | Densest; risks clutter with facets, panel and 10 columns |
| Primary user, Procurement at a desk (PRODUCT.md) | Fits | **Best**: an inbox matches "what do I do next" | Best for a Warehouse or Finance clerk scanning many rows |
| Team size, 5–15 people, low volume (8 POs in seed) | Fine | Fine | Facets and bulk select are tuned for volume the team doesn't have yet |
| Continuity with the shipped "Ledger" system | New font, new rail | **Same fonts, same ink-blue**, fixes layered on top | New font, new nav model |
| Change to shadcn layout primitives | Sidebar recoloured | Sidebar kept; Sheet and Dialog added (from the installed radix-ui) | Sidebar removed; new top-nav and split-pane layout |
| Risk to existing role-based nav (`navFor(roles)`) | Low | Low | Medium: groups must be remapped to 7 modules plus sub-tabs |
| Implementation size (Phase 4–5) | M | **S–M** | L |

## Summary

- **A** is the safest-looking option and reads well when printed, but it is the heaviest, clips the most and does least for the main finding: *the app shows records, not work*.
- **C** has the strongest data handling and the best phone navigation. It is also the largest change. Its density targets volume this team doesn't have, and its split view breaks at 1024 px.
- **B** fixes the most audit issues, keeps what already works (Geist, ink-blue, sidebar) and has the fewest boxes. Its weak spots are overflow at 1024 px on comparison and PO detail, and the tighter contrast margin (5.2:1). Both are fixable in Phase 3.
