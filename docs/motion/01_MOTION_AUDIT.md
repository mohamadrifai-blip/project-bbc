# Motion audit

Phase 1 of the motion work. Read-only: no code was changed for this document.

Date: 17 Dec 2026 · Baseline commit `7340ef2` (UI polish: status chips, empty states and loading skeletons)

## 1. Summary

The app already has a motion policy, and it is a good one. `docs/DESIGN.md` §5 and `docs/design/03_TOKEN_SPECIFICATION.md` §7 say motion confirms what the user did and never decorates. Page changes, menus and table rows stay still, and data never animates. The tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`) and two utilities (`pressable`, `enter-rise`) are in `src/app/globals.css`.

So the problem is not a lack of motion. It is that **the motion that exists does not follow that policy, and the feedback that matters most is missing**:

1. **Reduced motion is ignored by every Radix overlay.** `tw-animate-css` has no `prefers-reduced-motion` rule (`grep -c reduce node_modules/tw-animate-css/dist/tw-animate.css` → `0`). Dialogs, alert dialogs, the mobile nav sheet, dropdowns and tooltips zoom and slide for users who asked the OS for less motion. Only `pressable`, `enter-rise` and the skeleton pulse respect it.
2. **Overlay timing drifts from the spec.** The sheet opens in **500 ms** with `ease-in-out` (spec: 240 ms `--ease-drawer`). Dialogs scale from 0.95 with plain `ease`, 200 ms both ways (spec: from 0.98, `--ease-out`, faster exit).
3. **Filters reload the whole document.** Five GET forms are plain `<form method="get">`, so every search or filter change is a full page load: white flash, scroll reset, sidebar redrawn. This is the biggest "transition" problem in tables and filters, and the fix is navigation (`next/form`), not animation.
4. **Status changes after an approval have no continuity.** When Procurement records a signed PO, the decision section disappears, the stage line jumps a station and a stamp appears, all in the same frame. Nothing shows what changed.
5. **The submit button changes width while saving.** `"Saving…"` replaces the label (`src/components/action-form.tsx:101`). The button resizes, and the Cancel button and result message beside it move: a layout shift on every save.
6. **Chips and pagination give no pending signal.** On a slow response, a clicked chip looks unclicked until the next page arrives, so people click again.

Three items in the brief conflict with decisions already recorded. §4 sets them out.

## 2. Method

- Read every file in `src/components/ui/` and `src/components/`, `src/app/globals.css`, and the record, list and overview pages that use them.
- Counted usage of each primitive in `src/app` and `src/components` (table below).
- Read the installed animation CSS (`node_modules/tw-animate-css/dist/tw-animate.css`) for defaults and reduced-motion handling.
- Checked the platform for built-in tools before considering a library: React 19.3.1 exports `ViewTransition`, and Next 16.5 ships `useLinkStatus` and `next/form` (docs in `node_modules/next/dist/docs/`).
- Not done in this phase: runtime measurement (INP, CLS, frame timing). Phase 4 does that with Playwright against a production build, so the numbers come from an outside measurement rather than from this review.

### Usage of interactive primitives

| Primitive | Files using it | Note |
|---|---|---|
| `ActionForm` (every form) | 39 | Highest-traffic interaction in the app |
| `Pagination` | 16 | |
| `ListToolbar` (search, filters, chips) | 15 | |
| `StatusBadge` | 19 | |
| `StageLine` | 8 | |
| `ConfirmAction` / `ConfirmForm` (AlertDialog) | 8 | Destructive confirmations |
| `NextStep` | 5 | |
| `EmptyState` | 5 | |
| Route `loading.tsx` | 37 | Skeletons from `page-skeletons.tsx` |
| `Sheet` | 1 | Mobile navigation only |
| `Dialog`, `DropdownMenu`, `Tooltip` | 0 | Installed, not used |
| Tabs | 0 | Status chips serve as view tabs |
| Toasts | 0 | Deliberately dropped (`03_DESIGN_SYSTEM.md`) |

## 3. Findings by area

Verdicts: **Fix** (motion exists but is wrong), **Add** (purposeful motion is missing), **Keep** (right as it is), **Reject** (asked for or tempting, but it would hurt). Priority: P1 = accessibility or workflow, P2 = clear quality gain, P3 = polish.

### 3.1 Buttons and controls

| Element | Today | Verdict | Priority |
|---|---|---|---|
| `Button` press | `pressable`: `scale(0.97)` 160 ms `--ease-out`, reduced-motion safe (`globals.css:193`) | Keep | — |
| Button hover colour | 150 ms `ease` via `pressable` | Keep | — |
| Submit while saving | Label swaps to "Saving…" and the icon commit (`6bce925`) swaps the leading icon for a spinner. Width changes; the Cancel / "Keep it" button and a previous result message move. No `aria-busy`. | **Fix**: keep both faces in one grid cell so the width is fixed, and cross-fade to the saving face after a 150 ms delay so quick saves never flash it. | **P1** |
| Select, input focus | `transition-[color,box-shadow]` on focus ring | Keep | — |
| Checkbox tick | Appears at once | Keep. Toggled from the keyboard many times a day. | — |
| Chips (`ListToolbar`) | Instant colour swap, no hover transition | **Add**: 150 ms colour transition (hover only on pointer devices) and `pressable`. | P3 |

### 3.2 Dropdowns and popovers

| Element | Today | Verdict | Priority |
|---|---|---|---|
| `DropdownMenu`, `Tooltip` content | `fade + zoom-in-95 + slide 8px`, 150 ms `ease`, no reduced-motion rule | **Fix** at the source to the spec (150 ms fade + 2 px, `--ease-out`, exit faster) so they are right when first used. Not used today, so it ships with the overlay fix at no extra risk. | P3 |
| Native `<select>` | Browser-owned | Keep | — |

### 3.3 Dialogs and drawers

| Element | Today | Verdict | Priority |
|---|---|---|---|
| `AlertDialog` (8 destructive confirmations) | Overlay fade; content `zoom-in-95`, 200 ms in and out, `ease`. Animates under reduced motion. | **Fix**: from `scale(0.98)` + fade, 200 ms in / 150 ms out, `--ease-out`; fade only under reduced motion. | **P1** |
| `Dialog` | Same as above | **Fix**, same rule, shared code | P1 |
| `Sheet` (mobile nav) | Opens in **500 ms**, closes in 300 ms, `ease-in-out`. Animates under reduced motion. | **Fix**: 240 ms in / 200 ms out, `--ease-drawer`; fade only under reduced motion. | **P1** |

### 3.4 Tabs and navigation

| Element | Today | Verdict | Priority |
|---|---|---|---|
| Sidebar links | Instant | Keep (`DESIGN.md` §5: used constantly). | — |
| Page transitions | None | **Reject** route cross-fades. They add delay to the most repeated action in the app. | — |
| Chips as view tabs | Link to `?status=`, no pending state | **Add**: pending signal on the clicked chip via `useLinkStatus`, shown only after a short delay so fast navigations show nothing. | P2 |
| Pagination | Same | **Add**: same pending signal | P2 |
| Active chip indicator sliding between chips | — | **Reject**. A sliding pill needs client-side layout animation (a library) for a control that navigates to a new page anyway. | — |

### 3.5 Tables and filters

| Element | Today | Verdict | Priority |
|---|---|---|---|
| Search, filter selects, date filters | Plain `<form method="get">` in `list-toolbar.tsx:46`, `overview/page.tsx:133`, `reports/[id]/page.tsx:62`, `inventory/movements/page.tsx:54`, `settings/audit-log/page.tsx:38`. Each submit is a **full document reload**. | **Fix** with `next/form`: client navigation, so the layout stays and only the results change. This is navigation, not animation, and it removes the reload flash. Query-string behaviour stays the same (shareable, bookmarkable). | **P1** |
| Results area while filtering | Nothing until new HTML arrives | **Add**: dim the results to 60% opacity after a 150 ms delay while the navigation is pending. No skeleton swap for a filter change, so the rows don't jump. | P2 |
| Table rows enter, reorder, stagger | None | **Reject**. `DESIGN.md` forbids it. Rows are scanned, not watched. | — |
| Row hover | `--row-hover` background, instant | Keep | — |

### 3.6 Status transitions and the approval workflow

| Element | Today | Verdict | Priority |
|---|---|---|---|
| `StageLine` after an action moves the record | Dots and connector change class in the same frame | **Add**: 200 ms colour/box-shadow transition on dots and connectors. They keep their DOM nodes across a server-action refresh because they are keyed by stage name, so a CSS transition is enough. Reduced motion keeps it (it is a colour change, not movement). | **P2** |
| `StatusBadge` changing tone after an action | Instant | **Add**: 200 ms background/colour transition. Same mechanism. | P2 |
| `DecisionStamp` appearing after signed/rejected | Appears at once | Keep. A CSS entrance would also play on every later visit, which makes it decoration. The stage line and badge transitions already show the change. **Reject** any rotation or "stamp" bounce. | — |
| Decision section disappearing | Vanishes in the same frame | Keep. Exit motion here would delay the new state the user is waiting for. | — |
| `AuditHistory` new entry | Server-rendered list | Keep | — |

### 3.7 Loading states

| Element | Today | Verdict | Priority |
|---|---|---|---|
| Route skeletons (37 routes) | Real-height shapes, `motion-safe:animate-pulse` | Keep | — |
| Skeleton flash on fast loads | The skeleton shows even for a 50 ms navigation, so the screen flickers | **Add**: skeleton container fades in after a 120 ms delay (CSS `animation-delay`). Fast loads go straight from old page to new. | P2 |
| Root `(app)/loading.tsx` | Plain "Loading…" text | Keep the text, with the same delayed fade. | P3 |

### 3.8 Toasts and notifications

| Element | Today | Verdict | Priority |
|---|---|---|---|
| Form result message | Inline beside the button, `enter-rise`, `role=status`/`alert`, re-enters on repeat (`action-form.tsx:76`) | Keep. This is the app's feedback channel, and it sits where the user is looking. | — |
| Toast library | None, dropped on purpose | **Reject** adding one (see §4). | — |
| Actions that redirect (`ConfirmForm` delete, create forms) | No confirmation on the destination page | Note for later. It needs a "just saved" flag carried through the redirect, which touches server actions. Out of scope for motion. | — |

### 3.9 Dashboard metrics

The home page is a worklist ("Needs you"), not a KPI dashboard. The Management overview (`overview/page.tsx`) is server-rendered: figures change only when the filter form is submitted.

| Element | Today | Verdict | Priority |
|---|---|---|---|
| Overview figures on filter change | Full reload (see 3.5) | Fixed by `next/form`, plus the pending dim from 3.5 | P1 |
| Counting / rolling numbers | None | **Reject** (see §4) | — |

### 3.10 Empty states, errors

| Element | Today | Verdict |
|---|---|---|
| `EmptyState` | Static sentence | Keep. Nothing happened, so nothing should move. |
| `error.tsx`, `not-found.tsx` | Static | Keep |

## 4. Conflicts with the brief

These items in the brief go against decisions already recorded in this repo. Phase 3 follows the recorded decisions unless you overrule them.

1. **"Dashboard number transitions."** `03_TOKEN_SPECIFICATION.md` §7 says "Data never animates: no counting numbers". In a procurement tool every frame of a counting animation is a wrong amount. An approver who glances at "IDR 1,2…" mid-count has read a figure that never existed. Money must be exact (Product principle 2). Recommendation: no counting. When a figure changes after a filter, the pending dim (3.5) shows that a change is coming, and the new figure appears at once.
2. **"Toast and notification feedback."** A toast library was considered and dropped (`03_DESIGN_SYSTEM.md`). The inline result message already gives feedback where the user is looking, with the right live-region role. Recommendation: no toast library. Item 9 of Phase 3 becomes "make the existing inline feedback consistent", which it already almost is.
3. **"Use Motion for React as the primary animation library."** See §5.

## 5. Library recommendation

**Add no dependency.** Everything P1–P3 above is covered by what is installed:

| Need | Tool already installed |
|---|---|
| Overlay enter/exit (Radix `data-state`) | `tw-animate-css` classes, re-tuned with our tokens |
| One-shot entrances (stamp, result message) | CSS `@starting-style` (`enter-rise`) |
| Colour changes on status/stage | CSS `transition` |
| Pending feedback on links and filter forms | `useLinkStatus` (Next 16), `next/form` |
| Delayed skeleton fade | CSS `animation-delay` |
| Cross-element continuity if ever needed | React 19.3 `<ViewTransition>` (built in) |

Motion for React (`motion` 15.x) would add client JavaScript to an app that is almost entirely server components. Every use above is a CSS state change that needs no JavaScript at all. Motion earns its place only when a need appears that CSS cannot express well: drag or swipe gestures, spring-driven layout animation of client-side lists, or interruptible multi-step sequences. None exists in this app today. `02_MOTION_SYSTEM.md` §9 records that trigger, so the decision can be revisited when it does.

React Bits and Magic UI are showcase components (animated text, particles, shimmer borders). None of them matches anything in §3 that should be added.

## 6. Priority list for Phase 3

The brief's order, mapped to the findings. Items marked "reject" are not implemented.

| # | Brief item | Work | Priority |
|---|---|---|---|
| 1 | Button and control feedback | Fixed-width submit with delayed spinner and `aria-busy`; chip press and hover | P1 / P3 |
| 2 | Dialog and drawer transitions | Re-tune AlertDialog, Dialog and Sheet; reduced-motion fade-only | P1 |
| 3 | Dropdown and popover | Re-tune DropdownMenu and Tooltip (same rule) | P3 |
| 4 | Tab and navigation | Pending signal on chips and pagination (`useLinkStatus`) | P2 |
| 5 | Table and filter | `next/form` for the 5 GET forms; delayed results dim while pending | P1 / P2 |
| 6 | Approval timeline and status | Stage line and badge colour transitions | P2 |
| 7 | Dashboard numbers | Covered by 5. Counting rejected. | — |
| 8 | Loading and empty states | Delayed skeleton fade-in; empty states unchanged | P2 |
| 9 | Toasts | No library; inline result message already compliant | — |
