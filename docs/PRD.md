# Procurement Management System

## Product Requirements Document (PRD), Information Architecture, Database ERD & MVP Roadmap

**Document status:** Draft for implementation\
**Version:** 1.0\
**Date:** 15 December 2026\
**Target implementation:** Claude Code\
**Product type:** Internal multi-user web application\
**Primary business:** Software integration company\
**Primary users:** Procurement team and collaborating internal
departments

------------------------------------------------------------------------

# 1. Executive Summary

The Procurement Management System (PMS) is an internal web application
for managing procurement operations and project-related purchasing
activities at a software integration company.

The system centralizes vendor and principal relationships, project
requirements, sourcing activities, quotations, purchase orders,
invoices, payment status, internal coordination, shipping, warehouse
inventory, hardware/software assets, and software license lifecycles.

The application serves two main purposes:

1.  **Operational management:** Help the procurement team manage daily
    work and coordinate with R&D, Developer, Project, Shipping, and
    Warehouse teams.
2.  **Management visibility:** Give management a reliable view of
    procurement status, purchase values, quotation comparisons, payment
    obligations, inventory, and license expirations.

The system must provide end-to-end traceability. Users should be able to
navigate from a project requirement to sourcing activities, vendor
quotations, approval, purchase order, invoice, payment, shipment,
warehouse receipt, and resulting asset or license records.

## 1.1 Confirmed business decisions

  -----------------------------------------------------------------------
  Topic                               Decision
  ----------------------------------- -----------------------------------
  Expected users                      5--15 people

  Application scope                   Internal procurement + project
                                      collaboration

  Warehouse                           Company has its own warehouse

  Purchase approval                   Manager/boss approval is required

  Financial tracking                  Purchase cost only; no client
                                      selling price or project margin in
                                      MVP

  Business model                      Software integrator procuring goods
                                      and services from
                                      vendors/principals

  Main users                          Procurement, R&D, Developer,
                                      Project, Shipping, Warehouse,
                                      Management
  -----------------------------------------------------------------------

## 1.2 Product principles

-   One source of truth for procurement and project purchasing data.
-   Every procurement record must be traceable to a project or an
    explicitly identified internal/non-project requirement.
-   Separate commercial approval from technical evaluation.
-   Preserve transaction history and document versions.
-   Use role-based access control and database-level authorization.
-   Prefer clear workflows and actionable tasks over passive data
    storage.
-   Reports must be derived from transactional data, not manually
    maintained totals.

------------------------------------------------------------------------

# 2. Goals and Non-Goals

## 2.1 Goals

1.  Centralize vendor/principal information and interaction history.
2.  Track project requirements and sourcing progress.
3.  Record RFQs and compare quotations from multiple vendors.
4.  Support technical review by R&D and Developer teams.
5.  Support manager approval before a purchase order is issued.
6.  Track purchase orders, invoices, partial payments, and outstanding
    balances.
7.  Track shipment documents and delivery progress.
8.  Maintain auditable warehouse stock-in, stock-out, and adjustments.
9.  Maintain hardware asset records and software license records.
10. Provide management dashboards and exportable reports.
11. Record meeting notes, feedback, decisions, and follow-up tasks.
12. Preserve an audit trail for important data changes.

## 2.2 Non-goals for MVP

The following are explicitly outside the first release:

-   Client selling price, sales quotation, revenue, gross margin, or
    project profitability.
-   Full accounting/general ledger functionality.
-   Tax filing and statutory accounting.
-   Automated vendor email sending.
-   Direct integration with ERP/accounting systems.
-   OCR or AI extraction of quotation/invoice documents.
-   Vendor self-service portal.
-   Mobile native application.
-   Complex multi-level approval matrix unless later required.
-   Automatic foreign exchange rate integration.
-   Barcode/QR scanning workflows.
-   Advanced demand forecasting and vendor scoring.

The data model should avoid blocking these future capabilities, but they
should not delay the MVP.

------------------------------------------------------------------------

# 3. Users, Roles, and Permissions

The expected user base is 5--15 people. Use role-based access control
(RBAC), with permissions enforced on the server and through Supabase Row
Level Security (RLS).

## 3.1 Roles

  -----------------------------------------------------------------------
  Role                                Main responsibilities
  ----------------------------------- -----------------------------------
  Admin                               Manage users, roles, master data,
                                      system configuration

  Procurement                         Manage vendors, sourcing, RFQs,
                                      quotations, procurement
                                      transactions, documents, and
                                      coordination

  R&D                                 Review technical requirements,
                                      specifications, and vendor solution
                                      capability

  Developer                           Review software/technical
                                      compatibility and implementation
                                      requirements

  Project                             Create/view project requirements
                                      and monitor procurement progress

  Shipping                            Manage shipment records, tracking,
                                      and shipping documents

  Warehouse                           Receive goods, record stock
                                      movements, and manage warehouse
                                      locations

  Management / Approver               Review purchase requests and
                                      approve or reject purchases
  -----------------------------------------------------------------------

A user may have more than one role if the organization requires it. The
application should support user-to-role assignments rather than
hardcoding one role per user.

## 3.2 Permission principles

-   Procurement can create and update procurement records, but cannot
    approve their own purchase request unless explicitly granted an
    exception.
-   R&D and Developer can submit technical reviews but cannot edit
    commercial pricing or payment records.
-   Project users can create requirements and view relevant project
    procurement status.
-   Shipping can update shipment details and upload shipping documents,
    but cannot change purchase order values.
-   Warehouse can record receiving and stock movements, but cannot edit
    approved purchase orders.
-   Management can view management reports and approve/reject purchase
    requests.
-   Admin can manage users and system configuration. Admin actions
    should still be audited.
