import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/settings/users");
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings%2Fusers/);
});

test("the admin sees the Settings menu", async ({ page }) => {
  await signIn(page, "admin");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const item of ["Users & roles", "Companies", "Lists", "Audit log"]) {
    await expect(nav.getByRole("link", { name: item })).toBeVisible();
  }
});

test("the approver sees only the audit log under Settings", async ({ page }) => {
  await signIn(page, "approver");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Audit log" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Users & roles" })).toHaveCount(0);
});

test("warehouse has no Settings and cannot open them by URL", async ({ page }) => {
  await signIn(page, "warehouse");
  await expect(page.getByRole("navigation", { name: "Main" }).getByText("Settings")).toHaveCount(0);
  await page.goto("/settings/companies");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("a wrong password is rejected", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText("incorrect");
});
