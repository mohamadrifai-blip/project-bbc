# Icon implementation report

This report covers adding one consistent icon system to the existing design. It is not a redesign: layout, colour, type and copy are unchanged, and so are the business logic, schema, RLS, authentication and API contracts.

Related documents:
- [ICON_AUDIT.md](ICON_AUDIT.md): the evidence.
- [ICON_GUIDELINES.md](ICON_GUIDELINES.md): the rules.

## 1. Summary

- **Library:** `lucide-react` 1.92.0, the version already installed. No dependency was added, and no other icon library, emoji or custom SVG icon is used.
- **One source of meaning:** `src/components/icons.ts` maps modules, workflow steps and feedback states to Lucide icons. The sidebar, the dashboard and the action buttons all draw from it, so a module or step looks the same everywhere.
- **Text characters replaced:**
  - 31 `←` back links now use `BackLink` (`ArrowLeft`);
  - pagination `‹ ›` now use `ChevronLeft` and `ChevronRight`;
  - sort glyphs `↑ ↓ ↕` now use `ArrowUp`, `ArrowDown` and `ChevronsUpDown`;
  - the browser's native disclosure triangle on all 14 `<details>` is now a `ChevronRight` that turns down when open.
- **Accessibility fix:** form results were colour only. They now carry `CircleCheck` or `CircleAlert` next to the words.
- **Stroke and size:** Lucide's default stroke of 2 throughout. Icons are 16px next to 14px text and 14px next to 12–13px text.

## 2. Modules and components updated

| Area | Change |
|---|---|
| Navigation | Sidebar and mobile menu: one module icon per item (25). Inactive icons are muted and take the text colour on hover or when active. Header: `Bell` on Notifications, `LogOut` on Sign out. Back links: `BackLink` on 31 pages |
| Dashboard ("Needs you") | Each waiting-work group shows its module's icon from the same map (`Section` gained an optional `icon`). "My open requirements" too |
| Management overview | KPI tiles show a muted trailing `ChevronRight`, because each tile links to the list behind it |
| Tables and lists | Search field: a `Search` cue inside the field. Pagination and sort icons. No row action icons, because the tables have no row actions |
| Forms | `ActionForm` takes `submitIcon`. Every submit shows a spinning `LoaderCircle` while saving (`motion-safe` only). Results show a success or error icon. `PasswordInput` (show/hide) on sign-in and set-password |
| Procurement workflow | Submit (`Send`) on Submit to Procurement and Submit for signature. Accept or approve (`Check`) on Accept, Record signed PO and Mark completed. Reject (`X`) on Reject and Record rejection. Compare (`Columns3`). Create purchase request and Create draft (`FileSignature`). Record quotation and New … (`Plus`) |
| Finance | Record invoice (`Receipt`) on the PO and shipment. Record payment (`Banknote`) |
| Logistics and warehouse | Record arrival (`PackageCheck`). Accept services and Complete inspection (`ClipboardCheck`). Issue (`PackageOpen`) and Transfer (`ArrowLeftRight`) on assets and stock |
| Documents | `FileText` on every file link (documents panel, signed PO). `Upload` on the upload button |
| Feedback | `Info` on the compare page's mixed-currency notice and the sign-in notice. Delete draft (`Trash2`) on its trigger and its confirm button. Print (`Printer`). Mark all as read (`CheckCheck`) |

The full mapping tables are in ICON_GUIDELINES.md §8.

## 3. New reusable pieces

| File | What | Why it exists |
|---|---|---|
| `src/components/icons.ts` | `MODULE_ICONS`, `ACTION_ICONS`, `STATE_ICONS` | One meaning per icon across sidebar, dashboard and actions. Plain data, no wrapper component |
| `src/components/back-link.tsx` | `BackLink` | Replaced 31 hand-written back links |
| `src/components/password-input.tsx` | `PasswordInput` | Show/hide toggle. The toggle is named by hidden text, so "Password" stays the field's only label |

The changes to existing components only add optional props, so no existing caller had to change:
- `ActionForm` and `SubmitButton`: `submitIcon` / `icon`;
- `Section`: `icon`.

## 4. Files modified

- **New (3):** the three files in §3.
- **Shared components and styles (10):**
  - `action-form.tsx`, `action-items.tsx`, `confirm-action.tsx`, `documents-panel.tsx`;
  - `list-toolbar.tsx`, `pagination.tsx`, `receiving-progress.tsx`;
  - `section.tsx`, `sidebar-nav.tsx`;
  - `globals.css` (the disclosure-marker rule and the chevron turn, with reduced motion respected).
