#!/usr/bin/env node
/**
 * Browser smoke test.
 *
 * Confirms the ported screens actually paint and that sign-in reaches the real
 * API — a build that compiles proves neither. Also sweeps a sample of screens
 * for console errors and unresolved template holes, which is the failure mode
 * the transpiler would produce if it mis-compiled an expression.
 *
 * Usage: node tools/smoke-ui.mjs [--base http://localhost:5173] [--shots <dir>]
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const arg = (name, fallback) =>
  argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback;

const BASE = arg("--base", "http://localhost:5173");
const SHOTS = arg("--shots", null);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// The environment pre-installs Chromium at a pinned path; the npm playwright
// version may expect a different build number, so point at it explicitly.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

const errors = [];
/**
 * The design system pulls its webfonts from fonts.googleapis.com. Sandboxes
 * without external network fail that request; the page still renders with the
 * fallback stack, so it is noise rather than a defect.
 */
const IGNORE = [/ERR_CONNECTION_RESET/, /fonts\.(googleapis|gstatic)\.com/];
const keep = (text) => !IGNORE.some((re) => re.test(text));
page.on("console", (m) => {
  if (m.type() === "error" && keep(m.text())) errors.push(m.text());
});
page.on("pageerror", (e) => {
  if (keep(String(e))) errors.push(String(e));
});

async function visit(path) {
  errors.length = 0;
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  // The design animates in over 300ms; wait so screenshots are settled.
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  const holes = (text.match(/\{\{[^}]*\}\}/g) ?? []).length;
  const nodes = await page.evaluate(() => document.querySelectorAll("*").length);
  return { text, holes, nodes, errors: [...errors] };
}

const results = [];
function record(name, r, extra = {}) {
  results.push({ name, nodes: r.nodes, holes: r.holes, errors: r.errors.length, ...extra });
  const status = r.errors.length || r.holes ? "FAIL" : "ok";
  console.log(
    `  ${status.padEnd(4)} ${name.padEnd(28)} nodes=${String(r.nodes).padStart(5)} holes=${r.holes} errors=${r.errors.length}` +
      (extra.note ? `  ${extra.note}` : "")
  );
  for (const e of r.errors.slice(0, 3)) console.log(`         ! ${e.slice(0, 160)}`);
}

console.log("1. Login screen renders");
let r = await visit("/login");
record("/login", r, {
  note: r.text.includes("Sign In") || r.text.includes("تسجيل") ? "found sign-in copy" : "MISSING COPY",
});
if (SHOTS) await page.screenshot({ path: resolve(SHOTS, "login.png"), fullPage: true });

console.log("\n2. Demo role cards fill the form");
const cards = await page.locator('button[aria-pressed]').count();
await page.locator('button[aria-pressed]').first().click();
await page.waitForTimeout(200);
const filled = await page.locator("#email").inputValue();
console.log(`  ${filled ? "ok  " : "FAIL"} ${cards} role cards; first fills email = ${filled || "(empty)"}`);

console.log("\n3. Sign in against the real API");
await page.locator("#email").fill("owner@salisauto.sa");
await page.locator("#pw").fill("Demo@1234");
await page.locator('button[type="submit"]').click();
await page.waitForURL(/\/dashboard/, { timeout: 15000 }).catch(() => {});
const landed = new URL(page.url()).pathname;
console.log(`  ${landed === "/dashboard" ? "ok  " : "FAIL"} landed on ${landed}`);
if (SHOTS) await page.screenshot({ path: resolve(SHOTS, "dashboard.png"), fullPage: true });

console.log("\n4. Authenticated screens render");
for (const path of [
  "/dashboard",
  "/job-cards",
  "/customers",
  "/invoices",
  "/appointments",
  "/inventory",
  "/reports",
  "/settings",
]) {
  const res = await visit(path);
  record(path, res);
  if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `${path.slice(1) || "root"}.png`) });
}

console.log("\n5. Arabic / RTL");
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.setItem("salis-lang", "ar"));
const rtl = await visit("/dashboard");
const dir = await page.evaluate(
  () => document.querySelector("[data-screen-label]")?.getAttribute("dir") ?? document.documentElement.dir
);
const arabic = /[؀-ۿ]/.test(rtl.text);
record("/dashboard (ar)", rtl, { note: `dir=${dir} arabicText=${arabic}` });
if (SHOTS) await page.screenshot({ path: resolve(SHOTS, "dashboard-ar.png"), fullPage: true });

console.log("\n6. RBAC nav filtering — storekeeper sees fewer items than owner");
async function navCountFor(email) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.locator("#email").fill(email);
  await page.locator("#pw").fill("Demo@1234");
  await page.locator('button[type="submit"]').click();
  // Wait for the shell, not a fixed delay: nav renders after the async data
  // import resolves, which is slower than the redirect.
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  await page.waitForFunction(() => document.querySelectorAll('a[href^="/"]').length > 5, null, {
    timeout: 15000,
  });
  return page.evaluate(() => document.querySelectorAll('a[href^="/"]').length);
}
const ownerNav = await navCountFor("owner@salisauto.sa");
const partsNav = await navCountFor("parts@salisauto.sa");
console.log(
  `  ${partsNav < ownerNav ? "ok  " : "FAIL"} owner=${ownerNav} links, storekeeper=${partsNav} links`
);

await browser.close();

const failed = results.filter((r) => r.errors > 0 || r.holes > 0);
console.log(
  `\n${results.length - failed.length}/${results.length} screens clean` +
    (failed.length ? ` — failing: ${failed.map((f) => f.name).join(", ")}` : "")
);
process.exitCode = failed.length ? 1 : 0;
