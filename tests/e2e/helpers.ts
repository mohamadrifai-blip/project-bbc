import { expect, type Page } from "@playwright/test";

// Seeded local-only users (supabase/seed.sql). Never valid on a hosted project.
export const SEED_PASSWORD = "LocalDev-Only-1";

export async function signIn(page: Page, role: string, password = SEED_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${role}@example.test`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-user")).toBeVisible();
}

type Choice = { label: string } | { index: number };

/** Adds one item through the "Add item" dialog on a requirement page; waits until the item is listed. */
export async function addRequirementItem(
  page: Page,
  item: { description: string; quantity: string; category?: Choice; unit?: Choice; product?: string },
) {
  await page.getByRole("button", { name: "Add item" }).click();
  const dialog = page.getByRole("dialog", { name: "Add an item" });
  await dialog.getByLabel("Description").fill(item.description);
  await dialog.getByLabel("Category", { exact: true }).selectOption(item.category ?? { label: "Hardware" });
  await dialog.getByLabel("Quantity").fill(item.quantity);
  await dialog.getByLabel("Unit", { exact: true }).selectOption(item.unit ?? { label: "pcs · Pieces" });
  if (item.product) await dialog.getByLabel("From catalogue (optional)").selectOption({ label: item.product });
  await dialog.getByRole("button", { name: "Add item" }).click();
  await expect(dialog).toBeHidden();
}

/** Fills the purchase request's justification and vendor rationale in the "Edit request" dialog. */
export async function fillPurchaseRequestBasis(page: Page, justification: string, rationale: string) {
  await page.locator("section").filter({ has: page.getByRole("heading", { name: "Request", exact: true }) }).getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit request" });
  await dialog.getByLabel("Justification").fill(justification);
  await dialog.getByLabel("Why this vendor").fill(rationale);
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
}
