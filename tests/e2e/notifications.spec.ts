import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("opening a notification goes to its record and marks it read", async ({ page }) => {
  process.loadEnvFile(".env.local");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: user } = await admin.from("profiles").select("id").eq("email", "developer@example.test").single();
  const title = `E2E notification ${Date.now()}`;
  const { error } = await admin.from("notifications").insert({ user_id: user!.id, type: "action_item_assigned", title, link_path: "/reports" });
  expect(error).toBeNull();

  await signIn(page, "developer");
  await page.goto("/notifications?view=unread");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL("/reports");

  await expect.poll(async () => (await admin.from("notifications").select("read_at").eq("title", title).single()).data?.read_at).not.toBeNull();
  await page.goto("/notifications?view=unread");
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  await page.goto("/notifications");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});
