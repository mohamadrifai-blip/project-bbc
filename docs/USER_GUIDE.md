# Procurement Hub: user guide

One page per role. Your Home page lists what is waiting for you. The menu shows only what your role can use.

## Everyone

- **Sign in** with the email your administrator invited; you set your password from the invitation email. Forgot your password: ask the administrator to send a reset email.
- **Requirements:** ask for something to be bought. Create a requirement, add its items (catalogue product or free text, quantity, needed-by date), then **Submit**. Procurement accepts or rejects it; follow its progress on the requirement page.
- **Activities and action items:** record meetings, calls and visits; action items assigned to you appear on Home.
- **Notifications:** the count next to Notifications in the header. Reminders arrive here (approvals, reviews, invoices due, licenses expiring).
- **Reports:** under Reports, the ones your role may see. Filter, then **Export CSV** or **Print**.

## Project

- Your projects and their requirements are under **Projects**.
- A PO shows what has shipped and been received, without amounts.
- Licenses you own appear on Home when they expire within 90 days.

## R&D, Developer and Project reviewers

- **Technical reviews** waiting for your department are on Home. Open one, read the quoted lines and technical documents (no prices), and **Record decision**: Accepted, Accepted with changes, or Rejected, with your comments.

## Procurement

1. **Accept** a submitted requirement (or reject with a reason).
2. Add vendor options, **Add RFQ** for each request sent, then record each **quotation** with the vendor's file. Use **Compare** to see them side by side.
3. **Request a technical review** from the departments chosen when accepting (R&D, Developer, Project). If you ticked **No technical review needed**, give the reason: Procurement then carries the technical responsibility, and the purchase request needs no review.
4. Create the **purchase request** from the chosen quotation and **Submit** it.
5. When management has signed the paper PO: **Record signed PO** (approver, date, PO number, PO date, scan). The PO is created as Issued. If rejected: **Record rejection** with the comment, then revise.
6. On the PO: **Record invoice**, then **Record payment** (partial payments allowed).
7. **Licenses:** create, store credentials, **Record renewal**; **Start renewal** creates the requirement for a paid renewal.
8. **Management overview** shows spend, payables, supply and licenses for the period.

## Approver (management)

- Sign the paper PO; Procurement records your decision in the system.
- **Management overview** and **Reports**: everything is read-only. Every figure links to the list behind it.
- **Audit log** (Settings): who changed what, and when.

## Shipping

- **New shipment:** forwarder, mode, ETD/ETA, then add PO lines (from several POs if they travel together).
- **Draft AWB:** a printable sheet for the forwarder. Record the AWB number when issued; update status as it moves.

## Warehouse

1. **Receiving → Record arrival:** choose the PO (and shipment), enter what arrived.
2. **Complete inspection:** accepted and rejected quantity per line, location, condition; enter the serial numbers of serial items (or leave empty to generate them).
3. **Stock on hand:** issue to a project (with the person in charge), return, transfer, or adjust with a reason. Serial units move one by one from their asset page.
4. Home lists receipts to inspect, PO lines still to receive, and low stock.

## Legal

- **NDAs** (sidebar, Legal): one record per NDA with an outside company or person.
  - **Incoming:** the other party's NDA, received by us. **Outgoing:** our NDA, sent to them. Mutual or one-way.
- **New NDA** when a request arrives: our company, the other party (link the vendor record if there is one), purpose, and the Legal owner.
- Move the **status** along as you work: Draft → In legal review → Awaiting signature → Signed. A signed NDA needs its signing and effective dates; later it can be Terminated (with the date) or Cancelled.
- Attach drafts as **NDA draft** and the final copy as **Signed NDA**. A signed NDA without a signed copy shows a warning.
- Home lists NDAs in progress and signed NDAs expiring within 90 days. Legal and the owner get reminders 90, 60 and 30 days before expiry.
- Procurement, Approver and Admin can read the register and its files; only Legal changes them.

## Admin

- **Settings → Users & roles:** invite, assign roles, deactivate (never delete).
- **Companies** and **Lists** (departments, categories, units, currencies).
- **Audit log** for every change. Admin may also reveal stored license credentials; each reveal is logged.
