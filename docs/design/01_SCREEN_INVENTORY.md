# 01 — Screen inventory

Every route under `src/app`, grouped the way the brief lists modules, with who can open it, the layout pattern it uses, and its main UI observations.
Source: `find src/app -name page.tsx` (55 pages, plus 3 route handlers). Roles come from each page's `requireRole` and `requireUser` call and from `lib/auth/permissions.ts`. Page access is enforced on the server and again by RLS. The sidebar filter is only a convenience.

**Pattern key**

| Code | Pattern |
|---|---|
| **L** | List: `PageHeader`, `ListToolbar`, then a bordered `Table` |
| **L+F** | List with a create form in a side card |
| **D** | Detail: back link, `PageHeader`, a main column of cards and a 24rem right rail of cards (two columns from `xl` up) |
| **F** | Standalone form page |
| **S** | Summary or dashboard |

"Cards / forms" counts the `<Card>` and `<ActionForm>` elements in the page file; shared panels such as Documents, History and Shipping & receiving add more. Role abbreviations: Proc = procurement, Appr = approver, Proj = project, Ship = shipping, WH = warehouse, Dev = developer, R&D = rnd, all = any signed-in user.

---

## 1. Module map: brief vs code

The brief lists 19 modules. Six of them are not separate screens in the app; they are sections inside other records. That is a deliberate record-centric design, documented in `docs/IMPROVED_IA.md`.

| Module in the brief | Where it lives | Own nav entry? |
|---|---|---|
| Dashboard | `/` (Home, role-based work queues) and `/overview` (management) | Yes |
| Projects | `/projects`, `/projects/[id]`, `/projects/new` | Yes |
| Vendors | `/vendors`, `/vendors/[id]`, `/vendors/new` | Yes |
| Requirements | `/requirements`, `/requirements/[id]`, `/requirements/new` | Yes |
| RFQs | Section in `/requirements/[id]` (`sourcing-panel.tsx`, "Requests for quotation") | **No** |
| Quotations | `/quotations/[id]`, created at `/requirements/[id]/quotations/new` and listed on the requirement | **No list** |
| Quotation comparison | `/requirements/[id]/compare` | **No** |
| Technical reviews | Section in `/requirements/[id]` (`review-panel.tsx`) and a queue on Home for R&D and Dev | **No** |
| Purchase requests | `/purchase-requests`, `/purchase-requests/[id]`, created at `/quotations/[id]/purchase-request` | Yes |
| Approvals | Recorded on `/purchase-requests/[id]` (paper signature), with a queue on Home for Approver | **No** |
| Purchase orders | `/purchase-orders`, `/purchase-orders/[id]` | Yes |
| Invoices | `/invoices`, `/invoices/[id]`, recorded on the PO or the shipment | Yes |
| Payments | `/payments` (list), recorded on `/invoices/[id]` | Yes |
| Shipping | `/shipments`, `/shipments/[id]`, `/shipments/new`, `/shipments/[id]/awb` | Yes |
| Goods receiving | `/receiving`, `/receiving/[id]`, `/receiving/new` | Yes |
| Warehouse & inventory | `/inventory`, `/inventory/movements`, `/locations` | Yes |
| Assets | `/assets`, `/assets/[id]` | Yes |
| Software licenses | `/licenses`, `/licenses/[id]`, `/licenses/new` | Yes |
| Reports | `/reports`, `/reports/[id]`, `/reports/[id]/export` (CSV route) | Yes |
| Settings | `/settings/users`, `/settings/companies`, `/settings/lists`, `/settings/audit-log` | Yes (admin) |
| *(not in brief)* | `/activities`, `/action-items`, `/notifications`, `/products` | Yes |

**Design implication:** the four embedded modules (RFQs, quotations, technical reviews, approvals) are where queues matter most, yet they have no list view. Phase 2 should decide whether they get filtered views (for example "Reviews waiting for me" or "PRs awaiting signature") or stay inside their parent records with better queues on Home.

---

## 2. Inventory

