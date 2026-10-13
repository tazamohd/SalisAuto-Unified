#!/usr/bin/env node
// salis-fleet — the fleet orchestrator CLI.
//
//   fleet status                 overview: tasks, lanes, budgets, human queue
//   fleet plan <file.json>       load tasks from a sprint file into the backlog
//   fleet add --title "..." ...  add a single task
//   fleet ready <taskId|all>     move backlog -> ready (assignable)
//   fleet assign                 run the scheduler (assign ready tasks to lanes)
//   fleet run [--once|--loop]    THIS device: claim + execute assigned tasks
//   fleet review [--once|--loop] run the review gate (approve/push)
//   fleet tick                   assign, then run this device's lane, once
//   fleet ask                    list open human-queue items
//   fleet answer <askId> "..."   answer a human-queue item (unblocks its task)
//   fleet dashboard              regenerate dashboard.html
//
// Flags: --dry-run (no real CLI calls / no push), --device HP|DELL (overrides env)
import { loadConfig, thisDevice, resolveMode, writeMode, readModes, resolveDevice, writeDevice } from '../src/config.mjs'
import { makeStore } from '../src/store/index.mjs'
import { STATUS, makeTask, touch, event, OPEN_STATUSES } from '../src/ledger.mjs'
import { assign, diagnose } from '../src/scheduler.mjs'
import { claimOne, executeTask, applyOutcome } from '../src/runner.mjs'
import { claimReview, executeReview, applyReview } from '../src/review.mjs'
import { summary as usageSummary } from '../src/usage.mjs'
import { samplePerf } from '../src/perf.mjs'
import { buildDashboard } from '../dashboard/build.mjs'
import { parseArgs, readJson, log, die, nowIso, REPO } from '../src/util.mjs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const args = parseArgs(process.argv.slice(2))
const cmd = args._[0] || 'status'
if (args.mode) process.env.FLEET_MODE = args.mode // ad-hoc override, e.g. `fleet assign --mode max`
const cfg = loadConfig()
const store = makeStore(cfg)
const dryRun = !!args['dry-run']
if (args.device) process.env.FLEET_DEVICE = args.device

main().catch((e) => die(e.stack || e.message))

async function main() {
  switch (cmd) {
    case 'status': return cmdStatus()
    case 'plan': return cmdPlan()
    case 'add': return cmdAdd()
    case 'ready': return cmdReady()
    case 'assign': return cmdAssign()
    case 'run': return cmdRun()
    case 'review': return cmdReview()
    case 'submit': return cmdSubmit()
    case 'tick': return cmdTick()
    case 'why': return cmdWhy()
    case 'recheck': return cmdRecheck()
    case 'cancel': return cmdCancel()
    case 'ask': return cmdAsk()
    case 'answer': return cmdAnswer()
    case 'dashboard': return cmdDashboard()
    case 'mode': return cmdMode()
    case 'device': return cmdDevice()
    case 'heartbeat': return cmdHeartbeat()
    case 'gui': return import('./fleet-gui.mjs') // starts the local control panel
    case 'help': default: return help()
  }
}

function help() {
  console.log(`salis-fleet — SALIS AUTO multi-device / multi-subscription orchestrator
active store: ${cfg.store.active}   permissions: ${cfg.permissions.mode}

  status | plan <file> | add --title .. | ready <id|all> | assign
  run [--once|--loop] | review [--once|--loop] | submit <id> [--patch f] | tick
  ask | answer <id> ".." | dashboard | gui (browser control panel)
  flags: --dry-run  --device HP|DELL`)
}

