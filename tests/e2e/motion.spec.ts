import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

/*
 * The motion contract (docs/motion/02_MOTION_SYSTEM.md §8), measured in the browser rather than
 * reviewed by eye. Nothing here saves data: server actions are held open, never sent through.
 */

/** Durations allowed by the token set (§2), plus the two loops: the spinner and the skeleton pulse. */
const TOKEN_MS = [100, 150, 160, 180, 200, 240];
const LOOP_MS = { spin: 1000, pulse: 2000 };

/** Records every animation and transition that runs, and the slowest input event. */
async function recordMotion(page: Page) {
  await page.addInitScript(() => {
    const seen = new Map<string, { name: string; duration: number; delay: number; target: string }>();
    const record = () => {
      for (const a of document.getAnimations()) {
        const t = a.effect?.getComputedTiming();
        const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
        const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "script";
        const target = `${el?.tagName.toLowerCase()}.${el?.getAttribute("data-slot") ?? (el?.getAttribute("class") ?? "").slice(0, 60)}`;
        seen.set(`${name}|${t?.duration}|${target}`, { name, duration: Number(t?.duration), delay: Number(t?.delay), target });
      }
    };
    for (const type of ["animationstart", "transitionrun"]) document.addEventListener(type, record, true);
    let slowest = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) slowest = Math.max(slowest, e.duration);
    }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    Object.assign(window, { __motion: () => ({ runs: [...seen.values()], slowestEvent: slowest }) });
  });
}

type Motion = { runs: { name: string; duration: number; delay: number; target: string }[]; slowestEvent: number };
const readMotion = (page: Page) => page.evaluate(() => (window as unknown as { __motion: () => Motion }).__motion());

/** Holds server actions open, so a submit stays pending and nothing is saved. */
async function holdServerActions(page: Page) {
  await page.route("**/*", (route) => {
    const r = route.request();
    if (r.method() === "POST" && r.headers()["next-action"]) return; // never answered
    return route.continue();
  });
}

/** A requirement whose page offers the "Cancel…" confirmation (an AlertDialog holding an ActionForm). */
async function openCancellableRequirement(page: Page) {
  await page.goto("/requirements");
  // Pages stream: wait for the rows, not the skeleton.
  await page.locator('main a[href^="/requirements/"]').first().waitFor();
  const hrefs = await page.locator('main a[href^="/requirements/"]').evaluateAll((as) =>
    as.map((a) => a.getAttribute("href")!).filter((h) => /^\/requirements\/[0-9a-f-]{36}$/.test(h)),
  );
  for (const href of hrefs.slice(0, 10)) {
    await page.goto(href);
    await page.getByRole("heading", { level: 1 }).waitFor();
    if (await page.getByRole("button", { name: "Cancel…" }).count()) return;
  }
  throw new Error("No requirement with a Cancel… action in the seed data");
}

