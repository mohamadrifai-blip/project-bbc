import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { isLocal, serviceClient } from "./local";

// Runs the real CLI against the local Supabase with the synthetic fixtures, renamed so each run is new.
describe.skipIf(!isLocal)("data import CLI (local Supabase)", () => {
  const suffix = Date.now().toString(36).slice(-6).toUpperCase();
  const prefix = `I${suffix}-`;
  const dir = mkdtempSync(join(tmpdir(), "import-"));
  const run = (...args: string[]) => spawnSync("node", ["scripts/import.mjs", dir, ...args], { encoding: "utf8" });

  beforeAll(async () => {
    for (const f of readdirSync("tests/fixtures/import")) {
      writeFileSync(join(dir, f), readFileSync(join("tests/fixtures/import", f), "utf8").replaceAll("IMP-", prefix));
    }
    const { error } = await serviceClient().from("projects").insert({ project_code: `${prefix}DEMO`, name: `Import demo ${suffix}` });
    if (error) throw error;
  });

  it("validates in a dry run without changing anything", async () => {
    const r = run();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain("Dry run passed");
    const { count } = await serviceClient().from("vendors").select("id", { count: "exact", head: true }).like("vendor_code", `${prefix}%`);
    expect(count).toBe(0);
  });

  it("applies once, and a second run finds everything present", async () => {
    expect(run("--apply").stdout).toContain("Applied.");
    const again = run("--apply");
    expect(again.stdout).toContain("vendors.csv: 0 new, 2 already present, 0 errors");
    expect(again.stdout).toContain("opening_stock.csv: 0 new, 2 already present, 0 errors");
    const { data } = await serviceClient().from("stock_on_hand").select("location_code, on_hand").eq("sku", `${prefix}CAB-01`).order("location_code");
    expect(data).toEqual([{ location_code: `${prefix}WH1`, on_hand: 150 }, { location_code: `${prefix}WH2`, on_hand: 12 }]);
    const reports = readdirSync(dir).filter((f) => f.startsWith("import-report-"));
    expect(reports.length).toBe(3);
  });

  it("stops on a bad header before reaching the database", () => {
    writeFileSync(join(dir, "locations.csv"), "code,nmae\r\nX1,Typo\r\n");
    const r = run();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('missing required column "name"');
    expect(r.stderr).toContain('unknown column "nmae"');
  });

  it("refuses to apply to a hosted project without --confirm-host", () => {
    const r = spawnSync("node", ["scripts/import.mjs", dir, "--apply"], {
      encoding: "utf8",
      env: { ...process.env, SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "not-a-key" },
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("--confirm-host=example.supabase.co");
  });
});