-   Access to sensitive documents and license credentials must be
    restricted.
-   UI visibility is not security. Every protected action must be
    validated server-side and by RLS where applicable.

## 3.3 Approval rules

MVP approval flow:

1.  Procurement prepares a purchase request with selected vendor
    quotation(s), item details, cost, and supporting documents.
2.  Procurement submits the request for approval.
3.  The designated manager/approver reviews it.
4.  Approver can approve or reject with a required comment for
    rejection.
5.  Approved requests become eligible for PO creation.
6.  Rejected requests return to Procurement for revision or closure.
7.  All approval decisions must record approver, timestamp, decision,
    and comment.

Important business rule: the system must prevent PO issuance from a
purchase request that has not been approved.

For MVP, support one required approval step. Keep the schema extensible
for approval thresholds and multiple approvers later.

------------------------------------------------------------------------

# 4. Core Business Workflows

## 4.1 End-to-end procurement workflow

``` mermaid
flowchart TD
    A[Project or Internal Requirement Created] --> B[Procurement Reviews Requirement]
    B --> C[Vendor Sourcing]
    C --> D[RFQ Sent / Recorded]
    D --> E[Vendor Quotation Received]
    E --> F[Quotation Comparison]
    F --> G[Technical Review by R&D / Developer]
    G --> H{Technically Accepted?}
    H -- No --> I[Clarification / Revision / Alternative Vendor]
    I --> D
    H -- Yes --> J[Purchase Request Submitted]
    J --> K[Manager Approval]
    K --> L{Approved?}
    L -- No --> M[Rejected / Returned for Revision]
    M --> J
    L -- Yes --> N[Purchase Order Created]
    N --> O[Invoice Recorded]
    O --> P[Payment Tracking]
    N --> Q[Shipment / Delivery Tracking]
    Q --> R[Warehouse Receiving]
    R --> S[Stock Movement / Asset Registration]
    S --> T[Procurement Completed]
```

Some purchases may be services or software licenses and may not require
physical shipment or warehouse receiving. The workflow must allow
applicable steps to be skipped with a recorded reason or transaction
type.

## 4.2 Requirement workflow

Requirement statuses:

-   Draft
-   Submitted
-   Under Review
-   Sourcing
-   Quotation Received
-   Technical Review
-   Awaiting Approval
-   Approved
-   Rejected
-   Ordered
-   Partially Received
-   Completed
-   Cancelled

A requirement should contain one or more requirement items. Each item
should include a description, quantity, unit, category, specifications,
required date, and optional preferred brand/model.

## 4.3 Vendor sourcing workflow

-   Search existing vendor database before creating a duplicate.
-   Add vendor exploration notes and contact details.
-   Record communication and meeting activities.
-   Link vendors to the relevant project and requirement.
-   Record RFQ date, requested response date, and response status.
-   Attach received quotation files to the correct vendor and RFQ.

## 4.4 Quotation workflow

-   A requirement may receive quotations from multiple vendors.
-   Each quotation contains one or more line items.
-   Store original currency and original amounts.
-   Store validity date, payment terms, delivery lead time, warranty,
    and commercial notes.
-   Support revised quotations and preserve previous versions.
-   Comparison must show price and non-price factors.
-   Do not automatically select the lowest price as the winning vendor.
-   Record the selected quotation and selection rationale.

## 4.5 Technical review workflow

R&D and Developer reviewers should be able to record:

-   Review status: Pending, In Review, Accepted, Accepted with Changes,
    Rejected.
-   Technical notes.
-   Specification gaps.
-   Required changes or clarifications.
-   Reviewer identity and review timestamp.
-   Attachments or supporting technical documents.

Technical acceptance and commercial approval are separate decisions.

## 4.6 Purchase approval workflow

-   Procurement submits a purchase request for approval.
-   Request must include selected vendor, selected quotation, items,
    currency, total amount, project, and justification.
-   Approver can approve or reject.
-   Rejection requires a comment.
-   Approved purchase request is locked against silent changes to key
    commercial fields.
-   If price, vendor, currency, quantity, or total changes after
    approval, the request must be resubmitted for approval.
-   PO creation is allowed only after approval.

## 4.7 PO, invoice, and payment workflow

-   Create PO from an approved purchase request.
-   A PO may contain multiple line items.
-   Track PO issue date, vendor reference, currency, totals, status, and
    attachment.
-   Record one or more invoices against a PO.
-   Support partial payments and multiple payments per invoice.
-   Outstanding balance is calculated from invoice amount less recorded
    payments.
-   Do not treat invoice creation as proof of payment.
-   Payment records should include date, amount, currency, payment
    reference, method, and proof document if available.

## 4.8 Shipping workflow

-   Shipment can be linked to a PO and one or more PO items.
-   Track courier/forwarder, AWB/tracking number, origin, destination,
    ETD, ETA, actual delivery date, and status.
-   Store Packing List, Commercial Invoice, AWB, and other relevant
    documents.
-   Support partial shipments and multiple shipments for one PO.
-   Do not assume every procurement requires shipment.

## 4.9 Warehouse workflow

-   Receiving must be based on actual goods received, not merely on PO
    quantity.
-   Support partial receiving.
-   Record received quantity, condition, date, warehouse location,
    receiver, and remarks.
-   Record stock-in and stock-out as immutable movement transactions.
-   Adjustments must require a reason and be auditable.
-   Current stock is calculated from stock movements, not manually
    overwritten.
-   Prevent stock-out beyond available quantity unless an authorized
    adjustment/exception workflow is introduced.
-   Services and non-stock software licenses must not create physical
    stock.

## 4.10 Asset and license workflow

