# Improved Information Architecture

| | |
|---|---|
| Status | Draft **[Recommendation]**. Replaces PRD §5 once approved. |
| Inputs | PRD §4–§5, `REQUIREMENT_REVIEW.md` (BR-01, BR-59, BR-65, §8) |

## 1. Review of the PRD navigation

| PRD element | Assessment | Change |
|---|---|---|
| A single "Dashboard" for all roles | Seven roles share one page. The Approver's key action (approve) is buried among tiles. | Split into a role-aware **Home** ("My work") and a **Management overview** |
| "Procurement" group with 10 children (Requirements … Payments) | Too broad. It mixes sourcing, purchasing and finance. "Sourcing" and "Quotation Comparison" are views of a requirement, not modules. | Split into **Sourcing**, **Purchasing** and **Finance**. Comparison becomes a tab of the requirement. |
| "Procurement detail" tabbed page (PRD §5.2) | Good idea, but it never says which record it is. A requirement can have several PRs and POs (split award). | The **Requirement** is the procurement case hub. PR and PO have their own detail pages, linked by a trace bar. |
| "Approvals" and "Purchase Requests" as sibling lists | Duplicates the same records | PR list only. Approval is recorded by Procurement on the PR (Q-13), so there is no approver inbox. |
| "Coordination: Activities / Meetings / Action Items" | Activities and meetings are one concept (BR-59) | **Activities & Tasks**: Activities (incl. meetings), Action items |
| "Logistics: Shipping Documents" | Documents belong to shipments | Becomes a shipment tab. Cross-shipment document search is a filter on the shipments list. |
| "Warehouse: Stock Adjustments" | It is a movement type, not a module | An action on Stock, plus a filter on Stock movements |
| "Assets & Licenses: License Renewals" | Renewal history belongs to the license | A license tab, plus a "Renewals due" filter on the license list |
| "Settings: Roles & Permissions, Approval Settings" | Implies configurable permissions that MVP doesn't need | **Users & roles** (assignment only). Approval Settings removed until D-01 needs it. |
| "Reports" | Fine. It needs measure definitions (D-47). | Kept, with each report stating its measure |
| Products under Warehouse | Procurement also uses products when quoting | Products stay under **Inventory**, but the product picker is available everywhere |

## 2. Final navigation

Sidebar groups are shown only if the user has at least one role that can read them (see `RLS_PERMISSION_MATRIX.md`). Hiding is convenience only; security is enforced by the server and RLS.

```text
Procurement Management System
│
├── Home                         (all roles: role-aware "My work")
├── Management overview          (Approver, Procurement, Admin)
│
├── Projects
│   └── Project detail: Overview · Requirements · Purchase orders · Deliveries & stock · Assets & licenses · Activities & tasks · Documents · Team
│
├── Sourcing
│   ├── Requirements             (procurement case hub)
│   ├── RFQs                     (Procurement, Approver)
│   └── Quotations               (Procurement, Approver; global search across requirements)
│
├── Purchasing
│   ├── Purchase requests        (Procurement, Approver)
│   └── Purchase orders          (commercial view: Procurement, Approver; tracking view: other roles)
│
├── Finance                      (Procurement; read: Approver, Admin)
│   ├── Invoices                 (filters: due, overdue, partially paid)
│   └── Payments
│
├── Logistics
│   ├── Shipments
│   └── Receiving                (goods receipts and service acceptances)
│
├── Inventory
│   ├── Stock on hand
│   ├── Stock movements          (incl. adjustments filter)
│   ├── Products
│   └── Locations
│
├── Assets & Licenses
│   ├── Assets
│   └── Licenses                 (filters: expiring 30/60/90, expired, perpetual)
│
├── Vendors
│
├── Activities & Tasks
│   ├── Activities               (meetings, calls, visits, notes)
│   └── Action items             (default filter: assigned to me)
│
├── Reports
│
└── Settings                     (Admin)
    ├── Users & roles
    ├── Companies
    ├── Departments
    ├── Categories & units
    ├── Currencies
    └── Audit log                (Admin, Approver: D-28)
```

