# Motion system

Phase 2 of the motion work. It extends `docs/DESIGN.md` §5 and `docs/design/03_TOKEN_SPECIFICATION.md` §7 and replaces neither. Where this document is more specific, it wins. Findings and priorities are in `01_MOTION_AUDIT.md`.

## 1. What motion is for here

Procurement Hub is opened tens of times a day by people checking numbers. Motion has three jobs, and only these:

1. **Acknowledge.** The control received the input (press, hover, pending).
2. **Explain a change.** Something on the record changed because of what the user did (stage advanced, status changed, decision recorded).
3. **Hide latency honestly.** Something is loading. Show that only if it takes long enough to notice.

If a proposed animation does none of these, it does not ship.

### Hard rules

- Animate `opacity` and `transform`, plus `color`, `background-color`, `border-color` and `box-shadow` for state colour changes. Never `width`, `height`, `top`, `left`, `margin` or `padding`. Never `transition: all`.
- No motion on page navigation, sidebar, table rows, keyboard shortcuts or data values (amounts, quantities, counts, dates).
- Never delay a business action. Submission, navigation and confirmation start on the input event. Motion runs alongside the work, never in front of it.
- Every animation is interruptible: closing an overlay mid-open reverses from where it is (Radix + CSS animations handle this).
- Nothing enters from `scale(0)`. No `ease-in` on entrances. No bounce, overshoot, rotation, parallax, blur or looping decoration.
- Motion never shifts layout. A state change that changes size (e.g. a button label) is a bug, animated or not.

## 2. Duration tokens

Added to `:root` in `src/app/globals.css` alongside the existing easing tokens.

| Token | Value | Use |
|---|---|---|
| `--duration-hover` | 150ms | Hover colour, chip and link colour |
| `--duration-press` | 160ms | `pressable` scale |
| `--duration-enter` | 180ms | One-shot entrances: result message, decision stamp |
| `--duration-status` | 200ms | Status badge tone, stage-line colour |
| `--duration-popover` | 150ms | Dropdown, tooltip enter |
| `--duration-popover-exit` | 100ms | Dropdown, tooltip exit |
| `--duration-dialog` | 200ms | Dialog, alert dialog enter |
| `--duration-dialog-exit` | 150ms | Dialog, alert dialog exit |
| `--duration-drawer` | 240ms | Sheet enter |
| `--duration-drawer-exit` | 200ms | Sheet exit |
| `--delay-pending` | 150ms | Before any pending indicator appears (spinner, results dim, chip pending) |
| `--delay-skeleton` | 120ms | Before a route skeleton fades in |

Rules:

- Nothing in the interface is longer than **240 ms**. Exits are always shorter than entrances.
- The two delays exist so that fast operations show **no** loading state at all. A 60 ms navigation should look instant, not flicker.
- No component hard-codes a duration. Use a token; if none fits, the motion is probably wrong.

## 3. Easing

Unchanged from `DESIGN.md` §5:

| Token | Curve | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Entering, pressing, popovers, dialogs |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen changing place (none today) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Sheets |
| `ease` (keyword) | — | Colour-only transitions (hover, status) |
| `linear` | — | Only the spinner rotation |

Exits use the same curve as their entrance. A fast exit with `--ease-out` already reads as decisive, so no `ease-in` is needed.

## 4. Patterns

### 4.1 Press and hover (controls)

| Pattern | Spec | Owner |
|---|---|---|
| Press | `scale(0.97)`, `--duration-press`, `--ease-out`; not on disabled | `pressable` utility (exists) |
| Hover | Colour change, `--duration-hover`, `ease`. Pointer devices only: `@media (hover: hover)` | Component classes |
| Focus ring | Appears at once, never animated | `globals.css` base layer (exists) |

### 4.2 Pending (submit, navigation, filters)

| Pattern | Spec | Owner |
|---|---|---|
| Submit button pending | Two faces share one grid cell: the idle face (action icon + label) and the saving face (`LoaderCircle` + "Saving…", per `docs/design/ICON_GUIDELINES.md`). The button is as wide as the wider face, so nothing beside it moves. The button disables at once; the faces cross-fade only after `--delay-pending`. The hidden face is `aria-hidden`; the button carries `aria-busy`. | `SubmitButton` in `action-form.tsx` |
| Results pending (filters, search, chips, pagination) | `<main>` drops to 60% opacity after `--delay-pending` and carries `aria-busy` while the navigation is pending. No skeleton swap, so rows don't jump. | `PendingMain`, `FilterForm` (`next/form`) and `ResultsLink` (`useLinkStatus`) in `pending-navigation.tsx` |

### 4.3 Overlays (enter and exit)

All Radix overlays use `tw-animate-css` classes on `data-state`, tuned with the tokens.

| Overlay | Enter | Exit | Origin |
|---|---|---|---|
| Dropdown, tooltip | Fade + `translateY(2px)` from the side it opens on, `--duration-popover`, `--ease-out` | Fade only, `--duration-popover-exit` | `--radix-*-transform-origin` |
| Dialog, alert dialog | Fade + `scale(0.98)`, `--duration-dialog`, `--ease-out` | Fade + `scale(0.98)`, `--duration-dialog-exit` | Centre |
| Overlay backdrop | Fade, same duration as its content | Fade | — |
| Sheet | `translateX(-100%)` → 0 (left side), `--duration-drawer`, `--ease-drawer` | Reverse, `--duration-drawer-exit` | Edge |