async function cmdStatus() {
  const l = await store.read()
  const counts = {}
  for (const t of l.tasks) counts[t.status] = (counts[t.status] || 0) + 1
  console.log(`\n=== SALIS FLEET (${cfg.store.active} / ${cfg.permissions.mode}) ===`)
  console.log('tasks:', l.tasks.length, counts)

  console.log('\nlanes:')
  for (const d of cfg.devices) {
    const active = l.tasks.filter((t) => t.device === d.id && [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(t.status))
    console.log(`  ${d.id} (${d.agents.join(', ')}): ${active.length}/${d.maxConcurrent} ${active.map((t) => t.id + '→' + t.agent).join(' ') || '(idle)'}`)
  }

  console.log('\nsubscription budgets:')
  for (const a of cfg.agents) {
    const s = usageSummary(l.usage, a)
    const blocked = s.blockedUntil && new Date(s.blockedUntil) > new Date() ? ` BLOCKED→${s.blockedUntil}` : ''
    console.log(`  ${a.id.padEnd(12)} ${String(s.pct).padStart(3)}% tok (${s.tokens}/${s.tokenBudget})  req ${s.requests}/${s.requestBudget}  resets ${s.resetsAt}${blocked}`)
  }

  const open = l.humanQueue.filter((q) => q.status === 'open')
  console.log(`\nhuman queue: ${open.length} open`)
  for (const q of open.slice(0, 10)) console.log(`  ${q.id} [${q.kind}] ${q.taskId || '-'}: ${q.text.slice(0, 90)}`)

  const stuck = l.tasks.filter((t) => [STATUS.READY, STATUS.CHANGES_REQUESTED].includes(t.status))
  if (stuck.length) {
    console.log('\nwaiting to schedule:')
    for (const t of stuck.slice(0, 10)) console.log(`  ${t.id} (${t.title.slice(0, 50)}): ${diagnose(cfg, l, t)}`)
  }
  console.log()
}

async function cmdPlan() {
  const file = args._[1]
  if (!file) die('usage: fleet plan <file.json>')
  const spec = readJson(file)
  const tasks = (spec.tasks || spec).map((t) => makeTask({ ...t, status: t.status || STATUS.BACKLOG, sprint: t.sprint || spec.sprint }))
  await store.transaction((l) => {
    const have = new Set(l.tasks.map((t) => t.id))
    let added = 0
    for (const t of tasks) if (!have.has(t.id)) { l.tasks.push(t); added++ }
    l.events.push(event('planned', { count: added, sprint: spec.sprint || null }))
    console.log(`added ${added} task(s) to the backlog`)
  }, { message: `fleet: plan ${spec.sprint || file}` })
}

async function cmdAdd() {
  const t = makeTask({
    title: args.title || 'untitled',
    description: args.desc || '',
    capabilities: args.caps ? String(args.caps).split(',') : [],
    files: args.files ? String(args.files).split(',') : [],
    priority: args.priority ? Number(args.priority) : 3,
    estimatedTokens: args.tokens ? Number(args.tokens) : undefined,
    status: STATUS.BACKLOG,
  })
  await store.transaction((l) => { l.tasks.push(t); l.events.push(event('added', { taskId: t.id })) }, { message: `fleet: add ${t.id}` })
  console.log('added', t.id)
}

async function cmdReady() {
  const id = args._[1]
  if (!id) die('usage: fleet ready <taskId|all>')
  await store.transaction((l) => {
    const targets = id === 'all' ? l.tasks.filter((t) => t.status === STATUS.BACKLOG) : l.tasks.filter((t) => t.id === id)
    for (const t of targets) touch(t, 'ready', { status: STATUS.READY })
    console.log(`marked ${targets.length} task(s) ready`)
  }, { message: 'fleet: ready' })
}

async function cmdAssign() {
  // Manual pin: `fleet assign --task <id> --agent <id>` forces one task onto one
  // agent (and its device), bypassing the auto-scheduler. Handy for testing a
  // single lane, or overriding the picker.
  if (args.task && args.agent) {
    const ag = cfg.agentsById[args.agent]
    if (!ag) die(`no agent "${args.agent}" in config/agents.json`)
    const dev = cfg.devices.find((d) => (d.agents || []).includes(args.agent))
    if (!dev) die(`agent "${args.agent}" is not on any device in config/devices.json`)
    await store.transaction((l) => {
      const t = l.tasks.find((x) => x.id === args.task)
      if (!t) die(`no task "${args.task}"`)
      touch(t, 'assigned', { status: STATUS.ASSIGNED, device: dev.id, agent: ag.id })
      l.events.push(event('assigned', { taskId: t.id, device: dev.id, agent: ag.id, manual: true }))
      console.log(`${t.id} → ${ag.id}@${dev.id} (manual)`)
    }, { message: `fleet: assign ${args.task}→${args.agent}` })
    await cmdDashboard(true)
    return
  }
  await store.transaction((l) => {
    const made = assign(cfg, l)
    console.log(made.length ? made.map((m) => `${m.taskId} → ${m.agent}@${m.device}`).join('\n') : 'no assignments possible right now')
  }, { message: 'fleet: assign' })
  await cmdDashboard(true)
}

async function cmdRun() {
  const device = thisDevice(cfg)
  const loop = !!args.loop
  do {
    // Phase 1 (locked): claim.
    let claimed = null
    await store.transaction((l) => { claimed = claimOne(cfg, l, device) }, { message: 'fleet: claim' })
    if (!claimed) { log('INFO', `no assigned task for ${device.id}`); if (!loop) break; await sleep(15000); continue }
    // Phase 2 (unlocked): execute.
    const out = await executeTask(cfg, claimed, device, { dryRun })
    // Phase 3 (locked): apply.
    await store.transaction((l) => {
      const t = l.tasks.find((x) => x.id === claimed.id)
      if (t) { const r = applyOutcome(cfg, l, t, out, device); log('INFO', `${t.id}: ${r}`) }
    }, { message: `fleet: result ${claimed.id}` })
    await cmdDashboard(true)
  } while (loop)
}

async function cmdReview() {
  // A reviewer can run on any machine; don't require FLEET_DEVICE. If it's set,
  // use it to prefer that device's reviewer, otherwise fall back to any reviewer.
  const device = cfg.devicesById[process.env.FLEET_DEVICE] || null
  const loop = !!args.loop
  do {
    let task = null
    await store.transaction((l) => { task = claimReview(cfg, l) }, { message: 'fleet: claim-review' })
    if (!task) { log('INFO', 'nothing to review'); if (!loop) break; await sleep(15000); continue }
    const snap = await store.read()
    const res = executeReview(cfg, task, { device, ledgerUsageSnapshot: snap.usage, dryRun })
    await store.transaction((l) => {
      const t = l.tasks.find((x) => x.id === task.id)
      if (t) { const r = applyReview(cfg, l, t, res); log('INFO', `${t.id}: ${r}`) }
    }, { message: `fleet: review ${task.id}` })
    await cmdDashboard(true)
  } while (loop)
}

// Ingest the result of a human-assisted (queue) or GUI task: the person edited
// the task worktree (or hands us a patch), and we move it on to review.
async function cmdSubmit() {
  const id = args._[1]
  if (!id) die('usage: fleet submit <taskId> [--patch file.diff]')
  const snap = await store.read()
  const task = snap.tasks.find((t) => t.id === id)
  if (!task) die(`no such task ${id}`)
  const dir = path.join(REPO, task.worktree || `${cfg.paths.worktreeBase}/${id}`)
  if (args.patch) {
    try { execFileSync('git', ['apply', '--whitespace=nowarn', path.resolve(args.patch)], { cwd: dir, stdio: 'inherit' }) }
    catch { die(`failed to apply patch ${args.patch} in ${dir}`) }
  }
  await store.transaction((l) => {
    const t = l.tasks.find((x) => x.id === id)
    if (!t) die(`no such task ${id}`)
    if (t.status !== STATUS.AWAITING_EXEC) log('WARN', `${id} was ${t.status}, expected awaiting_exec`)
    touch(t, 'submitted', { status: STATUS.NEEDS_REVIEW })
    for (const q of l.humanQueue) if (q.taskId === id && q.kind === 'exec' && q.status === 'open') { q.status = 'answered'; q.answeredAt = nowIso() }
    l.events.push(event('submitted', { taskId: id }))
    console.log(`${id} → needs_review`)
  }, { message: `fleet: submit ${id}` })
  await cmdDashboard(true)
}

async function cmdTick() {
  await cmdAssign()
  await cmdRun()
}

// Read or set the fleet run mode (normal | high | max). With no argument it prints
// just the active mode name (machine-readable, used by start-all.ps1).
async function cmdMode() {
  const m = args._[1]
  if (!m) { console.log(resolveMode()); return }
  writeMode(m)
  const p = readModes()[m]
  console.log(`run mode set to "${m}"${p ? ` — ${p.label}: ${p.desc}` : ''}`)
}

// Read or set which machine this is (normal | high etc. is mode; this is HP|DELL).
// With no argument it prints just the active device id (machine-readable, used by
// start-all.ps1); with one it saves it to config/fleet-device.json.
async function cmdDevice() {
  const d = args._[1]
  if (!d) { console.log(resolveDevice() || '') ; return }
  writeDevice(cfg, d)
  console.log(`device set to "${d}" (${cfg.devicesById[d].label || d})`)
}

// Publish THIS machine's live CPU / memory into the shared ledger so the Autopilot
// dashboard (running on the other machine) can show this device's load. Writes to
// usage.__perf[device]; skips the write when the reading hasn't meaningfully moved
// (rounded CPU + memory unchanged within 5 min) so an idle machine doesn't churn
// the control branch every tick.
async function cmdHeartbeat() {
  const device = thisDevice(cfg)
  const loop = !!args.loop
  const everySec = Math.max(15, Number(process.env.FLEET_HEARTBEAT_SEC || 45))
  const bucket = (x) => (x == null ? -1 : Math.round(x / 10) * 10)
  do {
    const p = await samplePerf({ device: device.id, settleMs: 400 })
    await store.transaction((l) => {
      l.usage = l.usage || {}
      const hb = (l.usage.__perf = l.usage.__perf || {})
      const prev = hb[device.id]
      const fresh = prev && (Date.now() - new Date(prev.at).getTime()) < 300000
      if (fresh && bucket(prev.cpuPct) === bucket(p.cpuPct) && Math.round((prev.memUsedPct || 0) / 5) === Math.round((p.memUsedPct || 0) / 5)) {
        return // unchanged → no file diff → no commit/push
      }
      hb[device.id] = p
    }, { message: `fleet: heartbeat ${device.id}` })
    if (!loop) { log('INFO', `heartbeat ${device.id}: cpu ${p.cpuPct}% mem ${p.memUsedPct}%`); break }
    await sleep(everySec * 1000)
  } while (loop)
}

// Send a task back for review WITHOUT re-running the agent (its edits are still
// in the worktree). Use after a false-alarm changes_requested.
async function cmdCancel() {
  const id = args._[1]
  if (!id) die('usage: fleet cancel <taskId|id1,id2,...>')
  const ids = new Set(String(id).split(',').map((s) => s.trim()).filter(Boolean))
  await store.transaction((l) => {
    const before = l.tasks.length
    const removed = l.tasks.filter((t) => ids.has(t.id)).map((t) => t.id)
    l.tasks = l.tasks.filter((t) => !ids.has(t.id))
    for (const rid of removed) l.events.push(event('cancelled', { taskId: rid }))
    console.log(removed.length ? `cancelled: ${removed.join(', ')} (removed ${before - l.tasks.length} task(s))` : `no matching task for: ${[...ids].join(', ')}`)
  }, { message: `fleet: cancel ${[...ids].join(',')}` })
}

async function cmdRecheck() {
  const id = args._[1]
  if (!id) die('usage: fleet recheck <taskId>')
  await store.transaction((l) => {
    const t = l.tasks.find((x) => x.id === id)
    if (!t) die(`no task "${id}"`)
    touch(t, 'recheck', { status: STATUS.NEEDS_REVIEW })
    l.events.push(event('recheck', { taskId: id }))
    console.log(`${id} → needs_review (re-review without re-running the agent)`)
  }, { message: `fleet: recheck ${id}` })
}

async function cmdWhy() {
  const id = args._[1]
  if (!id) die('usage: fleet why <taskId>')
  const l = await store.read()
  const t = l.tasks.find((x) => x.id === id)
  if (!t) die(`no task "${id}"`)
  console.log(`\n${t.id} — ${t.title}`)
  console.log(`status: ${t.status}   agent: ${t.agent || '-'}   device: ${t.device || '-'}   attempts: ${t.attempts}`)
  if (t.review) {
    console.log(`\nreview by ${t.review.by} (${t.review.verdict}, severity ${t.review.severity || 'n/a'}):`)
    for (const n of t.review.notes || []) console.log(`  - ${n}`)
  }
  console.log(`\nrecent activity:`)
  for (const e of l.events.filter((e) => e.taskId === id).slice(-10)) {
    console.log(`  ${new Date(e.at).toLocaleTimeString()} ${e.kind} ${e.by || e.agent || ''} ${(e.notes || []).join(' | ') || e.reason || e.summary || ''}`)
  }
  console.log()
}

async function cmdAsk() {
  const l = await store.read()
  const open = l.humanQueue.filter((q) => q.status === 'open')
  if (!open.length) return console.log('human queue empty')
  for (const q of open) console.log(`${q.id} [${q.kind}] task=${q.taskId} agent=${q.agent}\n   ${q.text}\n`)
}

async function cmdAnswer() {
  const id = args._[1]
  const text = args._.slice(2).join(' ')
  if (!id || !text) die('usage: fleet answer <askId> "your answer"')
  await store.transaction((l) => {
    const q = l.humanQueue.find((x) => x.id === id)
    if (!q) die(`no such ask ${id}`)
    q.status = 'answered'; q.answer = text; q.answeredAt = nowIso()
    // Unblock its task: send it back to ready so a lane can pick it up with the answer.
    const t = l.tasks.find((x) => x.id === q.taskId)
    if (t && [STATUS.NEEDS_HUMAN, STATUS.BLOCKED].includes(t.status)) {
      t.description += `\n\n[human answer to "${q.text.slice(0, 80)}"]: ${text}`
      touch(t, 'human-answered', { status: STATUS.READY, device: null, agent: null })
    }
    l.events.push(event('answered', { askId: id, taskId: q.taskId }))
    console.log(`answered ${id}${t ? `, ${t.id} back to ready` : ''}`)
  }, { message: `fleet: answer ${id}` })
}

async function cmdDashboard(quiet = false) {
  const l = await store.read()
  const file = buildDashboard(cfg, l)
  if (!quiet) console.log('dashboard →', file)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