### 2.1 Overview

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/` Home | all | S | 1 card + per-role cards | Stack of sections, each with "View all". Empty sections keep their full height. A welcome header, the user's email and role badges take the top of the page. Leftover placeholder role cards (`page.tsx:15`). 3-item grid in 2 columns leaves an orphan (`WarehouseQueues`) |
| `/overview` Management overview | Proc, Appr, Admin | S | 2 / 0 | Date, project and vendor filters. Committed, invoiced and paid per currency. Month bars. Top vendors and projects. A good model for honest multi-currency reporting |
| `/notifications` | all | L | 0 / 1 | Unread count in the header, hidden on phones |
| `/reports`, `/reports/[id]` | all (per report) | L / table | 0 / 0 | Report detail has a generic tab title. Print and CSV export are available |

### 2.2 Master data

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/vendors` | all | L | 0 / 0 | "New vendor" goes to a separate page |
| `/vendors/new` | Proc | F | 0 / 1 | — |
| `/vendors/[id]` | all | D | 3 / 3 | Generic tab title. Details is always an edit form. Contacts and bank accounts each have an inline add form |
| `/products` | all | L+F | 0 / 1 | — |
| `/products/[id]` | Proc, WH | F | 0 / 1 | Generic tab title. Edit only, no read view |
| `/projects` | all | L | 0 / 0 | — |
| `/projects/new` | Proc | F | 0 / 1 | — |
| `/projects/[id]` | all | D | 2 / 2 | Generic tab title |
| `/locations` | all | L+F | 0 / 1 | — |

### 2.3 Sourcing

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/requirements` | all | L | 0 / 0 | Filters: status, priority, scope. All seeded rows show "In progress", and the stage is not visible |
| `/requirements/new` | all | F | 0 / 1 | — |
| `/requirements/[id]` | all | D | 3 / 7 (plus sourcing and review panels) | Generic tab title. The quotations table loses its Status column at 1440px. "Progress" rail contains stale copy "(Milestone 4)" (`page.tsx:217`). RFQs and technical review are embedded here |
| `/requirements/[id]/quotations/new` | Proc | F | 2 / 1 | — |
| `/quotations/[id]` | Proc, Appr, Admin | D | 5 / 4 | — |
| `/requirements/[id]/compare` | Proc, Appr, Admin | Matrix | 0 / 0 | See audit §4.1: no best-price marker, partial-coverage totals unflagged, vendor names upper-cased, first column not sticky |

### 2.4 Procurement

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/purchase-requests` | Proc, Appr, Admin | L | 0 / 0 | Search matches PR number only. 200-row cap with no count |
| `/quotations/[id]/purchase-request` | Proc | F | 1 / 1 | This is the "create purchase request" screen. It can only be reached from a quotation or the compare page |
| `/purchase-requests/[id]` | Proc, Appr, Admin | D | 8 / 9 | The densest screen in the app. Approval history, the technical-review gate, PO link, submit, record decision, recall, revise and cancel all on one page. Raw `po.status` at line 455 |
| `/purchase-orders` | Proc, Appr, Admin, Proj, Ship, WH | L | 0 / 0 | Every row "Issued". Invoiced and Outstanding have no currency code. No delivery or payment progress column |
| `/purchase-orders/[id]` | as above; commercial vs tracking view by role | D | 5 / 4 (plus Shipping & receiving panel) | The 9-column receiving table clips at 1440px. Order details are always an edit form for Procurement. Close PO is always visible in the rail |

### 2.5 Finance

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/invoices` | Proc, Appr, Admin | L | 0 / 0 | Due-date and payment-state filters. Good |
| `/invoices/[id]` | Proc, Appr, Admin | D | 4 / 4 | Payments are recorded here. Exchange-rate fields carry "(D-14)" hints |
| `/payments` | Proc, Appr, Admin | L | 0 / 0 | List only. There is no aging or due-this-week view |

### 2.6 Logistics

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/shipments` | Proc, Appr, Admin, Proj, Ship, WH | L | 0 / 0 | No seed data |
| `/shipments/new` | Proc, Ship | F | 0 / 1 | — |
| `/shipments/[id]` | logistics roles | D | 6 / 9 | Save and Remove buttons on every item row. Status changes are bare buttons with no progress indicator. Forwarder invoices are on this page too |
| `/shipments/[id]/awb` | logistics roles | Print sheet | 0 / 0 | Draft air waybill for the forwarder |
| `/receiving` | logistics roles | L | 0 / 0 | — |
| `/receiving/new` | WH (goods), Proc (services) | F | 2 / 1 | — |
| `/receiving/[id]` | logistics roles | D | 3 / 2 | Inspection step |

