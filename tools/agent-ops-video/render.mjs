import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");

const DIR = path.dirname(new URL(import.meta.url).pathname);
const scenes = JSON.parse(fs.readFileSync(path.join(DIR, "scenes.json"), "utf8"));
const mock = fs.readFileSync(path.join(DIR, "mock.js"), "utf8");
const only = process.argv[2];
fs.mkdirSync(path.join(DIR, "shots"), { recursive: true });

// CSS viewport × DSF = 2× the output frame, for clean Ken Burns downscaling.
const SHAPES = {
  wide: { viewport: { width: 1440, height: 810 }, dsf: 3840 / 1440 },
  tall: { viewport: { width: 720, height: 1280 }, dsf: 2160 / 720 },
};

// Brand design system applied over the dashboard's own tokens.
const THEME = `
:root{--bg:#0B1F3B;--surface:#12294A;--surface-2:#0F2342;--surface-3:#1A3358;--line:#22406B;--line-2:#1B355A;
--fa:'IBM Plex Sans Arabic','Noto Sans Arabic',sans-serif;}
.top{background:rgba(10,26,48,.92)!important}
html,body{scrollbar-width:none} ::-webkit-scrollbar{display:none}
.toast{display:none!important}
#lt{position:fixed;inset-inline:0;bottom:0;z-index:100;padding:64px var(--ltpad) var(--ltbot);pointer-events:none;direction:ltr;
  background:linear-gradient(to top,rgba(10,26,48,.98) 0%,rgba(10,26,48,.92) 62%,rgba(10,26,48,0) 100%)}
#lt .wm{font-family:'IBM Plex Mono',monospace;font-size:var(--wm);letter-spacing:.16em;color:#7EC1FF;text-transform:uppercase;white-space:nowrap;display:flex;align-items:center;gap:8px;margin-bottom:12px}
#lt .wm i{width:20px;height:20px;border-radius:6px;background:linear-gradient(135deg,#0A5ED7,#0BB3FF);display:grid;place-items:center;color:#fff;font-style:normal;font-family:Inter;font-weight:800;font-size:11px;letter-spacing:0}
#lt .row{display:flex;align-items:center;gap:26px;border-top:1px solid #22406B;padding-top:16px}
#lt .ltbar{width:5px;align-self:stretch;min-height:40px;border-radius:4px;background:linear-gradient(180deg,#0A5ED7,#0BB3FF);flex:none}
#lt .e{flex:1;font-family:'Inter','IBM Plex Sans',sans-serif;color:#F3F7FC;font-weight:600;font-size:var(--en);line-height:1.35;text-align:left}
#lt .div{width:1px;align-self:stretch;background:#22406B;flex:none}
#lt .a{flex:1;font-family:'IBM Plex Sans Arabic',sans-serif;direction:rtl;text-align:right;color:#F3F7FC;font-weight:600;font-size:var(--ar);line-height:1.45}
#lt.tall .row{flex-direction:column;align-items:stretch;gap:6px;text-align:center}
#lt.tall .ltbar,#lt.tall .div{display:none}
#lt.tall .a,#lt.tall .e{text-align:center}
#lt.tall .e{color:#9DAEC7;font-weight:500}
#lt.tall .wm{justify-content:center}
#cmLog.chatlog{max-height:none!important}
#cmInput{font-family:inherit;font-size:13.5px;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px;outline:none;resize:none}
#postText{unicode-bidi:plaintext}
.postcard div{unicode-bidi:plaintext}
`;

function lowerThird(s, shape) {
  const tall = shape === "tall";
  const vars = tall ? "--ltpad:24px;--ltbot:130px;--ar:25px;--en:17px;--wm:10px" : "--ltpad:48px;--ltbot:34px;--ar:26px;--en:21px;--wm:11px";
  return `<div id="lt" class="${tall ? "tall" : ""}" style="${vars}"><div class="wm"><i>S</i>SalisAuto · SAHEL</div><div class="row"><div class="ltbar"></div>${tall ? '<div class="a"></div><div class="e"></div>' : '<div class="e"></div><div class="div"></div><div class="a"></div>'}</div></div>`;
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" }).catch(() => chromium.launch());
for (const shape of Object.keys(SHAPES)) {
  const { viewport, dsf } = SHAPES[shape];
  for (const s of scenes) {
    if (only && s.id !== only) continue;
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, colorScheme: "dark" });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage();
    if (s.kind === "card") {
      await page.goto("file://" + path.join(DIR, "cards.html") + "?card=" + s.card);
    } else {
      await ctx.addInitScript(({ lang }) => {
        try { localStorage.setItem("salis-ops-lang", lang); localStorage.setItem("salis-ops-theme", "dark"); localStorage.setItem("salis-ops-autorun", "0"); } catch (_) {}
      }, { lang: s.lang });
      await ctx.addInitScript(mock);
      await page.goto("file://" + path.join(DIR, "dashboard.html"));
      await page.addStyleTag({ content: THEME });
      await page.waitForTimeout(400);
      await page.click(`.tab[data-tab="${s.tab}"]`);
      await page.waitForTimeout(300);
      if (s.action === "leadchat") {
        await page.evaluate(() => window.__chatLead());
        await page.waitForTimeout(300);
        await page.fill("#cmInput", "Unblock Blake, then brief me on the deck.");
        await page.evaluate(() => { document.activeElement.blur(); document.querySelector("#cmLog").scrollTop = 0; });
      }
      if (s.action === "compose") {
        await page.fill("#postText", "New: SAHEL now delegates across all 54 SalisAuto agents — plan, assign and track from one board.\nجديد: ساهل يفوّض المهام عبر وكلاء SalisAuto الـ54 من لوحة واحدة.");
        await page.check('.postPlat[value="linkedin"]');
        await page.check('.postPlat[value="x"]');
        await page.fill("#postWhen", "2026-09-28T09:00");
        await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 150); });
      }
      await page.evaluate(({ html, ar, en }) => {
        document.body.insertAdjacentHTML("beforeend", html);
        document.querySelector("#lt .a").textContent = ar;
        document.querySelector("#lt .e").textContent = en;
      }, { html: lowerThird(s, shape), ar: s.ar, en: s.en });
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    const out = path.join(DIR, "shots", `${shape}_${s.id}.png`);
    await page.screenshot({ path: out });
    console.log("shot", out);
    await ctx.close();
  }
}
await browser.close();
