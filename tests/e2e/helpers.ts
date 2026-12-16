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
