// Mockup data. Rows without a dagger come from the local seed database (16 Dec 2026).
// Rows with `illustrative: true` are invented to show density and states; the page marks them with †.
window.MOCK = {
  today: "16 Dec 2026",
  user: { name: "Putri Procurement", initials: "PP", role: "Procurement" },

  nav: [
    { label: null, items: [["home", "Home"], ["overview", "Management overview"], ["notifications", "Notifications", 9]] },
    { label: "Sourcing", items: [["requirements", "Requirements", 2], ["compare", "Quotation comparison"]] },
    { label: "Purchasing", items: [["prs", "Purchase requests"], ["pos", "Purchase orders", 1], ["projects", "Projects"]] },
    { label: "Logistics", items: [["shipments", "Shipments"], ["receiving", "Receiving"]] },
    { label: "Inventory", items: [["inventory", "Stock on hand"], ["movements", "Stock movements"], ["assets", "Assets"], ["licenses", "Licenses", 1]] },
    { label: "Finance", items: [["invoices", "Invoices", 1], ["payments", "Payments"]] },
    { label: "Records", items: [["vendors", "Vendors"], ["products", "Products"], ["reports", "Reports"]] },
  ],

  // Procure-to-pay stages, used by the stage line (B) and stage columns (A, C).
  stages: ["Requirement", "Quotations", "Review", "PR", "Signature", "PO", "Received", "Paid"],

  // "Needs you" queue for Procurement, derived from seed records.
  queue: [
    { kind: "Choose a quotation", code: "REQ-2026-0005", title: "Card readers X184G", detail: "3 quotations · R&D accepted with changes", stage: 2, owner: "Procurement", age: "0 d", action: "Compare", tone: "info" },
    { kind: "Record quotations", code: "REQ-2026-0003", title: "Fingerprint kits X16IP", detail: "Project E2EX16IP · no quotation yet", stage: 1, owner: "Procurement", age: "0 d", action: "Record quotation", tone: "warning" },
    { kind: "Record payment", code: "IT-INV-MXPX0VVD", title: "Integration Vendor MXPX0VVD", detail: "USD 40.00 outstanding of 100.00 · no due date", stage: 7, owner: "Procurement", age: "0 d", action: "Record payment", tone: "warning" },
    { kind: "Renew license", code: "IPX0VVC-AV-2026", title: "Import antivirus 1 year", detail: "Expires 1 Jan 2027 · in 16 days", stage: null, owner: "License owner", age: "16 d left", action: "Open license", tone: "danger" },
  ],
  waiting: [
    { kind: "Awaiting shipment", code: "PO-X16G3", title: "Delta Access X16G3", detail: "8 pcs Controller · issued 16 Dec", stage: 5, owner: "Vendor", age: "0 d" },
    { kind: "Awaiting shipment", code: "PO-X16H2", title: "Flow Vendor X16H2", detail: "Issued 16 Dec", stage: 5, owner: "Vendor", age: "0 d" },
    { kind: "Awaiting shipment", code: "IPX0VVC-PO-001", title: "Import NetCo", detail: "Issued 20 Nov", stage: 5, owner: "Vendor", age: "26 d" },
  ],
  emptyQueues: ["Requirements awaiting acceptance", "Purchase requests awaiting signature", "Invoices due in 14 days", "Low stock"],

  spend: {
    period: "1 Oct – 16 Dec 2026",
    committed: [["USD", "10,851.05"], ["IDR", "4,500,000.00"]],
    invoiced: [["USD", "2,100.00"]],
    paid: [["USD", "2,060.00"]],
    outstanding: [["USD", "40.00"]],
    months: [
      { m: "Oct", usd: 0, idr: 0 },
      { m: "Nov", usd: 5100, idr: 0 },
      { m: "Dec", usd: 5751.05, idr: 4500000 },
    ],
  },

  prs: [
    { pr: "PR-2026-0002", rev: 2, req: "REQ-2026-0002", title: "Door controllers X16G3", vendor: "Delta Access X16G3", total: "1,600.00", cur: "USD", submitted: "16 Dec 2026", status: "approved", stage: 5, po: "PO-X16G3", next: "Vendor ships", owner: "Vendor" },
    { pr: "PR-2026-0001", rev: 1, req: "REQ-2026-0001", title: "Flow item X16DS", vendor: "Flow Vendor X16DS", total: "2,000.00", cur: "USD", submitted: "16 Dec 2026", status: "approved", stage: 7, po: "PO-X16DS", next: "Paid in full", owner: "—" },
    { pr: "PR-2026-0003", rev: 1, req: "REQ-2026-0004", title: "Flow item X16H2", vendor: "Flow Vendor X16H2", total: "1,000.00", cur: "USD", submitted: "16 Dec 2026", status: "approved", stage: 5, po: "PO-X16H2", next: "Vendor ships", owner: "Vendor" },
    { pr: "PR-2026-0004", rev: 1, req: "REQ-2026-0006", title: "Badge printer ribbons", vendor: "Office Supply Co", total: "3,450,000.00", cur: "IDR", submitted: "15 Dec 2026", status: "submitted", stage: 4, po: null, next: "Record signed PO", owner: "Approver", illustrative: true },
    { pr: null, rev: 1, req: "REQ-2026-0007", title: "Rack PDUs", vendor: "Power Systems Ltd", total: "2,180.00", cur: "USD", submitted: "—", status: "draft", stage: 3, po: null, next: "Submit for signature", owner: "Procurement", illustrative: true },
    { pr: "PR-2026-0005", rev: 1, req: "REQ-2026-0008", title: "Site survey service", vendor: "NetBuild Services", total: "12,500,000.00", cur: "IDR", submitted: "12 Dec 2026", status: "rejected", stage: 4, po: null, next: "Revise or cancel", owner: "Procurement", illustrative: true },
  ],

  compare: {
    req: "REQ-2026-0005", title: "Card readers X184G",
    items: [
      { no: 1, d: "Reader", q: "20 pcs" },
      { no: 2, d: "Card pack", q: "5 pcs" },
    ],
    quotes: [
      { vendor: "Alpha Readers X184G", rev: 1, cur: "USD", lines: [["2,400.00", "20 × 120.00"], ["75.00", "5 × 15.00"]], lines_n: [2400, 75], total: "2,475.00", total_n: 2475, covered: 2, review: "Accepted with changes", vendorStatus: "Active", valid: "—", lead: "—" },
      { vendor: "Bravo Readers X184G", rev: 1, cur: "USD", lines: [["2,210.00", "20 × 110.50"], ["90.00", "5 × 18.00"]], lines_n: [2210, 90], total: "2,300.00", total_n: 2300, covered: 2, review: "Accepted with changes", vendorStatus: "Active", valid: "—", lead: "—" },
      { vendor: "Charlie Readers X184G", rev: 2, cur: "IDR", lines: [["38,000,000.00", "20 × 1,900,000.00"], null], lines_n: [38000000, null], total: "38,000,000.00", total_n: 38000000, covered: 1, review: "Accepted with changes", vendorStatus: "Active", valid: "—", lead: "—" },
    ],
  },

  po: {
    no: "PO-X16G3", vendor: "Delta Access X16G3", status: "Issued", date: "16 Dec 2026", company: "EX-ID · PT Example Indonesia", cur: "USD",
    pr: "PR-2026-0002", prRev: 2, req: "REQ-2026-0002", reqTitle: "Door controllers X16G3", project: "Internal",
    lines: [{ no: 1, d: "Controller", type: "Bulk (counted)", qty: "8 pcs", price: "200.00", disc: "0.00", total: "1,600.00", shipped: 0, accepted: 0, open: 8 }],
    money: { subtotal: "1,600.00", discount: "0.00", tax: "0.00", shipping: "0.00", other: "0.00", total: "1,600.00", invoiced: "0.00", paid: "0.00", outstanding: "0.00", notInvoiced: "1,600.00" },
    facts: [["Vendor reference", "—"], ["Expected delivery", "Not set"], ["Payment terms", "—"], ["Incoterm", "—"], ["Ship to", "—"], ["Rate to IDR", "Not recorded"]],
    timeline: [
      { when: "16 Dec 2026, 16:16", who: "Putri Procurement", what: "PR-2026-0002 revision 1 submitted", amount: "USD 2,000.00" },
      { when: "16 Dec 2026", who: "Maya Management", what: "Rejected on paper", note: "“Order 8 now, not 10”", stamp: "Rejected", tone: "danger" },
      { when: "16 Dec 2026, 16:16", who: "Putri Procurement", what: "Revision 2 submitted", amount: "USD 1,600.00" },
      { when: "16 Dec 2026", who: "Maya Management", what: "Signed the PO on paper", stamp: "Signed", tone: "success", note: "Recorded by Putri Procurement · signed-po.pdf" },
      { when: "16 Dec 2026", who: "Putri Procurement", what: "PO-X16G3 issued" },
    ],
    review: [["R&D", "Accepted"]],
  },

  stock: [
    { product: "Import patch cable 2m", sku: "IPX0VVC-CAB-01", unit: "pcs", min: 20, tracking: "Bulk", locs: [["IPX0VVC-WH1", 150, 0], ["IPX0VVC-WH2", 12, 0]] },
    { product: "Integration cable MXPX0VVD", sku: null, unit: "pcs", min: null, tracking: "Bulk", locs: [["IT-MXPX0VVD", 4, 0]] },
    { product: "Import 24-port switch", sku: "IPX0VVC-SW-24", unit: "unit", min: null, tracking: "Serial", locs: [["IPX0VVC-WH1", 1, 0]] },
    { product: "Switch X16H2", sku: null, unit: "pcs", min: null, tracking: "Serial", locs: [["WH-X16H2", 1, 0]] },
    { product: "Card reader, desk model", sku: "CR-DESK-01", unit: "pcs", min: 10, tracking: "Bulk", locs: [["IPX0VVC-WH1", 4, 2], ["IPX0VVC-WH2", 2, 0]], illustrative: true },
    { product: "Fingerprint kit", sku: "FP-KIT-02", unit: "pcs", min: 5, tracking: "Serial", locs: [["IPX0VVC-WH1", 0, 0]], illustrative: true },
  ],
  movements: { receipt: 2, opening_balance: 3, issue: 2, adjustment_in: 1 },
};
