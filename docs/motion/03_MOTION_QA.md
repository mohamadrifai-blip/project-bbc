# Motion QA

Phase 4 of the motion work. It checks the Phase 3 implementation against the motion contract in `02_MOTION_SYSTEM.md` §8.

Date: 17 Dec 2026 · Baseline `6bce925` plus the uncommitted Phase 3 changes · Local Supabase with seed data · Production build (`npm run build && npm run start`, port 3100) in Playwright Chromium.

## 1. Result

**All checks pass.** The full end-to-end suite runs 22 tests (17 existing workflow tests + 5 motion tests): 22 passed, 0 failed, 0 flaky, in 33.9 s.

| # | Check | Result | Evidence |
|---|---|---|---|
| M1 | Every animation and transition uses a token duration | **Pass** | 13 distinct runs recorded (§3); all in {150, 180, 200, 240} ms plus the 2000 ms skeleton pulse |
| M2 | No interface motion longer than 240 ms | **Pass** | Longest: sheet enter 240 ms |
| M3 | Reduced motion: dialog and sheet fade with no transform | **Pass** | Every sampled frame `transform: none`/identity; dialog opacity still starts below 1 |
| M4 | Saving moves nothing | **Pass** | Submit button width and "Keep it" position identical before and while pending; total layout shift 0 (all shifts counted, including ones CLS would forgive after input) |
| M5 | Filters, chips and pagination don't reload the document | **Pass** | A marker on `window` survives an auto-submitting select and a chip click; `<main>` sets `aria-busy`, dims to 0.6, then clears |
| M6 | Skeleton invisible for fast loads | **Pass** | Opacity 0 on the frame the skeleton is inserted; 1 after 400 ms |
| M7 | Interaction never blocked | **Pass** | Slowest input event (Event Timing API): 16 ms, the API's lowest reporting bucket. Target < 200 ms |
| M8 | Existing workflows unchanged | **Pass** | All 17 workflow tests pass: requirements, sourcing, purchase requests, PO → invoice → payments, receiving and inventory, admin, access |

Run it again with:

```bash
npx playwright test tests/e2e/motion.spec.ts
```

## 2. The judge can fail

A test that cannot fail proves nothing, so the two most important checks were run against the code they guard with the fix removed:

| Fix removed | Check | Result without the fix |
|---|---|---|
| Reduced-motion rule in `globals.css` | M3 | **Fails**: 15 frames of the dialog had a non-identity transform |
| Fixed-width `SubmitButton` (icon-commit version restored) | M4 | **Fails**: the button shrank from 160.5 px to 101.4 px while saving, and "Keep it" moved with it |

Both fixes were then restored, and the full suite above ran on the restored code.

## 3. Measured motion

Recorded by `animationstart`/`transitionrun` listeners and `document.getAnimations()` while the test used lists, chips, search, a confirmation dialog and the mobile navigation sheet:

| What | Property / animation | Duration |
|---|---|---|
| Alert dialog content and backdrop, open | `motion-enter` (fade + scale 0.98) | 200 ms |
| Alert dialog content and backdrop, close | `motion-exit` | 150 ms |
| Sheet content and backdrop, open | `motion-enter` (slide from edge) | 240 ms |
| Sheet content and backdrop, close | `motion-exit` | 200 ms |
| Route skeleton | `motion-enter` (fade), after 120 ms delay | 180 ms |
| Skeleton shimmer | `pulse` (loop, `motion-safe` only) | 2000 ms |
| Button hover | `background-color`, `box-shadow` | 150 ms |

Exits are shorter than entrances everywhere. No `transition: all`. Nothing outside the token set.

## 4. Review against the brief's QA list

| Area | Finding |
|---|---|
| Performance | No dependency added. Motion is CSS only. The one new client module (`src/components/pending-navigation.tsx`) holds the pending state for filters and links. Overlays animate `opacity` and `transform`; status changes animate colour on badge-sized elements. |
| Responsiveness | Sheet tested at 390 × 844 (M1, M3). Desktop flows at the default 1280 × 720. |
| Accessibility | Reduced motion verified (M3). Pending states carry `aria-busy` (M4, M5). The hidden face of the submit button is `aria-hidden`, so the button's accessible name stays its label: the workflow tests find every submit by name (`getByRole("button", { name })`) and pass. |
| Reduced motion | Movement removed, fades and colour kept (M3). The spinner spins only under `motion-safe`. |
| Layout shift | 0 during save (M4). Skeletons keep their real heights (unchanged from the redesign). |
| Interaction blocking | Nothing waits for an animation: submits disable at once, Radix moves focus at once, navigation starts on click (M7). |
| Broken workflows | None (M8). |
| Consistent timing | One token set, measured in M1. |

## 5. Not covered, and why

| Item | Why it isn't measured | Risk |
|---|---|---|
| Dropdown menu and tooltip motion | Not used anywhere in the app yet; the styles are in place (`motion-popover`) for when they are | Low: same mechanism as the dialog, which is tested |
| Stage-line and status-badge colour change after an action | Exercising it means changing a real record. The workflow tests do change records and pass, but they don't measure the transition | Low: a plain CSS `transition` on colour; can't shift layout |
| Press scale (`pressable`) | Playwright's click presses and releases within one frame, so the 160 ms transform never starts | None new: unchanged from the redesign |
| Browsers other than Chromium | The suite runs Chromium only (`playwright.config.ts`) | `@starting-style` and `@property` need Safari 17.5+ / Firefox 129+. Older browsers show the end state without the fade, which is safe |
| Slow devices | Measured on a desktop Mac; the Event Timing budget was met by a wide margin | Low |

## 6. Files

- `tests/e2e/motion.spec.ts`: the contract checks M1–M7. They hold server actions open and never send them, so the tests save no data.
- Phase 3 changes: `src/app/globals.css` (tokens, overlay utilities, reduced-motion rule), `src/components/ui/{dialog,alert-dialog,sheet,dropdown-menu,tooltip}.tsx`, `src/components/action-form.tsx`, `src/components/pending-navigation.tsx`, `src/components/{list-toolbar,pagination,stage-line,status-badge,page-skeletons}.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/loading.tsx` and the four filter pages.
