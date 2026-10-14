#!/usr/bin/env node
// SALIS AUTOPILOT — live fleet dashboard, styled in the SALIS AUTO (Sahel) design
// language: brand palette (blue = success, orange = warning — green is forbidden),
// the brand gradient, Inter / Poppins / Montserrat UI type and Sahel/Tajawal for
// Arabic. A single-file, read-mostly web app with five tabs:
//   • Autopilot  — run mode (normal / high / max), one-click launch, overview
//   • Live Board — pipeline, lanes, subscription budgets, human queue, activity
//   • Roadmap    — sprints as milestones, every task's stage / next / model /
//                  size / tokens, a "can I run this now?" check + ▶ Start
//   • Devices    — HP and Dell side by side, each device's own working process
//                  (running / in-review tasks, lanes, budgets) + live perf on the
//                  machine hosting the dashboard
// Reads the shared ledger (git control branch) + the sprint plan and refreshes
// every 5s. Run it on the machine that can read the store (HP for the git backend).
//
//   node tools/orchestrator/bin/live-board.mjs        # http://localhost:7800
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadConfig, resolveMode, writeMode, readModes } from '../src/config.mjs'
import { makeStore } from '../src/store/index.mjs'
import { makeTask, touch, event, STATUS } from '../src/ledger.mjs'
import { samplePerf, recommend } from '../src/perf.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SPRINTS = path.join(HERE, '..', 'sprints')
const REPORT_FILE = path.join(HERE, '..', 'config', 'report.json')
const REPO = path.join(HERE, '..', '..', '..')         // bin -> orchestrator -> tools -> repo
const START_ALL = path.join(HERE, '..', 'start-all.ps1')
const cfg = loadConfig()
const store = makeStore(cfg)
const PORT = Number(process.env.FLEET_BOARD_PORT || 7800)
const ORDER = ['backlog', 'ready', 'assigned', 'in_progress', 'needs_review', 'in_review', 'changes_requested', 'approved', 'pushed', 'blocked', 'awaiting_exec', 'done']
const DONE = ['pushed', 'approved', 'done']
const INFLIGHT = ['assigned', 'in_progress', 'needs_review', 'in_review', 'approved']
const RUNNING = ['assigned', 'in_progress']
const REVIEWING = ['needs_review', 'in_review', 'approved']

const STAGE = { planned: 'Planned', backlog: 'Backlog', ready: 'Queued', assigned: 'Assigned', in_progress: 'Coding', needs_review: 'In review', in_review: 'In review', changes_requested: 'Rework', approved: 'Approved', pushed: 'Shipped', blocked: 'Blocked', awaiting_exec: 'Queued (manual)', done: 'Done' }
const NEXT = { planned: 'load into backlog', backlog: 'mark ready', ready: 'waiting for a free lane', assigned: 'worker starts it', in_progress: 'worker writing code → review', needs_review: 'Claude review → commit + push', in_review: 'reviewer deciding', changes_requested: 're-worked by a lane', approved: 'push the branch', pushed: 'open/merge the PR', blocked: 'resolve blocker', awaiting_exec: 'run in the app, then submit', done: '—' }
const sizeOf = (t) => (t <= 150000 ? 'S' : t <= 350000 ? 'M' : 'L')
const rank = (n) => /certify/.test(n) ? 1 : /blocker/.test(n) ? 2 : /decision/.test(n) ? 3 : /customer/.test(n) ? 4 : /polish/.test(n) ? 5 : /owner/.test(n) ? 6 : 9

// ---------- sprint plan helpers ----------
function loadSprintDefs() {
  const defs = {}
  try {
    for (const f of fs.readdirSync(SPRINTS).filter((x) => /^sprint-.*\.json$/.test(x))) {
      const j = JSON.parse(fs.readFileSync(path.join(SPRINTS, f), 'utf8'))
      for (const t of (j.tasks || [])) defs[t.id] = { ...t, sprint: j.sprint || f }
    }
  } catch {}
  return defs
}
function pickLane(c, def) {
  const want = def && def.preferredAgent
  let dev = want && c.devices.find((d) => (d.agents || []).includes(want))
  if (dev) return { device: dev.id, agent: want }
  dev = c.devices.find((d) => (d.agents || []).length)
  return dev ? { device: dev.id, agent: dev.agents[0] } : null
}
function loadReport() {
  try { return JSON.parse(fs.readFileSync(REPORT_FILE, 'utf8')) } catch { return {} }
}
// Which section(s) a task belongs to. A task can touch several — it is counted in
// each. UI = the visual layer (i18n / mobile / brand / Arabic / screens); Frontend
// = app logic that is not purely visual; plus Backend, DB, and an Other catch-all.
const AREA_KEYS = ['Frontend', 'UI', 'Backend', 'DB', 'Other']
function areasOf(caps, id, title) {
  const c = new Set((caps || '').split(/[,\s]+/).filter(Boolean))
  const idt = ((id || '') + ' ' + (title || '')).toLowerCase()
  const isUI = c.has('i18n') || /mobile|brand|arabic|respons|theme|a11y|portal|screen|featuremap/.test(idt)
  const out = []
  if (c.has('frontend') && isUI) out.push('UI')
  else if (c.has('frontend')) out.push('Frontend')
  else if (isUI) out.push('UI')
  if (c.has('backend')) out.push('Backend')
  if (c.has('db')) out.push('DB')
  if (!out.length) out.push('Other')
  return out
}

