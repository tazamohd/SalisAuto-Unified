#!/usr/bin/env node
/**
 * Visits every route in the app and reports screens that fail to render.
 *
 * Checks per screen:
 *   - console / page errors
 *   - unresolved `{{ hole }}` text, which is how a mis-compiled expression
 *     would surface
 *   - a plausible node count, to catch a screen that "loads" but paints nothing
 *
 * Usage: node tools/sweep-screens.mjs [--base URL] [--viewport desktop|mobile]
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const BASE = arg("--base", "http://localhost:5173");
const MOBILE = arg("--viewport", "desktop") === "mobile";

const screens = JSON.parse(
  readFileSync(resolve(root, "packages/shared/src/data/screens.ts"), "utf8")
    .replace(/^[\s\S]*?export const SCREENS: ScreenDef\[\] = /, "")
    .replace(/;[\s\S]*$/, "")
);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
});
const page = await ctx.newPage();

// Blocked webfonts in a networkless sandbox are noise, not a defect.
const IGNORE = [/ERR_CONNECTION_RESET/, /fonts\.(googleapis|gstatic)\.com/, /favicon/];
const keep = (t) => !IGNORE.some((re) => re.test(t));
let errors = [];
page.on("console", (m) => {
  if (m.type() === "error" && keep(m.text())) errors.push(m.text());
});
page.on("pageerror", (e) => {
  if (keep(String(e))) errors.push(String(e));
});

// Sign in once as owner — the role that can reach every screen.
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.locator("#email").fill("owner@salisauto.sa");
await page.locator("#pw").fill("Demo@1234");
await page.locator('button[type="submit"]').click();
await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });

const bad = [];
const blank = [];
let ok = 0;

for (const s of screens) {
  errors = [];
  try {
    await page.goto(`${BASE}${s.route}`, { waitUntil: "networkidle", timeout: 25000 });
    await page.waitForTimeout(120);
  } catch (e) {
    bad.push({ route: s.route, key: s.key, why: `navigation: ${String(e).slice(0, 80)}` });
    continue;
  }

  const { nodes, holes } = await page.evaluate(() => ({
    nodes: document.querySelectorAll("*").length,
    holes: (document.body.innerText.match(/\{\{[^}]*\}\}/g) ?? []).length,
  }));

  if (errors.length) bad.push({ route: s.route, key: s.key, why: errors[0].slice(0, 120) });
  else if (holes) bad.push({ route: s.route, key: s.key, why: `${holes} unresolved template holes` });
  // Auth steps, splash and error states are *correctly* sparse — a centred card
  // is ~25-40 nodes. Only flag a screen that painted essentially nothing.
  else if (nodes < 15) blank.push({ route: s.route, key: s.key, why: `only ${nodes} nodes` });
  else ok++;
}

await browser.close();

console.log(`\n${MOBILE ? "MOBILE" : "DESKTOP"} sweep — ${screens.length} routes`);
console.log(`  clean        : ${ok}`);
console.log(`  suspiciously bare: ${blank.length}`);
console.log(`  failing      : ${bad.length}`);
for (const b of [...bad, ...blank]) console.log(`    ${b.route.padEnd(34)} ${b.key.padEnd(26)} ${b.why}`);

process.exitCode = bad.length ? 1 : 0;
