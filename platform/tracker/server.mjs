#!/usr/bin/env node
/**
 * SALIS Platform — Agent Tracker (v2)
 *
 * Single-file Node HTTP server. No dependencies. Reads the project filesystem
 * + platform/tracker/meta.json on every request and serves a live dashboard:
 *   - Program progress ring + sprint timeline
 *   - 17-agent roster with specialty, skills, model, level, dept
 *   - Per-agent assigned plans: section, level, estimate, task checklist
 *   - Migration chain, ADRs, activity feed, file tree, program-plan TOC
 *
 * Run:  node platform/tracker/server.mjs   (or: preview_start tracker)
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..", "..");
const PORT = Number(process.env.TRACKER_PORT ?? 5050);
const RECENT_WINDOW_MS = 10 * 60 * 1000;

const AGENT_COLORS = {
  "superapp-orchestrator": "#a78bfa",
  "system-architect": "#60a5fa",
  "system-analyst": "#22d3ee",
  "business-analyst": "#34d399",
  "delivery-planner": "#fbbf24",
  "docs-specialist": "#94a3b8",
  "product-manager": "#f472b6",
  "backend-platform-lead": "#4ade80",
  "database-lead": "#818cf8",
  "mobile-lead": "#fb923c",
  "frontend-web-lead": "#fde047",
  "dispatch-realtime-lead": "#06b6d4",
  "data-ai-lead": "#c084fc",
  "devops-sre-lead": "#10b981",
  "security-lead": "#f87171",
  "qa-lead": "#a3e635",
  "marketing-growth-lead": "#ec4899",
};

const LEVEL_DAYS = { S: 2, M: 5, L: 10, XL: 20 };

// ── fs helpers ────────────────────────────────────────────────────────────
const safeStat = (p) => { try { return fs.statSync(p); } catch { return null; } };
const safeReadDir = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };
const safeReadFile = (p) => { try { return fs.readFileSync(p, "utf-8"); } catch { return null; } };
const isRecent = (s) => !!s && Date.now() - s.mtimeMs < RECENT_WINDOW_MS;

function loadMeta() {
  const raw = safeReadFile(path.join(__dirname, "meta.json"));
  if (!raw) return { program: { sprints: [] }, agents: {}, plans: {} };
  try { return JSON.parse(raw); } catch { return { program: { sprints: [] }, agents: {}, plans: {} }; }
}

// ── state builders ──────────────────────────────────────────────────────────
function planStatus(planId, plan) {
  const tasks = (plan.tasks ?? []).map((t) => {
    const abs = t.deliverable ? path.join(ROOT, t.deliverable) : null;
    const stat = abs ? safeStat(abs) : null;
    return {
      label: t.label,
      deliverable: t.deliverable ?? null,
      done: !!stat,
      size: stat?.size ?? 0,
      mtime: stat?.mtimeMs ?? 0,
      recent: isRecent(stat),
    };
  });
  const done = tasks.filter((t) => t.done).length;
  const total = tasks.length || 1;
  let status = "pending";
  if (done === total && tasks.length) status = "complete";
  else if (done > 0) status = "in-progress";
  const lastMtime = Math.max(0, ...tasks.map((t) => t.mtime));
  return {
    planId, agent: plan.agent, title: plan.title, section: plan.section,
    sprint: plan.sprint, level: plan.level,
    estimateDays: plan.estimateDays ?? LEVEL_DAYS[plan.level] ?? 5,
    tasks, done, total: tasks.length, status, lastMtime,
    recent: tasks.some((t) => t.recent),
  };
}

function buildAgents(meta, plans) {
  const dir = path.join(ROOT, ".claude", "agents");
  const onDisk = new Set(
    safeReadDir(dir).filter((e) => e.isFile() && e.name.endsWith(".md") && e.name !== "README.md")
      .map((e) => e.name.replace(/\.md$/, "")),
  );
  return Object.entries(meta.agents ?? {}).map(([slug, a]) => {
    const myPlans = plans.filter((p) => p.agent === slug);
    const taskTotal = myPlans.reduce((n, p) => n + p.total, 0);
    const taskDone = myPlans.reduce((n, p) => n + p.done, 0);
    const days = myPlans.reduce((n, p) => n + p.estimateDays, 0);
    return {
      slug, ...a,
      color: AGENT_COLORS[slug] ?? "#888",
      installed: onDisk.has(slug),
      plans: myPlans,
      taskTotal, taskDone,
      estimateDays: days,
      pct: taskTotal ? Math.round((taskDone / taskTotal) * 100) : 0,
    };
  }).sort((x, y) => {
    const order = { Orchestrator: 0, Architecture: 1, Analysis: 2, Planning: 3, Product: 4, "Build Lead": 5, Gate: 6, Growth: 7, Support: 8 };
    return (order[x.level] ?? 9) - (order[y.level] ?? 9) || x.slug.localeCompare(y.slug);
  });
}

function buildSprints(meta, plans) {
  return (meta.program?.sprints ?? []).map((s) => {
    const sp = plans.filter((p) => p.sprint === s.id);
    const done = sp.reduce((n, p) => n + p.done, 0);
    const total = sp.reduce((n, p) => n + p.total, 0);
    return { ...s, planCount: sp.length, done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  });
}

function listMigrations() {
  const dir = path.join(ROOT, "platform", "migrations");
  return safeReadDir(dir).filter((e) => e.isFile() && e.name.endsWith(".sql")).map((e) => {
    const abs = path.join(dir, e.name);
    const stat = safeStat(abs);
    const content = safeReadFile(abs) ?? "";
    const m = content.match(/^--\s*.+\n--\s*\n--\s*([^\n]+)/);
    return {
      name: e.name,
      summary: m ? m[1].trim().slice(0, 150) : e.name.replace(/^\d+_/, "").replace(/\.sql$/, "").replace(/_/g, " "),
      size: stat?.size ?? 0, mtime: stat?.mtimeMs ?? 0, recent: isRecent(stat),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function listAdrs() {
  const content = safeReadFile(path.join(ROOT, "platform", "docs", "ADRs.md"));
  if (!content) return [];
  const out = [];
  const re = /## (ADR-\d+) — (.+?)\n\s*\*\*Status:\*\* (.+?)\n/g;
  let m;
  while ((m = re.exec(content)) !== null) out.push({ id: m[1], title: m[2].trim(), status: m[3].trim() });
  return out;
}

function buildActivity() {
  const out = [];
  function walk(rel, depth) {
    if (depth > 4) return;
    for (const e of safeReadDir(path.join(ROOT, rel))) {
      if (e.name.startsWith(".") || e.name === "node_modules") continue;
      const childRel = path.join(rel, e.name).replace(/\\/g, "/");
      const stat = safeStat(path.join(ROOT, childRel));
      if (e.isDirectory()) walk(childRel, depth + 1);
      else if (e.isFile()) out.push({ path: childRel, name: e.name, size: stat?.size ?? 0, mtime: stat?.mtimeMs ?? 0, recent: isRecent(stat) });
    }
  }
  walk("platform", 0);
  return out.sort((a, b) => b.mtime - a.mtime).slice(0, 30);
}

function walkTree(rel = "platform", depth = 0) {
  if (depth > 4) return [];
  const out = [];
  for (const e of safeReadDir(path.join(ROOT, rel))) {
    if (e.name.startsWith(".") || e.name === "node_modules") continue;
    const childRel = path.join(rel, e.name).replace(/\\/g, "/");
    const stat = safeStat(path.join(ROOT, childRel));
    if (e.isDirectory()) out.push({ kind: "dir", name: e.name, children: walkTree(childRel, depth + 1) });
    else if (e.isFile()) out.push({ kind: "file", name: e.name, size: stat?.size ?? 0, mtime: stat?.mtimeMs ?? 0, recent: isRecent(stat) });
  }
  return out;
}

function buildState() {
  const meta = loadMeta();
  const plans = Object.entries(meta.plans ?? {}).map(([id, p]) => planStatus(id, p));
  const agents = buildAgents(meta, plans);
  const sprints = buildSprints(meta, plans);
  const taskDone = plans.reduce((n, p) => n + p.done, 0);
  const taskTotal = plans.reduce((n, p) => n + p.total, 0);
  return {
    now: Date.now(),
    program: meta.program ?? {},
    agents, plans, sprints,
    migrations: listMigrations(),
    adrs: listAdrs(),
    activity: buildActivity(),
    tree: walkTree(),
    stats: {
      agents: agents.length,
      plansDone: plans.filter((p) => p.status === "complete").length,
      plansTotal: plans.length,
      plansActive: plans.filter((p) => p.status === "in-progress").length,
      taskDone, taskTotal,
      pct: taskTotal ? Math.round((taskDone / taskTotal) * 100) : 0,
      migrations: listMigrations().length,
      adrs: listAdrs().length,
      estimateDays: plans.reduce((n, p) => n + p.estimateDays, 0),
    },
  };
}

// ── HTML ──────────────────────────────────────────────────────────────────
const HTML = String.raw`<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><title>SALIS Platform — Agent Tracker</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{
  --bg:#070709; --surface:#101015; --surface-2:#17171e; --surface-3:#1f1f28;
  --border:#26262f; --border-2:#33333f; --text:#ecedf2; --dim:#8b8b99; --faint:#5a5a68;
  --green:#4ade80; --blue:#60a5fa; --violet:#a78bfa; --amber:#fbbf24; --red:#f87171; --cyan:#22d3ee; --pink:#ec4899;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{background:radial-gradient(1200px 600px at 80% -10%,rgba(96,165,250,.08),transparent),radial-gradient(1000px 500px at 0% 0%,rgba(167,139,250,.06),transparent),var(--bg);color:var(--text);font:14px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh}
::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-thumb{background:var(--border-2);border-radius:6px}::-webkit-scrollbar-track{background:transparent}

/* header */
.hero{position:relative;overflow:hidden;border-bottom:1px solid var(--border);background:linear-gradient(180deg,rgba(20,20,28,.9),rgba(7,7,9,.4))}
.hero-inner{display:flex;align-items:center;gap:22px;padding:22px 30px;max-width:1500px;margin:0 auto}
.hero h1{font-size:18px;font-weight:700;letter-spacing:-.02em;display:flex;align-items:center;gap:10px}
.hero .sub{color:var(--dim);font-size:12.5px;margin-top:3px}
.spark{width:9px;height:9px;border-radius:50%;background:var(--green);box-shadow:0 0 12px var(--green);animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.82)}}
.hero-stats{margin-left:auto;display:flex;gap:10px;align-items:center}
.stat-tile{background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:10px 16px;min-width:78px;text-align:center;transition:.2s}
.stat-tile:hover{border-color:var(--border-2);transform:translateY(-2px)}
.stat-tile .v{font-size:21px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat-tile .l{font-size:10px;color:var(--dim);text-transform:uppercase;letter-spacing:.06em;margin-top:2px}
.ring-wrap{position:relative;width:78px;height:78px;flex-shrink:0}
.ring-wrap .pct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.ring-wrap .pct b{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums}
.ring-wrap .pct span{font-size:9px;color:var(--dim);text-transform:uppercase;letter-spacing:.05em}

/* sprint timeline */
.timeline{display:flex;gap:0;padding:14px 30px;max-width:1500px;margin:0 auto;overflow-x:auto;align-items:stretch}
.sprint{flex:1;min-width:150px;position:relative;padding:0 4px}
.sprint-card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 14px;height:100%;transition:.2s;position:relative;overflow:hidden}
.sprint-card:hover{border-color:var(--border-2)}
.sprint.active .sprint-card{border-color:rgba(74,222,128,.5);box-shadow:0 0 0 1px rgba(74,222,128,.25),0 8px 24px -12px rgba(74,222,128,.4)}
.sprint.complete .sprint-card{opacity:.78}
.sprint .id{font-family:ui-monospace,monospace;font-weight:700;font-size:13px}
.sprint .lbl{font-size:11px;color:var(--dim);margin:2px 0 9px;min-height:28px}
.sprint .meta-row{display:flex;justify-content:space-between;font-size:10px;color:var(--faint);margin-bottom:6px;font-family:ui-monospace,monospace}
.sprint .conn{position:absolute;top:50%;right:-2px;width:8px;height:2px;background:var(--border-2);z-index:1}
.badge-state{position:absolute;top:10px;right:10px;font-size:9px;padding:2px 7px;border-radius:20px;text-transform:uppercase;letter-spacing:.05em;font-weight:600}
.badge-state.active{background:rgba(74,222,128,.16);color:var(--green)}
.badge-state.complete{background:rgba(96,165,250,.16);color:var(--blue)}
.badge-state.upcoming{background:rgba(139,139,153,.14);color:var(--dim)}