async function readAll() {
  const l = await store.read()
  const tasks = l.tasks || []
  const statusOf = Object.fromEntries(tasks.map((t) => [t.id, t.status]))
  const p = await samplePerf({ device: process.env.FLEET_DEVICE || null })
  // Per-device perf: this host is measured live; others come from their heartbeat
  // (fleet heartbeat --loop writes usage.__perf[device]).
  const hb = (l.usage && l.usage.__perf) || {}
  const perfFor = (id) => (id && p.device === id ? p : (id && hb[id]) || null)
  const mode = resolveMode()
  const modes = readModes()
  const profile = modes[mode] || null

  // ---- live state ----
  const counts = {}
  for (const t of tasks) counts[t.status] = (counts[t.status] || 0) + 1
  const lanes = cfg.devices.map((d) => ({
    id: d.id, cap: d.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice, agents: d.agents || [],
    running: tasks.filter((t) => t.device === d.id && RUNNING.includes(t.status)).map((t) => ({ id: t.id, agent: t.agent, status: t.status })),
  }))
  const budgets = cfg.workers.concat(cfg.reviewers).map((a) => {
    const u = l.usage?.[a.id] || {}; const budget = a.limits?.tokenBudget || 0
    return { id: a.id, tokens: u.tokens || 0, budget, pct: budget ? Math.round(100 * (u.tokens || 0) / budget) : 0, requests: u.requests || 0, blocked: !!u.blockedUntil }
  })
  const budgetById = Object.fromEntries(budgets.map((b) => [b.id, b]))
  const queue = (l.humanQueue || []).filter((q) => !q.answer && q.status !== 'answered').map((q) => ({ id: q.id, taskId: q.taskId, kind: q.kind, text: (q.question || q.text || '').slice(0, 140) }))
  const events = (l.events || []).filter((e) => !['planned', 'added'].includes(e.kind)).slice(-25).reverse().map((e) => ({ at: e.at, kind: e.kind, taskId: e.taskId || '', who: e.agent || e.by || e.device || '', summary: (e.summary || '').slice(0, 120) }))
  const board = {}; for (const s of ORDER) board[s] = tasks.filter((t) => t.status === s).map((t) => ({ id: t.id, title: t.title, agent: t.agent, device: t.device }))

  // ---- per-device detail (HP vs Dell, each its own working process) ----
  const mapTask = (t) => ({ id: t.id, title: t.title, agent: t.agent, status: t.status, stage: STAGE[t.status] || t.status })
  const devicesDetail = cfg.devices.map((d) => {
    const dt = tasks.filter((t) => t.device === d.id)
    return {
      id: d.id, label: d.label || d.id, os: d.os || '', reviewers: d.reviewers || [],
      cap: d.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice,
      workers: (profile && profile.workers && profile.workers[d.id]) || 1,
      agents: d.agents || [], parked: d._agentsParked || [],
      isLocal: p.device === d.id,
      perf: perfFor(d.id),
      running: dt.filter((t) => RUNNING.includes(t.status)).map(mapTask),
      review: dt.filter((t) => REVIEWING.includes(t.status)).map(mapTask),
      shipped: dt.filter((t) => DONE.includes(t.status)).length,
      budgets: (d.agents || []).map((id) => budgetById[id]).filter(Boolean),
    }
  })

  // ---- roadmap (sprint files + live status + runnable/perf hints) ----
  let sprints = []
  try {
    sprints = fs.readdirSync(SPRINTS).filter((f) => /^sprint-.*\.json$/.test(f)).map((f) => {
      const j = JSON.parse(fs.readFileSync(path.join(SPRINTS, f), 'utf8'))
      const sTasks = (j.tasks || []).map((t) => {
        const st = statusOf[t.id] || 'planned'
        const tok = t.estimatedTokens || 150000
        const size = sizeOf(tok)
        const deps = t.dependsOn || []
        const depsDone = deps.every((d) => DONE.includes(statusOf[d] || 'planned'))
        const indep = deps.length === 0
        const runnable = depsDone && !DONE.includes(st) && !INFLIGHT.includes(st)
        const lane = pickLane(cfg, t)
        return {
          id: t.id, title: t.title, status: st, stage: STAGE[st] || st, next: NEXT[st] || '',
          model: t.preferredAgent || '(auto)', tokens: tok, size, caps: (t.capabilities || []).join(', '),
          deps: deps.join(', '), indep, runnable, targetDevice: lane ? lane.device : '',
          rec: runnable ? recommend(perfFor(lane ? lane.device : null), size) : null,
        }
      })
      return { file: f, name: j.sprint || f, goal: (j._comment || '').split('.')[0], rank: rank(f), done: sTasks.filter((t) => DONE.includes(t.status)).length, total: sTasks.length, tasks: sTasks }
    }).sort((a, b) => a.rank - b.rank)
  } catch {}
  const all = sprints.flatMap((s) => s.tasks)
  const remaining = all.filter((t) => !DONE.includes(t.status))
  const estTokens = remaining.reduce((a, t) => a + t.tokens, 0)
  const modelMix = {}; for (const t of remaining) modelMix[t.model] = (modelMix[t.model] || 0) + 1
  const summary = { total: all.length, done: all.length - remaining.length, remaining: remaining.length, estTokens, estSizeL: remaining.filter((t) => t.size === 'L').length, runnableNow: all.filter((t) => t.runnable).length, modelMix }

  // ---- report (roadmap by section + analysis + editorial) ----
  const editorial = loadReport()
  for (const t of all) t._areas = areasOf(t.caps, t.id, t.title)
  const slim = (t) => ({ id: t.id, title: t.title, status: t.status, stage: t.stage, runnable: t.runnable, size: t.size })
  const areas = AREA_KEYS.map((key) => {
    const list = all.filter((t) => t._areas.includes(key))
    const done = list.filter((t) => DONE.includes(t.status))
    const rem = list.filter((t) => !DONE.includes(t.status))
    const next = rem.find((t) => t.runnable) || rem[0] || null
    return { key, note: (editorial.areaNotes || {})[key] || '', total: list.length, done: done.length, remaining: rem.length, next: next ? slim(next) : null, remainingList: rem.slice(0, 8).map(slim) }
  }).filter((a) => a.total)
  const nextSteps = all.filter((t) => t.runnable).slice(0, 6).map(slim)
  // data-driven analysis signals
  const analysis = []
  const blocked = tasks.filter((t) => t.status === 'blocked').length
  if (blocked) analysis.push({ k: 'risk', t: `${blocked} task(s) blocked — resolve before they stall dependents.` })
  analysis.push({ k: 'go', t: `${summary.runnableNow} task(s) are runnable right now; ${summary.remaining} of ${summary.total} remain (${summary.total ? Math.round(100 * summary.done / summary.total) : 0}% shipped).` })
  const hot = budgets.filter((b) => b.pct >= 80)
  if (hot.length) analysis.push({ k: 'risk', t: `Budget pressure: ${hot.map((b) => b.id + ' ' + b.pct + '%').join(', ')} — work may stall at reset.` })
  const parked = cfg.devices.flatMap((d) => d._agentsParked || [])
  if (parked.length) analysis.push({ k: 'idea', t: `${parked.length} lane(s) parked (${parked.join(', ')}) — reviving them adds throughput.` })
  const noHb = cfg.devices.filter((d) => !perfFor(d.id)).map((d) => d.id)
  if (noHb.length) analysis.push({ k: 'info', t: `No heartbeat from ${noHb.join(', ')} — run start-all.ps1 there to report CPU/RAM.` })
  if (queue.length) analysis.push({ k: 'risk', t: `${queue.length} question(s) in the human queue need an answer.` })
  const report = {
    vision: editorial.vision || '', areas, nextSteps, analysis,
    recommendations: editorial.recommendations || [], suggestions: editorial.suggestions || [], ideas: editorial.ideas || [], risks: editorial.risks || [],
  }

  return {
    now: new Date().toISOString(), total: tasks.length, counts, lanes, budgets, queue, events, board,
    perf: p, mode, modes, platform: process.platform,
    agentsList: cfg.workers.map((a) => {
      const dev = cfg.devices.find((d) => (d.agents || []).includes(a.id))
      return { id: a.id, label: a.label || a.id, device: dev ? dev.id : null, active: !!dev }
    }),
    planTasks: all.filter((t) => !DONE.includes(t.status)).map((t) => ({ id: t.id, title: t.title, runnable: t.runnable })),
    devicesDetail, roadmap: { sprints, summary }, report,
  }
}

