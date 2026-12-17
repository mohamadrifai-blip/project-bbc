// Checks every contrast pair in tokens.json and, with --css, that globals.css matches tokens.json.
// Usage: node docs/design/tokens/check-tokens.mjs [--css src/app/globals.css]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const t = JSON.parse(readFileSync(join(here, "tokens.json"), "utf8"));

// OKLCH -> linear sRGB (Björn Ottosson's matrices), clipped to gamut.
function oklchToLinear(str) {
  const [L, C, H] = str.match(/oklch\(([^)]+)\)/)[1].trim().split(/\s+/).map(Number);
  const h = ((H || 0) * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}
const luminance = (str) => { const [r, g, b] = oklchToLinear(str); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const hex = (str) => "#" + oklchToLinear(str).map((v) => { const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(s * 255).toString(16).padStart(2, "0"); }).join("");
const resolve = (name) => t.primitive[t.semantic[name] ?? name] ?? t.semantic[name];
const ratio = (a, b) => { const x = luminance(resolve(a)), y = luminance(resolve(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

let failed = 0;
console.log("pair".padEnd(52), "ratio  need  result");
for (const c of t.checks) {
  const r = ratio(c.fg, c.bg);
  const ok = r >= c.min;
  if (!ok) failed++;
  console.log(`${c.fg} on ${c.bg}`.padEnd(52), r.toFixed(2).padStart(5), String(c.min).padStart(5), ok ? " pass" : " FAIL", `  ${c.why}`);
}

if (process.argv.includes("--css")) {
  const css = readFileSync(process.argv[process.argv.indexOf("--css") + 1], "utf8");
  const root = css.match(/:root\s*{([\s\S]*?)\n}/)[1];
  for (const name of Object.keys(t.semantic)) {
    const m = root.match(new RegExp(`--${name}:\\s*([^;]+);`));
    const want = resolve(name);
    if (!m) { console.log(`missing --${name} in :root`); failed++; continue; }
    if (m[1].replace(/\s+/g, " ").trim() !== want) { console.log(`--${name} is ${m[1].trim()}, spec says ${want}`); failed++; }
  }
}

console.log("\nsRGB preview:", Object.entries(t.semantic).filter(([k]) => /^(primary|foreground|muted-foreground|border|input|ring)$/.test(k)).map(([k]) => `${k} ${hex(resolve(k))}`).join(" · "));
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks pass");
process.exit(failed ? 1 : 0);