Hardware: - Record item, serial number, model, brand, vendor, purchase
reference, received date, location, condition, and assignment/project
allocation. - Serial-number-tracked items should have individual asset
records. - Bulk consumables may be managed through stock quantity
without individual asset records.

Software licenses: - Record software/product, vendor, license type,
quantity/seats, start date, expiry date, renewal terms, assigned
project/client reference if relevant, and supporting documents. -
License credentials must be stored only if necessary, encrypted, and
accessible to explicitly authorized roles. - Track renewal history
separately from the current license record. - Support perpetual licenses
with no expiry date. - License reminder targets: 90, 60, and 30 days
before expiry. These are notification thresholds, not license status
definitions. - License statuses: Pending Activation, Active, Expiring
Soon, Expired, Renewed, Cancelled.

## 4.11 Meeting and coordination workflow

Meeting/activity record fields: - Title - Activity type - Date and
time - Related project - Related vendor (optional) - Participants -
Agenda - Notes - Decisions - Attachments - Follow-up action items

Action item fields: - Description - Assigned user - Due date -
Priority - Status - Related meeting/project/vendor/requirement -
Completion notes

Meeting notes must support multiple action items. Action items should
appear in a consolidated task list and dashboard.

------------------------------------------------------------------------

# 5. Information Architecture

## 5.1 Primary navigation

``` text
Procurement Management System
│
├── Dashboard
│   ├── Operational Overview
│   ├── Pending Tasks
│   ├── Pending Approvals
│   ├── Payment Due
│   ├── Incoming Shipments
│   └── Expiring Licenses
│
├── Projects
│   ├── Project List
│   ├── Project Detail
│   │   ├── Overview
│   │   ├── Requirements
│   │   ├── Procurement
│   │   ├── Activities & Meetings
│   │   ├── Documents
│   │   └── Team
│
├── Vendors
│   ├── Vendor List
│   ├── Vendor Detail
│   │   ├── Profile & Contacts
│   │   ├── Activities
│   │   ├── RFQs & Quotations
│   │   ├── Purchase History
│   │   └── Documents
│
├── Procurement
│   ├── Requirements
│   ├── Sourcing
│   ├── RFQs
│   ├── Quotations
│   ├── Quotation Comparison
│   ├── Purchase Requests
│   ├── Approvals
│   ├── Purchase Orders
│   ├── Invoices
│   └── Payments
│
├── Coordination
│   ├── Activities
│   ├── Meetings
│   └── Action Items
│
├── Logistics
│   ├── Shipments
│   ├── Shipping Documents
│   └── Receiving
│
├── Warehouse
│   ├── Stock Overview
│   ├── Products
│   ├── Locations
│   ├── Stock Movements
│   └── Stock Adjustments
│
├── Assets & Licenses
│   ├── Hardware Assets
│   ├── Software Licenses
│   └── License Renewals
│
├── Reports
│   ├── Procurement Spending
│   ├── Quotation Comparison
│   ├── Purchase Orders
│   ├── Invoices & Payments
│   ├── Vendor Purchase History
│   ├── Inventory
│   └── License Expiration
│
└── Settings (role restricted)
    ├── Users
    ├── Roles & Permissions
    ├── Departments
    ├── Categories & Units
    ├── Currencies
    ├── Approval Settings
    └── Audit Logs
```

## 5.2 Key screens

### Dashboard

Show: - Active projects. - Open requirements. - Procurement requests
awaiting approval. - Approved purchases not yet ordered. - Open POs. -
Outstanding invoice balances and due dates. - Incoming shipments. -
Items awaiting warehouse receiving. - Current inventory alerts. - Active
and expiring licenses. - Recent activities and overdue action items.

Filters: - Date range. - Project. - Vendor. - Department. - Procurement
status.

### Project detail

Show project overview, team members, requirements, linked procurement
transactions, activities, documents, and project procurement status.

### Vendor detail

Show vendor profile, contacts, categories, meeting history, RFQs,
quotations, purchase orders, documents, and purchase history.

### Procurement detail

Use a tabbed detail page: - Overview - Requirement items - Vendors &
quotations - Technical reviews - Approval history - PO - Invoices &
payments - Shipment & receiving - Documents - Activity timeline

### Management reports

Reports must be filterable and exportable to CSV/XLSX or PDF as
appropriate. Report figures must reconcile with transaction detail
pages.

------------------------------------------------------------------------

# 6. Database Design

## 6.1 Database conventions

-   Database: Supabase PostgreSQL.
-   Primary keys: UUID.
-   Timestamps: `created_at`, `updated_at` using `timestamptz`.
-   Store monetary amounts as `numeric`, never floating point.
-   Store original transaction currency and amount.
-   Store tax and shipping costs separately where available.
-   Store status values using PostgreSQL enums or constrained text
    values. Prefer constrained text/check constraints if statuses are
    likely to evolve.
-   Use foreign keys and indexes for relationships and common filters.
-   Use soft deletion only for master records where appropriate. Do not
    silently delete financial or stock transactions.
-   Use immutable transaction records for payments and stock movements.
-   Use migrations for every schema change.
-   Include `created_by` and `updated_by` where operationally useful.
-   Use a consistent naming convention: snake_case table and column
    names.

## 6.2 Entity relationship diagram

The following is a logical ERD. It is intended to guide implementation;
review detailed field constraints and cardinalities before generating
production migrations.

