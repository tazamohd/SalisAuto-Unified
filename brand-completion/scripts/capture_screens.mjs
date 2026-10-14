// Capture real SALIS AUTO product screenshots (demo data) for decks, store frames and reels.
//   (cd ../app && npx vite build) && node scripts/capture_screens.mjs
// Serves ../app/dist with `vite preview`, signs in with the built-in demo role picker
// (localStorage salis-role), and writes brand/screenshots/<route>_<lang>_<device>.png.
// These are screenshots of the product UI running on DEMO DATA, not of a customer system.
import { createRequire } from "module";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const HERE = path.dirname(new URL(import.meta.url).pathname);
const APP = path.resolve(HERE, "../../app");
const OUT = path.resolve(HERE, "../brand/screenshots");
fs.mkdirSync(OUT, { recursive: true });
const PORT = 4791;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { cwd: APP, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 4000));
const routes = [
  ["dashboard", "/dashboard", ["desktop", "mobile"]], ["job-cards", "/job-cards", ["desktop", "mobile"]],
  ["workshop-inspection", "/workshop-inspection", ["desktop", "mobile"]], ["workshop-estimate", "/workshop-estimate", ["desktop"]],
  ["invoices", "/invoices", ["desktop", "mobile"]], ["appointments", "/appointments", ["desktop", "mobile"]],
  ["inventory", "/inventory", ["desktop"]], ["customer-app-home", "/customer-app/home", ["mobile"]],
  ["customer-approval", "/customer-approval", ["mobile"]], ["workshop-check-in", "/workshop-check-in", ["desktop", "mobile"]],
];
const devices = { desktop: { width: 1440, height: 900, scale: 1.5 }, mobile: { width: 390, height: 844, scale: 3 } };
const browser = await chromium.launch();
const made = [];
for (const lang of ["en", "ar"]) {
  for (const [name, route, devs] of routes) {
    for (const dev of devs) {
      const d = devices[dev];
      const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.scale });
      await ctx.addInitScript(([l]) => { localStorage.setItem("salis-role", "owner"); localStorage.setItem("salis-lang", l); localStorage.setItem("salis-theme", "light"); }, [lang]);
      const p = await ctx.newPage();
      await p.goto(`http://localhost:${PORT}${route}`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1200);
      const f = path.join(OUT, `${name}_${lang}_${dev}.png`);
      await p.screenshot({ path: f });
      made.push({ file: path.basename(f), route, lang, device: dev, url: p.url() });
      await ctx.close();
    }
  }
}
await browser.close();
server.kill();
fs.writeFileSync(path.join(OUT, "MANIFEST.json"), JSON.stringify({ note: "Real product UI on demo data, captured from app/dist with the demo role picker (owner). Not customer data.", captured: new Date().toISOString().slice(0, 10), shots: made }, null, 1));
console.log("screens", made.length);
