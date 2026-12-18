import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { createIssuedPo } from "./flows";

/** M6: two switches arrive with vendor serials, are inspected into stock as assets, and one is issued to a project. */
test("PO → arrival → inspection with serials → assets → issue one to the project", async ({ page }) => {
  test.setTimeout(180_000);
  const suffix = crypto.randomUUID().slice(0, 5).toUpperCase(); // parallel workers can start in the same millisecond
  const product = `Switch ${suffix}`;
  const location = `WH-${suffix}`;
  const projectCode = `PRJ-${suffix}`;

  // Master data: a serial-tracked product and a location (Warehouse), and a project (Procurement).
  await signIn(page, "warehouse");
  await page.goto("/products");
  await page.getByLabel("Name", { exact: true }).fill(product);
  await page.getByLabel("Category", { exact: true }).selectOption({ label: "Hardware" });
  await page.getByLabel("Stock unit").selectOption({ label: "pcs · Pieces" });
  await page.getByLabel("Tracking", { exact: true }).selectOption("serial");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("status")).toContainText("added");
  // The list is paged (50 a page) and earlier runs leave products behind, so find it by search.
  await page.goto(`/products?q=${encodeURIComponent(product)}`);
  await expect(page.getByRole("link", { name: product })).toBeVisible();
  await page.goto("/locations");
  await page.getByRole("button", { name: "Add location" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a location" });
  await dialog.getByLabel("Code", { exact: true }).fill(location);
  await dialog.getByLabel("Name", { exact: true }).fill(`Shelf ${suffix}`);
  await dialog.getByRole("button", { name: "Add location" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("cell", { name: location })).toBeVisible();

  await signIn(page, "procurement");
  await page.goto("/projects/new");
  await page.getByLabel("Project code").fill(projectCode);
  await page.getByLabel("Name", { exact: true }).fill(`Client rollout ${suffix}`);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: `Client rollout ${suffix}` })).toBeVisible();

  const { poUrl, poNumber } = await createIssuedPo(page, suffix, { quantity: "2", unitPrice: "500.00", product });

  // Step 1: Warehouse records the arrival; the line is pre-filled with the 2 still to receive. No stock yet.
  await signIn(page, "warehouse");
  await page.goto(poUrl);
  await page.getByRole("link", { name: "Record arrival" }).click();
  await expect(page.getByRole("heading", { name: `Record arrival on ${poNumber}` })).toBeVisible();
  await expect(page.getByLabel("Quantity received, line 1")).toHaveValue("2");
  await page.getByRole("button", { name: "Record arrival" }).click();
  await expect(page.getByText("Awaiting inspection", { exact: true })).toBeVisible();

  // Step 2: inspection. One serial for two accepted units is refused; two serials post the stock.
  await page.getByLabel("Location").selectOption({ label: `${location} · Shelf ${suffix}` });
  const serials = page.getByLabel("Vendor serial numbers");
  await serials.fill(`SW-${suffix}-1`);
  await page.getByRole("button", { name: "Complete inspection and post stock" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "enter 2 serial numbers" })).toBeVisible();
  await serials.fill(`SW-${suffix}-1\nSW-${suffix}-2`);
  await page.getByRole("button", { name: "Complete inspection and post stock" }).click();
  await expect(page.getByText("Posted", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: `SW-${suffix}-2` })).toBeVisible();

  // The PO line is received; stock on hand shows the two units.
  await page.goto(poUrl);
  await expect(page.getByText("Received", { exact: true })).toBeVisible();
  await page.goto(`/inventory?q=${encodeURIComponent(product)}`);
  await expect(page.getByRole("row", { name: new RegExp(`${product}.*${location}.*2 pcs`) })).toBeVisible();

  // Issue one unit to the project, with the PIC who takes it (D-17).
  await page.goto(`/assets?q=SW-${suffix}-1`);
  await page.getByRole("link", { name: `SW-${suffix}-1` }).click();
  await page.getByLabel("Project").selectOption({ label: `${projectCode} · Client rollout ${suffix}` });
  await page.getByLabel("Person in charge (PIC)").fill("Budi Santoso");
  await page.getByRole("button", { name: "Issue", exact: true }).click();
  await expect(page.getByText("Deployed", { exact: true })).toBeVisible();
  await expect(page.getByText(/Issue to project.*PIC Budi Santoso/)).toBeVisible();

  await page.goto(`/inventory?q=${encodeURIComponent(product)}`);
  await expect(page.getByRole("row", { name: new RegExp(`${product}.*${location}.*1 pcs`) })).toBeVisible();
});
