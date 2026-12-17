import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

// Its own user: renaming or re-keying a seeded one would break the tests running beside this one.
const EMAIL = "profile-e2e@example.test";
const FIRST = "LocalDev-Only-1";
const SECOND = "LocalDev-Only-2";

test.beforeAll(async () => {
  process.loadEnvFile(".env.local");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = data.users.find((u) => u.email === EMAIL);
  const { error } = existing
    ? await admin.auth.admin.updateUserById(existing.id, { password: FIRST })
    : await admin.auth.admin.createUser({ email: EMAIL, password: FIRST, email_confirm: true, user_metadata: { full_name: "Profile Tester" } });
  if (error) throw error;
});

test("a user renames themselves and changes their password", async ({ page }) => {
  await signIn(page, "profile-e2e");
  await page.getByTestId("current-user").click();

  const name = `Profile Tester ${Date.now()}`;
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("current-user")).toHaveText(name);

  await page.getByLabel("Current password").fill("not-the-password");
  await page.getByLabel("New password", { exact: true }).fill(SECOND);
  await page.getByLabel("Repeat new password").fill(SECOND);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password is incorrect.")).toBeVisible();

  await page.getByLabel("Current password").fill(FIRST);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "profile-e2e", SECOND);
});
