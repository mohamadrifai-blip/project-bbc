import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { createIssuedPo } from "./flows";

const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });

/** M5: a PO of USD 2,000.00 gets one invoice, paid in two parts; over-invoicing and overpayment are refused. */
test("PO → invoice → two partial payments → paid", async ({ page }) => {
  test.setTimeout(150_000);
  const suffix = crypto.randomUUID().slice(0, 5).toUpperCase(); // parallel workers can start in the same millisecond
  const { poUrl, poNumber } = await createIssuedPo(page, suffix);

  // The invoice, with its PDF.
  await expect(page.getByText("USD 2,000.00").first()).toBeVisible();
  await page.getByLabel("Vendor invoice number").fill(`INV-${suffix}`);
  await page.getByLabel("Invoice date").fill("2026-12-01");
  await page.getByLabel("Due date").fill("2026-12-31");
  await page.getByLabel("Subtotal").fill("1800");
  await page.getByLabel("Tax (VAT)").fill("200");
  await page.getByLabel("Total", { exact: true }).fill("2000");
  await page.getByLabel("Invoice PDF (optional)").setInputFiles(pdf("invoice.pdf"));
  await page.getByRole("button", { name: "Record invoice" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`^Invoice INV-${suffix}`) })).toBeVisible();
  const invoiceUrl = page.url();
  await expect(page.getByRole("button", { name: "invoice.pdf" })).toBeVisible();
  await expect(page.getByText("Unpaid", { exact: true })).toBeVisible();

  // Overpayment is refused; then two partial payments, the first with its proof.
  const amount = page.getByLabel("Amount");
  await amount.fill("2000.01");
  await amount.evaluate((el: HTMLInputElement) => el.removeAttribute("max"));
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "more than the outstanding" })).toBeVisible();
  await amount.fill("1200");
  await page.getByLabel("Bank or SWIFT reference").fill(`MT103-${suffix}`);
  await page.getByLabel("Proof of payment").setInputFiles(pdf("proof-1.pdf"));
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Partially paid", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "proof-1.pdf" })).toBeVisible();
  await expect(page.getByLabel("Amount")).toHaveValue("800");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Record payment" })).toHaveCount(0);
  await expect(page.getByText("No proof attached")).toBeVisible();

  // The PO reconciles, and nothing more can be invoiced.
  await page.goto(poUrl);
  await expect(page.getByRole("row", { name: new RegExp(`INV-${suffix}.*Paid`) })).toBeVisible();
  await expect(page.locator("dd").filter({ hasText: "USD 0.00" })).toBeVisible();
  await page.locator("summary", { hasText: "Record invoice" }).click();
  await page.getByLabel("Vendor invoice number").fill(`INV2-${suffix}`);
  await page.getByLabel("Subtotal").fill("1");
  await page.getByLabel("Total", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Record invoice" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "over the PO total" })).toBeVisible();

  // Payments list shows both.
  await page.goto(`/payments?q=INV-${suffix}`);
  await expect(page.getByText("USD 1,200.00")).toBeVisible();
  await expect(page.getByText("USD 800.00")).toBeVisible();

  // A Project user tracks the same PO without any amount, and cannot open the invoice.
  await signIn(page, "project");
  await page.goto(poUrl);
  await expect(page.getByRole("heading", { name: new RegExp(`^${poNumber} ·`) })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Controller" })).toBeVisible();
  const body = await page.locator("main").innerText();
  for (const figure of ["2,000", "1,200", "200.00", "Invoices"]) expect(body).not.toContain(figure);
  await page.goto(invoiceUrl);
  await expect(page.getByRole("heading", { name: new RegExp(`INV-${suffix}`) })).toHaveCount(0);
});