``` mermaid
erDiagram
    PROFILES ||--o{ PROJECT_MEMBERS : assigned
    DEPARTMENTS ||--o{ PROFILES : contains
    PROJECTS ||--o{ PROJECT_MEMBERS : has
    PROJECTS ||--o{ REQUIREMENTS : has
    REQUIREMENTS ||--|{ REQUIREMENT_ITEMS : contains

    VENDORS ||--o{ VENDOR_CONTACTS : has
    VENDORS ||--o{ VENDOR_ACTIVITIES : participates
    PROJECTS ||--o{ VENDOR_ACTIVITIES : relates_to
    PROJECTS ||--o{ RFQS : requests
    VENDORS ||--o{ RFQS : receives
    RFQS ||--o{ QUOTATIONS : receives
    QUOTATIONS ||--|{ QUOTATION_ITEMS : contains
    REQUIREMENTS ||--o{ QUOTATION_ITEMS : satisfies

    REQUIREMENTS ||--o{ TECHNICAL_REVIEWS : reviewed
    PROFILES ||--o{ TECHNICAL_REVIEWS : performs

    REQUIREMENTS ||--o{ PURCHASE_REQUESTS : converted_to
    PURCHASE_REQUESTS ||--o{ APPROVALS : requires
    PROFILES ||--o{ APPROVALS : decides
    PURCHASE_REQUESTS ||--o| PURCHASE_ORDERS : authorizes
    VENDORS ||--o{ PURCHASE_ORDERS : receives
    PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : contains

    PURCHASE_ORDERS ||--o{ INVOICES : billed
    INVOICES ||--o{ PAYMENTS : paid_by

    PURCHASE_ORDERS ||--o{ SHIPMENTS : shipped_by
    SHIPMENTS ||--o{ SHIPMENT_DOCUMENTS : has
    SHIPMENTS ||--o{ GOODS_RECEIPTS : received_as
    GOODS_RECEIPTS ||--|{ GOODS_RECEIPT_ITEMS : contains

    PRODUCTS ||--o{ PURCHASE_ORDER_ITEMS : references
    PRODUCTS ||--o{ STOCK_MOVEMENTS : moved
    INVENTORY_LOCATIONS ||--o{ STOCK_MOVEMENTS : records
    GOODS_RECEIPT_ITEMS ||--o{ STOCK_MOVEMENTS : creates

    PRODUCTS ||--o{ ASSETS : identifies
    PRODUCTS ||--o{ LICENSES : identifies
    LICENSES ||--o{ LICENSE_RENEWALS : renewed_by

    PROJECTS ||--o{ MEETINGS : has
    VENDORS ||--o{ MEETINGS : attends
    MEETINGS ||--o{ ACTION_ITEMS : generates
    PROFILES ||--o{ ACTION_ITEMS : assigned_to

    PROFILES ||--o{ AUDIT_LOGS : performs
```

## 6.3 Core tables and suggested fields

The schema below is a starting point, not a substitute for migration
review.

### Identity and organization

**`profiles`** - `id` UUID PK, references `auth.users.id` -
`full_name` - `email` - `department_id` nullable - `is_active` -
`created_at` - `updated_at`

**`departments`** - `id` - `name` - `description`

**`roles`** - `id` - `name` - `description`

**`user_roles`** - `user_id` - `role_id` - Composite unique key
(`user_id`, `role_id`)

**`permissions`** and **`role_permissions`** may be added if
fine-grained permissions are required. For a small MVP, a clear role
policy matrix can be implemented first, but avoid hardcoding role checks
throughout the UI.

### Projects

**`projects`** - `id` - `project_code` unique - `name` - `client_name`
(reference only; no client sales pricing in MVP) - `description` -
`status` - `start_date` - `target_end_date` - `project_manager_id` -
`created_by`

**`project_members`** - `id` - `project_id` - `user_id` - `project_role`

### Vendors

**`vendors`** - `id` - `vendor_code` unique - `name` - `legal_name` -
`country` - `address` - `website` - `email` - `phone` - `category` -
`payment_terms` - `default_currency` - `notes` - `status`

**`vendor_contacts`** - `id` - `vendor_id` - `name` - `job_title` -
`email` - `phone` - `is_primary` - `notes`

### Requirements and sourcing

**`requirements`** - `id` - `requirement_code` unique - `project_id`
nullable for internal/non-project purchases - `title` - `description` -
`requesting_department_id` - `requested_by` - `procurement_owner_id` -
`priority` - `required_by_date` - `status` - `justification` -
`created_at` - `updated_at`

**`requirement_items`** - `id` - `requirement_id` - `product_id`
nullable - `description` - `specifications` - `quantity` - `unit_id`
nullable - `preferred_brand` - `required_by_date`

**`vendor_activities`** - `id` - `vendor_id` - `project_id` nullable -
`requirement_id` nullable - `activity_type` - `subject` -
`activity_date` - `notes` - `created_by`

### RFQ and quotations

**`rfqs`** - `id` - `rfq_number` unique - `requirement_id` -
`vendor_id` - `sent_at` - `response_due_at` - `status` - `notes`

**`quotations`** - `id` - `quotation_number` - `rfq_id` - `vendor_id` -
`quotation_date` - `valid_until` - `currency_code` - `subtotal` -
`tax_amount` - `shipping_amount` - `other_costs` - `total_amount` -
`payment_terms` - `delivery_lead_time` - `warranty_terms` -
`revision_number` - `supersedes_quotation_id` nullable - `status` -
`document_path` - `created_at`

**`quotation_items`** - `id` - `quotation_id` - `requirement_item_id`
nullable - `product_id` nullable - `description` - `specifications` -
`quantity` - `unit` - `unit_price` - `discount_amount` - `tax_amount` -
`line_total`

Quotation comparisons should be calculated from these records. Do not
store manually typed comparison totals as the source of truth.

### Technical reviews

**`technical_reviews`** - `id` - `requirement_id` - `quotation_id`
nullable - `reviewer_id` - `review_department` - `status` -
`technical_notes` - `required_changes` - `reviewed_at`

### Purchase request and approval