**Top bar:** global search (by document number: REQ-, RFQ-, PR-, PO-, GR-, SHP-, by vendor or project name, by serial number), notifications bell, user menu.

## 3. Cross-record navigation: the trace bar

Every transactional detail page shows a **trace bar** under the page header, with the chain the record belongs to. Each item links to its record.

```text
PRJ-2026-0007 Bank X DC refresh › REQ-2026-0042 › QUO (Vendor A rev 2) › PR-2026-0031 ✓approved › PO-2026-0028 issued
   › Shipments (2) › Receipts (1 of 2 lines received) › Invoices (1, 40% paid) › Assets (12)
```

- It is built from foreign keys only. No stored links.
- When a record has several children (a requirement with three POs), the trace bar shows a count chip that opens a popover list.
- Roles without commercial access see the same chain, but amounts are not shown, and PR/quotation links show code and status only (tracking view).

## 4. Module descriptions and main screens

Every list page has:

- Search
- Filters (held in URL search params, so they can be shared and bookmarked)
- Sort
- Server-side pagination
- Column visibility
- CSV export where the role may export

Every detail page has:

- A page header: code, title, status badge and primary actions
- Breadcrumbs
- The trace bar
- Tabs
- A **History** tab: audit entries plus a status timeline

### 4.1 Home ("My work")

A queue page, not a chart page. Each panel lists records that need *this user's* action, oldest first. Panels appear by role:

| Panel | Shown to | Source |
|---|---|---|
| My action items (overdue first) | All | `action_items` assigned to me |
| Requirements awaiting acceptance | Procurement | `requirements.status = submitted` |
| Quotations needing technical review | R&D, Developer | `technical_reviews.status in (pending, in_review)` for my department |
| PRs returned or rejected | Procurement | `purchase_requests.status = rejected` |
| Approved PRs without a PO | Procurement | Derived |
| Invoices due in 14 days, and overdue | Procurement | `invoice_balances` view |
| Incoming shipments (ETA ≤ 14 days) | Shipping, Warehouse | `shipments` |
| PO lines awaiting receipt | Warehouse | `po_line_progress` view |
| Receipts awaiting inspection | Warehouse | `goods_receipts.status = pending_inspection` |
| Low-stock products | Warehouse, Procurement | `stock_balances` vs `minimum_stock` |
| Licenses expiring ≤ 90 days | Procurement, license owners | `licenses` |
| My requirements: progress | Project and requesters | Requirement progress roll-up |

### 4.2 Management overview (separate page)

For Approver and Procurement. Period filter (default: current quarter), project, vendor and category filters. **All money tiles are grouped by currency**, with an IDR consolidated figure and an "N unconverted records" indicator (D-14).

| Section | Content |
|---|---|
| Decisions | Approvals waiting (count, oldest age), with a link to the inbox |
| Spend | Committed, Invoiced and Paid for the period (D-47); trend by month; top projects, vendors and categories |
| Obligations | Outstanding payables; overdue invoices; open PO value not yet invoiced |
| Pipeline | Requirements by derived stage (funnel); approved but not ordered |
| Supply | Open POs past expected delivery; shipments in transit; goods awaiting receipt |
| Inventory | Low-stock count; adjustments this period (quantity and count by reason) |
| Licenses | Expiring in 30/60/90 days; expired but still marked active |
| Projects | Per-project procurement status: lines ordered or received, committed, paid |

Every figure is a link to the filtered list that produces it. That is how report-to-detail reconciliation (PRD §5.2) becomes visible.

### 4.3 Recording management approval (Q-13)

- Management approves on paper, by signing the PO prepared by the other team.
- The PR list has a quick filter **Awaiting signed PO** (submitted PRs), showing age, vendor, total and currency, and flags (expired quote, technical review "with changes", single quotation).
- On the PR detail, Procurement uses **Record signed PO**: choose the approver (fixed or vice), the signing date, the external PO number and PO date, and upload the scan. On confirm, the approval is recorded and the PO is created as issued.
- **Record rejection**: approver, date and a mandatory comment.
- The approval panel shows the frozen snapshot that was sent for signature.

### 4.4 Projects

- **List:** code, name, client, PM, status, open requirements, open POs.
- **Detail tabs:**