// Manually kick a task: materialise it from the plan if needed (or create a new
// ad-hoc task), optionally pin a chosen model (agent) and attach a custom prompt,
// then mark ready + assign it so a running worker loop executes it.
//   opts: { agent?, prompt?, title? }
async function startTask(id, opts = {}) {
  const defs = loadSprintDefs()
  const want = opts.agent || null
  // Resolve the chosen model to an active (device, agent) lane, if one was asked for.
  function laneForAgent(a) {
    const dev = cfg.devices.find((d) => (d.agents || []).includes(a))
    return dev ? { device: dev.id, agent: a } : null
  }
  if (want && !cfg.agentsById[want]) return { ok: false, error: `unknown model "${want}"` }
  if (want && !laneForAgent(want)) return { ok: false, error: `model "${want}" is not active on any device (check devices.json)` }
  let result = null
  await store.transaction((l) => {
    const byId = Object.fromEntries((l.tasks || []).map((t) => [t.id, t]))
    const def = defs[id]
    let t = byId[id]
    if (!t) {
      // Known plan task → materialise it. Unknown id → create an ad-hoc task
      // (needs a title and a prompt so the worker has something to do).
      if (def) { t = makeTask({ ...def, status: STATUS.READY }) }
      else {
        if (!opts.title && !opts.prompt) return (result = { ok: false, error: 'unknown task "' + id + '" — give a title + prompt to create an ad-hoc task' })
        t = makeTask({ id: id || undefined, title: opts.title || ('ad-hoc: ' + id), description: '', status: STATUS.READY, preferredAgent: want || null })
      }
      l.tasks.push(t)
      l.events.push(event('added', { taskId: t.id, manual: true }))
    }
    const deps = (def && def.dependsOn) || t.dependsOn || []
    if (!deps.every((d) => DONE.includes(byId[d] && byId[d].status)))
      return (result = { ok: false, error: 'dependencies not shipped yet: ' + deps.join(', ') })
    if (DONE.includes(t.status) || INFLIGHT.includes(t.status)) return (result = { ok: false, error: id + ' is already ' + t.status })
    if (opts.prompt) t.customPrompt = String(opts.prompt)   // operator instruction, used by buildWorkerPrompt
    const lane = (want && laneForAgent(want)) || pickLane(cfg, def || t)
    if (!lane) return (result = { ok: false, error: 'no active lane/agent in config' })
    if (want) t.preferredAgent = want
    touch(t, 'ready', { status: STATUS.READY })
    touch(t, 'assigned', { status: STATUS.ASSIGNED, device: lane.device, agent: lane.agent })
    l.events.push(event('assigned', { taskId: t.id, device: lane.device, agent: lane.agent, manual: true, custom: !!opts.prompt }))
    result = { ok: true, taskId: t.id, assigned: lane.agent + '@' + lane.device, note: 'Worker loop on ' + lane.device + ' will run it (start-all.ps1).' }
  }, { message: 'board: run ' + id })
  return result
}

