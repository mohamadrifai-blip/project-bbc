# Icon guidelines

These rules extend the design system in `03_DESIGN_SYSTEM.md`. The evidence behind them is in [ICON_AUDIT.md](ICON_AUDIT.md). The icon map in code is `src/components/icons.ts`, and it is the source of truth: when the table here and the code disagree, fix one to match the other.

**Principle:** every icon must serve a purpose. An icon goes where it lets someone recognise a place or an action faster, or where it signals a state. It never goes in just to fill space.

## 1. Library and imports

- `lucide-react` is the only icon library. It is already a dependency.
- Import icons one at a time (`import { Truck } from "lucide-react"`), or take them from `@/components/icons` when the icon stands for a module, a workflow step or a state.
- No custom SVG icons (the brand mark is a logo, not an icon), no emoji, and no text characters used as icons (`←`, `‹`, `›`, `↑`, `↓`). Arrows that are part of the content, such as "Draft → Submitted", are text and stay.

## 2. Size

The brief's sizes are a starting point. This app sets body text at 14px and meta text at 12–13px in Geist, so the sizes below follow the text they sit beside.

| Use | Size | Class |
|---|---:|---|
| Next to 12–13px meta text (back links, file links, sort headers) | 14px | `size-3.5` |
| Next to 14px text: buttons, links, form messages, notices | 16px | `size-4`, the default inside `Button` |
| Navigation (sidebar, mobile menu) | 16px | `size-4` |
| Section headings on the dashboard | 16px | `size-4` |
| Icon-only buttons | 16px icon in a 32–36px button | `size="icon"` or `"icon-sm"` |
| Empty states | none | see §7 |

**Navigation at 16px, not the brief's 18–20px.** The sidebar labels are 14px with 6px vertical padding. An 18–20px icon there outweighs the label, shifts the row height and breaks the 16px grid shared with the buttons. **KPI tiles** get a 16px navigation chevron, not a 20–24px pictogram, because the figure is what matters on the tile (§7).

## 3. Stroke

- Lucide's default, **`strokeWidth` 2**, everywhere. Nothing overrides it.
- `absoluteStrokeWidth` is not used: at 14px and 16px, the scaled stroke stays visually even with the text.

## 4. Colour

Icons use `currentColor`, so they inherit the colour of their label or control. Only these colour rules apply:

| Context | Colour |
|---|---|
| Default, inline with text | Inherits the text colour |
| Sidebar, inactive item | `text-muted-foreground`. Becomes the item's text colour on hover or when active |
| Primary button | Inherits `primary-foreground` |
| Destructive action | Inherits `destructive` or `destructive-foreground` from the button |
| Success message | `text-tone-success-fg`, from the message |
| Error message | `text-tone-danger-fg`, from the message |
| Information notice | Inherits the Alert's text colour |
| Warning notice | `text-tone-warning-fg` |
| Disabled | Inherits the control's disabled opacity |

No icon gets a colour of its own outside these rules.

## 5. Interaction states

Icons don't have states of their own. They follow their control:

| State | Behaviour |
|---|---|
| Default | As §4 |
| Hover | Follows the control's text colour change (sidebar: muted → foreground) |
| Active or selected | Sidebar item with `aria-current="page"` gets the active text colour and font weight. Active sort column: the arrow shows direction and turns foreground; inactive columns show a muted `ChevronsUpDown` |
| Focus | The control's focus ring. The icon itself never takes focus (Lucide adds `aria-hidden`) |
| Disabled | Inherits `disabled:opacity-50` from `Button` and the disabled pagination style |
| Open (disclosure) | The `ChevronRight` turns 90° to point down. It turns over 150ms when motion is allowed, and jumps straight to its new position under `prefers-reduced-motion` |
| Pending (saving) | `LoaderCircle` replaces the leading icon and spins under `motion-safe`. The label changes to "Saving…", so the state is clear without motion |

## 6. Placement and alignment

- **Order:** the icon goes before its label. Exceptions are the disclosure chevron (before the summary, pointing at what opens) and the KPI tile chevron (trailing, top right).
- **Alignment:** `inline-flex items-center` with `shrink-0` on the icon. The gap is `gap-1.5` in links and messages and `gap-2` in buttons, which `Button` already provides. `Button` also trims its horizontal padding when it holds an svg (`has-[>svg]:px-3`).
- **Layout:** an icon never changes the height of its row. Each icon is sized explicitly, so nothing shifts when it loads.

## 7. Where icons go, and where they don't

| Area | Icons | Rule |
|---|---|---|
| Sidebar and mobile menu | Yes | One module icon per item, from the module map |
| Dashboard group headings | Yes | The same module icon as the sidebar item the group links to |
| Back links | Yes | `ArrowLeft` |
| Pagination, sort headers, disclosures | Yes | Chevrons and arrows, per §8 |
| Workflow step actions | Yes | One icon per step from the action map, the same on every page (§8) |
| Common actions | Yes | Create, upload, print, sign out, mark all read |
| File links | Yes | `FileText` |
| Form results, notices, saving | Yes | State icons (§8) |
| Search field | Yes | `Search` inside the field, decorative. The field keeps its `aria-label` |
| Password fields | Yes | Show and hide toggle (`PasswordInput`) on sign-in and set-password. The license credential secret uses the shared `Field` and has no toggle yet (see the implementation report) |
| KPI tiles | Yes | Trailing `ChevronRight` only, because the tile is a link |
| Generic Save, Apply, Search buttons, "Cancel…" and "Withdraw…" triggers | **No** | One clear verb is enough, and a dialog carries the warning |
| Page titles, section headings outside the dashboard, table cells, figures | **No** | Adds no information |
| Status badges, the stage line, the "Next" marker | **No** | They have their own marker (dot or stations). A second code would compete with it |
| Empty states | **No** | The sentence and its action do the work. A 32–48px illustration would be the decoration Phase 2 ruled out |
| Table row actions (view, edit, delete, more) | **No** | The tables have no row actions: rows open by their code link. Adding icons would add controls that don't exist |
| Date inputs | **No** | The browser's calendar control is already shown and accessible |