| Tab | Contents |
|---|---|
| Overview | Status, dates, PM, procurement progress roll-up, and committed and paid amounts (commercial roles only) |
| Requirements | Requirements and their derived stage |
| Purchase orders | Tracking view for non-commercial roles |
| Deliveries & stock | Shipments, receipts, and stock issued to the project |
| Assets & licenses | Assets and licenses allocated to the project |
| Activities & tasks | Activities and action items |
| Documents | Project documents |
| Team | Project members |

### 4.5 Requirements: the procurement case hub

- **List:** code, title, project or internal, requester, procurement owner, priority, required-by date, status, derived stage.
- **Detail tabs:**

| Tab | Contents | Notes |
|---|---|---|
| Overview | Header, justification, technical review policy, status actions (submit, accept, reject, cancel, complete) | |
| Items | Requirement items with per-item derived stage and fulfilment (ordered, received) | |
| Sourcing | RFQs sent, per-vendor status, linked activities | Procurement and Approver only |
| Quotations | Quotation list including revisions; add a quotation or revision | Commercial roles. Reviewers see the technical view. |
| Comparison | Matrix: requirement items × vendor quotations. Columns: unit price, line total, currency, lead time, warranty, payment terms, validity, technical review result. Unmatched lines are shown in a separate band. Lowest price is highlighted but **not** auto-selected. | Commercial roles |
| Technical review | Review requests and results by department and quotation revision; reviewer action panel | |
| Purchase requests | PRs from this requirement, with status | |
| Orders & fulfilment | POs, shipments, receipts, invoices and payments for this requirement | Commercial amounts hidden for non-commercial roles |
| Activities & tasks | | |
| Documents | | |
| History | | |

### 4.6 Purchase request detail

- **Tabs:**
  - Overview: vendor, quotation revision, currency, totals, justification, selection rationale, flags.
  - Lines.
  - Approval: the current approval panel plus history by revision. Each revision's snapshot is viewable.
  - Documents.
  - History.
- **Actions by state:**
  - `draft`: Edit, Submit.
  - `submitted`: Recall (Procurement); Approve or Reject (Approver).
  - `approved`: Create PO; Revise (creates a new revision and needs re-approval).
  - `rejected`: Revise, Cancel.

### 4.7 Purchase order detail

- **Header:** PO number, vendor, project, currency, status, derived fulfilment state (`not received`, `partially received`, `received`), payment state.
- **Tabs:**

| Tab | Contents |
|---|---|
| Lines | Ordered, shipped, received, rejected, invoiced and paid per line. The single most useful screen for traceability. |
| Invoices & payments | Invoices with outstanding balance; record invoice; record payment; void payment |
| Shipments | Shipments for this PO; create shipment |
| Receipts | Goods receipts and service acceptances; post receipt |
| Assets & licenses | Assets and licenses created from this PO |
| Documents | PO PDF, signed PO, vendor confirmation |
| History | |

- **PO document:** another team prepares the PO. Procurement enters its PO number and uploads the scanned PO before marking it issued (D-32, D-45). No print view.
- **Tracking view** (Project, Shipping, Warehouse): the same page without prices, invoices or payments.

### 4.8 Finance

- **Invoices list:**
  - Columns: vendor invoice number, vendor, PO, invoice date, due date, currency, total, paid, outstanding, payment state.
  - Quick filters: Due in 7 / 14 days, Overdue, Partially paid.
- **Invoice detail:** amounts (total, VAT, withholding, down payment deducted, payable), payments list, documents, History.
- **Payments list:** date, invoice, vendor, amount and currency, method, reference, status (posted or voided).
- **Record payment** opens a drawer from the invoice. The proof document is uploaded in the same drawer.

### 4.9 Logistics

