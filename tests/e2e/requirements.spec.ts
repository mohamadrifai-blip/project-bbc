import { expect, test } from "@playwright/test";
import { addRequirementItem, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36).slice(-5).toUpperCase();
const projectCode = `E2E${suffix}`;
const title = `Fingerprint kits ${suffix}`;

test("only Procurement can create a project", async ({ page }) => {
  await signIn(page, "project");
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: "New project" })).toHaveCount(0);
  await page.goto("/projects/new");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await signIn(page, "procurement");
  await page.goto("/projects/new");
  await page.getByLabel("Project code").fill(projectCode);
  await page.getByLabel("Name", { exact: true }).fill(`End-to-end project ${suffix}`);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: `End-to-end project ${suffix}` })).toBeVisible();
});

test("a Project user raises a requirement with two items and Procurement accepts it", async ({ page }) => {
  await signIn(page, "project");
  await page.goto("/requirements/new");
  await page.getByLabel("Project").selectOption({ label: `${projectCode} · End-to-end project ${suffix}` });
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  for (const [description, quantity] of [["Reagent A", "925"], ["Reagent B", "92"]]) {
    await addRequirementItem(page, { description, quantity, category: { index: 1 }, unit: { index: 1 } });
    await expect(page.getByRole("cell", { name: description })).toBeVisible();
  }

  await page.getByRole("button", { name: "Submit to Procurement" }).click();
  await expect(page.getByText("Awaiting acceptance", { exact: true })).toBeVisible();
  await expect(page.getByText(/^REQ-\d{4}-\d{4}$/)).toBeVisible();
  const url = page.url();

  await signIn(page, "procurement");
  await expect(page.getByRole("heading", { name: /Requirements awaiting acceptance/ })).toBeVisible();
  await page.getByRole("row", { name: new RegExp(title) }).getByRole("link").click();
  await expect(page).toHaveURL(url);
  await page.getByRole("checkbox", { name: "R&D", exact: true }).check();
  await page.getByRole("checkbox", { name: "Project", exact: true }).check();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add item" })).toHaveCount(0);
  await expect(page.getByText("Required from: R&D, Project.")).toBeVisible();
});