Focus moves into the overlay on open and back to the trigger on close at once (Radix). Animation never delays focus.

### 4.4 Status and record changes

A server action that changes a record refreshes the page through the RSC tree. Elements that keep their key keep their DOM node, so a plain CSS `transition` animates the change with no JavaScript.

| Pattern | Spec | Owner |
|---|---|---|
| Stage line advancing | Dots: `background-color`, `border-color`, `box-shadow` over `--duration-status`. Connectors: `background-color` over `--duration-status`. | `stage-line.tsx` |
| Status badge tone change | `background-color`, `color` over `--duration-status`, `ease` | `status-badge.tsx` |
| Form result message | `enter-rise`, re-enters on each result (exists) | `action-form.tsx` |

Not animated: the decision stamp (an entrance would replay on every visit, not only when the decision is recorded), sections that disappear because the record moved on, new rows in history lists, and the figures themselves.

### 4.5 Loading

| Pattern | Spec | Owner |
|---|---|---|
| Route skeleton | Container fades in over `--duration-enter` after `--delay-skeleton` (`animation-fill-mode: backwards`), so loads under ~120 ms show nothing | New `fade-in-delayed` utility, applied in `page-skeletons.tsx` and `(app)/loading.tsx` |
| Skeleton shimmer | `motion-safe:animate-pulse` (exists) | `ui/skeleton.tsx` |
| Spinner | `animate-spin` (linear, 1 s per turn), only inside a pending submit button | `SubmitButton` |

### 4.6 Layout transitions

None today. No element in the app changes position in response to client state in a way that needs explaining. Accordions and reorderable lists don't exist. If one is added, use React `<ViewTransition>` (built into React 19.3) before reaching for a library, and follow `--ease-in-out` at `--duration-status`.

## 5. Reduced motion

`prefers-reduced-motion: reduce` removes **movement** and keeps **change**:

| Kind | Normal | Reduced |
|---|---|---|
| Translate, scale (overlays, press, entrances, sheet) | As specified | Removed. Opacity fade only, same duration. |
| Opacity fades | As specified | Kept |
| Colour transitions (hover, status, stage) | As specified | Kept (no movement) |
| Spinner rotation | Spins | Static icon. The button is still disabled and `aria-busy`, and the label is unchanged. |
| Skeleton pulse | Pulses | Static (exists: `motion-safe:`) |

Implementation: one unlayered rule in `globals.css` under `@media (prefers-reduced-motion: reduce)`. It resets `tw-animate-css`'s movement variables (`--tw-enter-scale`, `--tw-enter-translate-x/y`, `--tw-exit-scale`, `--tw-exit-translate-x/y`) to their neutral values on every element. The fade (`--tw-enter-opacity`) is untouched. Unlayered CSS beats Tailwind's `utilities` layer, so one rule fixes every Radix overlay, including ones added later, without editing each component. `pressable` and `enter-rise` already have their own reduced rules.

## 6. Accessibility

- State is never shown by motion alone. Every animated change also has its text, colour or `aria-*` state (`aria-busy`, `aria-current`, `role=status`).
- Live regions announce results, not loading starts: the result message is `role=status`/`alert` (exists); skeletons announce once (exists).
- No content flashes more than 3 times a second (WCAG 2.3.1). The spinner is a rotation, not a flash.
- Animations never trap or delay focus, and disabled controls don't animate on press.

## 7. Performance budget

- No new runtime dependency. Client JavaScript for motion stays at **0 kB** beyond the hook calls in the few client components that already exist or are added for pending state.
- Animated properties stay off layout (see §1). Colour transitions trigger paint only on small elements (badges, 7–12 px dots).
- At most one overlay animates at a time.
- No `will-change` in stylesheets. The browser promotes animating transforms on its own.

## 8. The motion contract (how Phase 4 judges this)

These are checked by an automated Playwright spec (`tests/e2e/motion.spec.ts`) against a production build, not by eye:

| # | Check | Pass |
|---|---|---|
| M1 | Every running animation and transition in the app has a duration from the token set in §2 | `document.getAnimations()` durations ⊂ token values (+ spinner 1000 ms, pulse 2000 ms) |
| M2 | Max interface duration | ≤ 240 ms |
| M3 | Reduced motion: dialog, alert dialog and sheet open with no transform change | Computed `transform` of content is `none`/identity at every sampled frame; opacity still animates |
| M4 | No layout shift on save | CLS (Layout Instability API) = 0 across submit → pending → result on an `ActionForm` |
| M5 | Filters don't reload the document | Changing a filter on a list keeps the same `document` (a marker on `window` survives) and updates the URL |
| M6 | Fast navigation shows no skeleton | Navigating to a prefetched route renders no visible skeleton frame |
| M7 | Interaction is never blocked | Submitting, closing a dialog mid-animation and clicking a chip all respond to the next input within one frame (event timing, INP < 200 ms on the test machine) |
| M8 | Existing workflows unchanged | The existing e2e suite (`npm run test:e2e`) passes unchanged |

## 9. When to add a motion library

Add Motion for React (`motion`, using `LazyMotion` + `m` to keep the bundle small) only when a feature needs one of:

- drag or swipe gestures with velocity,
- spring-based layout animation of client-side state (reordering, expanding lists) that `<ViewTransition>` cannot express,
- interruptible multi-step sequences driven by JavaScript.

Record the feature and the reason in this section when that happens. React Bits and Magic UI stay out: they are decorative components, and §1 forbids decoration.