- **Shipments list:** shipment number, POs (one shipment can carry several, D-16), vendor, forwarder, tracking number, ETD, ETA, status. ETA overdue is highlighted.
- **Shipment detail tabs:** Overview (draft AWB data, then the forwarder's AWB number), Items (quantity per PO line, across POs), Legs (previous and next shipment, Q-12), Documents (draft AWB, AWB/BL, packing list, commercial invoice, customs), Forwarder invoices (D-40; Procurement, Approver, Admin), Receipts, History.
- **Draft AWB sheet:** a print-styled page with shipper, consignee, notify party, HS code, goods description, client contract number and date, target ship date and forwarder, to send to the forwarder. The forwarder issues the real AWB; its number and scan are added to the same shipment.
- **Receiving list:** receipt number, PO, type (warehouse, service acceptance), date, receiver, status (awaiting inspection, posted, voided).
- **Receiving has two steps** (D-18):
  1. **Record arrival** (full page): choose the shipment or PO. Lines are pre-filled with the open quantity; enter the received quantity. Status: awaiting inspection. A multi-PO shipment creates one receipt per PO.
  2. **Complete inspection**: per line, accepted and rejected quantity, condition and location. For serial products, enter the vendor serials (paste one per line) or let the system generate them (D-19). On confirm, stock and assets are posted in one transaction.

### 4.10 Inventory

- **Stock on hand:** product × location: on hand, reserved, available, minimum, low-stock flag. Click through to the movements.
- **Stock movements:** an immutable ledger with filters for product, location, type, project, date and reason category.
- **Actions** (Warehouse):
  - Reserve for project / release reservation (D-20)
  - Issue to project (records the PIC who takes the goods to the client, D-17)
  - Return from project
  - Transfer
  - Adjustment, with a mandatory reason and reason category
- **Products:** list and detail (tracking type, unit, category, minimum stock, current stock, purchase history for commercial roles, assets).
- **Locations:** a simple list.

### 4.11 Assets & licenses

- **Assets list:**
  - Columns: serial, product, ownership, status, location or project, PO.
  - **Asset detail:** overview, movements, documents, History.
- **Licenses list:**
  - Columns: product, vendor, type, seats, start, expiry, derived state (active, expiring in N days, expired, perpetual), owner, project.
  - **License detail tabs:** Overview, Renewals (history; "Renew" action), Documents (certificate, terms), History.
  - Credentials tab (D-23): secrets stored encrypted. A **Reveal** button for allowed roles (Q-8); each reveal is audited.

### 4.12 Vendors

- **List:** code, name, type, country, categories, status, last activity, open POs.
- **Detail tabs:**

| Tab | Contents |
|---|---|
| Profile & contacts | |
| Bank accounts | Optional (D-37). Procurement, Approver and Admin only. |
| Activities | Commercial activities are visible to commercial roles only |
| RFQs & quotations | Commercial |
| Purchase orders | Commercial; tracking view for others |
| Invoices & payments | Commercial |
| Documents | |
| History | |

- **Create flow:** a similar-name check (trigram) shows possible duplicates before save.

### 4.13 Activities & Tasks

- **Activities list:** type, title, date, project, vendor, participants.
- **Activity detail:** agenda, notes, decisions, participants (internal users, vendor contacts, external people), action items (created inline), documents.
- **Action items list:** default filter "assigned to me, open". Also: overdue, by project, vendor or requirement.

### 4.14 Reports

Each report page has:

- A filter bar: date range, project, vendor, status, category, department where applicable.
- A stated measure (D-47).
- CSV export, with the active filters and generation timestamp in the export header.
- A print view.

| # | Report | Measure | Roles |
|---|---|---|---|
| 1 | Procurement spending | Committed / Invoiced / Paid (selectable) | Approver, Procurement |
| 2 | Quotation comparison | Per requirement | Approver, Procurement |
| 3 | Purchase orders | Committed | Approver, Procurement |
| 4 | Invoices & payments (incl. ageing) | Invoiced / Paid | Approver, Procurement |
| 5 | Vendor purchase history | Committed | Approver, Procurement |
| 6 | Inventory on hand | Quantity | All operational roles |
| 7 | Stock movements (incl. adjustments) | Quantity | Warehouse, Procurement, Approver |
| 8 | Asset register | — | All operational roles |
| 9 | License register & expiry | — (renewal cost for commercial roles) | All operational roles |
| 10 | Project procurement status | Lines and stages; amounts for commercial roles | All |

### 4.15 Settings (Admin)

- **Users & roles:** invite, deactivate, assign roles, department.
- **Companies (Q-10):** the group companies that buy, pay and import: code, legal name, country, tax ID, address.
- **Departments, categories, units, currencies:** simple master lists. Deactivate; do not delete when in use.
- **Company on records:** a PR chooses its buying company (required); the PO and vendor invoices inherit it; a payment records the paying company (defaults to the invoice's). PR, PO, invoice and payment lists and the spend reports filter by company.
- **Audit log:** filter by table, record, user and date. Before and after diff view.

## 5. Primary user flows

### 5.1 Requirement to PO (Procurement)

```mermaid
flowchart TD
  A[Home: requirement awaiting acceptance] --> B[Requirement · Overview: Accept, set technical review policy]
  B --> C[Sourcing tab: record RFQs to vendors A, B, C]
  C --> D[Quotations tab: add quotation per vendor, lines copied from requirement items]
  D --> E{Technical review policy?}
  E -- none --> G
  E -- rnd/developer/both --> F[Technical review tab: request review]
  F --> F2[Reviewer decides]
  F2 --> G[Comparison tab: choose vendor per item]
  G --> H[Create PR from selected quotation lines]
  H --> I[PR: Submit, snapshot taken]
  I --> J[Approver decides]
  J -- rejected --> K[PR: Revise, resubmit]
  K --> I
  J -- approved --> L[PR: Create PO, lines generated and locked]
  L --> M[PO: enter external PO number, upload scanned PO, mark Issued]
```

### 5.2 Technical reviewer (R&D / Developer)

Home → "Quotations needing technical review" → Requirement · Technical review tab, which shows:

- Requirement items and specifications
- The price-free quotation lines
- Technical documents

The reviewer then records a status, notes, specification gaps and required changes, attaches files, and saves. Prices are never shown (D-06).

### 5.3 Approver

Management signs the paper PO. In the system, the approver role only reads: the Management overview, PR and PO details, and reports. Procurement records the signature (§4.3).

### 5.4 Invoice and payment

PO → Invoices & payments tab → **Record invoice** (the duplicate number is checked; the cumulative total is checked against the PO) → upload the invoice PDF → later **Record payment** from the invoice (the payment is checked against the outstanding amount; proof is uploaded) → the balance updates. A mistake is fixed with **Void payment**, which requires a reason.

### 5.5 Shipment and receiving

1. Shipping creates a shipment and adds lines from one or more POs, with quantities, forwarder, AWB, ETD and ETA. They upload the packing list and AWB, and update the status to in transit, then delivered.
2. Warehouse opens Home, "Incoming shipments" or "PO lines awaiting receipt", and selects **Record arrival** (prefilled from the shipment).
3. After inspection, Warehouse selects **Complete inspection**: accepted and rejected quantities, condition, locations, and serials (vendor or generated).
4. On confirm, stock movements and assets are created atomically.
5. When the delivery team takes goods to the client, Warehouse records **Issue to project** with the quantity and the PIC.

### 5.6 License renewal

1. A notification arrives at 90 days.
2. On the license detail page, Procurement selects **Start renewal**. This creates a requirement prefilled with the license product and project, which follows the normal flow up to the PO.
3. On license detail, **Record renewal** (linked to the PO) updates the expiry date atomically and adds a history row.

### 5.7 Meeting to action items

Activities → New activity (type: meeting; project and vendor links; participants) → notes and decisions → add action items inline (assignee, due date, priority) → assignees see them on Home and get a notification.

## 6. Interaction conventions (from PRD §8, kept)

- Drawers are for quick single-record actions: record payment, add contact, update shipment status.
- Full pages are for multi-line forms: requirement, quotation, PR, receipt.
- Irreversible actions need a confirmation dialog that says what becomes locked:
  - submit
  - approve
  - reject
  - issue PO
  - post receipt
  - void
  - adjustment
- Status badge colours are consistent everywhere:
  - neutral: draft
  - blue: in progress or submitted
  - green: approved, completed or received
  - amber: partial or expiring
  - red: rejected, overdue or expired
  - grey: cancelled or closed
- Money is always shown with its currency code. A row never mixes currencies in one total.