## 8. The icon map

### Modules (`MODULE_ICONS`, keyed by route)

| Route | Icon | | Route | Icon |
|---|---|---|---|---|
| `/` Needs you | `Inbox` | | `/inventory` | `Boxes` |
| `/overview` | `Gauge` | | `/inventory/movements` | `ArrowLeftRight` |
| `/notifications` | `Bell` | | `/assets` | `HardDrive` |
| `/requirements` | `ClipboardList` | | `/licenses` | `KeyRound` |
| `/purchase-requests` | `FileSignature` | | `/invoices` | `Receipt` |
| `/purchase-orders` | `ShoppingCart` | | `/payments` | `Banknote` |
| `/projects` | `FolderKanban` | | `/reports` | `ChartColumn` |
| `/activities` | `MessageSquareText` | | `/vendors` | `Store` |
| `/action-items` | `ListTodo` | | `/products` | `Package` |
| `/shipments` | `Truck` | | `/locations` | `Warehouse` |
| `/receiving` | `PackageCheck` | | `/settings/users` | `Users` |
| Technical reviews (dashboard group) | `SearchCheck` | | `/settings/companies` | `Building2` |
| | | | `/settings/lists` | `ListChecks` |
| | | | `/settings/audit-log` | `History` |

### Workflow and common actions (`ACTION_ICONS`)

| Action | Icon | Used on |
|---|---|---|
| Create ("New …", "Log activity", "Record quotation") | `Plus` | Page and section actions |
| Submit | `Send` | "Submit to Procurement" |
| Accept, approve, mark complete | `Check` | Accept requirement, record approval, mark completed |
| Reject | `X` | Reject requirement, record rejection |
| Compare | `Columns3` | "Compare" quotations |
| Purchase request | `FileSignature` | "Create purchase request" |
| Invoice | `Receipt` | "Record invoice" submit |
| Payment | `Banknote` | "Record payment" submit |
| Receive goods | `PackageCheck` | "Record arrival" |
| Inspect, accept a service | `ClipboardCheck` | "Accept services", "Complete inspection and post stock" |
| Issue to a project | `PackageOpen` | "Issue" |
| Transfer | `ArrowLeftRight` | "Transfer" |
| Delete | `Trash2` | "Delete draft…" |
| Upload | `Upload` | Documents panel |
| Print | `Printer` | Reports (the draft AWB sheet has no print button, and adding one would be a new feature) |
| Mark all read | `CheckCheck` | Notifications |
| Sign out | `LogOut` | Header |

### States and navigation (`STATE_ICONS`, plus direct imports)

| Meaning | Icon |
|---|---|
| Success message | `CircleCheck` |
| Error message | `CircleAlert` |
| Information notice | `Info` |
| Warning notice | `TriangleAlert` |
| Saving | `LoaderCircle` |
| Back | `ArrowLeft` |
| Previous and next page | `ChevronLeft`, `ChevronRight` |
| Disclosure, link tile | `ChevronRight` |
| Sort | `ArrowUp`, `ArrowDown`, `ChevronsUpDown` |
| File | `FileText` |
| Show and hide password | `Eye`, `EyeOff` |
| Menu | `Menu` |
| Search field | `Search` |

### How to use the map

- **Server component, icon rendered there:** `<ACTION_ICONS.create />` inside a `Button` or a `buttonVariants()` link. The button sizes it to 16px and sets the gap.
- **Form submit:** `submitIcon={<ACTION_ICONS.submit />}` on `ActionForm`. Pass an element, not the component: server pages can't pass a function to a client component, and doing so fails at render time.
- **Section that stands for a module:** `icon={MODULE_ICONS["/receiving"]}`. Only the dashboard does this.
- **New module or step:** add it to `icons.ts` and to the table above in the same change.

## 9. Accessibility

- **Decorative by default.** Lucide adds `aria-hidden="true"` to any icon without an accessible name, so a visible label is always the name.
- **Icon-only controls must have a name:**
  - `aria-label` on the menu button and on the previous and next page links;
  - `sr-only` text on the dialog close and the password toggle.
  - The password toggle uses hidden text, not `aria-label`. That keeps "Password" from turning into a second matching label for `getByLabel`.
- **Tooltips:** only where an icon-only control is ambiguous. None of today's controls is ambiguous (menu, close, previous, next, show password), so none has one.
- **Keyboard:** icons never take focus. The controls keep their focus rings and hit targets: at least 32px for icon buttons, 24px minimum (WCAG 2.5.8).
- **Never colour alone:** a success or error message carries both an icon and its words. A status badge carries its word.
