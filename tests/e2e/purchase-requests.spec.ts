import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

const suffix = Date.now().toString(36).slice(-5).toUpperCase();
const title = `Door controllers ${suffix}`;
const vendor = `Delta Access ${suffix}`;
const vendorCode = `PR${suffix}`;

/** M4: a purchase request is rejected on paper, revised, then signed; the signed PO becomes an issued PO. */
test("reject → revise → approve records each revision and issues the PO", async ({ page }) => {
  test.setTimeout(120_000);

  // Setup: an accepted requirement with one item, one quotation, and an R&D acceptance.
  await signIn(page, "project");
  await page.goto("/requirements/new");
  await page.getByLabel("Project").selectOption("internal");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const requirementUrl = page.url();
  const addItem = page.locator("details", { hasText: "Add an item" });
  if (!(await addItem.evaluate((d: HTMLDetailsElement) => d.open))) await addItem.locator("summary").click();
  await page.locator("#item-description").fill("Controller");
  await page.getByLabel("Category", { exact: true }).selectOption({ label: "Hardware" });
  await page.getByLabel("Quantity").fill("10");
  await page.getByLabel("Unit", { exact: true }).selectOption({ label: "pcs · Pieces" });
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByRole("cell", { name: "Controller", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Submit to Procurement" }).click();
  await expect(page.getByText("Awaiting acceptance", { exact: true })).toBeVisible();

  await signIn(page, "procurement");
  await page.goto(requirementUrl);
  await page.getByLabel("Technical review by").selectOption("rnd");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await page.goto("/vendors/new");
  await page.getByLabel("Vendor code").fill(vendorCode);
  await page.getByLabel("Name", { exact: true }).fill(vendor);
  await page.getByLabel(/This is a new vendor/).check();
  await page.getByRole("button", { name: "Create vendor" }).click();
  await expect(page.getByRole("heading", { name: vendor })).toBeVisible();
  await page.goto(`${requirementUrl}/quotations/new`);
  await page.getByLabel("Vendor", { exact: true }).selectOption({ label: `${vendor} (${vendorCode})` });
  await page.getByLabel("Currency").selectOption("USD");
  await page.getByLabel("Unit price for Controller").fill("200.00");
  await page.getByRole("button", { name: "Save quotation" }).click();
  await expect(page.getByRole("heading", { name: `${vendor} · revision 1` })).toBeVisible();
  const quotationUrl = page.url();
  await page.goto(requirementUrl);
  await page.getByLabel("Department").selectOption("rnd");
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();

  // Submitting is refused until R&D accepts (D-05).
  await page.goto(quotationUrl);
  await page.getByRole("link", { name: "Create purchase request" }).click();
  await page.getByLabel("Buying company").selectOption({ label: "EX-ID · PT Example Indonesia" });
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: `Draft purchase request · ${vendor}` })).toBeVisible();
  const prUrl = page.url();
  await page.getByLabel("Justification").fill("Office access upgrade");
  await page.getByLabel("Why this vendor").fill("Only quotation that meets the spec");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("button", { name: "Submit for signature" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Technical review by R&D has not accepted" })).toBeVisible();

  await signIn(page, "rnd");
  await page.goto(requirementUrl);
  await page.getByLabel("Decision").selectOption("accepted");
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByText("Accepted", { exact: true }).first()).toBeVisible();

  // Revision 1: submitted, then rejected on paper. A rejection needs the reason.
  await signIn(page, "procurement");
  await page.goto(prUrl);
  await page.getByRole("button", { name: "Submit for signature" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`^PR-\\d{4}-\\d{4} · ${vendor}$`) })).toBeVisible();
  await expect(page.getByText("Awaiting signed PO").first()).toBeVisible();
  await page.locator("#reject-approver").selectOption({ label: "Maya Management" });
  await page.getByLabel("Reason given").fill("Order 8 now, not 10");
  await page.getByRole("button", { name: "Record rejection" }).click();
  await expect(page.getByText("Rejected", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Reason: Order 8 now, not 10")).toBeVisible();

  // Revision 2: change the quantity and resubmit.
  await page.getByRole("button", { name: "Revise" }).click();
  await expect(page.getByText(/^Revision 2 ·/)).toBeVisible();
  const quantity = page.getByLabel("Quantity, line 1 (0 removes it)");
  await quantity.fill("8");
  await quantity.press("Enter");
  await expect(page.getByText("USD 1,600.00")).toBeVisible();
  await page.getByRole("button", { name: "Submit for signature" }).click();
  await expect(page.getByText("Awaiting signed PO").first()).toBeVisible();

  // The approver only reads.
  await signIn(page, "approver");
  await expect(page.getByRole("heading", { name: /Purchase requests awaiting a signed PO/ })).toBeVisible();
  await page.goto(prUrl);
  await expect(page.getByRole("button", { name: "Record signed PO" })).toHaveCount(0);

  // Procurement records the signed PO with its scan; the PO is issued.
  await signIn(page, "procurement");
  await page.goto(prUrl);
  await page.locator("#po-approver").selectOption({ label: "Maya Management" });
  await page.getByLabel("PO number").fill(`PO-${suffix}`);
  await page.getByLabel("Scanned signed PO").setInputFiles({ name: "signed-po.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await page.getByRole("button", { name: "Record signed PO" }).click();
  await expect(page.getByText("Approved · PO issued")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Purchase order" })).toBeVisible();
  await expect(page.getByText(`PO-${suffix}`).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "signed-po.pdf" })).toBeVisible();
  // Both revisions stay in the history, each with its own decision.
  await expect(page.getByText(/^Revision 2 · USD 1,600.00$/)).toBeVisible();
  await expect(page.getByText(/^Revision 1 · USD 2,000.00$/)).toBeVisible();
  await expect(page.getByText("Signed", { exact: true })).toBeVisible();
});
