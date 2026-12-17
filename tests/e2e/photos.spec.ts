import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

test("a product photo can be added, previewed and seen in the list; Back returns to the previous page", async ({ page }) => {
  const name = `Photo camera ${Date.now()}`;
  const listUrl = `/products?q=${encodeURIComponent(name)}`;
  await signIn(page, "warehouse");
  await page.goto("/products");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Category").selectOption({ index: 1 });
  await page.getByLabel("Stock unit").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("status")).toContainText("added");

  await page.goto(listUrl);
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  await page.getByLabel("Photo").setInputFiles({ name: "camera.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Add photo" }).click();
  const thumb = page.getByRole("img", { name: "camera.png" });
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await thumb.click();
  await expect(page.getByRole("dialog", { name: "camera.png" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(listUrl);
  await expect(page.getByRole("img", { name: "camera.png" })).toBeVisible();
});
