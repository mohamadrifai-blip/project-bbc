import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test("the admin adds a company and the change is audited", async ({ page }) => {
  const code = `E2E-${Date.now().toString(36).slice(-5).toUpperCase()}`;
  await signIn(page, "admin");
  await page.goto("/settings/companies");
  await page.getByLabel("Code", { exact: true }).fill(code);
  await page.getByLabel("Legal name").fill("PT End To End Test");
  await page.getByLabel("Country code").fill("ID");
  await page.getByRole("button", { name: "Add company" }).click();
  await expect(page.getByRole("status")).toContainText(`${code} added`);
  await expect(page.getByRole("link", { name: code })).toBeVisible();

  await page.goto("/settings/audit-log?table=companies");
  await expect(page.getByRole("cell", { name: "Ari Admin" }).first()).toBeVisible();
});

test("a deactivated user cannot sign in until reactivated", async ({ page, browser }) => {
  await signIn(page, "admin");
  await page.goto("/settings/users");
  await page.getByRole("link", { name: "Sari Shipping" }).click();
  const active = page.getByRole("checkbox", { name: /Active/ });

  await active.uncheck();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  const other = await browser.newPage();
  await other.goto("/login");
  await other.getByLabel("Email").fill("shipping@example.test");
  await other.getByLabel("Password").fill("LocalDev-Only-1");
  await other.getByRole("button", { name: "Sign in" }).click();
  await expect(other.getByRole("alert").filter({ hasText: /./ })).toContainText("disabled");

  await active.check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await signIn(other, "shipping");
});
