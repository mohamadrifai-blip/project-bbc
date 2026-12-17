# 03 · Token specification (Direction B)

`tokens/tokens.json` is the source for every colour value here. `tokens/check-tokens.mjs` proves the contrast pairs and, after Phase 4, that `globals.css` matches the spec:

```bash
node docs/design/tokens/check-tokens.mjs                              # contrast only
node docs/design/tokens/check-tokens.mjs --css src/app/globals.css    # contrast + CSS matches spec
```

**Current result:**
- All 27 contrast pairs pass.
- Against today's `globals.css`, **9 differences**, all of them intended (§1.3).

**Why a hand-written checker.** UI UX Pro Max's design-system skill lists `generate-tokens.cjs` and `validate-tokens.cjs`, but neither is installed (only `embed-tokens.cjs` is). The checker above replaces them.

The colour converter was checked against Phase 1. It gives 5.51:1 for today's muted text, which is the figure the browser measured.

## 1. Colour

### 1.1 Layers

There are two layers, not three. shadcn's variables (`--primary`, `--muted-foreground` and so on) already form the semantic layer, and the components read those. A third, per-component layer (`--button-bg`) would only duplicate them. The exceptions are the few table and stage tokens below, which shadcn has no name for.

```
primitive (tokens.json)  →  semantic CSS variable (:root)  →  Tailwind colour (@theme inline)  →  class (bg-primary)
```

### 1.2 Primitives

| Name | OKLCH | sRGB (computed by the checker) | Used by |
|---|---|---|---|
| neutral-0 | `1 0 0` | #ffffff | background, card, popover |
| neutral-5 | `0.99 0 0` | #fcfcfc | primary-foreground |
| neutral-25 | `0.975 0.003 260` | #f5f7f9 | muted, sidebar, row-hover |
| neutral-50 | `0.965 0.004 260` | #f2f3f6 | secondary |
| neutral-75 | `0.955 0.004 260` | #eef0f3 | tone-neutral-bg |
| neutral-100 | `0.955 0.006 260` | #eef0f4 | accent |
| neutral-150 | `0.915 0.005 260` | #e1e3e6 | border, sidebar-border |
| neutral-500 | `0.62 0.012 260` | #82868e | **input**, stage-todo *(new)* |
| neutral-600 | `0.52 0.012 260` | #656970 | muted-foreground |
| neutral-650 | `0.42 0.012 260` | #494d54 | tone-neutral-fg |
| neutral-800 | `0.3 0.01 260` | #2b2e33 | sidebar-foreground |
| neutral-850 | `0.27 0.01 260` | #24272b | secondary-foreground |
| neutral-900 | `0.21 0.01 260` | #16181d | foreground |
| ink-50 | `0.965 0.018 258` | #ecf4ff | row-selected *(new)* |
| ink-100 | `0.93 0.02 258` | #e0e9f6 | sidebar-accent, stage-current-halo |
| ink-500 | `0.52 0.15 258` | #2a67bd | **ring** *(new)* |
| ink-600 | `0.45 0.13 258` | #21539c | primary, stage-done |
| ink-700 | `0.39 0.12 258` | #154384 | primary-hover *(new)* |
| ink-800 | `0.3 0.1 258` | #062b5f | sidebar-accent-foreground |
| blue, green, amber, red 50/700 | unchanged | — | tones |
| red-600 / red-700 | `0.55 0.2 27` / `0.5 0.17 27` | — | destructive / destructive-hover, danger text |

### 1.3 What changes in `:root` (all 9 differences)

