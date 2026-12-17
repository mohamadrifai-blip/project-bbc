# 02 · Selected direction (recommendation, awaiting approval)

## Recommendation: **B · Refined Productivity**, plus three named borrowings from A and C

**Why B:**

- **It solves audit issue #1 best.** "Where is it and who has it" is answered by the stage line and the Next column on every list and detail page.
- **It covers the most of the top 15:** 12 of 13 visible issues, against 8.5 for A and 11 for C.
- **It has the fewest boxes**, which follows the brief's "avoid excessive cards".
- **It is the smallest change.** Geist and the ink-blue primary already ship. The sidebar stays. Sheet and Dialog come from the installed `radix-ui`, so the only possible new dependency is `cmdk`, for the ⌘K command search. Phase 3 decides whether it earns its place; without it, a plain search field works.
- **It fits PRODUCT.md.** The primary user is Procurement at a desk, and an inbox suits that. When needs conflict, Procurement wins.

## What to borrow

| From | Borrow | Where |
|---|---|---|
| C | **Age** column in mono, and **counts on filter chips** | All work lists. Age is the cheapest "is anything stuck" signal. |
| C | Bullet-style **meter with a minimum tick** | Inventory rows, and "received x / y" on PO and shipment pages |
| A | **Ruled totals block** with a double rule under the grand total | PO, PR and invoice money sections, and the print view |

## What not to take

- **C's top-bar module navigation and split panes.** They suit a different team size and break at 1024 px. Revisit if volume grows.
- **A's dark rail and panel-everything layout.** Too heavy for "restrained", and it overflows at 1280.
- **The rotated stamps (−2°).** Keep the dated stamp but **drop the rotation** in the real system. On review it reads as decoration. A straight, bordered, dated mark carries the same meaning.

## Known gaps to fix in Phase 3

1. **Overflow at 1024 px** on comparison (51 px) and PO detail (144 px). Comparison gets a sticky first column with horizontal scroll inside its own container. PO detail drops its side column below the main one under 1180 px.
2. **Muted text margin.** `#626a77` is 5.2:1 on the sidebar grey. That passes, but keep it as the lightest allowed and never go lighter.
3. **Mobile.** The sidebar becomes a shadcn Sheet behind a menu button. The stage line collapses to "6/8 · PO" text. Tables switch to stacked rows under 640 px.
4. **Stage model.** There are 8 stations: Requirement, Quotations, Review, PR, Signature, PO, Received, Paid. They must be **derived from existing status fields only**, with no schema change. Phase 3 writes the mapping per record type from `lib/status.ts`. The mockup's first draft labelled the awaiting stage "Signed", which said the opposite of its status. It is now "Signature"; the label must name the *current* step, not a completed one.
5. **Licenses and other non-linear records** don't sit on the procurement line. They show a plain text state instead of a stage line, as on the dashboard frame.

## What approval covers

Approving this direction lets Phase 3 write the design system for B with the borrowings above:

- tokens, shadcn variants and domain components: stage line, next-actor cell, stamp, ruled totals, meter, comparison table;
- the four `03_` documents.

No application components change in Phase 3.

## Correction found in Phase 3

The stage rules (03_IMPLEMENTATION_GUIDE.md §5.5), run on the seed data, show that two mockup rows were wrong.

- **PR-2026-0001 / PO-X16DS** is paid but not received, so its stage is *PO · Vendor ships*, not *Paid · Done*.
- **PO-X16H2** is received, so its stage is *Received · Record invoice*, not *Awaiting shipment*.

The direction is unaffected. The frames are left as captured.