**`purchase_requests`** - `id` - `purchase_request_number` unique -
`requirement_id` - `selected_quotation_id` - `vendor_id` -
`currency_code` - `total_amount` - `justification` - `status` -
`submitted_by` - `submitted_at` - `approved_at` nullable

**`approvals`** - `id` - `purchase_request_id` - `approver_id` -
`decision` (Pending, Approved, Rejected) - `comment` - `decided_at` -
`sequence_number`

Store an immutable snapshot of the commercial values submitted for
approval or otherwise guarantee that changes to approved values trigger
a new approval cycle.

### Purchase orders

**`purchase_orders`** - `id` - `po_number` unique -
`purchase_request_id` - `vendor_id` - `project_id` nullable -
`po_date` - `currency_code` - `subtotal` - `tax_amount` -
`shipping_amount` - `other_costs` - `total_amount` - `status` -
`vendor_reference` - `document_path` - `created_by`

**`purchase_order_items`** - `id` - `purchase_order_id` - `product_id`
nullable - `requirement_item_id` nullable - `description` -
`quantity_ordered` - `unit` - `unit_price` - `line_total`

If the business needs one PO to allocate items across multiple projects,
add an explicit PO-item allocation table. Do not assume a single project
per PO if mixed-project purchasing is common.

### Invoices and payments

**`invoices`** - `id` - `invoice_number` - `purchase_order_id` -
`vendor_id` - `invoice_date` - `due_date` - `currency_code` -
`subtotal` - `tax_amount` - `total_amount` - `status` - `document_path`

**`payments`** - `id` - `invoice_id` - `payment_date` - `amount` -
`currency_code` - `payment_method` - `payment_reference` - `notes` -
`proof_document_path` - `recorded_by`

Outstanding amount = invoice total minus valid recorded payments in the
same currency. Handle overpayment explicitly; do not silently clamp it
to zero.

### Shipping and receiving

**`shipments`** - `id` - `shipment_number` - `purchase_order_id` -
`vendor_id` - `courier_or_forwarder` - `tracking_number` - `origin` -
`destination` - `etd` - `eta` - `delivered_at` - `status` - `notes`

**`shipment_documents`** - `id` - `shipment_id` - `document_type` -
`document_number` - `document_date` - `storage_path` - `version` -
`uploaded_by`

**`goods_receipts`** - `id` - `receipt_number` - `shipment_id`
nullable - `purchase_order_id` - `received_at` - `received_by` -
`warehouse_location_id` - `condition_notes` - `status`

**`goods_receipt_items`** - `id` - `goods_receipt_id` -
`purchase_order_item_id` - `quantity_received` - `quantity_rejected` -
`condition` - `notes`

### Warehouse and products

**`products`** - `id` - `sku` unique nullable - `name` - `category` -
`brand` - `model` - `part_number` - `tracking_type` (Bulk, Serial,
License, NonStock) - `unit` - `minimum_stock` - `description` -
`is_active`

**`inventory_locations`** - `id` - `name` - `code` - `description` -
`is_active`

**`stock_movements`** - `id` - `product_id` - `location_id` -
`movement_type` (StockIn, StockOut, TransferIn, TransferOut,
AdjustmentIn, AdjustmentOut) - `quantity` - `movement_date` -
`reference_type` - `reference_id` - `reason` - `recorded_by` -
`created_at`

Use a database transaction to create a goods receipt and corresponding
stock movement(s), so receiving cannot be saved without its inventory
effect or vice versa.

### Assets and licenses

**`assets`** - `id` - `product_id` - `serial_number` -
`purchase_order_item_id` - `vendor_id` - `received_at` - `location_id` -
`project_id` nullable - `condition` - `status` - `notes`

**`licenses`** - `id` - `product_id` - `vendor_id` -
`purchase_order_item_id` nullable - `license_reference` (avoid storing
raw secrets if not necessary) - `license_type` - `quantity_or_seats` -
`start_date` - `expiry_date` nullable for perpetual licenses -
`renewal_period` - `assigned_project_id` nullable - `status` -
`credential_secret_ref` nullable - `notes`

**`license_renewals`** - `id` - `license_id` - `previous_expiry_date` -
`new_expiry_date` - `renewal_date` - `renewal_cost` - `currency_code` -
`purchase_order_id` nullable - `notes`

### Meetings and tasks

**`meetings`** - `id` - `title` - `activity_type` - `meeting_date` -
`project_id` nullable - `vendor_id` nullable - `agenda` - `notes` -
`decisions` - `created_by`

**`meeting_participants`** - `id` - `meeting_id` - `user_id` nullable -
`external_name` nullable - `external_organization` nullable

**`action_items`** - `id` - `meeting_id` nullable - `project_id`
nullable - `vendor_id` nullable - `requirement_id` nullable - `title` -
`description` - `assigned_to` - `due_date` - `priority` - `status` -
`completed_at`

### Shared platform tables

**`attachments`** - `id` - `entity_type` - `entity_id` - `file_name` -
`storage_bucket` - `storage_path` - `mime_type` - `file_size` -
`document_type` - `version` - `uploaded_by` - `created_at`

Use a controlled attachment strategy. For stronger referential
integrity, use dedicated document tables for critical entities and a
generic attachment table only for supporting files.

**`notifications`** - `id` - `user_id` - `type` - `title` - `message` -
`entity_type` - `entity_id` - `read_at` - `created_at`

**`audit_logs`** - `id` - `actor_user_id` - `action` - `entity_type` -
`entity_id` - `before_data` JSONB - `after_data` JSONB - `created_at`

Audit logs should be append-only for normal users. Do not log passwords,
access tokens, license secrets, or other sensitive credentials.

