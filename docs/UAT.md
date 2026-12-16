# User acceptance test (M8)

Run on **staging**, with the real role holders, on synthetic or copied data. Each tester signs in with their own account. Record every result; a step passes only when the expected result is seen.

Severity of a defect:

| Severity | Meaning | Go-live |
|---|---|---|
| Critical | Wrong access (someone sees or changes what their role should not), lost or wrong data (stock, amounts, approvals), or a core workflow cannot be completed | Blocks |
| Major | A workflow needs a workaround | Fix or accept in writing before go-live |
| Minor | Cosmetic, wording, convenience | Backlog |

## 1. End-to-end scenario (PRD §11.4)

| # | Who | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Project | Create a requirement for two network switches, submit it | Requirement gets a code, status Submitted; Procurement sees it on Home | |
| 2 | Procurement | Accept the requirement; add three vendor options | Status In progress | |
| 3 | Procurement | Record an RFQ to each vendor | RFQs listed on the requirement | |
| 4 | Procurement | Record three quotations with the vendor files attached | Three active quotations with totals | |
| 5 | Procurement | Open the comparison | Prices, lead times and totals side by side, per currency | |
| 6 | R&D | Review the chosen quotation; accept | R&D sees lines without prices; decision recorded | |
| 7 | Procurement | Create and submit the purchase request | PR number; status Submitted; approval snapshot frozen | |
| 8 | Approver + Procurement | Approver signs the paper PO; Procurement records it with the scan, PO number and date | PR Approved; PO created as Issued | |
| 9 | Procurement | Open the PO | Lines and totals equal the PR | |
| 10 | Procurement | Record the vendor invoice | Invoice Unpaid; PO shows invoiced | |
| 11 | Procurement | Record a partial payment, then the rest | Partially paid, then Paid; outstanding 0 | |
| 12 | Shipping | Create the shipment with the PO lines; print the draft AWB; record the AWB number | Shipment In transit; PO shows shipped | |
| 13 | Warehouse | Record the arrival; complete the inspection with both serial numbers | Receipt Posted; PO line Received | |
| 14 | Warehouse | Open Stock movements | Two receipt movements at the chosen location | |
| 15 | Warehouse | Open Assets | Two assets with the vendor serials, In stock | |
| 16 | Approver | Management overview and Reports → Procurement spending, Inventory on hand | The PO in committed spend; switches in stock; totals equal the rows | |

## 2. Role and permission pass

For each role, sign in and confirm the menu and what can be changed. Any "should not" that is possible is a **critical** defect.

| Role | Should see | Should not see or do |
|---|---|---|
| Project | Requirements (create own), projects, PO progress without amounts, stock, assets, licenses (no credentials, no costs), reports 6, 8, 9, 10 without amounts | Prices, quotations, PRs, invoices, payments, Management overview, spend export |
| R&D, Developer | Technical reviews for their department, quotation lines without prices, stock, assets, licenses | Prices, PRs, POs, invoices, logistics |
| Shipping | Shipments (create, edit), PO progress without amounts, stock, report 6 and 10 | Prices, invoices, licenses |
| Warehouse | Receiving, inspection, stock actions, assets, reports 6, 7, 8 | Prices, invoices, licenses |
| Procurement | All procurement records and actions, licenses and credentials, all reports | Settings (unless also Admin) |
| Approver | Read-only: PRs, POs, invoices, overview, all reports, audit log | Any change button |
| Admin | Settings, audit log, all reports; reveal license credentials | Procurement actions (unless also Procurement) |

Also check:

- A deactivated user cannot sign in.
- Opening a page by URL that the role cannot use shows "Page not found".
- A CSV export as Project or Shipping has no amount columns.
- A license credential reveal appears in the license's history (Admin, Approver).

## 3. Imported data

After the staging import (`docs/IMPORT.md`):

- Warehouse compares Stock on hand with the count sheets, per location.
- Warehouse samples ten serial numbers in Assets.
- Procurement checks every open PO's lines and total against the old records.
- Procurement checks license expiry dates and owners; Home shows those expiring within 90 days.

## Sign-off

| Area | Tester | Date | Result | Open defects |
|---|---|---|---|---|
| End-to-end scenario | | | | |
| Role pass | | | | |
| Imported data | | | | |
