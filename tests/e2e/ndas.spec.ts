import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test("Legal records an incoming NDA, signs it, and only the register's readers see it", async ({ page, browser }) => {
  const party = `E2E Party ${Date.now().toString(36)}`;
  await signIn(page, "legal");
  await page.goto("/ndas");
  await page.getByRole("link", { name: "New NDA" }).click();
  await page.getByLabel("Other party").fill(party);
  await page.getByLabel("Our company").selectOption({ index: 1 });
  await page.getByLabel("Purpose").fill("Evaluate a joint bid");
  await page.getByRole("button", { name: "Create NDA" }).click();
  await expect(page.getByRole("heading", { name: party })).toBeVisible();
  const url = page.url();

  // Signed without dates is refused in words; with them it is saved.
  await page.getByLabel("Status").selectOption("signed");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "signing date and effective date" })).toBeVisible();
  await page.getByLabel("Signed on").fill("2026-12-01");
  await page.getByLabel("Effective from").fill("2026-12-01");
  await page.getByLabel("Expires on").fill("2027-12-01");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(page.getByText("No signed copy is attached")).toBeVisible();

  const procurement = await browser.newPage();
  await signIn(procurement, "procurement");
  await procurement.goto(url);
  await expect(procurement.getByRole("heading", { name: party })).toBeVisible();
  await expect(procurement.getByRole("button", { name: "Save" })).toHaveCount(0);

  const project = await browser.newPage();
  await signIn(project, "project");
  await project.goto(url);
  await expect(project.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