/* tabs */
.tabs{display:flex;gap:2px;padding:6px 30px 0;max-width:1500px;margin:0 auto;border-bottom:1px solid var(--border);overflow-x:auto;position:sticky;top:0;background:rgba(7,7,9,.82);backdrop-filter:blur(12px);z-index:20}
.tab{padding:11px 16px;cursor:pointer;color:var(--dim);border-bottom:2px solid transparent;font-weight:500;font-size:13px;white-space:nowrap;transition:.15s}
.tab:hover{color:var(--text)}
.tab.active{color:var(--text);border-bottom-color:var(--green)}
.tab .c{margin-left:7px;background:var(--surface-2);padding:1px 7px;border-radius:9px;font-size:11px;color:var(--dim);font-variant-numeric:tabular-nums}
main{padding:22px 30px 60px;max-width:1500px;margin:0 auto}

/* progress ring (svg) */
.ring{transform:rotate(-90deg)}
.ring .bg{fill:none;stroke:var(--surface-3);stroke-width:7}
.ring .fg{fill:none;stroke-width:7;stroke-linecap:round;transition:stroke-dashoffset .7s cubic-bezier(.16,1,.3,1)}

/* agent cards */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:16px}
.acard{background:linear-gradient(180deg,var(--surface),rgba(16,16,21,.6));border:1px solid var(--border);border-radius:16px;padding:18px;transition:.22s;position:relative;overflow:hidden}
.acard::before{content:"";position:absolute;top:0;left:0;right:0;height:3px;background:var(--ac);opacity:.85}
.acard:hover{border-color:var(--border-2);transform:translateY(-3px);box-shadow:0 18px 40px -22px var(--ac)}
.ah{display:flex;gap:13px;align-items:flex-start}
.avatar{width:46px;height:46px;border-radius:13px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;color:#0a0a0a;font-family:ui-monospace,monospace;position:relative}
.avatar .miniring{position:absolute;inset:-4px}
.ah .who{flex:1;min-width:0}
.ah .slug{font-family:ui-monospace,monospace;font-weight:600;font-size:13px;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ah .spec{font-size:11.5px;color:var(--dim);margin-top:2px}
.chip{font-size:9.5px;padding:2px 7px;border-radius:6px;background:var(--surface-3);color:var(--dim);text-transform:uppercase;letter-spacing:.04em;font-weight:600;font-family:ui-monospace,monospace}
.chip.model{background:rgba(167,139,250,.16);color:var(--violet)}
.chip.level{background:rgba(96,165,250,.14);color:var(--blue)}
.chip.gate{background:rgba(248,113,113,.16);color:var(--red)}
.chip.off{background:rgba(248,113,113,.12);color:var(--red)}
.blurb{font-size:12px;color:var(--dim);margin:12px 0 12px;line-height:1.55}
.skills{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px}
.skill{font-size:10px;padding:3px 9px;border-radius:20px;background:var(--surface-2);border:1px solid var(--border);color:var(--text);font-family:ui-monospace,monospace}
.skill::before{content:"◆ ";color:var(--ac);font-size:8px}
.metarow{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.mpill{display:flex;align-items:center;gap:5px;font-size:11px;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:5px 10px;color:var(--dim)}
.mpill b{color:var(--text);font-variant-numeric:tabular-nums}

/* plan block inside agent card */
.plan{background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px 13px;margin-top:10px}
.plan-h{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.plan-h .pid{font-family:ui-monospace,monospace;font-size:11px;color:var(--dim)}
.plan-h .ptitle{font-size:12.5px;font-weight:600;flex:1;min-width:0}
.spill{font-size:9px;padding:2px 8px;border-radius:20px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.spill.complete{background:rgba(74,222,128,.18);color:var(--green)}
.spill.in-progress{background:rgba(96,165,250,.18);color:var(--blue)}
.spill.pending{background:rgba(139,139,153,.16);color:var(--dim)}
.plan-meta{display:flex;gap:10px;font-size:10px;color:var(--faint);margin-bottom:9px;font-family:ui-monospace,monospace;flex-wrap:wrap}
.plan-meta .lv{color:var(--amber);font-weight:700}
.bar{height:5px;background:var(--surface-3);border-radius:3px;overflow:hidden;margin-bottom:10px}
.bar-fg{height:100%;border-radius:3px;background:linear-gradient(90deg,var(--ac),color-mix(in srgb,var(--ac) 55%,#fff));transition:width .7s cubic-bezier(.16,1,.3,1);position:relative}
.bar-fg::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);animation:shimmer 2.2s infinite}
@keyframes shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(220%)}}
.tasks{list-style:none}
.tasks li{display:flex;align-items:center;gap:9px;padding:4px 0;font-size:11.5px;border-bottom:1px dashed rgba(255,255,255,.04)}
.tasks li:last-child{border-bottom:none}
.tasks .box{width:15px;height:15px;border-radius:5px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:10px;border:1.5px solid var(--border-2)}
.tasks .box.done{background:var(--ac);border-color:var(--ac);color:#0a0a0a;font-weight:900}
.tasks .lab{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tasks li.done .lab{color:var(--dim)}
.tasks .when{font-size:9.5px;color:var(--faint);font-family:ui-monospace,monospace;flex-shrink:0}
.tasks .when.hot{color:var(--amber)}

/* generic tables / lists */
table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden}
th,td{text-align:left;padding:11px 16px;border-bottom:1px solid var(--border);font-size:12.5px}
tr:last-child td{border-bottom:none}
th{color:var(--dim);font-weight:500;font-size:11px;text-transform:uppercase;letter-spacing:.05em;background:var(--surface-2)}
tr:hover td{background:rgba(255,255,255,.015)}
code.mono{font-family:ui-monospace,monospace;font-size:12px;color:var(--blue)}
.adr{display:flex;align-items:center;gap:14px;padding:14px 18px;border-bottom:1px solid var(--border);background:var(--surface)}
.adr:first-child{border-radius:14px 14px 0 0}.adr:last-child{border:1px solid var(--border);border-radius:0 0 14px 14px}
.adr .id{font-family:ui-monospace,monospace;font-weight:700;color:var(--blue);width:92px;flex-shrink:0}
.adr .t{flex:1;font-size:13px}
.feed{display:flex;flex-direction:column;gap:2px}
.frow{display:flex;align-items:center;gap:12px;padding:9px 14px;border-radius:9px;font-family:ui-monospace,monospace;font-size:12px;transition:.15s}
.frow:hover{background:var(--surface)}
.frow .dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;background:var(--faint)}
.frow.recent .dot{background:var(--green);box-shadow:0 0 8px var(--green)}
.frow .p{flex:1;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.frow .p .dir{color:var(--faint)}
.frow .sz{color:var(--faint);font-size:11px}
.frow .tm{color:var(--dim);font-size:11px;width:64px;text-align:right}
.frow.recent .tm{color:var(--green)}
.tree{font-family:ui-monospace,monospace;font-size:12px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px}
.tree ul{list-style:none;padding-left:20px}.tree>ul{padding-left:0}
.ti{padding:2.5px 0}.ti.dir>.nm{color:var(--blue)}.ti.recent>.nm{color:var(--green);font-weight:600}
.ti .sz,.ti .tm{color:var(--faint);font-size:10.5px;margin-left:10px}
.toc{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px;columns:2;column-gap:30px}
.toc .h2{font-weight:600;margin:12px 0 3px;color:var(--text);break-inside:avoid}
.toc .h3{margin-left:14px;color:var(--dim);font-size:12.5px;padding:2px 0;break-inside:avoid}
.empty{color:var(--dim);padding:50px;text-align:center;font-style:italic}
.section-title{font-size:12px;text-transform:uppercase;letter-spacing:.07em;color:var(--dim);margin:6px 0 14px;font-weight:600}
@media(max-width:760px){.grid{grid-template-columns:1fr}.hero-stats{display:none}.toc{columns:1}main{padding:16px}.hero-inner,.timeline,.tabs{padding-left:16px;padding-right:16px}}
</style></head><body>

<div class="hero"><div class="hero-inner">
  <div class="ring-wrap"><svg width="78" height="78" class="ring"><circle class="bg" cx="39" cy="39" r="33"/><circle class="fg" id="hero-ring" cx="39" cy="39" r="33" stroke="var(--green)"/></svg>
    <div class="pct"><b id="hero-pct">0%</b><span>tasks</span></div></div>
  <div>
    <h1><span class="spark"></span> SALIS Platform — Agent Tracker</h1>
    <div class="sub" id="hero-sub">connecting…</div>
  </div>
  <div class="hero-stats" id="hero-stats"></div>
</div></div>

<div class="timeline" id="timeline"></div>

<div class="tabs" id="tabs">
  <div class="tab active" data-tab="agents">Agents <span class="c" id="c-agents">—</span></div>
  <div class="tab" data-tab="plans">Plans <span class="c" id="c-plans">—</span></div>
  <div class="tab" data-tab="activity">Activity <span class="c" id="c-activity">—</span></div>
  <div class="tab" data-tab="migrations">Migrations <span class="c" id="c-migrations">—</span></div>
  <div class="tab" data-tab="adrs">ADRs <span class="c" id="c-adrs">—</span></div>
  <div class="tab" data-tab="tree">Files <span class="c" id="c-tree">—</span></div>
  <div class="tab" data-tab="program">Program plan</div>
</div>
<main id="content"></main>

<script>
const POLL_MS=3000; let state=null, activeTab="agents";
const AC=${JSON.stringify(AGENT_COLORS)};
const tabs=document.getElementById("tabs"), content=document.getElementById("content");
tabs.addEventListener("click",e=>{const t=e.target.closest(".tab");if(!t)return;
  tabs.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));t.classList.add("active");activeTab=t.dataset.tab;render();});

function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtT(ms){if(!ms)return"";const d=Date.now()-ms;if(d<6e4)return Math.floor(d/1e3)+"s";if(d<36e5)return Math.floor(d/6e4)+"m";if(d<864e5)return Math.floor(d/36e5)+"h";return Math.floor(d/864e5)+"d"}
function fmtSz(n){if(n<1024)return n+"B";if(n<1048576)return(n/1024).toFixed(1)+"K";return(n/1048576).toFixed(1)+"M"}
function ringDash(r,pct){const c=2*Math.PI*r;return{dasharray:c,dashoffset:c*(1-pct/100)}}
function initials(slug){const p=slug.split("-");return(p[0][0]+(p[1]?p[1][0]:p[0][1]||"")).toUpperCase()}

function miniRing(pct,color){const r=27,c=2*Math.PI*r,off=c*(1-pct/100);
  return '<svg class="miniring" width="54" height="54" viewBox="0 0 54 54" style="transform:rotate(-90deg)"><circle cx="27" cy="27" r="'+r+'" fill="none" stroke="var(--surface-3)" stroke-width="3"/><circle cx="27" cy="27" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+off+'" style="transition:stroke-dashoffset .7s"/></svg>'}

function renderAgents(){
  return '<div class="grid">'+state.agents.map(a=>{
    const gate=a.level==="Gate";
    return '<div class="acard" style="--ac:'+a.color+'">'+
      '<div class="ah">'+
        '<div class="avatar" style="background:'+a.color+'">'+miniRing(a.pct,a.color)+initials(a.slug)+'</div>'+
        '<div class="who">'+
          '<div class="slug">'+esc(a.slug)+
            '<span class="chip model">'+esc(a.model)+'</span>'+
            '<span class="chip '+(gate?"gate":"level")+'">'+esc(a.level)+'</span>'+
            (a.installed?"":'<span class="chip off">not installed</span>')+
          '</div>'+
          '<div class="spec">'+esc(a.specialty)+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="blurb">'+esc(a.blurb)+'</div>'+
      (a.skills.length?'<div class="skills">'+a.skills.map(s=>'<span class="skill">'+esc(s)+'</span>').join("")+'</div>':'')+
      '<div class="metarow">'+
        '<span class="mpill">📋 <b>'+a.plans.length+'</b> plan'+(a.plans.length===1?"":"s")+'</span>'+
        '<span class="mpill">✓ <b>'+a.taskDone+'/'+a.taskTotal+'</b> tasks</span>'+
        '<span class="mpill">⏱ <b>~'+a.estimateDays+'</b>d</span>'+
        '<span class="mpill">📊 <b>'+a.pct+'%</b></span>'+
      '</div>'+
      a.plans.map(p=>renderPlanBlock(p,a.color)).join("")+
    '</div>';
  }).join("")+'</div>';
}

function renderPlanBlock(p,color){
  const pct=p.total?Math.round(p.done/p.total*100):0;
  return '<div class="plan" style="--ac:'+color+'">'+
    '<div class="plan-h"><span class="pid">'+esc(p.planId)+'</span><span class="ptitle">'+esc(p.title)+'</span><span class="spill '+p.status+'">'+p.status+'</span></div>'+
    '<div class="plan-meta"><span>'+esc(p.section)+'</span><span class="lv">'+esc(p.level)+'</span><span>~'+p.estimateDays+'d</span><span>'+p.done+'/'+p.total+'</span></div>'+
    '<div class="bar"><div class="bar-fg" style="width:'+pct+'%"></div></div>'+
    '<ul class="tasks">'+p.tasks.map(t=>'<li class="'+(t.done?"done":"")+'">'+
      '<span class="box '+(t.done?"done":"")+'">'+(t.done?"✓":"")+'</span>'+
      '<span class="lab" title="'+esc(t.deliverable||t.label)+'">'+esc(t.label)+'</span>'+
      (t.done&&t.mtime?'<span class="when '+(t.recent?"hot":"")+'">'+(t.recent?"● ":"")+fmtT(t.mtime)+'</span>':'')+
    '</li>').join("")+'</ul>'+
  '</div>';
}

function renderPlans(){
  const order={complete:0,"in-progress":1,pending:2};
  const byS={};
  for(const p of state.plans){(byS[p.sprint]=byS[p.sprint]||[]).push(p)}
  const sprints=state.sprints.map(s=>s.id).filter(id=>byS[id]);
  return sprints.map(sid=>{
    const list=byS[sid].sort((a,b)=>order[a.status]-order[b.status]||a.planId.localeCompare(b.planId));
    const sp=state.sprints.find(s=>s.id===sid);
    return '<div class="section-title">'+esc(sid)+' — '+esc(sp?sp.label:"")+' · '+sp.done+'/'+sp.total+' tasks</div>'+
      '<div class="grid" style="margin-bottom:24px">'+list.map(p=>{
        const a=state.agents.find(x=>x.slug===p.agent)||{color:"#888"};
        return '<div class="acard" style="--ac:'+a.color+';padding:14px">'+renderPlanBlock(p,a.color).replace('class="plan"','class="plan" style="margin-top:0;background:transparent;border:none;padding:0"')+
          '<div style="font-size:10px;color:var(--faint);font-family:ui-monospace,monospace;margin-top:8px">@ '+esc(p.agent)+'</div></div>';
      }).join("")+'</div>';
  }).join("");
}

function renderActivity(){
  if(!state.activity.length)return '<div class="empty">No files yet.</div>';
  return '<div class="feed">'+state.activity.map(f=>{
    const dir=f.path.split("/").slice(0,-1).join("/");
    return '<div class="frow '+(f.recent?"recent":"")+'"><span class="dot"></span>'+
      '<span class="p"><span class="dir">'+esc(dir)+'/</span>'+esc(f.name)+'</span>'+
      '<span class="sz">'+fmtSz(f.size)+'</span><span class="tm">'+fmtT(f.mtime)+' ago</span></div>';
  }).join("")+'</div>';
}

function renderMigrations(){
  if(!state.migrations.length)return '<div class="empty">No migrations.</div>';
  return '<table><thead><tr><th>#</th><th>Tag</th><th>Summary</th><th>Size</th><th>Modified</th></tr></thead><tbody>'+
    state.migrations.map((m,i)=>'<tr><td><code class="mono">'+String(i).padStart(4,"0")+'</code></td>'+
      '<td><code class="mono">'+esc(m.name.replace(/\.sql$/,""))+'</code></td><td>'+esc(m.summary)+'</td>'+
      '<td>'+fmtSz(m.size)+'</td><td style="'+(m.recent?"color:var(--green)":"color:var(--dim)")+'">'+fmtT(m.mtime)+' ago</td></tr>').join("")+'</tbody></table>';
}

function renderAdrs(){
  if(!state.adrs.length)return '<div class="empty">No ADRs.</div>';
  return state.adrs.map(a=>'<div class="adr"><span class="id">'+esc(a.id)+'</span><span class="t">'+esc(a.title)+'</span>'+
    '<span class="spill '+(a.status.toLowerCase().includes("accept")?"complete":"pending")+'">'+esc(a.status)+'</span></div>').join("");
}

function renderTree(){
  function walk(items){return '<ul>'+items.map(n=>n.kind==="dir"
    ?'<li class="ti dir"><span class="nm">▾ '+esc(n.name)+'/</span>'+(n.children.length?walk(n.children):'')+'</li>'
    :'<li class="ti '+(n.recent?"recent":"")+'"><span class="nm">'+esc(n.name)+'</span><span class="sz">'+fmtSz(n.size)+'</span><span class="tm">'+fmtT(n.mtime)+' ago</span></li>').join("")+'</ul>'}
  return '<div class="tree">'+walk(state.tree)+'</div>';
}

function renderProgram(){
  // reuse migrations TOC from program plan via /api not available; show sprint summary
  return '<div class="toc">'+state.sprints.map(s=>'<div class="h2">'+esc(s.id)+' — '+esc(s.label)+'</div>'+
    '<div class="h3">'+s.done+'/'+s.total+' tasks · '+s.planCount+' plans · '+s.pct+'%</div>').join("")+'</div>';
}

function renderTimeline(){
  const tl=document.getElementById("timeline");
  tl.innerHTML=state.sprints.map((s,i)=>'<div class="sprint '+s.status+'">'+
    '<div class="sprint-card"><span class="badge-state '+s.status+'">'+s.status+'</span>'+
      '<div class="id">'+esc(s.id)+'</div><div class="lbl">'+esc(s.label)+'</div>'+
      '<div class="meta-row"><span>'+s.done+'/'+s.total+' tasks</span><span>'+s.pct+'%</span></div>'+
      '<div class="bar"><div class="bar-fg" style="--ac:var(--green);width:'+s.pct+'%"></div></div>'+
    '</div>'+(i<state.sprints.length-1?'<div class="conn"></div>':'')+'</div>').join("");
}

function renderStats(){
  const st=state.stats;
  document.getElementById("hero-stats").innerHTML=[
    ["Agents",st.agents],["Plans","<span style=color:var(--green)>"+st.plansDone+"</span>/"+st.plansTotal],
    ["Active",st.plansActive],["Tasks",st.taskDone+"/"+st.taskTotal],
    ["Migr.",st.migrations],["ADRs",st.adrs],["Effort","~"+st.estimateDays+"d"]
  ].map(([l,v])=>'<div class="stat-tile"><div class="v">'+v+'</div><div class="l">'+l+'</div></div>').join("");
  const r=ringDash(33,st.pct),ring=document.getElementById("hero-ring");
  ring.setAttribute("stroke-dasharray",r.dasharray);ring.setAttribute("stroke-dashoffset",r.dashoffset);
  document.getElementById("hero-pct").textContent=st.pct+"%";
}

function counts(){
  document.getElementById("c-agents").textContent=state.agents.length;
  document.getElementById("c-plans").textContent=state.plans.length;
  document.getElementById("c-activity").textContent=state.activity.filter(f=>f.recent).length||state.activity.length;
  document.getElementById("c-migrations").textContent=state.migrations.length;
  document.getElementById("c-adrs").textContent=state.adrs.length;
  function ct(n){let c=0;for(const x of n){x.kind==="file"?c++:c+=ct(x.children)}return c}
  document.getElementById("c-tree").textContent=ct(state.tree);
}

function render(){
  if(!state)return;
  renderStats();renderTimeline();counts();
  const f={agents:renderAgents,plans:renderPlans,activity:renderActivity,migrations:renderMigrations,adrs:renderAdrs,tree:renderTree,program:renderProgram}[activeTab];
  content.innerHTML=f?f():"";
}

async function poll(){
  try{
    const r=await fetch("/api/state",{cache:"no-store"});state=await r.json();
    document.getElementById("hero-sub").textContent=
      (state.program.wedge||"")+" · synced "+new Date(state.now).toLocaleTimeString()+" · "+
      state.stats.plansDone+"/"+state.stats.plansTotal+" plans complete";
    render();
  }catch(e){document.getElementById("hero-sub").textContent="disconnected — retrying…"}
}
poll();setInterval(poll,POLL_MS);
</script></body></html>`;

const server = http.createServer((req, res) => {
  if (req.url === "/api/state") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(buildState()));
    return;
  }
  if (req.url === "/healthz") { res.writeHead(200); res.end("ok"); return; }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(HTML);
});

server.listen(PORT, () => {
  console.log(`[tracker] SALIS Platform — Agent Tracker v2`);
  console.log(`[tracker] http://localhost:${PORT}`);
  console.log(`[tracker] root: ${ROOT}`);
});
