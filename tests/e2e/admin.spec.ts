import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test("the admin adds a company and the change is audited", async ({ page }) => {
  const code = `E2E-${Date.now().toString(36).slice(-5).toUpperCase()}`;
  await signIn(page, "admin");
  await page.goto("/settings/companies");
  await page.getByRole("button", { name: "Add company" }).click();
  const add = page.getByRole("dialog", { name: "Add a company" });
  await add.getByLabel("Code", { exact: true }).fill(code);
  await add.getByLabel("Legal name").fill("PT End To End Test");
  await add.getByLabel("Country").fill("indo");
  await add.getByRole("option", { name: /Indonesia/ }).click();
  await add.getByRole("button", { name: "Add company" }).click();
  await expect(add).toBeHidden();
  await page.getByRole("link", { name: code }).click();
  await expect(page).toHaveURL(/\/settings\/companies\/.+/);

  // The detail page reads, not edits; Edit opens the form in a dialog and stays on the page after saving.
  await expect(page.locator("dd", { hasText: "Indonesia" })).toBeVisible();
  await expect(page.getByLabel("Legal name")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit company" });
  await dialog.getByLabel("Legal name").fill("PT End To End Renamed");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("dd", { hasText: "PT End To End Renamed" })).toBeVisible();

  await page.goto("/settings/audit-log?table=companies");
  // The seeded admin can rename themselves on /profile, so read the name rather than assume it.
  const me = await page.getByTestId("current-user").innerText();
  await expect(page.getByRole("cell", { name: me }).first()).toBeVisible();
});

test("the admin invites a user from the dialog", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto("/settings/users");
  await page.getByRole("button", { name: "Invite user" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite a user" });
  const email = `invite-e2e-${Date.now()}@example.test`;
  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Full name").fill("Invited E2E");
  await dialog.getByRole("group").getByText("Warehouse", { exact: true }).click();
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(dialog.getByRole("status")).toContainText(`Invitation sent to ${email}`);

  process.loadEnvFile(".env.local");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data } = await admin.from("profiles").select("id, user_roles(role_code)").eq("email", email).single();
  expect(data?.user_roles).toEqual([{ role_code: "warehouse" }]);

  // Someone who has not signed in yet can be sent the invitation again, and can be deleted.
  await page.keyboard.press("Escape");
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(row.getByText("Not signed in yet")).toBeVisible();
  await row.getByRole("link").click();
  await page.getByRole("button", { name: "Resend invitation" }).click();
  await expect(page.getByRole("status")).toContainText(`Invitation sent again to ${email}`);
  await page.getByRole("button", { name: "Delete user" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete user" }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
  await expect(page.getByText(email)).toHaveCount(0);
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("email", email);
  expect(count).toBe(0);
  expect((await admin.auth.admin.getUserById(data!.id)).data.user).toBeNull();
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
  // "Saved" from the first save is still on screen, so wait for this save's own response.
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/settings/users/")),
    page.getByRole("button", { name: "Save changes" }).click(),
  ]);
  await signIn(other, "shipping");
});

test("an admin sets a temporary password that must be replaced at the next sign in", async ({ page, browser }) => {
  process.loadEnvFile(".env.local");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const email = `temp-e2e-${Date.now()}@example.test`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: "Temp E2E" },
  });
  expect(error).toBeNull();
  const id = created.user!.id;
  await admin.from("user_roles").insert({ user_id: id, role_code: "warehouse" });

  try {
    await signIn(page, "admin");
    await page.goto(`/settings/users/${id}`);
    await page.getByRole("button", { name: "Set temporary password" }).click();
    const message = await page.getByRole("status").innerText();
    const temporary = message.match(/: (\S+)\s/)?.[1];
    expect(temporary).toBeTruthy();

    const user = await browser.newPage();
    await user.goto("/login");
    await user.getByLabel("Email").fill(email);
    await user.getByLabel("Password").fill(temporary!);
    await user.getByRole("button", { name: "Sign in" }).click();
    await expect(user).toHaveURL(/\/auth\/set-password/);
    await user.goto("/vendors");
    await expect(user).toHaveURL(/\/auth\/set-password/);

    await user.getByLabel("New password", { exact: true }).fill("Chosen-By-User-1");
    await user.getByLabel("Repeat password").fill("Chosen-By-User-1");
    await user.getByRole("button", { name: "Save password" }).click();
    await expect(user).toHaveURL(/localhost:3100\/$|\/$/);
    await user.goto("/vendors");
    await expect(user).toHaveURL(/\/vendors$/);
  } finally {
    await admin.from("user_roles").delete().eq("user_id", id);
    await admin.from("profiles").delete().eq("id", id);
    await admin.auth.admin.deleteUser(id);
  }
});

test("the login page links to a reset form that never reveals which emails exist", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/auth\/forgot-password/);
  await page.getByLabel("Email").fill("nobody-here@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If that email has an account");
});