// Launch the whole fleet for this machine via start-all.ps1 (Windows only).
function launchFleet(mode) {
  if (mode) { try { writeMode(mode) } catch (e) { return { ok: false, error: e.message } } }
  const m = resolveMode()
  if (process.platform !== 'win32')
    return { ok: false, error: 'Auto-launch is Windows-only. Run it in PowerShell:', cmd: `powershell -ExecutionPolicy Bypass -File "${START_ALL}" -Mode ${m} -NoBoard` }
  try {
    const child = spawn('powershell', ['-ExecutionPolicy', 'Bypass', '-File', START_ALL, '-Mode', m, '-NoBoard'], { cwd: REPO, detached: true, stdio: 'ignore', windowsHide: false })
    child.unref()
    return { ok: true, mode: m, note: 'Launching scheduler + worker + review windows on this machine…' }
  } catch (e) { return { ok: false, error: e.message } }
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SALIS Autopilot</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700&family=Montserrat:wght@600;700&family=Tajawal:wght@400;500;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>
:root{
--blue:#0A5ED7;--blue-hover:#0952C0;--bright:#0BB3FF;--navy:#0B1F3B;--orange:#F97316;--orange-ink:#B43C0A;--amber:#F59E0B;
--grad:linear-gradient(135deg,#0A5ED7 0%,#0BB3FF 100%);
--bg:#F8FAFC;--bg-alt:#EEF2F7;--card:#FFFFFF;--inset:#F8FAFC;
--border:#E2E8F0;--border-strong:#C9D1DA;
--ink:#0F172A;--heading:#0B1F3B;--body:#2A2F3A;--muted:#526176;--faint:#9BA4B0;
--tint-blue:rgba(10,94,215,.10);--tint-bright:rgba(11,179,255,.12);--tint-orange:rgba(249,115,22,.12);--tint-amber:rgba(245,158,11,.14);--tint-navy:rgba(11,31,59,.08);--tint-neutral:rgba(100,116,139,.10);
--shadow:0 1px 2px rgba(11,31,59,.06),0 6px 20px rgba(11,31,59,.07);--shadow-sm:0 1px 2px rgba(11,31,59,.06);
--font-ui:'Inter','SF Pro',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
--font-action:'Poppins','Inter',sans-serif;--font-display:'Montserrat','Poppins',sans-serif;
--font-ar:'Sahel','Tajawal','Cairo',var(--font-ui);--font-mono:'JetBrains Mono','SF Mono',ui-monospace,monospace;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--body);font:400 14px/1.5 var(--font-ui);-webkit-font-smoothing:antialiased}
.ar{font-family:var(--font-ar)}
/* header */
header{position:sticky;top:0;z-index:20;background:var(--grad);color:#fff;box-shadow:var(--shadow)}
.hbar{display:flex;align-items:center;gap:16px;padding:12px 22px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:11px}
.logo{width:34px;height:34px;border-radius:9px;background:rgba(255,255,255,.16);display:grid;place-items:center;font-family:var(--font-display);font-weight:700;font-size:16px;letter-spacing:.5px}
.brand b{font-family:var(--font-display);font-weight:700;font-size:17px;letter-spacing:.4px;display:block;line-height:1.1}
.brand .sub{font-size:11px;opacity:.85;font-weight:500}
.tabs{display:flex;gap:4px;margin-inline-start:10px;flex-wrap:wrap}
.tab{background:rgba(255,255,255,.10);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:7px 15px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:13px;transition:.15s}
.tab:hover{background:rgba(255,255,255,.2)}.tab.on{background:#fff;color:var(--blue)}
.hright{margin-inline-start:auto;display:flex;align-items:center;gap:12px;font-size:12px}
.dot{width:8px;height:8px;border-radius:50%;background:#fff;display:inline-block;margin-inline-end:6px;animation:p 1.6s infinite}@keyframes p{50%{opacity:.35}}
.modechip{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:5px 12px;cursor:pointer;font-family:var(--font-action);font-weight:600;font-size:12px}
.modechip:hover{background:rgba(255,255,255,.26)}
/* layout */
.wrap{padding:20px 22px;max-width:1540px;margin:0 auto}
.sec{margin-top:22px}.sec h2{font-family:var(--font-display);font-weight:600;font-size:13px;letter-spacing:.3px;color:var(--heading);text-transform:uppercase;margin:0 0 12px}
.muted{color:var(--muted)}.faint{color:var(--faint)}
.mono{font-family:var(--font-mono)}
.card{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm);padding:14px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
/* KPI */
.kpi{display:flex;gap:12px;flex-wrap:wrap}
.pill{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm);padding:12px 16px;min-width:116px}
.pill b{font-family:var(--font-display);font-weight:700;font-size:26px;color:var(--heading);display:block;line-height:1.1}
.pill span{color:var(--muted);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.4px}
.pill.accent{background:var(--tint-blue);border-color:rgba(10,94,215,.25)}
/* pipeline columns */
.col{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm);padding:12px;min-height:64px}
.col h3{margin:0 0 9px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);display:flex;justify-content:space-between}
.t{background:var(--inset);border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin-bottom:8px}.t b{font-size:12px;color:var(--heading);font-family:var(--font-mono);font-weight:700}.t .m{color:var(--muted);font-size:11px;margin-top:2px}
/* lanes / budgets */
.lane h4{margin:0 0 8px;font-size:13px;color:var(--heading);font-family:var(--font-action);font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:8px}
.run{display:flex;gap:7px;flex-wrap:wrap}
.chip{background:var(--tint-neutral);border:1px solid var(--border);border-radius:999px;padding:3px 10px;font-size:11px;color:var(--body)}
.chip.ip{background:var(--tint-blue);border-color:rgba(10,94,215,.3);color:var(--blue-hover);font-weight:600}
.chip.as{background:var(--tint-bright);border-color:rgba(11,179,255,.35);color:#035F92}
.bar{height:8px;background:var(--bg-alt);border-radius:999px;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;border-radius:999px;background:var(--grad)}
.b{font-size:12px;display:flex;justify-content:space-between;margin-top:8px;color:var(--body)}.b b{color:var(--heading);font-family:var(--font-action);font-weight:600}
/* events */
.ev{font-size:12px;border-bottom:1px solid var(--border);padding:8px 0;display:grid;grid-template-columns:78px 128px 1fr;gap:10px;align-items:baseline}.ev:last-child{border-bottom:0}
.q{background:var(--tint-amber);border:1px solid var(--amber);border-radius:12px;padding:10px 12px;margin-bottom:9px;font-size:12px;color:var(--orange-ink)}
/* badges (BLUE = success; orange = warning; green is forbidden) */
.badge{font-size:10px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid var(--border);white-space:nowrap;display:inline-block}
.badge.pushed,.badge.approved,.badge.done{background:var(--tint-blue);border-color:rgba(10,94,215,.3);color:var(--blue-hover)}
.badge.in_progress,.badge.assigned{background:var(--tint-bright);border-color:rgba(11,179,255,.4);color:#035F92}
.badge.needs_review,.badge.in_review{background:var(--tint-amber);border-color:var(--amber);color:var(--orange-ink)}
.badge.changes_requested{background:var(--tint-orange);border-color:var(--orange);color:var(--orange-ink)}
.badge.blocked{background:var(--tint-orange);border-color:var(--orange-ink);color:var(--orange-ink)}
.badge.ready,.badge.backlog,.badge.planned,.badge.awaiting_exec{background:var(--tint-neutral);border-color:var(--border-strong);color:var(--muted)}
/* roadmap */
.track{display:flex;gap:12px;overflow-x:auto;padding:2px 0 10px}
.ms{min-width:200px;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm);padding:14px;flex:1}
.ms h4{margin:0 0 3px;font-size:13px;color:var(--heading);font-family:var(--font-action);font-weight:600}.ms .g{color:var(--muted);font-size:11px;min-height:30px}
.ms .pct{font-family:var(--font-display);font-weight:700;font-size:26px;color:var(--blue);margin-top:8px}.ms.doneall{border-color:var(--blue);background:var(--tint-blue)}
.sp{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm);padding:16px;margin-bottom:14px}
.sp h3{margin:0 0 2px;font-size:15px;font-family:var(--font-display);font-weight:600;color:var(--heading);display:flex;justify-content:space-between;align-items:center}
table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px}
th,td{text-align:start;padding:8px 10px;border-bottom:1px solid var(--border);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.4px}
td .tid{font-weight:700;color:var(--heading);font-family:var(--font-mono)}
.sz{font-weight:700;border:1px solid var(--border);border-radius:6px;padding:0 7px;font-size:11px;color:var(--muted)}
.rec{font-size:10px;font-weight:600;padding:2px 7px;border-radius:999px;border:1px solid var(--border);display:inline-block;white-space:nowrap}
.rec.ok{background:var(--tint-blue);border-color:rgba(10,94,215,.3);color:var(--blue-hover)}.rec.tight{background:var(--tint-amber);border-color:var(--amber);color:var(--orange-ink)}.rec.no{background:var(--tint-orange);border-color:var(--orange);color:var(--orange-ink)}.rec.unknown{color:var(--muted)}
.tag{font-size:9px;font-weight:600;color:var(--blue-hover);background:var(--tint-blue);border:1px solid rgba(10,94,215,.3);border-radius:6px;padding:0 5px;margin-inline-start:5px;vertical-align:middle}
.btn{font-family:var(--font-action);font-weight:600;border-radius:9px;padding:7px 14px;font-size:12px;cursor:pointer;border:1px solid transparent}
.btn.primary{background:var(--grad);color:#fff}.btn.primary:hover{background:var(--grad);filter:brightness(1.06)}
.startbtn{margin-inline-start:7px;background:var(--blue);border:1px solid var(--blue);color:#fff;border-radius:8px;padding:3px 10px;font-size:11px;font-weight:600;cursor:pointer}.startbtn:hover{background:var(--blue-hover)}
/* autopilot modes */
.modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
.mode{background:var(--card);border:2px solid var(--border);border-radius:16px;box-shadow:var(--shadow-sm);padding:16px;cursor:pointer;transition:.15s;position:relative}
.mode:hover{border-color:var(--bright);transform:translateY(-1px)}
.mode.on{border-color:var(--blue);background:var(--tint-blue);box-shadow:var(--shadow)}
.mode .nm{font-family:var(--font-display);font-weight:700;font-size:18px;color:var(--heading);display:flex;align-items:center;gap:8px}
.mode .dsc{color:var(--muted);font-size:12px;margin:7px 0 10px;min-height:48px}
.mode .meta{font-size:11px;color:var(--body);display:flex;gap:12px;flex-wrap:wrap}.mode .meta b{color:var(--heading)}
.mode .cur{position:absolute;inset-inline-end:12px;top:12px;font-size:10px;font-weight:700;color:#fff;background:var(--blue);border-radius:999px;padding:2px 9px}
/* devices split */
.dev2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.devpanel{background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow);padding:0;overflow:hidden}
.devhead{background:var(--navy);color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between}
.devhead .nm{font-family:var(--font-display);font-weight:700;font-size:16px}
.devhead .meta{font-size:11px;opacity:.85}
.devbody{padding:14px 16px}
.devbody h5{margin:14px 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;color:var(--muted)}.devbody h5:first-child{margin-top:0}
.row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px}.row:last-child{border-bottom:0}
.row .tid{font-family:var(--font-mono);font-weight:700;color:var(--heading)}
.local{font-size:10px;font-weight:700;color:#fff;background:var(--bright);border-radius:999px;padding:2px 8px}
/* run form */
.runform{display:grid;gap:12px;max-width:760px}.runform .rrow{display:flex;gap:12px;flex-wrap:wrap}.runform .rrow label{flex:1;min-width:200px}
.runform label{font-size:12px;color:var(--muted);font-weight:600}
.runform select,.runform input[type=text],.runform textarea{width:100%;margin-top:4px;background:var(--card);border:1px solid var(--border);border-radius:9px;padding:9px 11px;color:var(--ink);font:inherit;font-size:13px}
.runform select:focus,.runform input:focus,.runform textarea:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px var(--ring-light,#D7E5FA)}
.runform textarea{resize:vertical;font-family:var(--font-mono);line-height:1.5}
/* report */
.cols3{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
.hero{background:var(--grad);color:#fff;border:0;box-shadow:var(--shadow)}
.hero .vl{font-size:11px;text-transform:uppercase;letter-spacing:.6px;opacity:.85;margin-bottom:7px}
.hero .v{font-family:var(--font-display);font-weight:600;font-size:19px;line-height:1.45}
.area .ah{display:flex;justify-content:space-between;align-items:center;gap:8px}
.area .an{font-family:var(--font-action);font-weight:600;color:var(--heading);font-size:14px}
.area .pct{font-family:var(--font-display);font-weight:700;color:var(--blue);font-size:19px}
.nx{display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid var(--border);font-size:12px}.nx:last-child{border-bottom:0}
.nx .tid{font-family:var(--font-mono);font-weight:700;color:var(--heading)}
.imp{font-size:9px;font-weight:700;border-radius:999px;padding:1px 7px;text-transform:uppercase;letter-spacing:.3px;white-space:nowrap}
.imp.high{background:var(--tint-orange);color:var(--orange-ink);border:1px solid var(--orange)}
.imp.med{background:var(--tint-amber);color:var(--orange-ink);border:1px solid var(--amber)}
.imp.low{background:var(--tint-neutral);color:var(--muted);border:1px solid var(--border-strong)}
.item{border-bottom:1px solid var(--border);padding:11px 0}.item:last-child{border-bottom:0}
.item .ih{display:flex;justify-content:space-between;align-items:center;gap:8px}.item b{color:var(--heading);font-family:var(--font-action);font-weight:600;font-size:13px}.item p{margin:5px 0 0;color:var(--body);font-size:12px;line-height:1.5}
.anl{display:flex;gap:10px;align-items:flex-start;padding:8px 0;font-size:13px;border-bottom:1px solid var(--border)}.anl:last-child{border-bottom:0}.anl .ic{width:18px;text-align:center;flex:none}
.colhdr{font-family:var(--font-display);font-weight:600;color:var(--heading);font-size:13px;margin:0 0 6px;display:flex;align-items:center;gap:8px}
.hide{display:none}
@media(max-width:860px){.dev2{grid-template-columns:1fr}.ev{grid-template-columns:64px 1fr}}
</style></head><body>
<header><div class="hbar">
 <div class="brand"><div class="logo">SA</div><div><b>SALIS AUTO</b><span class="sub">Autopilot · <span class="ar">الطيار الآلي</span></span></div></div>
 <div class="tabs">
  <div class="tab on" data-t="auto" onclick="go('auto')">Autopilot</div>
  <div class="tab" data-t="live" onclick="go('live')">Live Board</div>
  <div class="tab" data-t="road" onclick="go('road')">Roadmap</div>
  <div class="tab" data-t="dev" onclick="go('dev')">Devices</div>
  <div class="tab" data-t="report" onclick="go('report')">Report</div>
 </div>
 <div class="hright"><span class="modechip" id="modechip" onclick="go('auto')">mode…</span><span><span class="dot"></span><span id="when">connecting…</span></span></div>
</div></header>
<div class="wrap">
 <div id="auto">
  <div class="kpi" id="asum"></div>
  <div class="sec"><h2>Run mode — click to activate</h2><div class="modes" id="modes"></div><div class="muted" id="modenote" style="font-size:12px;margin-top:8px"></div></div>
  <div class="sec"><h2>Launch</h2><div class="card" id="launch"></div></div>
  <div class="sec"><h2>Run a task — pick a model &amp; write the prompt</h2><div class="card">
   <div class="runform">
    <div class="rrow">
     <label>Task<br><select id="runTask" onchange="onTaskChange()"></select></label>
     <label>Model<br><select id="runModel"></select></label>
    </div>
    <label id="runTitleWrap" style="display:none">Title (new ad-hoc task)<br><input id="runTitle" type="text" placeholder="short title, e.g. Fix the login redirect"></label>
    <label>Prompt / instructions<br><textarea id="runPrompt" rows="4" placeholder="What should the model do? Optional for a plan task (overrides its brief); required for a new ad-hoc task."></textarea></label>
    <div><button class="btn primary" onclick="runTask()">▶ Run</button> <span class="muted" id="runMsg" style="font-size:12px"></span></div>
   </div>
  </div></div>
  <div class="sec"><h2>Running now</h2><div class="cards" id="arun"></div></div>
 </div>
 <div id="live" class="hide">
  <div class="kpi" id="kpi"></div>
  <div class="sec"><h2>Pipeline</h2><div class="grid" id="board"></div></div>
  <div class="sec"><h2>Lanes (live)</h2><div class="cards" id="lanes"></div></div>
  <div class="sec"><h2>Subscription budgets</h2><div class="cards" id="budgets"></div></div>
  <div class="sec" id="qsec" style="display:none"><h2>Human queue — needs your answer</h2><div id="queue"></div></div>
  <div class="sec"><h2>Recent activity</h2><div class="card" id="events"></div></div>
 </div>
 <div id="road" class="hide">
  <div class="kpi" id="rsum"></div>
  <div class="sec"><h2>Milestones</h2><div class="track" id="track"></div></div>
  <div class="sec"><h2>Sprints &amp; tasks</h2><div id="sprints"></div></div>
 </div>
 <div id="dev" class="hide">
  <div class="sec"><h2>Devices — each machine's working process</h2><div class="dev2" id="devices"></div></div>
 </div>
 <div id="report" class="hide">
  <div class="card hero" id="rvision"></div>
  <div class="kpi" id="repkpi" style="margin-top:14px"></div>
  <div class="sec"><h2>Where we are → where we're going</h2><div class="track" id="reptrack"></div></div>
  <div class="sec"><h2>Next steps</h2><div class="card" id="repnext"></div></div>
  <div class="sec"><h2>By section — Frontend · UI · Backend · DB</h2><div class="cards" id="repareas"></div></div>
  <div class="sec"><h2>Analysis</h2><div class="card" id="repanalysis"></div></div>
  <div class="sec"><h2>Recommendations · Suggestions · Ideas for the future</h2><div class="cols3" id="repideas"></div></div>
 </div>
</div>
<script>
const SHOW=['ready','assigned','in_progress','needs_review','in_review','changes_requested','approved','pushed','blocked'];
const esc=s=>(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hhmm=x=>{try{return new Date(x).toLocaleTimeString()}catch{return''}};
const kfmt=n=>n>=1000000?(n/1000000).toFixed(1)+'M':n>=1000?Math.round(n/1000)+'k':n;
const barc=v=>v==null?'var(--blue)':v>85?'var(--orange)':v>65?'var(--amber)':'var(--blue)';
const recTxt=r=>!r?'':r.v==='ok'?'● can run':r.v==='tight'?'◐ tight':r.v==='no'?'✕ not rec':'… checking';
let LAST=null;
function go(t){document.querySelectorAll('.tab').forEach(e=>e.classList.toggle('on',e.dataset.t===t));
 ['auto','live','road','dev','report'].forEach(x=>document.getElementById(x).classList.toggle('hide',x!==t));}
async function setMode(m){
 const note=document.getElementById('modenote');if(note)note.textContent='activating '+m+'…';
 try{const r=await fetch('/api/mode?set='+encodeURIComponent(m),{method:'POST'});const j=await r.json();
  if(!j.ok){if(note)note.textContent='⚠ '+(j.error||'could not set mode');return;}
  if(note)note.textContent='✅ '+j.mode+' mode activated — scheduler picks it up within ~20s. For more/fewer worker windows, relaunch start-all.ps1 on each machine.';
  tick();}catch(e){if(note)note.textContent='mode failed: '+e.message}
}
function onTaskChange(){const v=document.getElementById('runTask').value;document.getElementById('runTitleWrap').style.display=v?'none':'block';}
function fillSel(el,html){if(el&&document.activeElement!==el&&el.innerHTML!==html)el.innerHTML=html;}
function renderRunner(s){
 const tsel=document.getElementById('runTask'),msel=document.getElementById('runModel');if(!tsel||!msel)return;
 fillSel(tsel,'<option value="">➕ New ad-hoc task</option>'+(s.planTasks||[]).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.id)+(t.runnable?'':' (blocked)')+' — '+esc((t.title||'').slice(0,42))+'</option>').join(''));
 fillSel(msel,'<option value="">Auto — cheapest capable lane</option>'+(s.agentsList||[]).filter(a=>a.active).map(a=>'<option value="'+esc(a.id)+'">'+esc(a.id)+' @ '+esc(a.device)+'</option>').join(''));
}
async function runTask(){
 const task=document.getElementById('runTask').value, agent=document.getElementById('runModel').value;
 const title=document.getElementById('runTitle').value.trim(), prompt=document.getElementById('runPrompt').value.trim();
 const msg=document.getElementById('runMsg');
 if(!task&&!title){msg.textContent='⚠ Give a title for the new task.';return;}
 if(!task&&!prompt){msg.textContent='⚠ Give a prompt for the new task.';return;}
 msg.textContent='starting…';
 try{const r=await fetch('/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task:task||undefined,agent:agent||undefined,title:title||undefined,prompt:prompt||undefined})});const j=await r.json();
  msg.textContent=j.ok?('✅ '+j.taskId+' → '+j.assigned+(prompt?' (custom prompt)':'')):('⚠ '+(j.error||'failed'));
  if(j.ok){document.getElementById('runPrompt').value='';document.getElementById('runTitle').value='';}
  tick();}catch(e){msg.textContent='error: '+e.message}
}
async function launch(){
 const m=LAST?LAST.mode:'';
 if(!confirm('Launch the fleet on THIS machine in "'+m+'" mode?\\n\\nOpens scheduler + worker + review windows.'))return;
 try{const r=await fetch('/api/launch?mode='+encodeURIComponent(m),{method:'POST'});const j=await r.json();
  if(j.ok)alert('🚀 '+(j.note||'Launching…'));
  else alert('Not auto-launched:\\n'+(j.error||'')+(j.cmd?('\\n\\n'+j.cmd):''));
 }catch(e){alert('launch failed: '+e.message)}
}
async function startTask(id){
 if(!confirm('Start '+id+' now?\\n\\nIt will be assigned to its lane; the worker loop on that device runs it.'))return;
 try{const r=await fetch('/api/start?task='+encodeURIComponent(id),{method:'POST'});const j=await r.json();
  alert(j.ok?('✅ Started '+id+' → '+j.assigned+(j.note?('\\n'+j.note):'')):('⚠ Could not start '+id+':\\n'+(j.error||'unknown')));
  tick();}catch(e){alert('start failed: '+e.message)}
}
function budgetCard(b){return '<div class="card lane"><div class="b"><b>'+esc(b.id)+(b.blocked?' 🚫':'')+'</b><span class=muted>'+b.pct+'% · '+b.requests+' req</span></div><div class="bar"><i style="width:'+Math.min(100,b.pct)+'%;background:'+barc(b.pct)+'"></i></div><div class=muted style="font-size:11px;margin-top:5px">'+kfmt(b.tokens)+' / '+kfmt(b.budget)+' tok</div></div>';}
function runCell(t){
 if(['pushed','approved','done'].includes(t.status))return '<span class=muted>✓ shipped</span>';
 if(!t.runnable)return '<span class=muted title="waiting on dependencies">—</span>';
 const r=t.rec||{v:'unknown'};
 return '<span class="rec '+r.v+'" title="'+esc(r.why||'')+'">'+recTxt(r)+'</span><button class="startbtn" onclick="startTask(\\''+esc(t.id)+'\\')">▶ Start</button>';
}
async function tick(){
 try{const r=await fetch('/api/state');const s=await r.json();LAST=s;
  document.getElementById('when').textContent='updated '+hhmm(s.now)+' · '+s.total+' tasks';
  const prof=s.modes[s.mode]||{};
  document.getElementById('modechip').textContent='⚙ '+(prof.label||s.mode)+' mode';
  // ---- autopilot ----
  const sm=s.roadmap.summary;
  document.getElementById('asum').innerHTML=
   '<div class="pill accent"><b>'+sm.done+'/'+sm.total+'</b><span>tasks shipped</span></div>'+
   '<div class="pill"><b>'+sm.remaining+'</b><span>remaining</span></div>'+
   '<div class="pill"><b>'+(sm.runnableNow||0)+'</b><span>runnable now</span></div>'+
   '<div class="pill"><b>'+kfmt(sm.estTokens)+'</b><span>est tokens left</span></div>'+
   '<div class="pill"><b>'+s.lanes.reduce((a,d)=>a+d.running.length,0)+'</b><span>lanes active</span></div>';
  document.getElementById('modes').innerHTML=Object.keys(s.modes).map(k=>{const m=s.modes[k],on=k===s.mode;
   const wk=m.workers||{};const caps=m.deviceCaps||{};
   return '<div class="mode'+(on?' on':'')+'" onclick="setMode(\\''+k+'\\')">'+(on?'<span class="cur">active</span>':'')+
    '<div class="nm">'+esc(m.label||k)+'</div><div class="dsc">'+esc(m.desc||'')+'</div>'+
    '<div class="meta"><span>HP: <b>'+(wk.HP||1)+'</b> lane(s)</span><span>Dell: <b>'+(wk.DELL||1)+'</b> lane(s)</span><span>per-sub <b>'+(m.maxPerAgent||1)+'</b></span></div></div>';}).join('');
  document.getElementById('launch').innerHTML=
   '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><button class="btn primary" onclick="launch()">🚀 Launch fleet on this machine ('+esc(prof.label||s.mode)+')</button>'+
   '<span class=muted style="font-size:12px">Opens the scheduler + '+((prof.workers&&prof.workers[s.perf.device])||1)+' worker window(s) + review on <b>'+esc(s.perf.device||s.perf.host||'this machine')+'</b>. '+(s.platform==='win32'?'Close a window to stop that lane.':'(auto-launch is Windows-only — on this host it returns the command to run.)')+'</span></div>';
  document.getElementById('arun').innerHTML=s.lanes.map(d=>'<div class="card lane"><h4>'+esc(d.id)+' <span class=muted style="font-weight:400">'+d.running.length+'/'+d.cap+' lanes busy</span></h4><div class="run">'+(d.running.map(x=>'<span class="chip '+(x.status==='in_progress'?'ip':'as')+'">'+esc(x.agent)+' · '+esc(x.id)+'</span>').join('')||'<span class=muted>idle</span>')+'</div></div>').join('');
  renderRunner(s);
  // ---- live ----
  const order=['pushed','needs_review','in_progress','assigned','ready','changes_requested','blocked'];
  document.getElementById('kpi').innerHTML=order.filter(k=>s.counts[k]).map(k=>'<div class="pill"><b>'+s.counts[k]+'</b><span>'+k.replace(/_/g,' ')+'</span></div>').join('')||'<span class=muted>no tasks</span>';
  document.getElementById('board').innerHTML=SHOW.map(st=>{const a=s.board[st]||[];if(!a.length&&!['ready','assigned','needs_review','pushed'].includes(st))return'';
   return '<div class="col"><h3><span>'+st.replace(/_/g,' ')+'</span><span>'+a.length+'</span></h3>'+a.map(t=>'<div class="t"><b>'+esc(t.id)+'</b><div class="m">'+esc((t.title||'').slice(0,60))+(t.agent?(' · '+t.agent+'@'+(t.device||'')):'')+'</div></div>').join('')+'</div>';}).join('');
  document.getElementById('lanes').innerHTML=s.lanes.map(d=>'<div class="card lane"><h4>'+esc(d.id)+' <span class=muted style="font-weight:400">'+d.running.length+'/'+d.cap+' · '+esc(d.agents.join(', '))+'</span></h4><div class="run">'+(d.running.map(x=>'<span class="chip '+(x.status==='in_progress'?'ip':'as')+'">'+esc(x.agent)+' · '+esc(x.id)+'</span>').join('')||'<span class=muted>idle</span>')+'</div></div>').join('');
  document.getElementById('budgets').innerHTML=s.budgets.map(budgetCard).join('');
  const q=s.queue||[];document.getElementById('qsec').style.display=q.length?'block':'none';
  document.getElementById('queue').innerHTML=q.map(x=>'<div class="q"><b>'+esc(x.taskId)+'</b> ['+esc(x.kind)+'] <span class=muted>'+esc(x.id)+'</span><br>'+esc(x.text)+'</div>').join('');
  document.getElementById('events').innerHTML=s.events.map(e=>'<div class="ev"><span class=muted>'+hhmm(e.at)+'</span><span><span class="badge '+e.kind+'">'+e.kind.replace(/_/g,' ')+'</span></span><span>'+esc(e.taskId)+(e.who?(' · '+esc(e.who)):'')+(e.summary?(' — '+esc(e.summary)):'')+'</span></div>').join('')||'<span class=muted>no activity yet</span>';
  // ---- roadmap ----
  const rm=s.roadmap;
  document.getElementById('rsum').innerHTML=
   '<div class="pill accent"><b>'+sm.done+'/'+sm.total+'</b><span>tasks shipped</span></div>'+
   '<div class="pill"><b>'+sm.remaining+'</b><span>remaining</span></div>'+
   '<div class="pill"><b>'+(sm.runnableNow||0)+'</b><span>runnable now</span></div>'+
   '<div class="pill"><b>'+kfmt(sm.estTokens)+'</b><span>est tokens left</span></div>'+
   '<div class="pill"><b>'+sm.estSizeL+'</b><span>large tasks left</span></div>';
  document.getElementById('track').innerHTML=rm.sprints.map(sp=>{const pct=sp.total?Math.round(100*sp.done/sp.total):0;
   return '<div class="ms'+(pct===100?' doneall':'')+'"><h4>'+esc(sp.name)+'</h4><div class="g">'+esc(sp.goal||'')+'</div><div class="pct">'+pct+'%</div><div class=muted style="font-size:11px">'+sp.done+'/'+sp.total+' tasks</div><div class="bar"><i style="width:'+pct+'%"></i></div></div>';}).join('');
  document.getElementById('sprints').innerHTML=rm.sprints.map(sp=>{const pct=sp.total?Math.round(100*sp.done/sp.total):0;
   return '<div class="sp"><h3><span>'+esc(sp.name)+'</span><span class=muted style="font-size:12px;font-weight:500">'+sp.done+'/'+sp.total+' · '+pct+'%</span></h3><div class=muted style="font-size:12px">'+esc(sp.goal||'')+'</div>'+
    '<table><tr><th>Task</th><th>Stage</th><th>What&#39;s next</th><th>Model</th><th>Size</th><th>Est tok</th><th>Run now?</th></tr>'+
    sp.tasks.map(t=>'<tr><td><span class="tid">'+esc(t.id)+'</span>'+(t.indep?'<span class="tag" title="no dependencies">indep</span>':'')+'<div class=muted>'+esc((t.title||'').slice(0,54))+'</div></td>'+
     '<td><span class="badge '+t.status+'">'+esc(t.stage)+'</span></td><td class=muted>'+esc(t.next)+(t.deps?(' <span style="color:var(--orange-ink)">(after '+esc(t.deps)+')</span>'):'')+'</td>'+
     '<td>'+esc(t.model)+(t.targetDevice?(' <span class=muted>@'+esc(t.targetDevice)+'</span>'):'')+'</td><td><span class="sz">'+t.size+'</span></td><td class=muted>'+kfmt(t.tokens)+'</td>'+
     '<td>'+runCell(t)+'</td></tr>').join('')+'</table></div>';}).join('');
  // ---- devices (HP | Dell split) ----
  document.getElementById('devices').innerHTML=s.devicesDetail.map(d=>{
   const p=d.perf;
   let perfHtml;
   if(p){
    const ageS=p.at?Math.round((Date.now()-new Date(p.at).getTime())/1000):null;
    const stale=ageS!=null&&ageS>120;
    const src=d.isLocal?'live':(ageS==null?'heartbeat':(stale?('stale · '+ageS+'s ago'):('updated '+ageS+'s ago')));
    perfHtml='<h5>Performance <span class="'+(stale?'rec no':'muted')+'" style="font-weight:600;font-size:10px">'+esc(src)+'</span></h5>'+
     '<div class=muted style="font-size:11px;margin:2px 0">CPU '+(p.cpuPct==null?'measuring…':p.cpuPct+'%')+' · '+p.cores+' cores'+(p.load!=null?(' · load '+p.load):'')+'</div><div class="bar"><i style="width:'+(p.cpuPct||0)+'%;background:'+barc(p.cpuPct)+'"></i></div>'+
     '<div class=muted style="font-size:11px;margin:8px 0 2px">Memory '+p.memUsedPct+'% · '+p.memFreeGB+'GB free of '+p.memTotalGB+'GB</div><div class="bar"><i style="width:'+p.memUsedPct+'%;background:'+barc(p.memUsedPct)+'"></i></div>';
   }else{
    perfHtml='<h5>Performance <span class="muted" style="font-size:10px">no heartbeat</span></h5><div class=muted style="font-size:11px">Run <span class="mono">start-all.ps1</span> on '+esc(d.id)+' (it starts a heartbeat), or open this dashboard there, to see live CPU / memory.</div>';
   }
   const list=(arr,empty)=>arr.length?arr.map(t=>'<div class="row"><span class="badge '+t.status+'">'+esc(t.stage)+'</span><span class="tid">'+esc(t.id)+'</span><span class=muted style="margin-inline-start:auto">'+esc(t.agent||'')+'</span></div>').join(''):'<div class=muted style="font-size:12px;padding:4px 0">'+empty+'</div>';
   return '<div class="devpanel"><div class="devhead"><div><div class="nm">'+esc(d.label)+'</div><div class="meta">'+esc(d.id)+' · '+d.workers+' lane window(s) · cap '+d.cap+' · review: '+esc((d.reviewers||[]).join(', ')||'—')+'</div></div>'+(d.isLocal?'<span class="local">this machine</span>':'')+'</div>'+
    '<div class="devbody">'+perfHtml+
    '<h5>Running now ('+d.running.length+')</h5>'+list(d.running,'idle — no task running')+
    '<h5>In review ('+d.review.length+')</h5>'+list(d.review,'nothing awaiting review')+
    '<h5>Lanes &amp; budgets</h5>'+(d.budgets.length?d.budgets.map(b=>'<div class="b" style="margin-top:6px"><b>'+esc(b.id)+(b.blocked?' 🚫':'')+'</b><span class=muted>'+b.pct+'% · '+kfmt(b.tokens)+' tok</span></div><div class="bar"><i style="width:'+Math.min(100,b.pct)+'%;background:'+barc(b.pct)+'"></i></div>').join(''):'<div class=muted style="font-size:12px">no lanes</div>')+
    (d.parked.length?('<div class=muted style="font-size:11px;margin-top:10px">parked: '+esc(d.parked.join(', '))+'</div>'):'')+
    '<div class=muted style="font-size:11px;margin-top:10px">shipped by '+esc(d.id)+': <b style="color:var(--blue)">'+d.shipped+'</b></div>'+
    '</div></div>';
  }).join('');
  // ---- report ----
  renderReport(s);
 }catch(e){document.getElementById('when').textContent='error: '+e.message}
}
function nxRow(t){return '<div class="nx"><span class="badge '+t.status+'">'+esc(t.stage)+'</span><span class="tid">'+esc(t.id)+'</span><span class=muted style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc((t.title||'').slice(0,60))+'</span>'+(t.runnable?'<span class="rec ok" style="margin-inline-start:auto">ready</span>':'')+'</div>';}
function itemCard(x){return '<div class="item"><div class="ih"><b>'+esc(x.title||'')+'</b>'+(x.impact?('<span class="imp '+x.impact+'">'+esc(x.impact)+'</span>'):'')+'</div><p>'+esc(x.detail||'')+'</p></div>';}
function renderReport(s){
 const r=s.report,sm=s.roadmap.summary;if(!r)return;
 document.getElementById('rvision').innerHTML='<div class="vl">Vision · where we are going</div><div class="v">'+esc(r.vision||'—')+'</div>';
 const pctAll=sm.total?Math.round(100*sm.done/sm.total):0;
 document.getElementById('repkpi').innerHTML=
  '<div class="pill accent"><b>'+pctAll+'%</b><span>complete</span></div>'+
  '<div class="pill"><b>'+sm.done+'/'+sm.total+'</b><span>tasks shipped</span></div>'+
  '<div class="pill"><b>'+sm.remaining+'</b><span>remaining</span></div>'+
  '<div class="pill"><b>'+(sm.runnableNow||0)+'</b><span>next up now</span></div>'+
  '<div class="pill"><b>'+kfmt(sm.estTokens)+'</b><span>est tokens left</span></div>';
 document.getElementById('reptrack').innerHTML=s.roadmap.sprints.map(sp=>{const pct=sp.total?Math.round(100*sp.done/sp.total):0;
  return '<div class="ms'+(pct===100?' doneall':'')+'"><h4>'+esc(sp.name)+'</h4><div class="g">'+esc(sp.goal||'')+'</div><div class="pct">'+pct+'%</div><div class=muted style="font-size:11px">'+sp.done+'/'+sp.total+' tasks</div><div class="bar"><i style="width:'+pct+'%"></i></div></div>';}).join('');
 document.getElementById('repnext').innerHTML=(r.nextSteps&&r.nextSteps.length)?r.nextSteps.map(nxRow).join(''):'<span class=muted>Nothing is runnable right now — everything is in flight or waiting on dependencies.</span>';
 document.getElementById('repareas').innerHTML=(r.areas||[]).map(a=>{const pct=a.total?Math.round(100*a.done/a.total):0;
  return '<div class="card area"><div class="ah"><span class="an">'+esc(a.key)+'</span><span class="pct">'+pct+'%</span></div>'+
   (a.note?'<div class=muted style="font-size:11px;margin:2px 0 6px">'+esc(a.note)+'</div>':'')+
   '<div class="bar"><i style="width:'+pct+'%"></i></div>'+
   '<div class="b"><span class=muted>done <b style="color:var(--blue)">'+a.done+'</b></span><span class=muted>remaining <b style="color:var(--heading)">'+a.remaining+'</b></span><span class=muted>total '+a.total+'</span></div>'+
   '<h5 style="margin:12px 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;color:var(--muted)">Next</h5>'+
   (a.next?nxRow(a.next):'<span class=muted style="font-size:12px">✓ section complete</span>')+'</div>';}).join('');
 const ic={risk:'⚠',go:'▲',idea:'💡',info:'ℹ'};
 document.getElementById('repanalysis').innerHTML=(r.analysis||[]).map(a=>'<div class="anl"><span class="ic">'+(ic[a.k]||'•')+'</span><span>'+esc(a.t)+'</span></div>').join('')||'<span class=muted>no signals</span>';
 const col=(title,arr)=>'<div class="card"><div class="colhdr">'+title+'</div>'+((arr&&arr.length)?arr.map(itemCard).join(''):'<span class=muted style="font-size:12px">none</span>')+'</div>';
 document.getElementById('repideas').innerHTML=col('✅ Recommendations',r.recommendations)+col('🛠 Suggestions',r.suggestions)+col('💡 Ideas',r.ideas)+(r.risks&&r.risks.length?col('⚠ Risks',r.risks):'');
}
tick();setInterval(tick,5000);
</script></body></html>`

function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)) }
function readBody(req) { return new Promise((resolve) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 1e6) req.destroy() }); req.on('end', () => resolve(d)); req.on('error', () => resolve('')) }) }

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x')
  if (u.pathname === '/api/mode') {
    const set = u.searchParams.get('set')
    try { if (set) { writeMode(set) } send(res, 200, { ok: true, mode: resolveMode() }) }
    catch (e) { send(res, 400, { ok: false, error: e.message }) }
    return
  }
  if (u.pathname === '/api/launch') {
    try { send(res, 200, launchFleet(u.searchParams.get('mode'))) }
    catch (e) { send(res, 500, { ok: false, error: e.message }) }
    return
  }
  if (u.pathname === '/api/start') {
    const id = u.searchParams.get('task')
    try { const r = id ? await startTask(id) : { ok: false, error: 'no task id' }; send(res, r.ok ? 200 : 409, r) }
    catch (e) { send(res, 500, { ok: false, error: e.message }) }
    return
  }
  if (u.pathname === '/api/run') {
    // Run a task with a chosen model + custom prompt. Accepts a POST JSON body or
    // query params: { task?, title?, agent?, prompt? }. A new ad-hoc task needs a
    // title + prompt; an existing/plan task id reuses it.
    let body = {}
    if (req.method === 'POST') { try { body = JSON.parse(await readBody(req) || '{}') } catch {} }
    const q = u.searchParams
    const taskId = body.task || q.get('task') || ('adhoc-' + Date.now().toString(36))
    const opts = { agent: body.agent || q.get('agent') || null, prompt: body.prompt || q.get('prompt') || null, title: body.title || q.get('title') || null }
    try { const r = await startTask(taskId, opts); send(res, r.ok ? 200 : 409, r) }
    catch (e) { send(res, 500, { ok: false, error: e.message }) }
    return
  }
  if (u.pathname === '/api/state') {
    try { send(res, 200, await readAll()) }
    catch (e) { send(res, 500, { error: e.message }) }
    return
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(PAGE)
}).listen(PORT, () => console.log(`SALIS Autopilot → http://localhost:${PORT}  (Autopilot · Live · Roadmap · Devices)`))