- **Pages (45):**
  - the app layout;
  - sign-in and set-password;
  - 40 pages under `src/app/(app)`, plus `sourcing-panel.tsx`;
  - `reports/print-button.tsx`.

The full list is in `git diff --stat`. Imports of `next/link` were removed only where `BackLink` left them unused.

`src/components/form-fields.tsx` was **not** touched. It holds your earlier edits, which is why the license credential secret has no show/hide toggle yet (§7).

## 5. QA results

Everything below was actually run on 17 Dec 2026, against a production build (`next build` and `next start`).

| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | Clean |
| ESLint (`eslint src`) | 0 errors, 0 warnings |
| Unit tests (vitest) | 94/94 passed |
| Production build | Passed (inside the Playwright run) |
| E2E (Playwright) | **17/17 passed** after one fix (below) |
| Page sweep | 65 page views: Procurement at 1440px and 390px across 28 routes, admin settings, warehouse pages, and sign-in at both widths |
| Icon checks in the sweep | 1,094 visible icons: every one 14px or 16px, stroke 2, `aria-hidden="true"`, and centred within 2.5px of its line. None off |
| Horizontal overflow | None at 1440px or 390px |
| Console errors | None |
| Unnamed links or buttons | None. Three flagged checkboxes were false positives: Radix checkboxes named by a wrapping `<label>` |
| Saving state | The button reads "Saving…", is disabled, and shows the spinning `LoaderCircle`. Error result shows `CircleAlert` with `role="alert"` |
| Reduced motion | The spinner and the disclosure turn are skipped under `prefers-reduced-motion` |
| Keyboard | Enter on a focused disclosure opens or closes it and the chevron turns. Space on the password toggle reveals the field and sets `aria-pressed="true"`. Focus rings unchanged |
| Pagination and sort | The "Next page" link keeps its name and shows its chevron. Sort headers show `ChevronsUpDown` when inactive and keep `aria-sort` |
| Sidebar active state | The active item's icon colour equals its text colour |

**The fix found by QA:** the first e2e run failed 5 of 17 tests with "Something went wrong" on detail pages.
- **Cause:** server pages passed an icon *component* to the client `ActionForm`, and React can't serialise functions across the server–client boundary.
- **Fix:** `submitIcon` now takes a rendered element (`<ACTION_ICONS.submit />`).
- **Prevention:** ICON_GUIDELINES.md §8 "How to use the map" records the rule.

**Screenshots** are in `docs/design/screens/icons/`:
- dashboard, procurement and warehouse;
- requirement, purchase request and purchase-request list;
- overview, inventory and compare;
- vendors at 390px and the mobile menu;
- sign-in, the saving state and the error state;
- an open disclosure.

## 6. Decisions worth knowing

- **Stroke 2, not 1.75.** The audit first proposed 1.75. The brief says change the default only for a clear visual reason, and at 14–16px beside Geist the screenshots gave none.
- **Navigation icons at 16px, not 18–20px.** A larger icon outweighs the 14px labels and changes the row height.
- **Left without icons on purpose:**
  - generic Save, Apply and Search buttons;
  - the "Cancel…" and "Withdraw…" triggers;
  - page titles, status badges, the stage line and table cells;
  - empty states.

  Each is explained in ICON_GUIDELINES.md §7. In short, the word or the existing marker already does the job.
- **No tooltips.** Every icon-only control (menu, close, previous and next page, show password) is a universal symbol with a name. The brief asks for tooltips only on ambiguous controls.
- **No date-picker icon.** The browser's own calendar control is already shown in date fields.

## 7. Remaining issues

1. **License credential secret has no show/hide toggle.** It is rendered by `Field` in `form-fields.tsx`, which I haven't touched because it holds your edits. The fix: let `Field` render `PasswordInput` when `type="password"`.
2. **Duplicate `id="notes"`** from `form-fields.tsx` on the PO and license pages. This predates the icon work (V3 in 05_VISUAL_QA.md) and is held for the same reason.
3. **Status changes on shipments have no icons** (Mark in transit, Mark delivered, Back to in transit), and neither do the technical review buttons (Request review, Record decision). They are left text only to keep the icon set small. If people look for them by shape, `Truck`, `PackageCheck` and `SearchCheck` from the map would fit.
4. **A spinner appearing shifts the button width.** "Saving…" already changed the width, and the icon adds 22px on buttons that had none. The button sits at the start of its row, so nothing next to it moves, except the result message, which isn't shown while saving.
