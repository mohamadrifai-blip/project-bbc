#!/usr/bin/env node
// Imports existing data from CSV files (D-31). See docs/IMPORT.md.
//
//   node scripts/import.mjs <folder>                      dry run: validate everything, change nothing
//   node scripts/import.mjs <folder> --apply              apply (local Supabase)
//   node scripts/import.mjs <folder> --apply --confirm-host=<host>   apply to a hosted project
//
// The folder holds any of the files in IMPORT_FILES. All of them go to the database as one batch: every row is
// applied, or none is. The report (one line per row) is written next to the files.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { csvRecords, toCsvLine } from "./csv.mjs";

/** File, entity and columns, in the order the database applies them (later files refer to earlier ones). Required columns end in "*". */
export const IMPORT_FILES = [
  { file: "locations.csv", entity: "locations", columns: ["code*", "name*", "description"] },
  {
    file: "vendors.csv",
    entity: "vendors",
    columns: ["vendor_code*", "name*", "legal_name", "vendor_type*", "country_code", "address", "website", "email", "phone", "tax_id",
      "payment_terms", "default_currency_code", "notes", "contact_name", "contact_job_title", "contact_email", "contact_phone"],
  },
  {
    file: "products.csv",
    entity: "products",
    columns: ["sku*", "name*", "category*", "tracking_type*", "unit*", "brand", "model", "part_number", "minimum_stock", "description"],
  },
  { file: "opening_stock.csv", entity: "opening_stock", columns: ["sku*", "location*", "quantity*", "as_of_date", "unit_cost", "currency", "notes"] },
  {
    file: "assets.csv",
    entity: "assets",
    columns: ["sku*", "serial_number*", "status", "location", "project", "ownership", "asset_tag", "vendor_code", "received_at", "condition", "notes"],
  },
  {
    file: "licenses.csv",
    entity: "licenses",
    columns: ["sku*", "license_reference*", "license_type*", "quantity_seats", "start_date", "expiry_date", "renewal_terms", "renewal_period_months",
      "owner_email", "project", "vendor_code", "client_reference", "status", "credential_reference", "notes"],
  },
  {
    file: "legacy_pos.csv",
    entity: "legacy_pos",
    columns: ["po_number*", "company*", "vendor_code*", "currency*", "po_date*", "expected_delivery_date", "tax_amount", "exchange_rate_to_base",
      "exchange_rate_date", "vendor_reference", "payment_terms", "incoterm", "po_notes", "line_no*", "sku", "category", "description*",
      "quantity*", "unit", "unit_price*"],
  },
];

const names = (columns) => columns.map((c) => c.replace("*", ""));

/** Header problems that stop the import before anything reaches the database. */
export function checkHeader(spec, columns) {
  const known = names(spec.columns);
  const problems = [];
  for (const c of spec.columns.filter((c) => c.endsWith("*")).map((c) => c.slice(0, -1))) {
    if (!columns.includes(c)) problems.push(`missing required column "${c}"`);
  }
  for (const c of columns) if (!known.includes(c)) problems.push(`unknown column "${c}"`);
  return problems;
}

function env() {
  const fromFile = existsSync(".env.local")
    ? Object.fromEntries(
        readFileSync(".env.local", "utf8")
          .split("\n")
          .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
          .filter(Boolean)
          .map((m) => [m[1], m[2].trim()]),
      )
    : {};
  const get = (k) => process.env[k] || fromFile[k] || "";
  return { url: get("SUPABASE_URL") || get("NEXT_PUBLIC_SUPABASE_URL"), key: get("SUPABASE_SERVICE_ROLE_KEY") };
}

export async function main(argv) {
  const folder = argv.find((a) => !a.startsWith("--"));
  const apply = argv.includes("--apply");
  const confirmHost = argv.find((a) => a.startsWith("--confirm-host="))?.split("=")[1];
  if (!folder) {
    console.error("Usage: node scripts/import.mjs <folder> [--apply] [--confirm-host=<host>]");
    return 2;
  }
  const { url, key } = env();
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or run where .env.local has them).");
    return 2;
  }
  const host = new URL(url).hostname;
  const local = host === "127.0.0.1" || host === "localhost";
  if (apply && !local && confirmHost !== host) {
    console.error(`Applying to ${host} needs --confirm-host=${host}. Run a dry run first.`);
    return 2;
  }

  const dir = resolve(folder);
  const known = IMPORT_FILES.map((f) => f.file);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".csv") && !f.startsWith("import-report-"))) {
    if (!known.includes(f)) console.warn(`Skipping ${f}: not one of ${known.join(", ")}`);
  }
  const files = [];
  let headerProblems = 0;
  for (const spec of IMPORT_FILES) {
    const path = join(dir, spec.file);
    if (!existsSync(path)) continue;
    const { columns, records } = csvRecords(readFileSync(path, "utf8"));
    const problems = checkHeader(spec, columns);
    for (const p of problems) console.error(`${spec.file}: ${p}`);
    headerProblems += problems.length;
    files.push({ entity: spec.entity, file: spec.file, rows: records });
  }
  if (headerProblems) return 1;
  if (!files.length) {
    console.error(`No import files in ${dir}.`);
    return 1;
  }

  console.log(`${apply ? "Applying" : "Dry run"} against ${host}: ${files.map((f) => `${f.file} (${f.rows.length})`).join(", ")}`);
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("import_batch", { p_files: files, p_apply: apply });
  if (error) {
    console.error(`The database refused the batch: ${error.message}`);
    return 1;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const report = join(dir, `import-report-${stamp}.csv`);
  writeFileSync(report, [toCsvLine(["file", "line", "status", "message"]), ...data.rows.map((r) => toCsvLine([r.file, r.line, r.status, r.message ?? ""]))].join("\r\n") + "\r\n");

  for (const f of files) {
    const rows = data.rows.filter((r) => r.file === f.file);
    const count = (s) => rows.filter((r) => r.status === s).length;
    console.log(`  ${f.file}: ${count("created")} new, ${count("exists")} already present, ${count("error")} errors`);
  }
  for (const r of data.rows.filter((r) => r.status === "error").slice(0, 20)) console.log(`  ${r.file} line ${r.line}: ${r.message}`);
  console.log(
    data.errors
      ? `${data.errors} rows have errors. Nothing was changed. Fix them and run again. Report: ${report}`
      : data.applied
        ? `Applied. Report: ${report}`
        : `Dry run passed; nothing was changed. Run again with --apply. Report: ${report}`,
  );
  return data.errors ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
