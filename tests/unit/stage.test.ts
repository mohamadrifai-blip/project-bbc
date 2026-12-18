import { describe, expect, it } from "vitest";
import {
  isMine,
  stageLabel,
  stageOfPurchaseOrder as po,
  stageOfPurchaseRequest as pr,
  stageOfRequirement as req,
  type PoFacts,
} from "@/lib/stage";

const line = (received_state: string, pending = 0) => ({ received_state, quantity_pending_inspection: pending });
const issued = (over: Partial<PoFacts> = {}): PoFacts => ({ status: "issued", lines: [line("not_received")], money: null, shipments: [], ...over });
const settled = { invoice_count: 1, not_invoiced: "0.00", outstanding: "0.00" };

describe("purchase order (guide §5.1)", () => {
  it("P1 cancelled is off the line", () => expect(po({ ...issued(), status: "cancelled" })).toEqual({ stage: { index: -1, state: "off" }, next: null }));
  it("P2 closed is complete", () => expect(po({ ...issued(), status: "closed" }).stage).toEqual({ index: 7, state: "complete" }));
  it("P3 draft → issue PO", () => expect(po({ ...issued(), status: "draft" }).next).toEqual({ action: "Issue PO", owner: "Procurement" }));
  it("P4 received and settled → close PO at Paid", () => {
    const p = po(issued({ lines: [line("received")], money: settled }));
    expect(p.stage.index).toBe(7);
    expect(p.next?.action).toBe("Close PO");
  });
  it("P5 received, not invoiced → Received, Procurement", () => {
    const p = po(issued({ lines: [line("received")], money: { invoice_count: 0, not_invoiced: "1000.00", outstanding: "0.00" } }));
    expect(p).toEqual({ stage: { index: 6, state: "active" }, next: { action: "Record invoice / payment", owner: "Procurement" } });
  });
  it("P5b pending inspection → Warehouse inspects", () => expect(po(issued({ lines: [line("not_received", 3)] })).next).toEqual({ action: "Inspect received goods", owner: "Warehouse" }));
  it("P6 delivered shipment → Warehouse receives", () => expect(po(issued({ shipments: [{ status: "delivered" }] })).next?.action).toBe("Receive goods"));
  it("P7 partly received → receive remaining", () => expect(po(issued({ lines: [line("received"), line("not_received")] })).next?.action).toBe("Receive remaining"));
  it("P8 in transit → Shipping", () => expect(po(issued({ shipments: [{ status: "in_transit" }] })).next).toEqual({ action: "In transit", owner: "Shipping" }));
  it("P9 planned shipment → Shipping", () => expect(po(issued({ shipments: [{ status: "planned" }] })).next?.action).toBe("Shipment planned"));
  it("P10 nothing yet → vendor ships", () => expect(po(issued())).toEqual({ stage: { index: 5, state: "active" }, next: { action: "Vendor ships", owner: "Vendor" } }));
  it("cancelled shipments are ignored", () => expect(po(issued({ shipments: [{ status: "cancelled" }] })).next?.action).toBe("Vendor ships"));

  // Seed records checked in guide §5.5.
  it("seed PO-X16DS: paid in advance, nothing received → still at PO", () =>
    expect(po(issued({ money: settled })).next?.action).toBe("Vendor ships"));
  it("seed PO-X16H2: received, not invoiced → Received", () =>
    expect(po(issued({ lines: [line("received")], money: { invoice_count: 0, not_invoiced: "1000.00", outstanding: "0" } })).stage.index).toBe(6));
});

describe("purchase request (guide §5.2)", () => {
  it("R1 cancelled is off", () => expect(pr({ status: "cancelled" }).stage.state).toBe("off"));
  it("R2 approved follows its PO", () => expect(pr({ status: "approved", po: issued() }).next?.action).toBe("Vendor ships"));
  it("R3 approved without a readable PO → issue PO", () => expect(pr({ status: "approved" })).toEqual({ stage: { index: 5, state: "active" }, next: { action: "Issue PO", owner: "Procurement" } }));
  it("R4 submitted → approver signs", () => expect(pr({ status: "submitted" })).toEqual({ stage: { index: 4, state: "active" }, next: { action: "Sign on paper", owner: "Approver" } }));
  it("R5 rejected → failed at Signature", () => expect(pr({ status: "rejected" }).stage).toEqual({ index: 4, state: "failed" }));
  it("R6 draft → submit", () => expect(pr({ status: "draft" })).toEqual({ stage: { index: 3, state: "active" }, next: { action: "Submit for signature", owner: "Procurement" } }));
});

describe("requirement (guide §5.3)", () => {
  const open = { status: "in_progress", quotations: [], purchaseRequests: [] };
  it("Q1 cancelled", () => expect(req({ status: "cancelled" }).stage.state).toBe("off"));
  it("Q2 rejected", () => expect(req({ status: "rejected" }).stage).toEqual({ index: 0, state: "failed" }));
  it("Q3 completed", () => expect(req({ status: "completed" }).stage.state).toBe("complete"));
  it("Q4 draft → requester submits", () => expect(req({ status: "draft" }).next?.owner).toBe("Requester"));
  it("Q5 submitted → Procurement accepts", () => expect(req({ status: "submitted" }).next?.action).toBe("Accept requirement"));
  it("Q6 follows the PR furthest behind", () => {
    const p = req({ ...open, purchaseRequests: [{ status: "approved", po: issued() }, { status: "draft" }] });
    expect(p.stage.index).toBe(3);
  });
  it("Q6 ignores cancelled PRs", () => expect(req({ ...open, purchaseRequests: [{ status: "cancelled" }] }).next?.action).toBe("Record quotations"));
  it("Q7 pending review → reviewer department", () =>
    expect(req({ ...open, quotations: [{ status: "active", reviewPending: true }], reviewDepartment: "developer" }).next).toEqual({ action: "Review quotation", owner: "Developer" }));
  it("Q7 a Project review belongs to Project", () =>
    expect(req({ ...open, quotations: [{ status: "active", reviewPending: true }], reviewDepartment: "project" }).next).toEqual({ action: "Review quotation", owner: "Project" }));
  it("Q8 reviewed quotations → choose one", () => expect(req({ ...open, quotations: [{ status: "active", reviewPending: false }] }).next?.action).toBe("Choose a quotation"));
  it("Q8 superseded quotations do not count", () => expect(req({ ...open, quotations: [{ status: "superseded", reviewPending: false }] }).next?.action).toBe("Record quotations"));
  it("Q9 no quotation → record quotations", () => expect(req(open)).toEqual({ stage: { index: 1, state: "active" }, next: { action: "Record quotations", owner: "Procurement" } }));
  it("Q10 unreadable children → With Procurement", () => expect(req({ status: "in_progress" }).next?.action).toBe("With Procurement"));
});

describe("helpers", () => {
  it("isMine maps owners to roles", () => {
    expect(isMine("Approver", ["approver"])).toBe(true);
    expect(isMine("Vendor", ["procurement"])).toBe(false);
    expect(isMine("Procurement", ["warehouse"])).toBe(false);
  });
  it("labels name the current step", () => {
    expect(stageLabel({ index: 4, state: "active" })).toBe("Signature");
    expect(stageLabel({ index: 7, state: "complete" })).toBe("Completed");
    expect(stageLabel({ index: -1, state: "off" })).toBe("Cancelled");
  });
});
