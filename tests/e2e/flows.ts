import { expect, type Page } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * The shortest path to an issued PO through the UI: a one-item requirement, one quotation,
 * an R&D acceptance, a submitted PR and the recorded signed PO. Returns the PO page URL.
 * With `product`, the item is that catalogue product, so the PO line carries its tracking type.
 */
export async function createIssuedPo(page: Page, suffix: string, { quantity = "10", unitPrice = "200.00", product = "" } = {}) {
  const title = `Flow item ${suffix}`;
  const vendor = `Flow Vendor ${suffix}`;
  const vendorCode = `FL${suffix}`;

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
  await page.getByLabel("Quantity").fill(quantity);
  await page.getByLabel("Unit", { exact: true }).selectOption({ label: "pcs · Pieces" });
  if (product) await page.getByLabel("From catalogue (optional)").selectOption({ label: product });
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByRole("cell", { name: /^Controller/ })).toBeVisible();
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
  await page.getByLabel("Unit price for Controller").fill(unitPrice);
  await page.getByRole("button", { name: "Save quotation" }).click();
  await expect(page.getByRole("heading", { name: `${vendor} · revision 1` })).toBeVisible();
  const quotationUrl = page.url();
  await page.goto(requirementUrl);
  await page.getByLabel("Department").selectOption("rnd");
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();

  await signIn(page, "rnd");
  await page.goto(requirementUrl);
  await page.getByLabel("Decision").selectOption("accepted");
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByText("Accepted", { exact: true }).first()).toBeVisible();

  await signIn(page, "procurement");
  await page.goto(quotationUrl);
  await page.getByRole("link", { name: "Create purchase request" }).click();
  await page.getByLabel("Buying company").selectOption({ label: "EX-ID · PT Example Indonesia" });
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByLabel("Justification").fill("Needed");
  await page.getByLabel("Why this vendor").fill("Accepted by R&D");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("button", { name: "Submit for signature" }).click();
  await expect(page.getByText("Awaiting signed PO").first()).toBeVisible();
  await page.locator("#po-approver").selectOption({ label: "Maya Management" });
  await page.getByLabel("PO number").fill(`PO-${suffix}`);
  await page.getByLabel("Scanned signed PO").setInputFiles({ name: "signed-po.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await page.getByRole("button", { name: "Record signed PO" }).click();
  await expect(page.getByText("Approved · PO issued")).toBeVisible();
  await page.getByRole("link", { name: `PO-${suffix}`, exact: true }).click();
  await expect(page.getByRole("heading", { name: `PO-${suffix} · ${vendor}` })).toBeVisible();
  return { poUrl: page.url(), requirementUrl, vendor, poNumber: `PO-${suffix}` };
}