/** Samples a property of an element on every frame for `ms`. */
function sampleFrames(page: Page, selector: string, prop: "transform" | "opacity", ms: number) {
  return page.evaluate(
    ([selector, prop, ms]) =>
      new Promise<string[]>((resolve) => {
        const out: string[] = [];
        const end = performance.now() + Number(ms);
        const tick = () => {
          const el = document.querySelector(selector as string);
          if (el) out.push(getComputedStyle(el)[prop as "transform" | "opacity"]);
          if (performance.now() < end) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    [selector, prop, ms] as const,
  );
}

const IDENTITY = new Set(["none", "matrix(1, 0, 0, 1, 0, 0)"]);

test("M1, M2, M7: every animation uses a token duration, none runs past 240ms, input stays responsive", async ({ page }) => {
  await recordMotion(page);
  await signIn(page, "procurement");

  // Lists: chips, search, pagination hover and press.
  await page.goto("/purchase-orders");
  await page.getByRole("heading", { level: 1 }).waitFor();
  const chip = page.getByRole("navigation", { name: "Views" }).getByRole("link").nth(1);
  await chip.hover();
  await chip.click();
  await page.waitForURL(/status=/);
  await page.getByRole("textbox", { name: "Search" }).fill("PO");
  await page.keyboard.press("Enter");
  await page.waitForURL(/q=PO/);

  // A confirmation dialog: open, cancel.
  await openCancellableRequirement(page);
  await page.getByRole("button", { name: "Cancel…" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  // The mobile navigation sheet: open, close.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(300);

  const { runs, slowestEvent } = await readMotion(page);
  test.info().annotations.push({ type: "motion-runs", description: JSON.stringify(runs) });
  test.info().annotations.push({ type: "slowest-event-ms", description: String(slowestEvent) });

  expect(runs.length).toBeGreaterThan(0);
  const offToken = runs.filter((r) => !TOKEN_MS.includes(r.duration) && r.duration !== LOOP_MS.spin && r.duration !== LOOP_MS.pulse);
  expect(offToken, "durations outside the token set").toEqual([]);
  const tooLong = runs.filter((r) => r.duration > 240 && !Object.values(LOOP_MS).includes(r.duration));
  expect(tooLong, "interface motion longer than 240ms").toEqual([]);
  expect(runs.some((r) => r.name === "motion-enter" && r.duration === 200 && r.target.includes("alert-dialog-content"))).toBe(true);
  expect(runs.some((r) => r.name === "motion-exit" && r.duration === 150 && r.target.includes("alert-dialog-content"))).toBe(true);
  expect(runs.some((r) => r.name === "motion-enter" && r.duration === 240 && r.target.includes("sheet-content"))).toBe(true);
  expect(slowestEvent, "slowest input event (Event Timing)").toBeLessThan(200);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("M3: dialogs and the sheet fade without moving or scaling", async ({ page }) => {
    await signIn(page, "procurement");
    await openCancellableRequirement(page);

    await page.getByRole("button", { name: "Cancel…" }).click();
    const content = '[data-slot="alert-dialog-content"]';
    const [transforms, opacities] = await Promise.all([
      sampleFrames(page, content, "transform", 260),
      sampleFrames(page, content, "opacity", 260),
    ]);
    expect(transforms.length).toBeGreaterThan(3);
    expect(transforms.filter((t) => !IDENTITY.has(t)), "dialog transform under reduced motion").toEqual([]);
    expect(Math.min(...opacities.map(Number)), "dialog still fades").toBeLessThan(1);
    await page.getByRole("button", { name: "Keep it" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = '[data-slot="sheet-content"]';
    const sheetTransforms = await sampleFrames(page, sheet, "transform", 300);
    expect(sheetTransforms.length).toBeGreaterThan(3);
    expect(sheetTransforms.filter((t) => !IDENTITY.has(t)), "sheet transform under reduced motion").toEqual([]);

    // The spinner stays still: it spins only under motion-safe.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test("M4: saving does not move the button or anything beside it", async ({ page }) => {
  await signIn(page, "procurement");
  await openCancellableRequirement(page);
  await holdServerActions(page);

  await page.getByRole("button", { name: "Cancel…" }).click();
  const dialog = page.getByRole("alertdialog");
  await page.waitForTimeout(300); // let the dialog finish opening
  await dialog.getByLabel("Reason for cancelling").fill("Motion test: never sent");
  const submit = dialog.getByRole("button", { name: "Cancel requirement" });
  const keep = dialog.getByRole("button", { name: "Keep it" });
  const before = { submit: await submit.boundingBox(), keep: await keep.boundingBox() };

  await page.evaluate(() => {
    const shifts: number[] = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) shifts.push((e as PerformanceEntry & { value: number }).value);
    }).observe({ type: "layout-shift" });
    Object.assign(window, { __shifts: shifts });
  });
  await submit.click();
  await page.waitForTimeout(600); // past --delay-pending and the cross-fade

  const pendingButton = dialog.locator('button[type="submit"][aria-busy="true"]');
  await expect(pendingButton).toBeDisabled();
  await expect(pendingButton.getByText("Saving…")).toBeVisible();
  const after = { submit: await pendingButton.boundingBox(), keep: await keep.boundingBox() };
  // Every layout shift counts here, including those right after the click that CLS would forgive.
  const shift = await page.evaluate(() => (window as unknown as { __shifts: number[] }).__shifts.reduce((a, b) => a + b, 0));

  expect(after.submit?.width).toBe(before.submit?.width);
  expect(after.keep?.x).toBe(before.keep?.x);
  expect(shift).toBe(0);
});

test("M5: filters, chips and pagination change the results without reloading the page", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto("/vendors");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => Object.assign(window, { __sameDocument: true }));

  // Slow the page data so the pending state is observable.
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h["rsc"] && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, 800));
    return route.continue();
  });

  const main = page.locator("main#content");
  const select = page.locator('main [role="search"] select').first();
  await select.selectOption({ index: 1 }); // auto-submits
  await expect(main).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => main.evaluate((el) => getComputedStyle(el).opacity)).toBe("0.6");
  await page.waitForURL(/\?/);
  await expect(main).not.toHaveAttribute("aria-busy");
  expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);

  await page.goto("/purchase-orders");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => Object.assign(window, { __sameDocument: true }));
  await page.getByRole("navigation", { name: "Views" }).getByRole("link").nth(1).click();
  await expect(main).toHaveAttribute("aria-busy", "true");
  await page.waitForURL(/status=/);
  await expect(main).not.toHaveAttribute("aria-busy");
  expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
});

test("M6: a route skeleton stays invisible for its first 120ms, then fades in", async ({ page }) => {
  await signIn(page, "procurement");
  await page.goto("/purchase-orders");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h["rsc"] && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, 1500));
    return route.continue();
  });

  // Watch for the skeleton before navigating, and read its opacity on the frame it is inserted.
  await page.evaluate(() => {
    const seen: { first?: number; later?: number } = {};
    Object.assign(window, { __skeleton: seen });
    new MutationObserver((_, observer) => {
      const el = document.querySelector(".fade-in-delayed");
      if (!el) return;
      observer.disconnect();
      seen.first = Number(getComputedStyle(el).opacity);
      setTimeout(() => (seen.later = Number(getComputedStyle(el).opacity)), 400);
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __skeleton: { later?: number } }).__skeleton.later))
    .not.toBeUndefined();
  const { first, later } = await page.evaluate(() => (window as unknown as { __skeleton: { first: number; later: number } }).__skeleton);
  expect(first, "skeleton opacity when inserted").toBeLessThan(0.05);
  expect(later, "skeleton opacity after 400ms").toBe(1);
});