## 6.4 Important data-model decisions to validate

Before final migrations, confirm:

1.  Can a single purchase requirement have multiple vendors and
    quotations? Recommended: yes.
2.  Can a single PO include items for multiple projects? Confirm with
    procurement. If yes, use PO item allocations.
3.  Can a PO have partial deliveries and multiple invoices? Recommended:
    yes.
4.  Are services and software licenses purchased through the same PO
    workflow? Recommended: yes, with item type and non-stock handling.
5.  Are stock items tracked by serial number, quantity, or both? Support
    both through product tracking type.
6.  Are multiple currencies used? Recommended: yes. Store transaction
    currency and original amounts from day one.
7.  Does management approve all purchases or only above certain
    thresholds? MVP assumes all purchase requests require one manager
    approval. Confirm before implementation.
8.  Is the approver fixed or selected per request? Recommended:
    configurable approver assignment.

------------------------------------------------------------------------

# 7. Financial and Reporting Requirements

The MVP tracks purchase cost only. Do not build client sales pricing or
margin calculations.

## 7.1 Currency handling

-   Store currency code for every quotation, PO, invoice, and payment.
-   Store original transaction amounts.
-   Never add amounts from different currencies without conversion.
-   For management consolidated reporting, provide optional IDR
    conversion only if an exchange rate and rate date are recorded.
-   Do not silently use the current exchange rate for historical
    purchases.
-   Keep quotation amount and actual PO amount distinct.

## 7.2 Dashboard KPIs

-   Total purchase value by period.
-   Purchase value by project.
-   Purchase value by vendor.
-   Purchase value by category.
-   Open purchase requests.
-   Requests awaiting approval.
-   Approved requests not yet converted to PO.
-   Open PO value.
-   Invoice outstanding balance.
-   Overdue invoices.
-   Incoming shipments.
-   Goods awaiting receiving.
-   Current stock and low-stock items.
-   Active licenses.
-   Licenses expiring in 90/60/30 days.

## 7.3 Reports

1.  Procurement spending report.
2.  Quotation comparison report.
3.  Purchase order report.
4.  Invoice and payment report.
5.  Vendor purchase history.
6.  Inventory on-hand report.
7.  Stock movement report.
8.  Asset register.
9.  License register and expiry report.
10. Project procurement status report.

All reports should support date range, project, vendor, status, and
category filters where applicable.

## 7.4 Export

MVP: - CSV/XLSX for tabular data. - PDF for printable summaries where
useful. - Export must respect the user's permissions. - Include
generated timestamp and active filters in exported reports.

------------------------------------------------------------------------

# 8. UI/UX Requirements

## 8.1 Design direction

-   Professional, modern enterprise SaaS.
-   Light theme as the default.
-   Clear hierarchy and readable data-dense tables.
-   Consistent status labels and color semantics.
-   Sidebar navigation.
-   Breadcrumbs on detail pages.
-   Search, filters, sorting, pagination, and column visibility for
    major tables.
-   Use drawers for quick actions and full pages for complex forms.
-   Responsive desktop-first layout, usable on tablets.
-   Avoid excessive decorative cards and unnecessary animation.

## 8.2 Shared components

Build reusable components for: - App shell and sidebar. - Page header
and breadcrumbs. - Data table. - Filter bar. - Search input. - Status
badge. - Currency display. - Date display. - File uploader. - Activity
timeline. - Comment/notes panel. - Confirmation dialog. - Approval
action panel. - Empty state. - Loading skeleton. - Error state. -
Pagination. - Entity selector (vendor/project/product/user). - Audit
history panel.

## 8.3 Form behavior

-   Use Zod schemas for validation.
-   Use React Hook Form for complex forms.
-   Show inline field errors.
-   Confirm destructive or irreversible actions.
-   Preserve user input when validation fails.
-   Use clear success and failure feedback.
-   Avoid silently changing currency, quantities, or totals.
-   Calculate totals consistently on the server and validate them before
    saving.

------------------------------------------------------------------------

# 9. Technical Architecture

## 9.1 Recommended stack

  Layer             Technology
  ----------------- ------------------------------------
  Framework         Next.js App Router
  Language          TypeScript
  UI                Tailwind CSS + shadcn/ui
  Database          Supabase PostgreSQL
  Authentication    Supabase Auth
  Authorization     RBAC + PostgreSQL RLS
  File storage      Supabase Storage, private buckets
  Forms             React Hook Form + Zod
  Tables            TanStack Table
  Charts            Recharts
  Date utilities    date-fns
  Deployment        Vercel or company-approved hosting
  Version control   GitHub
  Testing           Vitest/Jest + Playwright

## 9.2 Architecture approach

Use a modular monolith. Avoid microservices for this user count and
scope.

Suggested feature boundaries:

``` text
src/
  app/
    (auth)/
    (app)/
      dashboard/
      projects/
      vendors/
      procurement/
      coordination/
      logistics/
      warehouse/
      assets/
      licenses/
      reports/
      settings/

  components/
    ui/
    layout/
    shared/
    data-table/

  features/
    auth/
    users/
    projects/
    vendors/
    requirements/
    sourcing/
    quotations/
    technical-reviews/
    approvals/
    purchase-orders/
    invoices/
    payments/
    shipping/
    receiving/
    inventory/
    assets/
    licenses/
    meetings/
    action-items/
    reports/

  lib/
    supabase/
    auth/
    permissions/
    validations/
    formatters/
    utils/

  types/

supabase/
  migrations/
  seed.sql

docs/
tests/
```

## 9.3 Security requirements

-   Never expose Supabase service role keys in browser code.
-   Use server-side authorization for sensitive operations.
-   Configure RLS on every table containing company or user data.
-   Use private Storage buckets and signed URLs for protected documents.
-   Restrict access to license credentials and sensitive commercial
    documents.