### 2.7 Warehouse and assets

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/inventory` | all | L + action forms | 2 / 2 (plus 5 stock actions) | Stock actions sit below a table of up to 500 rows. There are no row-level actions |
| `/inventory/movements` | all | L | 0 / 0 | Ledger of stock movements |
| `/assets` | all | L | 0 / 0 | — |
| `/assets/[id]` | all | D | 4 / 5 | Issue, return, move, repair and retire for one serial unit |
| `/licenses` | Admin, Proc, R&D, Dev, Proj, Appr | L | 0 / 0 | Expiry-window filter |
| `/licenses/new` | Proc | F | 0 / 1 | — |
| `/licenses/[id]` | license roles | D | 4 / 5 | Revealing a credential is audited |

### 2.8 Work tracking

| Route | Roles | Pattern | Cards / forms | Observations |
|---|---|---|---|---|
| `/activities`, `/activities/new`, `/activities/[id]` | all | L / F / D | — | Meeting and call log, linkable to a PO |
| `/action-items`, `/action-items/[id]` | all | L / D | — | Assigned follow-ups, shown on Home |

### 2.9 Settings (admin; the audit log is also open to Approver)

| Route | Pattern | Observations |
|---|---|---|
| `/settings/users`, `/settings/users/[id]` | L+F / F | Generic tab title on the detail page. Uncommitted work in progress on `user-fields.tsx` (native select to `SelectField`), not touched by this audit |
| `/settings/companies`, `/settings/companies/[id]` | L+F / F | Generic tab title on the detail page |
| `/settings/lists` | L+F | — |
| `/settings/audit-log` | L, paginated | The only paginated list in the app. Uncommitted work in progress on its filter |

### 2.10 Outside the app shell

| Route | Observations |
|---|---|
| `/login` | Centred card. Clean (screenshot evidence in the browser session) |
| `/auth/set-password` | Invite acceptance |
| `/auth/confirm`, `/auth/signout`, `/documents/[id]` | Route handlers, no UI |

### 2.11 Global states

| File | State | Observations |
|---|---|---|
| `(app)/loading.tsx` | Loading | One plain-text "Loading…" for every route. No skeletons, so the layout jumps when content arrives |
| `(app)/error.tsx` | Error | Generic message with a retry. Adequate |
| `(app)/not-found.tsx` | 404 / no access | Explains that roles may be why. Good |

---

## 3. Shared components (what Phase 3 will extend)

| Component | Used by | Notes |
|---|---|---|
| `components/ui/*` (badge, button, card, checkbox, input, label, table) | everywhere | The only shadcn primitives installed. There is no dialog, sheet, dropdown, tabs, tooltip, toast, select, popover or pagination |
| `PageHeader` | 52 of 55 pages | Title, description and actions |
| `StatusBadge` / `Status` | everywhere | Five tones, always a word |
| `ListToolbar` | list pages | URL-backed search and selects, with an explicit Apply button |
| `ActionForm` | about 80 forms | Server-action form with an inline result message |
| `form-fields` (`Field`, `SelectField`, `TextAreaField`, `NativeSelect`) | forms | Has uncommitted edits in the working tree, left untouched |
| `DocumentsPanel`, `AuditHistory`, `ReceivingProgress`, `ActionItemsTable`, `RequirementsTable` | detail pages, Home | `AuditHistory` renders only for Admin and Approver and shows raw column JSON |
| Local helpers `Fact`, `Figure`, `TotalRow`, `Summary` | defined separately in 4 page files | Candidates to become shared domain components: `FactList`, `FinancialSummary` |
