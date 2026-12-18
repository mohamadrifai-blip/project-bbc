import { expect, test } from "@playwright/test";
import { createIssuedPo } from "./flows";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test("R&D runs an initiative from creation to an evaluated POC session, and roles outside Development cannot open it", async ({ page, browser }) => {
  const name = `E2E Initiative ${Date.now().toString(36)}`;
  await signIn(page, "rnd");
  const section = (name: string) => page.getByRole("navigation", { name: "Initiative sections" }).getByRole("link", { name: new RegExp(`^${name}`) });

  // Create: internal development, no template, so the plan starts empty.
  await page.goto("/development/initiatives/new");
  await page.getByLabel("Development type").selectOption("internal");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Business objective").fill("Prove the gateway reads 50 sensors on site.");
  await page.getByLabel("Start from the milestone template for this type").click();
  await page.getByRole("button", { name: "Create initiative" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const url = page.url();
  await expect(page.getByText("Initiative created")).toBeVisible();

  // A milestone with a date in the past is overdue and needs attention.
  await section("Timeline").click();
  await page.getByRole("button", { name: "Add milestone" }).click();
  await page.getByLabel("Milestone", { exact: true }).fill("Bench test");
  await page.getByLabel("Planned end").fill("2026-01-15");
  await page.getByRole("button", { name: "Add milestone" }).last().click();
  await expect(page.getByRole("cell", { name: "M1 Bench test", exact: true })).toBeVisible();
  await expect(page.getByText("Overdue", { exact: true })).toBeVisible();

  // A required criterion.
  await section("Criteria").click();
  await page.getByRole("button", { name: "Add criterion" }).click();
  await page.getByLabel("Criterion", { exact: true }).fill("Reads 50 sensors at once");
  await page.getByLabel("Expected result").fill("All 50 report within 5 seconds");
  await page.getByRole("button", { name: "Add criterion" }).last().click();
  await expect(page.getByText("Reads 50 sensors at once")).toBeVisible();

  // A session: plan it, record the verdict, evaluate it.
  await section("Sessions").click();
  await page.getByRole("button", { name: "Plan session" }).click();
  await page.getByLabel("Type").selectOption("technical_test");
  await page.getByLabel("Date and time").fill("2026-12-01T10:00");
  await page.getByLabel("Title").fill("Bench test round 1");
  await page.getByRole("button", { name: "Plan session" }).last().click();
  await expect(page.getByText("Bench test round 1").first()).toBeVisible();

  // Evaluating without a verdict for the required criterion is refused in words.
  await page.getByRole("button", { name: "Evaluate" }).click();
  await page.getByLabel("Summary").fill("Gateway handled the load.");
  await page.getByRole("button", { name: "Evaluate session" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Record a verdict for every required criterion" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Record" }).click();
  await page.getByLabel("Verdict").selectOption("fail");
  await page.getByRole("button", { name: "Save verdict" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "a fail or partial needs a note" })).toBeVisible();
  await page.getByLabel(/What happened/).fill("Only 42 of 50 reported.");
  await page.getByRole("button", { name: "Save verdict" }).click();
  await expect(page.getByRole("cell", { name: "Only 42 of 50 reported." })).toBeVisible();

  await page.getByRole("button", { name: "Evaluate" }).click();
  await page.getByLabel("Summary").fill("Gateway dropped sensors under load.");
  await page.getByRole("button", { name: "Evaluate session" }).click();
  await expect(page.getByText("Gateway dropped sensors under load.")).toBeVisible();

  // The failing criterion now needs attention on the summary.
  await page.goto(url);
  await expect(page.getByText("C1 Reads 50 sensors at once failed its last test")).toBeVisible();

  // A task and a log entry.
  await section("Tasks").click();
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("What needs doing").fill("Ask the vendor for firmware 2.4");
  await page.getByLabel("Assigned to").selectOption({ label: "Rizky Research" });
  await page.getByRole("button", { name: "Add task" }).last().click();
  await expect(page.getByRole("link", { name: "Ask the vendor for firmware 2.4" })).toBeVisible();

  await section("Logs").click();
  await page.getByRole("button", { name: "Log progress" }).click();
  await page.getByLabel("Title").fill("Retest planned");
  await page.getByLabel("What happened").fill("Agreed to retest after firmware 2.4.");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Retest planned" })).toBeVisible();

  // Warehouse is outside Development; Procurement can read but not create.
  const warehouse = await browser.newPage();
  await signIn(warehouse, "warehouse");
  await warehouse.goto(url);
  await expect(warehouse.getByRole("heading", { name: "Page not found" })).toBeVisible();

  const procurement = await browser.newPage();
  await signIn(procurement, "procurement");
  await procurement.goto(url);
  await expect(procurement.getByRole("heading", { name })).toBeVisible();
  await procurement.goto("/development/initiatives");
  await expect(procurement.getByRole("link", { name: "New initiative" })).toHaveCount(0);
});

test("an initiative's lifecycle, and what Procurement, Warehouse, vendors and management see of it", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const suffix = Date.now().toString(36).slice(-6).toUpperCase();
  const { vendor, poNumber } = await createIssuedPo(page, suffix);
  const name = `E2E Lifecycle ${suffix}`;
  const dialog = page.getByRole("dialog");
  const menu = async (item: string) => {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: item }).click();
  };

  await signIn(page, "rnd");
  await page.goto("/development/initiatives/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Business objective").fill("Pilot the vendor's gateway.");
  await page.getByLabel("Vendor", { exact: true }).selectOption({ label: vendor });
  await page.getByRole("button", { name: "Create initiative" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const url = page.url();

  // Edit, pause and resume: each needs its own words, and shows on the page.
  await page.getByRole("button", { name: "Edit details" }).click();
  await dialog.getByLabel("Name").fill(`${name} v2`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: `${name} v2` })).toBeVisible();
  await menu("Pause");
  await dialog.getByRole("button", { name: "Pause" }).click();
  expect(await dialog.getByLabel("Reason").evaluate((e: HTMLTextAreaElement) => e.validity.valueMissing)).toBe(true);
  await dialog.getByLabel("Reason").fill("Vendor on holiday");
  await dialog.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText(/Paused since .* · Vendor on holiday/)).toBeVisible();
  await menu("Resume");
  await dialog.getByLabel("Reason").fill("Vendor back");
  await dialog.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByText(/^Paused since/)).toHaveCount(0);

  // A task for Warehouse, who is outside Development.
  const section = (s: string) => page.getByRole("navigation", { name: "Initiative sections" }).getByRole("link", { name: new RegExp(`^${s}`) });
  await section("Tasks").click();
  await page.getByRole("button", { name: "Add task" }).click();
  await dialog.getByLabel("What needs doing").fill(`Rack space ${suffix}`);
  await dialog.getByLabel("Assigned to").selectOption({ label: "Wawan Warehouse" });
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("link", { name: `Rack space ${suffix}` })).toBeVisible();

  // An issue, raised and resolved.
  await section("Issues").click();
  await page.getByRole("button", { name: "Raise issue or risk" }).click();
  await dialog.getByLabel("Title").fill("Gateway reboots under load");
  await dialog.getByLabel("Severity").selectOption("high");
  await dialog.getByRole("button", { name: "Raise" }).click();
  await expect(page.getByText("Gateway reboots under load")).toBeVisible();
  await page.getByRole("button", { name: /^Actions for ISS-/ }).click();
  await page.getByRole("menuitem", { name: "Change status" }).click();
  await dialog.getByLabel("Status").selectOption("resolved");
  await dialog.getByRole("button", { name: "Change status" }).click();
  await expect(dialog.getByRole("alert")).toContainText("how it was resolved");
  await dialog.getByLabel(/How it was resolved/).fill("Firmware 2.4");
  await dialog.getByRole("button", { name: "Change status" }).click();
  await expect(page.getByText("No open issues.")).toBeVisible();

  // A file.
  await section("Documents").click();
  await page.getByLabel("Document type").selectOption({ index: 1 });
  await page.getByLabel("File").setInputFiles({ name: `poc-report-${suffix}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("button", { name: `poc-report-${suffix}.pdf` })).toBeVisible();

  // Procurement links its PO and logs a vendor discussion; it cannot edit the initiative.
  const procurement = await browser.newPage();
  await signIn(procurement, "procurement");
  await procurement.goto(url);
  await expect(procurement.getByRole("button", { name: "Edit details" })).toHaveCount(0);
  await procurement.getByRole("button", { name: "Link a record" }).click();
  await procurement.getByRole("dialog").getByLabel("Record").selectOption({ label: `PO ${poNumber}` });
  await procurement.getByRole("dialog").getByRole("button", { name: "Link" }).click();
  await expect(procurement.getByRole("link", { name: new RegExp(poNumber) })).toBeVisible();
  await procurement.getByRole("button", { name: "Log progress" }).click();
  await procurement.getByRole("dialog").getByLabel("Title").fill("Price for 20 units");
  await procurement.getByRole("dialog").getByLabel("What happened").fill("Vendor quoted for the rollout.");
  await procurement.getByRole("dialog").getByRole("button", { name: "Log", exact: true }).click();
  await expect(procurement.getByText("Price for 20 units")).toBeVisible();

  // Warehouse sees and moves its task, without seeing the initiative.
  const warehouse = await browser.newPage();
  await signIn(warehouse, "warehouse");
  await warehouse.goto("/action-items");
  await warehouse.getByRole("link", { name: `Rack space ${suffix}` }).click();
  await expect(warehouse.getByRole("heading", { name: `Rack space ${suffix}` })).toBeVisible();
  await expect(warehouse.getByRole("link", { name: /^Initiative TD-/ })).toHaveCount(0);

  // Acceptance: the owner requests it at Evaluation, management decides, the owner hands over and completes.
  await page.goto(url);
  await menu("Move stage");
  await dialog.getByLabel("To stage").selectOption("evaluation");
  await dialog.getByRole("button", { name: "Move stage" }).click();
  await expect(page.getByText("Moved from Idea to Evaluation")).toBeVisible();
  await menu("Request acceptance");
  await dialog.getByRole("button", { name: "Request acceptance" }).click();
  await expect(page.getByText("Next: Awaiting the acceptance decision · Management")).toBeVisible();

  const management = await browser.newPage();
  await signIn(management, "approver");
  await management.goto(url);
  await management.getByRole("button", { name: "More actions" }).click();
  await management.getByRole("menuitem", { name: "Record decision" }).click();
  await management.getByRole("dialog").getByLabel("Decision").selectOption("accepted");
  await management.getByRole("dialog").getByRole("button", { name: "Record decision" }).click();
  await expect(management.getByText(/^Accepted by /)).toBeVisible();

  await page.goto(url);
  await menu("Record handover");
  await dialog.getByLabel("Handed over to").selectOption("internal_team");
  await dialog.getByLabel("Client or team name").fill("Field operations");
  await dialog.getByRole("button", { name: "Record handover" }).click();
  await expect(page.getByText(/^Handed over .* to Field operations/)).toBeVisible();
  await menu("Complete");
  await dialog.getByLabel("Outcome", { exact: true }).selectOption("adopted");
  await dialog.getByRole("button", { name: "Complete" }).click();
  await expect(page.getByText("Completed", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit details" })).toHaveCount(0);

  // The vendor's page lists the initiative.
  await page.getByRole("link", { name: vendor }).first().click();
  await expect(page.getByRole("heading", { name: "Development" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`${name} v2`) })).toBeVisible();
});