| Variable | Today | Phase 4 | Why |
|---|---|---|---|
| `--ring` | `oklch(0.45 0.13 258 / 55%)`, then halved again by `outline-ring/50` | `oklch(0.52 0.15 258)`, solid | Audit #6. The ring measured about 1.6:1. Now 5.6:1 on white and 5.4:1 on the sidebar. |
| `--input` | `oklch(0.885 0.006 260)`, 1.4:1 | `oklch(0.62 0.012 260)`, 3.6:1 | WCAG 1.4.11. An input or checkbox outline is the only sign that a control is there. **Only form controls use it**; table and panel rules stay `--border`. |
| `--primary-hover` | — (shadcn used `bg-primary/90`, which *lightens* toward the background) | ink-700 | Hover darkens and keeps contrast (9.7:1). |
| `--destructive-hover` | — | red-700 | Same reason. |
| `--row-hover` | — (`hover:bg-muted/50`) | neutral-25 | A named value instead of an alpha. |
| `--row-selected` | — | ink-50 | Selected or current row. Text on it is 16:1. |
| `--stage-done` | — | ink-600 | Stage line: done stations and connectors. 7.5:1. |
| `--stage-current-halo` | — | ink-100 | 3 px ring around the current station. Decorative; the label carries the meaning. |
| `--stage-todo` | — | neutral-500 | Outline of hollow stations. 3.6:1, which meets 1.4.11. |

Every other value in `:root` stays as it is today.

### 1.4 Measured pairs

| Pair | Ratio | Need |
|---|---|---|
| foreground / background | 17.7 | 4.5 |
| muted-foreground / background · muted · sidebar · accent | 5.51 · 5.27 · 5.27 · 4.73 | 4.5 |
| primary text / background | 7.54 | 4.5 |
| white on primary · primary-hover · destructive | 7.54 · 9.73 · 6.08 | 4.5 |
| ring / background · sidebar | 5.59 · 5.35 | 3 |
| input outline / background | 3.64 | 3 |
| stage-done · stage-todo / background | 7.54 · 3.64 | 3 |
| tone fg / tone bg (neutral, info, success, warning, danger) | 7.91 · 7.50 · 7.16 · 6.29 · 6.46 | 4.5 |
| success · danger · warning fg / white (stamps, overdue, meter) | 8.06 · 7.46 · 7.03 | 4.5 |

**Rule:** `muted-foreground` on `accent` is the tightest pair at 4.73:1. No text gets lighter than `muted-foreground`, and nothing muted sits on a background darker than `accent`.

### 1.5 Charts

`--chart-1` to `--chart-5` stay as they are.

**Rule:** a chart uses chart-1 (ink) for the measured value and `--border` for the reference.
- Bullet and meter bars switch to `--tone-warning-fg` below the minimum.
- Never more than two series.
- Never two currencies on one axis.

### 1.6 Dark mode

Not in scope. No route or control toggles `.dark` today, and PRODUCT.md says users work at desk computers. The shadcn default `.dark` block stays untouched. Adding dark mode would be a separate, approved piece of work that needs its own tone tokens.

## 2. Typography

The fonts don't change: Geist Sans and Geist Mono through `next/font`, with `font-feature-settings: "cv11", "ss01"`.

| Token (Tailwind) | Size / line | Weight | Use |
|---|---|---|---|
| `text-xs` | 12 / 16 | 400–500 | Meta lines, sub-labels in cells, chip counts, stamps (11 px caps via `text-[11px]`) |
| `text-table` **(new)** | 13 / 18 | 400 | Table cells and the compact stage label |
| `text-sm` | 14 / 20 | 400 | Body, forms, buttons, nav |
| `text-base` | 16 / 24 | 600 | Section heading on detail pages (h2) |
| `text-xl` | 20 / 28 | 600, `tracking-tight` | List page title (h1) |
| `text-2xl` | 24 / 32 | 600, `tracking-tight` | Record title on detail pages (h1) |

```css
@theme inline {
  --text-table: 0.8125rem;
  --text-table--line-height: 1.125rem;
}
```

**Rules:**
- Weights are 400, 500 and 600 only.
- Numbers use the `tabular` utility, money is right-aligned, and money always shows its currency code.
- Record codes use `<Code>` (mono, 13 px).
- No uppercase table headers. `TableHead` drops `uppercase` for sentence case at 12 px in `muted-foreground`.

## 3. Spacing, size and radius

Spacing uses Tailwind's 4 px scale, with no custom spacing tokens.