test("Procurement can decide a requirement needs no technical review, with a reason", async ({ page }) => {
  await signIn(page, "project");
  await page.goto("/requirements/new");
  await page.getByLabel("Project").selectOption({ label: `${projectCode} · End-to-end project ${suffix}` });
  await page.getByLabel("Title").fill(`Cable ties ${suffix}`);
  await page.getByRole("button", { name: "Save draft" }).click();
  await addRequirementItem(page, { description: "Cable ties", quantity: "100", category: { index: 1 }, unit: { index: 1 } });
  await expect(page.getByRole("cell", { name: "Cable ties" })).toBeVisible();
  await page.getByRole("button", { name: "Submit to Procurement" }).click();
  await expect(page.getByText("Awaiting acceptance", { exact: true })).toBeVisible();
  const url = page.url();

  await signIn(page, "procurement");
  await page.goto(url);
  await page.getByRole("checkbox", { name: "R&D", exact: true }).check();
  await page.getByRole("checkbox", { name: "No technical review needed" }).check();
  await expect(page.getByRole("checkbox", { name: "R&D", exact: true })).toBeDisabled();
  const reason = page.getByLabel("Why no review is needed");
  await page.getByRole("button", { name: "Accept" }).click();
  expect(await reason.evaluate((e: HTMLTextAreaElement) => e.validity.valueMissing)).toBe(true);
  await reason.fill("Standard consumable, no technical risk");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await expect(page.getByText(/Not needed: Procurement takes the technical responsibility\. Reason: Standard consumable/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Request review" })).toHaveCount(0);
});

test("a similar vendor name is flagged before a duplicate is created", async ({ page }) => {
  await signIn(page, "procurement");
  const create = async (code: string, name: string, confirmNew = false) => {
    await page.goto("/vendors/new");
    await page.getByLabel("Vendor code").fill(code);
    await page.getByLabel("Name", { exact: true }).fill(name);
    if (confirmNew) await page.getByLabel(/This is a new vendor/).check();
    await page.getByRole("button", { name: "Create vendor" }).click();
  };
  // Earlier runs leave similar names behind, so the first one is confirmed as new.
  await create(`V${suffix}`, `Integrated Biometrics ${suffix}`, true);
  await expect(page.getByRole("heading", { name: `Integrated Biometrics ${suffix}` })).toBeVisible();

  await create(`W${suffix}`, `Integrated Biometric ${suffix}`);
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText("Similar vendors already exist");

  // The form keeps what was typed, so ticking the box and saving again creates it.
  await expect(page.getByLabel("Vendor code")).toHaveValue(`W${suffix}`);
  await page.getByLabel(/This is a new vendor/).check();
  await page.getByRole("button", { name: "Create vendor" }).click();
  await expect(page.getByRole("heading", { name: `Integrated Biometric ${suffix}` })).toBeVisible();

  await create(`V${suffix}`, `Totally different ${suffix}`, true);
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText(/already exists/i);
});

test("a file attached to a vendor can be downloaded and is hidden from roles outside its class", async ({ page }) => {
  await signIn(page, "procurement");
  // The list is paged (50 a page) and earlier runs leave vendors behind, so find it by search.
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();
  const vendorUrl = page.url();

  await page.getByLabel("Document type").selectOption({ label: "Quotation" });
  await page.getByLabel("File").setInputFiles({ name: `quote-${suffix}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("status")).toContainText("uploaded");
  // A PDF opens in the in-app preview; the download link lives in that dialog.
  await page.getByRole("button", { name: `quote-${suffix}.pdf` }).click();
  const dialog = page.getByRole("dialog", { name: `quote-${suffix}.pdf` });
  await expect(dialog.locator("iframe")).toHaveAttribute("src", /\/documents\/.+\?view=1$/);
  const view = await page.request.get((await dialog.locator("iframe").getAttribute("src"))!, { maxRedirects: 0 });
  expect(view.status()).toBe(307);
  expect(view.headers().location).not.toContain("download=");
  const link = dialog.getByRole("link", { name: "Download" });

  const response = await page.request.get((await link.getAttribute("href"))!, { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain("/storage/v1/object/sign/documents/");

  // A commercial quotation is not visible to the warehouse.
  await signIn(page, "warehouse");
  await page.goto(vendorUrl);
  await expect(page.getByRole("button", { name: `quote-${suffix}.pdf` })).toHaveCount(0);
});

test("an external link can be added to a vendor and removed again", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();

  await page.getByText("Add a link").click();
  await page.getByLabel("Link", { exact: true }).fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Add link" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "web address" })).toBeVisible();

  await page.getByLabel("Link", { exact: true }).fill("docs.google.com/spreadsheets/d/abc");
  await page.getByLabel("Title (optional)").fill(`Price sheet ${suffix}`);
  await page.getByRole("button", { name: "Add link" }).click();
  const link = page.getByRole("link", { name: `Price sheet ${suffix}` });
  await expect(link).toHaveAttribute("href", "https://docs.google.com/spreadsheets/d/abc");
  await expect(link).toHaveAttribute("target", "_blank");

  const row = page.getByRole("listitem").filter({ has: link });
  await row.getByRole("button", { name: "Withdraw…" }).click();
  await page.getByLabel("Reason for withdrawing").fill("e2e cleanup");
  await page.getByRole("button", { name: "Withdraw document" }).click();
  await expect(link).toHaveCount(0);
});

test("a bank account with a SWIFT code can be added to a vendor", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();

  await page.getByRole("button", { name: "Add bank account" }).click();
  const bank = page.getByRole("dialog", { name: "Add a bank account" });
  await bank.getByLabel("Bank name").fill("HSBC Hong Kong");
  await bank.getByLabel("Account name").fill("X-CAN IND'L CO LTD");
  await bank.getByLabel("Account number").fill("040309304838");
  await bank.getByLabel("SWIFT").fill("HSBCHKHHHKH");
  await bank.getByLabel("Currency", { exact: true }).selectOption({ label: "USD" });
  await bank.getByRole("button", { name: "Add bank account" }).click();
  await expect(bank).toBeHidden();
  await expect(page.getByText("HSBC Hong Kong · USD")).toBeVisible();
});

test("a vendor's contact and bank account can be edited", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();

  await page.getByRole("button", { name: "Add contact" }).click();
  const add = page.getByRole("dialog", { name: "Add a contact" });
  await add.getByLabel("Name").fill("Wei Chen");
  await add.getByLabel("Phone").fill("+852 1111");
  await add.getByRole("button", { name: "Add contact" }).click();
  await expect(add).toBeHidden();

  const contact = page.getByRole("listitem").filter({ hasText: "Wei Chen" });
  await contact.getByRole("button", { name: "Edit" }).click();
  const editContact = page.getByRole("dialog", { name: "Edit Wei Chen" });
  await expect(editContact.getByLabel("Phone")).toHaveValue("+852 1111");
  await editContact.getByLabel("Phone").fill("+852 2222");
  await editContact.getByLabel("Job title").fill("Sales manager");
  await editContact.getByRole("checkbox", { name: "Primary contact" }).check();
  await editContact.getByRole("button", { name: "Save changes" }).click();
  await expect(editContact).toBeHidden();
  await expect(contact).toContainText("Sales manager · ");
  await expect(contact).toContainText("+852 2222");
  await expect(contact).toContainText("primary");

  const bank = page.getByRole("listitem").filter({ hasText: "HSBC Hong Kong" });
  await bank.getByRole("button", { name: "Edit" }).click();
  const editBank = page.getByRole("dialog", { name: "Edit HSBC Hong Kong · USD" });
  await expect(editBank.getByLabel("Account number")).toHaveValue("040309304838");
  await editBank.getByLabel("Account number").fill("040309309999");
  await editBank.getByLabel("Bank address").fill("1 Queen's Road, Hong Kong");
  await editBank.getByLabel("Currency", { exact: true }).selectOption({ label: "HKD" });
  await editBank.getByRole("button", { name: "Save changes" }).click();
  await expect(editBank).toBeHidden();
  await expect(page.getByText("HSBC Hong Kong · HKD", { exact: true })).toBeVisible();
  await expect(page.getByText("040309309999")).toBeVisible();
  await expect(page.getByText("1 Queen's Road, Hong Kong")).toBeVisible();
});

test("a vendor's details are read-only until Edit, and country is picked by name", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();
  await expect(page.getByLabel("Payment terms")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Edit vendor" });
  await dialog.getByLabel("Payment terms").fill("T/T in advance");
  await dialog.getByLabel("Country").fill("taiwan");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("T/T in advance")).toBeVisible();
  await expect(page.locator("dd", { hasText: "Taiwan" })).toBeVisible();
});

test("a vendor has several locations and lists the catalog products it offers", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto(`/vendors?q=V${suffix}`);
  await page.getByRole("link", { name: `V${suffix}` }).click();
  await expect(page.getByText("Headquarters")).toBeVisible();

  await page.getByRole("button", { name: "Add location" }).click();
  const loc = page.getByRole("dialog", { name: "Add a location" });
  await loc.getByLabel("Type").selectOption("warehouse");
  await loc.getByLabel("Name").fill(`Warehouse ${suffix}`);
  await loc.getByLabel("Country").fill("hong");
  await loc.getByRole("option", { name: /Hong Kong/ }).click();
  await loc.getByRole("button", { name: "Add location" }).click();
  await expect(loc).toBeHidden();
  const row = page.getByRole("listitem").filter({ hasText: `Warehouse ${suffix}` });
  await expect(row).toContainText("Hong Kong");

  await page.getByRole("button", { name: "Add product" }).click();
  const offer = page.getByRole("dialog", { name: "Add a product this vendor offers" });
  const productOption = offer.getByLabel("Product").locator("option").nth(1);
  const productLabel = (await productOption.textContent())!.split(" · ")[0];
  await offer.getByLabel("Product").selectOption({ index: 1 });
  await offer.getByLabel("Vendor's part number").fill(`PN-${suffix}`);
  await offer.getByRole("button", { name: "Add product" }).click();
  await expect(offer).toBeHidden();
  const offered = page.getByRole("listitem").filter({ hasText: `PN-${suffix}` });
  await expect(offered).toContainText(productLabel);

  // The product's own page shows who offers it.
  await offered.getByRole("link", { name: productLabel }).click();
  await expect(page.getByRole("heading", { name: "Offered by" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: `PN-${suffix}` })).toContainText(`V${suffix}`);

  // Clean up so reruns stay deterministic.
  await page.goBack();
  await page.getByRole("listitem").filter({ hasText: `PN-${suffix}` }).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText(`PN-${suffix}`)).toHaveCount(0);
  await row.getByRole("button", { name: "Remove" }).click();
  await expect(row).toHaveCount(0);
});

test("a new vendor can be given the categories it supplies", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto("/vendors/new");
  await page.getByLabel("Vendor code").fill(`C${suffix}`);
  await page.getByLabel("Name", { exact: true }).fill(`Category Vendor ${suffix}`);
  await page.getByLabel("Hardware").check();
  // Earlier runs leave similar names behind, which the duplicate guard would flag.
  await page.getByLabel("This is a new vendor").check();
  await page.getByRole("button", { name: "Create vendor" }).click();
  await expect(page.locator("dd", { hasText: "Hardware" })).toBeVisible();
});
