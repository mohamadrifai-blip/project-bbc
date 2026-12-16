# Visual direction: "Ledger"

Procurement Hub is a tool people use all day to check numbers, statuses and documents. The interface should feel like a well-kept ledger: **calm, precise and fast**. Nothing should draw attention to itself; everything should be exactly where the eye expects it.

Approach: Emil Kowalski's design-engineering principles. Unseen details compound, and motion has to earn its place.

## 1. Principles

1. **Data first.** Numbers, codes, statuses and dates are the content, so chrome stays quiet. One accent colour, used only for the current place and the primary action.
2. **Fast over flashy.** Most screens are opened tens of times a day, so page changes, menus and table rows do not animate. The app should feel instant.
3. **Feedback, not decoration.** Motion appears only where it confirms something the user did: a button press, a saved message.
4. **Same thing, same look.** A status looks the same on every screen. So do a code, an amount and a date.
5. **Accessible by default.** Visible focus rings, colour never the only signal, and reduced-motion respected.

## 2. Colour

Neutral, slightly cool greys, with one ink-blue accent.

| Token | Use |
|---|---|
| `--primary` (ink blue) | Primary buttons, the active menu item, links that start work |
| `--foreground` / `--muted-foreground` | Text, secondary text |
| `--border`, `--muted` | Lines, table header and sidebar backgrounds |
| Status tones | `neutral`, `info`, `success`, `warning`, `danger`: a tinted background with darker text, never solid fills |

Status meaning is fixed across the app:

| Tone | Meaning | Examples |
|---|---|---|
| neutral | Not started, inactive, draft | Draft, Inactive |
| info | In progress, waiting on someone | Submitted, In transit, Awaiting inspection |
| success | Done, valid | Active, Approved, Paid, Received |
| warning | Needs attention soon | Quote expiring, Due in 7 days, Partially paid |
| danger | Blocked, failed, rejected | Rejected, Overdue, Cancelled, Withdrawn |

Status is always a word as well as a colour.

## 3. Type

- **Geist Sans** for the interface; **Geist Mono** for codes and identifiers (PO numbers, company codes, record IDs, audit values).
- **Tabular numbers** (`.tabular`) for every amount, quantity and date, so columns line up.
- Sizes: page title 24px semibold; section title 16px semibold; body and table text 14px; labels and meta 12px.
- Amounts are right-aligned, with the currency code next to the number (`USD 55,825.00`). There are no currency symbols, because USD, SGD and IDR must never be confused.

## 4. Layout and density

- Fixed sidebar (240px) and a top bar. The content area is left-aligned, not centred.
- Page = header (title, one-line description, actions on the right), then content.
- List pages: the table on the left, a create form in a side card on wide screens.
- Tables are compact (40px rows) with a muted uppercase header, and dense enough to show 15–20 rows without scrolling.
- Radius 8px; shadows only on things that float (menus, dialogs).

## 5. Motion

Defined in `src/app/globals.css`:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);     /* entering, pressing */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); /* moving on screen */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);  /* sheets, drawers */
```

| Element | Motion | Why |
|---|---|---|
| Page navigation, sidebar, table rows | **None** | Used constantly; animation would only make it feel slow |
| Keyboard actions, shortcuts | **None** | Repeated many times a day |
| Button press | `scale(0.97)`, 160ms `--ease-out` | Confirms the press |
| Hover colour | 150ms `ease`, on pointer devices only | Smooth, never delays |
| Form result message | Fade and 4px rise, 180ms `--ease-out` (`@starting-style`) | Shows that something happened |
| Menus and popovers (later) | `scale(0.96)` + opacity from the trigger origin, 150–200ms `--ease-out`; exit faster | Grows from where it was opened |
| Dialogs (later) | Centred, `scale(0.96)` + opacity, 200ms; exit 150ms | — |
| Sheets and drawers (later) | `translate` by 100%, 300ms `--ease-drawer` | — |
| Toasts (later) | Sonner defaults | — |

Rules:

- Animate only `transform` and `opacity`. Never use `transition: all`.
- Never animate from `scale(0)`. Never use `ease-in` for UI.
- Interface motion stays under 300ms; only drawers may take longer.
- With `prefers-reduced-motion`, movement is removed and short fades are kept.

## 6. Components

| Component | Rule |
|---|---|
| `StatusBadge` | The only way to show a status. Takes a tone and a label. |
| `PageHeader` | Every page. Title, optional description, actions. |
| `ActionForm` | Every form. One primary button, with the result message beside it. |
| Codes | `font-mono text-[13px]` |
| Empty states | One sentence saying what is missing and what to do next |
| Destructive actions | Outline style plus a confirmation step. Deactivating is preferred over deleting. |
