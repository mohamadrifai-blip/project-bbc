// Checks that the stage rules in 03_IMPLEMENTATION_GUIDE.md §5 mention every status value
// the app (lib/status.ts) and, if reachable, the database (CHECK constraints) can produce.
// Usage: node docs/design/tokens/check-stage-coverage.mjs [--db]
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const guide = readFileSync("docs/design/03_IMPLEMENTATION_GUIDE.md", "utf8");
const section = guide.slice(guide.indexOf("## 5."), guide.indexOf("## 6."));
const statusTs = readFileSync("src/lib/status.ts", "utf8");

const keysOf = (name) => {
  const m = statusTs.match(new RegExp(`export const ${name}: StatusMap = {([\\s\\S]*?)\\n};`));
  return m ? [...m[1].matchAll(/^\s+(\w+):/gm)].map((x) => x[1]) : null;
};

// [map in status.ts, prefix used in the guide, db table for CHECK lookup]
const domains = [
  ["PO_STATUS", "po", "purchase_orders"],
  ["PR_STATUS", "pr", "purchase_requests"],
  ["REQUIREMENT_STATUS", "requirement", "requirements"],
  ["QUOTATION_STATUS", null, "quotations"],
  ["REVIEW_STATUS", null, "technical_reviews"],
  ["RECEIVED_STATE", null, null],
  ["PAYMENT_STATE", null, null],
  ["RECEIPT_STATUS", null, null],
  ["SHIPMENT_STATUS", null, null],
  ["EXPIRY_STATE", null, null],
];

let missing = 0;
const mentioned = (prefix, key) =>
  section.includes(prefix ? `\`${prefix}.${key}\`` : `\`${key}\``);

for (const [map, prefix, table] of domains) {
  const keys = new Set(keysOf(map) ?? []);
  if (process.argv.includes("--db") && table) {
    try {
      const out = execFileSync("docker", ["exec", "supabase_db_procurement-hub", "psql", "-U", "postgres", "-d", "postgres", "-Atc",
        `select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.${table}'::regclass and contype='c' and pg_get_constraintdef(oid) like '%status%'`], { encoding: "utf8" });
      for (const v of out.matchAll(/'(\w+)'::text/g)) {
        if (!keys.has(v[1])) console.log(`db ${table}.status '${v[1]}' is not in ${map}`);
        keys.add(v[1]);
      }
    } catch { console.log(`(db not reachable for ${table}; skipped)`); }
  }
  const gaps = [...keys].filter((k) => !mentioned(prefix, k));
  missing += gaps.length;
  console.log(`${map.padEnd(20)} ${keys.size} values  ${gaps.length ? "missing: " + gaps.join(", ") : "all covered"}`);
}
console.log(missing ? `\n${missing} value(s) not covered` : "\nall status values covered");
process.exit(missing ? 1 : 0);