-   Validate file type and size on upload.
-   Log approval, payment, PO, stock adjustment, and other important
    changes.
-   Use environment variables for secrets.
-   Separate local, staging, and production environments.
-   Use company-owned cloud accounts and repositories.
-   Establish automated database backups and periodically test
    restoration.
-   Do not use production personal/vendor data in development seed
    files.

## 9.4 Suggested environment variables

``` env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=
```

The service role key must only be used in trusted server-side contexts.
Never prefix it with `NEXT_PUBLIC_`.

Also create `.env.example` containing variable names but no real
secrets. Keep `.env.local` out of Git.

## 9.5 File storage structure

Suggested private storage organization:

``` text
private-documents/
  vendors/
  projects/
  requirements/
  quotations/
  purchase-orders/
  invoices/
  payments/
  shipments/
  warehouse/
  assets/
  licenses/
  meetings/
```

Use database metadata to link files to records. Avoid relying on folder
paths alone to determine authorization.

------------------------------------------------------------------------

# 10. MVP Scope and Roadmap

Build the MVP in incremental milestones. Each milestone must be usable
and tested before the next one begins.

## Milestone 0 --- Discovery and project setup

Deliverables: - Approved PRD. - Confirmed business rules. - User and
role matrix. - Workflow diagrams. - Initial wireframes. - Git
repository. - Next.js project. - Supabase development project. -
Environment setup.

Acceptance criteria: - Business owner and procurement lead agree on the
core workflow. - Approval rules are confirmed. - PO, invoice, receiving,
and license examples are available. - Development environment runs
locally.

## Milestone 1 --- Foundation and access control

Build: - App shell and navigation. - Login/logout. - User profiles. -
Departments. - Roles and permissions. - Protected routes. - Supabase RLS
baseline. - Audit log foundation.

Acceptance criteria: - Users can sign in and sign out. - Unauthorized
users cannot access protected data by changing URLs or calling APIs
directly. - Role assignments determine allowed operations. - Important
changes create audit records.

## Milestone 2 --- Master data and projects

Build: - Vendor CRUD. - Vendor contacts. - Product master. - Units and
categories. - Project CRUD. - Project members. - Requirement CRUD. -
Requirement items.

Acceptance criteria: - Duplicate vendor codes are prevented. - Project
requirements can be created and assigned. - Requirements can be linked
to a project or marked as internal/non-project. - Users can search and
filter master data.

## Milestone 3 --- Sourcing and quotation

Build: - Vendor sourcing activities. - RFQ records. - Quotation records
and line items. - Quotation document upload. - Quotation revisions. -
Quotation comparison. - Technical review by R&D/Developer.

Acceptance criteria: - A requirement can receive quotations from
multiple vendors. - Each quotation can contain multiple items. -
Original currency and commercial terms are preserved. - Quotation
comparison displays comparable line items and totals. - Technical review
history is visible.

## Milestone 4 --- Purchase request and approval

Build: - Purchase request creation. - Selected quotation. - Approval
submission. - Manager approval/rejection. - Approval history. - Approved
purchase request locking/re-submission behavior.

Acceptance criteria: - A purchase request cannot be converted to PO
before approval. - Rejection requires a comment. - Approved commercial
data cannot be silently changed. - Changes to critical fields trigger
reapproval. - Approval actions are audited.

## Milestone 5 --- PO, invoice, and payment

Build: - PO creation from approved request. - PO item details. - PO
document upload. - Invoice tracking. - Partial payments. - Outstanding
balance. - Payment due dashboard.

Acceptance criteria: - PO is linked to an approved purchase request. -
Invoice can be linked to a PO. - Multiple invoices per PO are
supported. - Multiple partial payments per invoice are supported. -
Outstanding balances reconcile correctly. - Financial amounts remain
currency-specific.

## Milestone 6 --- Shipping, warehouse, and assets

Build: - Shipment tracking. - Shipping documents. - Goods receiving. -
Partial receiving. - Warehouse locations. - Stock movements. - Stock on
hand. - Hardware asset registration.

Acceptance criteria: - One PO can have multiple shipments. - Goods can
be received partially. - Receiving creates corresponding stock movements
atomically. - Stock on hand is derived from movements. - Stock
adjustments require a reason. - Serial-tracked assets can be registered
individually.

## Milestone 7 --- License management and management reports

Build: - License records. - License renewal history. - Expiry
reminders. - Dashboard KPIs. - Procurement reports. - Quotation
reports. - Invoice/payment reports. - Inventory reports. - Asset and
license reports. - CSV/XLSX export.

Acceptance criteria: - Perpetual licenses can have no expiry date. -
Expiring licenses appear in the correct reminder windows. - Report
totals reconcile with underlying transactions. - Exports respect
permissions and active filters. - Management can view reports without
edit permission.

## Milestone 8 --- UAT and production rollout

Build/perform: - End-to-end testing. - Role/permission testing. -
Security review. - Data migration/import. - Backup and restore test. -
User acceptance testing. - User guide. - Production deployment. -
Initial user training.

Acceptance criteria: - Core workflows pass UAT. - No critical
authorization or data integrity defects remain. - Production backup and
restore procedure is documented. - Procurement team can complete a real
sample transaction end-to-end.

------------------------------------------------------------------------

# 11. Testing Strategy

## 11.1 Unit tests

Test: - Currency and total calculations. - Quotation line totals. -
Invoice outstanding balances. - Approval eligibility. - License expiry
calculations. - Stock balance calculations. - Status transition rules.

## 11.2 Integration tests

