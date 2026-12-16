import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36).slice(-5).toUpperCase();
const title = `Card readers ${suffix}`;
const vendors = ["Alpha", "Bravo", "Charlie"].map((n) => `${n} Readers ${suffix}`);
let requirementUrl = "";

async function createVendor(page: Page, code: string, name: string) {
  await page.goto("/vendors/new");
  await page.getByLabel("Vendor code").fill(code);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel(/This is a new vendor/).check();
  await page.getByRole("button", { name: "Create vendor" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

test("an accepted requirement gets three quotations, compared side by side", async ({ page }) => {
  // A Project user raises an internal requirement with two items; Procurement accepts it for R&D review.
  await signIn(page, "project");
  await page.goto("/requirements/new");
  await page.getByLabel("Project").selectOption("internal");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  requirementUrl = page.url();
  for (const [description, quantity] of [["Reader", "20"], ["Card pack", "5"]]) {
    const form = page.locator("details", { hasText: "Add an item" });
    if (!(await form.evaluate((d: HTMLDetailsElement) => d.open))) await form.locator("summary").click();
    await page.locator("#item-description").fill(description);
    await page.getByLabel("Category", { exact: true }).selectOption({ label: "Hardware" });
    await page.getByLabel("Quantity").fill(quantity);
    await page.getByLabel("Unit", { exact: true }).selectOption({ label: "pcs · Pieces" });
    await page.getByRole("button", { name: "Add item" }).click();
    await expect(page.getByRole("cell", { name: description, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Submit to Procurement" }).click();
  await expect(page.getByText("Awaiting acceptance", { exact: true })).toBeVisible();

  await signIn(page, "procurement");
  await page.goto(requirementUrl);
  await page.getByLabel("Technical review by").selectOption("rnd");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();

  for (const [i, name] of vendors.entries()) await createVendor(page, `Q${i}${suffix}`, name);

  // Three quotations: two in USD, one in IDR; the third vendor does not quote the cards.
  const quotes = [
    { vendor: vendors[0], code: `Q0${suffix}`, currency: "USD", reader: "120.00", cards: "15.00" },
    { vendor: vendors[1], code: `Q1${suffix}`, currency: "USD", reader: "110.50", cards: "18.00" },
    { vendor: vendors[2], code: `Q2${suffix}`, currency: "IDR", reader: "1900000", cards: null },
  ];
  for (const q of quotes) {
    await page.goto(`${requirementUrl}/quotations/new`);
    await page.getByLabel("Vendor", { exact: true }).selectOption({ label: `${q.vendor} (${q.code})` });
    await page.getByLabel("Currency").selectOption(q.currency);
    await page.getByLabel("Unit price for Reader").fill(q.reader);
    if (q.cards) await page.getByLabel("Unit price for Card pack").fill(q.cards);
    else await page.getByLabel("Quoted: Card pack").uncheck();
    await page.getByRole("button", { name: "Save quotation" }).click();
    await expect(page.getByRole("heading", { name: `${q.vendor} · revision 1` })).toBeVisible();
  }
  await expect(page.getByText("IDR 38,000,000.00")).toBeVisible();

  // A revision keeps the history; only the new one is active.
  await page.getByRole("button", { name: "Create revision" }).click();
  await expect(page.getByRole("heading", { name: `${vendors[2]} · revision 2` })).toBeVisible();
  await expect(page.getByRole("link", { name: "Revision 1" })).toBeVisible();

  await page.goto(`${requirementUrl}/compare`);
  for (const v of vendors) await expect(page.getByRole("link", { name: v })).toBeVisible();
  await expect(page.getByText("USD 2,475.00")).toBeVisible(); // 20 × 120 + 5 × 15
  await expect(page.getByText("Not quoted")).toBeVisible();
  await expect(page.getByText(/different currencies/)).toBeVisible();
});

test("R&D reviews without seeing prices, and Procurement sees the decision", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(requirementUrl);
  await page.getByLabel("Department").selectOption("rnd");
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();

  await signIn(page, "rnd");
  await expect(page.getByRole("heading", { name: /Technical reviews waiting for you/ })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: "Quoted lines (no prices)" })).toBeVisible();
  await expect(page.getByText(vendors[0]).first()).toBeVisible();
  const body = await page.locator("main").innerText();
  for (const price of ["120.00", "110.50", "1,900,000", "2,475"]) expect(body).not.toContain(price);
  await expect(page.getByRole("link", { name: "Compare" })).toHaveCount(0);

  await page.getByLabel("Decision").selectOption("accepted_with_changes");
  await page.getByLabel("Required changes").fill("Readers must support MIFARE DESFire.");
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByText("Accepted with changes")).toBeVisible();

  await signIn(page, "procurement");
  await page.goto(requirementUrl);
  await expect(page.getByText("Readers must support MIFARE DESFire.")).toBeVisible();
  await page.goto(`${requirementUrl}/compare`);
  await expect(page.getByText("Accepted with changes").first()).toBeVisible();
});

test("an activity's action item reaches the assignee, who closes it", async ({ page }) => {
  await signIn(page, "project");
  await page.goto("/activities/new");
  await page.getByLabel("Title").fill(`Site survey ${suffix}`);
  await page.getByLabel("Type").selectOption("site_visit");
  await page.getByRole("button", { name: "Save activity" }).click();
  await expect(page.getByRole("heading", { name: `Site survey ${suffix}` })).toBeVisible();
  await page.locator("summary", { hasText: "Add an action item" }).click();
  await page.getByLabel("What needs doing").fill(`Check rack space ${suffix}`);
  await page.getByLabel("Assigned to").selectOption({ label: "Wawan Warehouse" });
  await page.getByRole("button", { name: "Add action item" }).click();
  await expect(page.getByRole("link", { name: `Check rack space ${suffix}` })).toBeVisible();

  await signIn(page, "warehouse");
  await page.getByRole("link", { name: `Check rack space ${suffix}` }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("done");
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByRole("status")).toContainText("Status updated");
  await expect(page.getByText(/^Done \d/)).toBeVisible();
});