| Use | Value |
|---|---|
| Control height, default | 32 px (`h-8`). On coarse pointers 40 px (`pointer-coarse:h-10`). |
| Control height, large (form submit, dialog primary) | 36 px (`h-9`) |
| Table header row | 36 px (`h-9`) |
| Table body row | 44 px (`h-11`), one line plus a sub-line |
| Cell padding | `px-3` |
| Page padding | `px-4 sm:px-6 lg:px-8`, `py-6` |
| Section gap on detail pages | `mt-8`, heading `pb-2 border-b` |
| Radius | `--radius: 0.5rem`, unchanged. Controls `rounded-md` (6.4 px); popovers, dialogs and the money summary `rounded-lg` (8 px); chips `rounded-full`; stamps `rounded-sm` |
| Hit target | ≥ 24 × 24 px always (WCAG 2.5.8). Icon buttons are 32 px. |

## 4. Elevation

| Level | Use | Value |
|---|---|---|
| 0 | Page, tables, sections | No shadow. Separation by `--border` rules. |
| 1 | Popover, dropdown, tooltip | `shadow-md` |
| 2 | Dialog, sheet | `shadow-lg` and a `bg-black/40` overlay |

Cards lose `shadow-sm`. Shadows appear only on things that float.

## 5. Layout

| Token | Value |
|---|---|
| Sidebar width | 240 px (`w-60`), unchanged; visible from `lg` (1024) up |
| Top bar | 48 px (`h-12`) |
| Content width, list pages | Fluid, `max-w-[100rem]` |
| Content width, detail pages | `max-w-7xl` (1280) |
| Detail side column | 320 px; appears at `xl` (1280) and up, stacks below that |

## 6. Breakpoints

Tailwind defaults, no custom breakpoints.

| Name | Min width | What changes |
|---|---|---|
| — | 0 | Sidebar hidden behind a menu button (Sheet). Tables become stacked rows. Stage line becomes the text "6/8 · PO". |
| `sm` | 640 | Tables become real tables, scrolling sideways inside their own container. |
| `md` | 768 | Two-column forms. |
| `lg` | 1024 | Sidebar shown. Full-width stage line on detail pages. |
| `xl` | 1280 | Detail pages get their side column (timeline, documents). |

**Rule:** the page itself never scrolls sideways. Only a table's own container may.

## 7. Motion

The existing tokens stay (`--ease-out`, `--ease-in-out`, `--ease-drawer`, `pressable`, `enter-rise`).

| What | Duration | Easing |
|---|---|---|
| Hover (colour, background) | 150 ms | ease |
| Press | 160 ms | `--ease-out` |
| Dropdown, popover | 150 ms fade and 2 px | `--ease-out` |
| Dialog | 200 ms fade and scale from 0.98 | `--ease-out` |
| Sheet | 240 ms slide | `--ease-drawer` |

Data never animates: no counting numbers, no bars growing in, no staggered rows. With `prefers-reduced-motion`, only fades remain.

## 8. Full `:root` additions for Phase 4

```css
:root {
  /* changed */
  --input: oklch(0.62 0.012 260);
  --ring: oklch(0.52 0.15 258);
  /* new */
  --primary-hover: oklch(0.39 0.12 258);
  --destructive-hover: oklch(0.5 0.17 27);
  --row-hover: oklch(0.975 0.003 260);
  --row-selected: oklch(0.965 0.018 258);
  --stage-done: oklch(0.45 0.13 258);
  --stage-current-halo: oklch(0.93 0.02 258);
  --stage-todo: oklch(0.62 0.012 260);
}

@theme inline {
  --color-primary-hover: var(--primary-hover);
  --color-destructive-hover: var(--destructive-hover);
  --color-row-hover: var(--row-hover);
  --color-row-selected: var(--row-selected);
  --color-stage-done: var(--stage-done);
  --color-stage-current-halo: var(--stage-current-halo);
  --color-stage-todo: var(--stage-todo);
  --text-table: 0.8125rem;
  --text-table--line-height: 1.125rem;
}

@layer base {
  * { @apply border-border outline-ring; }   /* was outline-ring/50 */
}
```