Test: - Creating a requirement and linking quotations. - Submitting and
approving a purchase request. - Creating PO only after approval. -
Recording invoice and partial payments. - Receiving goods and creating
stock movements. - Registering assets from received goods. - Updating
license renewal history.

## 11.3 Authorization tests

For every role, verify: - Allowed reads. - Denied reads. - Allowed
creates/updates. - Denied creates/updates. - Access through direct API
calls. - Access to private documents. - Access to reports and exports.

## 11.4 End-to-end test scenario

Use one realistic sample transaction:

1.  Project user creates a requirement for two network switches.
2.  Procurement adds three vendor options.
3.  RFQs are recorded.
4.  Three quotations are uploaded.
5.  Procurement compares prices and lead times.
6.  R&D records technical acceptance.
7.  Procurement submits a purchase request.
8.  Manager approves it.
9.  Procurement creates a PO.
10. Vendor invoice is recorded.
11. Payment is recorded, including a partial payment if applicable.
12. Shipment and AWB are recorded.
13. Warehouse receives the switches.
14. Stock movements are created.
15. Assets are registered by serial number if required.
16. Management report shows the purchase and current stock.

------------------------------------------------------------------------

# 12. Risks and Mitigations

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Scope becomes too large             Enforce MVP milestones and defer
                                      advanced features

  Duplicate or inconsistent master    Unique codes, search-before-create,
  data                                controlled categories

  Incorrect approval behavior         Define approval rules before
                                      implementation and test state
                                      transitions

  PO changes after approval           Snapshot approved values and
                                      trigger reapproval

  Stock quantities become inaccurate  Use immutable stock movements and
                                      transactional receiving

  Documents are exposed publicly      Private buckets, RLS-aware access,
                                      signed URLs

  Sensitive license credentials leak  Store only when necessary, encrypt,
                                      restrict access

  Reports do not reconcile            Derive reports from source
                                      transactions and add reconciliation
                                      tests

  Multi-currency totals become        Store currency per transaction and
  misleading                          never sum unlike currencies

  Users do not adopt the system       Involve actual procurement users in
                                      workflow and UAT

  Data loss                           Automated backups and tested
                                      restoration
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 13. Open Questions Before Production Schema Freeze

These questions must be answered by the business owner/procurement lead.
Use reasonable documented assumptions during prototyping, but do not
silently decide them for production.

1.  Does every purchase request require manager approval, or only
    requests above a certain amount?
2.  Is the approver always the same manager, or does it depend on
    project/value?
3.  Can one PO contain items allocated to multiple projects?
4.  Can a single requirement be fulfilled by multiple vendors?
5.  Are services, subscriptions, and software licenses handled through
    the same PO process?
6.  Which currencies are used most often?
7.  Is there a formal receiving/inspection process before stock becomes
    available?
8.  Does warehouse need stock reservation/allocation to projects?
9.  Are serial numbers mandatory for specific product categories?
10. Should management see all vendor quotation documents or only summary
    comparison data?
11. Are there document retention requirements?
12. Is email notification required for MVP, or is in-app notification
    sufficient?
13. Should the system import existing vendor, inventory, and license
    data from spreadsheets?
14. Who is authorized to record payment completion: Procurement,
    Finance, or both?
15. Does the company require separate records for vendor invoice,
    company payment evidence, and customs/import documents?

------------------------------------------------------------------------

# 14. Instructions for Claude Code

Use this document as the primary product and architecture reference.

## Required working behavior

1.  Read this PRD fully before proposing implementation.
2.  Do not begin by generating the entire application.
3.  First inspect the repository and report its current state.
4.  Identify unresolved decisions that block schema or workflow design.
5.  Create an implementation plan for Milestone 0 and Milestone 1.
6.  Propose the initial database schema and RLS strategy for review.
7.  Wait for approval before making major architectural decisions.
8.  Implement one milestone at a time.
9.  Keep documentation and migrations updated.
10. Add tests for business rules and authorization.
11. Never use mock data as if it were production data.
12. Never expose secrets in client code or commit them to Git.
13. Do not weaken RLS or authorization to make a feature work.
14. Report changed files, migrations, tests, and remaining issues after
    each milestone.

## First prompt to Claude Code

``` text
Read the complete docs/PRD.md file.

You are the lead engineer for this Procurement Management System.

Do not write application code yet.

First:
1. Summarize the business domain and confirmed decisions.
2. Identify contradictions, missing requirements, and decisions that affect database design.
3. Propose the detailed implementation plan for Milestone 0 and Milestone 1.
4. Propose the initial database schema, entity relationships, and RLS strategy.
5. Identify the most important business rules that need automated tests.
6. List any assumptions you need approval for.

Create these supporting documents:
- docs/IMPLEMENTATION_PLAN.md
- docs/DATABASE_SCHEMA.md
- docs/RLS_PERMISSION_MATRIX.md
- docs/TEST_STRATEGY.md
- docs/OPEN_DECISIONS.md

Do not modify application code or run production migrations.
Wait for review and approval before implementation.
```

------------------------------------------------------------------------

# 15. Definition of MVP Success

The MVP is considered successful when:

-   Procurement can create and track project requirements.
-   Procurement can manage vendors and multiple quotations.
-   R&D/Developer can record technical reviews.
-   Manager can approve or reject purchase requests.
-   Procurement can issue POs only after approval.
-   Invoices and partial payments can be tracked.
-   Shipping can track deliveries and documents.
-   Warehouse can record receiving and stock movements.
-   Hardware assets and software licenses can be recorded.
-   Management can view accurate procurement, payment, inventory, and
    license reports.
-   All key transactions are traceable and protected by role-based
    permissions.

**Product north star:**

> Every procurement activity should be traceable, every transaction
> should be connected, and every decision should be documented.
