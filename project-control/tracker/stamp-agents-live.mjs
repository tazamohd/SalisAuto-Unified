/** Stamps project-control/AGENTS_LIVE.json from ruflo's own agent registry.
 *
 *      node project-control/tracker/stamp-agents-live.mjs [--dry-run]
 *
 *  AGENTS_LIVE.json's own note says what this exists to fix: the file is
 *  written by hand when an agent launches and when it lands, and twice now
 *  nobody wrote it again. A ledger nobody rewrites does not go quiet, it goes
 *  wrong — it keeps asserting the last thing it was told, and the deck keeps
 *  drawing it. Agent 03 read `running` for three weeks after it had finished.
 *  A machine writing the stamp is the only durable answer to that.
 *
 *  WHAT IT WRITES, AND WHAT IT REFUSES TO TOUCH
 *
 *  Only the three things a machine can know: the top-level `asOf`, and each
 *  matched agent's `state`, `startedAt` and `finishedAt`. Everything else in
 *  that file is human judgement written by whoever ran the wave — `wave`,
 *  `waveName`, `waveNote`, `shared`, and per agent `scope`, `owns`, `blocks`
 *  and `notes`. Those are not derivable from a process registry and this
 *  script must never overwrite them.
 *
 *  A ring slot with no matching ruflo agent is left exactly as it stands. That
 *  is deliberate: ruflo not knowing about an agent is not evidence the agent
 *  stopped, and silently demoting a recorded `done` to `queued` would lose the
 *  history this file exists to keep.
 *
 *  WHERE THE TRUTH COMES FROM
 *
 *  The same sources ruflo's own `swarm status` reads, in the same order, from
 *  v3/@claude-flow/cli/src/commands/swarm.ts:
 *
 *    1. .swarm/agents/<id>.json        one file per agent
 *    2. .claude-flow/agents.json       hive agents, merged over
 *    3. .claude-flow/agents/store.json the canonical registry
 *
 *  Their records agree on the two fields used here, `status` and a creation
 *  time. ruflo counts `active`, `running` and `busy` as working and drops
 *  `terminated`; this script follows that reading rather than inventing one.
 *  Note that ruflo's `agent spawn` does not write (1) — its own issue #2799 —
 *  so (3) is what a spawned agent actually lands in.
 *
 *  .claude-flow/swarm/swarm-state.json is NOT read: its `agents` field is an
 *  array of id strings with no status, so it cannot answer the question.
 *
 *  NO REGISTRY MEANS NO STAMP
 *
 *  With no ruflo registry at all the script refuses and exits 1 rather than
 *  bumping `asOf`. A fresh stamp asserts "this was checked against reality
 *  just now"; writing one having checked nothing is the same failure as a
 *  screen rendering a total it did not compute, which is the rule the deck's
 *  own header sets.
 *
 *  MATCHING
 *
 *  A ruflo agent is matched to a ring slot by its `name`, against the slot's
 *  `id` ("03") or its `name` ("Integration & Release"), case-insensitively and
 *  ignoring surrounding space. Nothing is inferred from an agent's type or its
 *  generated id: a wrong match would write one agent's state onto another's
 *  row. Unmatched agents are reported by name and change nothing.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')
const livePath = path.join(repo, 'project-control/AGENTS_LIVE.json')
const dryRun = process.argv.includes('--dry-run')

const readJson = (p) => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return null }
}

/** Every agent ruflo knows about, by the precedence its own swarm status uses.
 *  Later sources merge over earlier ones by agent id, so a hive record and a
 *  store record for one agent do not become two agents. */
function rufloAgents() {
  const byId = new Map()
  const put = (id, rec) => { if (id) byId.set(String(id), rec) }

  const perAgentDir = path.join(repo, '.swarm/agents')
  if (fs.existsSync(perAgentDir)) {
    for (const f of fs.readdirSync(perAgentDir).filter(n => n.endsWith('.json'))) {
      const r = readJson(path.join(perAgentDir, f))
      if (r) put(r.agentId || r.id || path.basename(f, '.json'), r)
    }
  }
  for (const rel of ['.claude-flow/agents.json', '.claude-flow/agents/store.json']) {
    const store = readJson(path.join(repo, rel))
    if (store && store.agents && typeof store.agents === 'object') {
      for (const [id, r] of Object.entries(store.agents)) if (r) put(r.agentId || id, r)
    }
  }
  return [...byId.values()]
}

/** ruflo's reading of its own status field, not a new one. `terminated` is the
 *  only status that means the agent is gone; an agent that merely has no task
 *  right now is idle, which is neither running nor finished. */
function stateOf(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'active' || s === 'running' || s === 'busy') return 'running'
  if (s === 'terminated' || s === 'completed' || s === 'done') return 'done'
  if (s === 'idle' || s === 'registered' || s === 'queued' || s === 'initialized') return 'queued'
  return null
}

const norm = (v) => String(v == null ? '' : v).trim().toLowerCase()

/** A slot only ever moves forward: queued -> running -> done. ruflo reporting
 *  an agent `idle` is not evidence that finished work came undone — an idle
 *  agent is one registered with no task in hand, which is exactly what a
 *  landed agent looks like to a process registry. Demoting a recorded `done`
 *  to `queued` on that reading would erase the history this file exists to
 *  keep, and would do it silently on every run. A backwards move is reported
 *  as a disagreement instead, and the human record stands. */
const RANK = { queued: 0, running: 1, done: 2 }
const advances = (from, to) => (RANK[to] ?? -1) > (RANK[from] ?? -1)

const live = readJson(livePath)
if (!live || !Array.isArray(live.agents)) {
  console.error(`stamp: ${path.relative(repo, livePath)} is missing or has no agents array`)
  process.exit(1)
}

const found = rufloAgents()
if (found.length === 0) {
  console.error('stamp: ruflo has no agent registry here — nothing was checked, so nothing is stamped.')
  console.error('       Looked in .swarm/agents/, .claude-flow/agents.json, .claude-flow/agents/store.json.')
  console.error('       Start a swarm and spawn its agents first; asOf is left as it was.')
  process.exit(1)
}

const slotKeys = new Map()
for (const slot of live.agents) {
  slotKeys.set(norm(slot.id), slot)
  if (slot.name) slotKeys.set(norm(slot.name), slot)
}

const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
const changes = []
const unmatched = []
const held = []

for (const agent of found) {
  const slot = slotKeys.get(norm(agent.name))
  if (!slot) { unmatched.push(agent.name || agent.agentId || '(unnamed)'); continue }
  const next = stateOf(agent.status)
  if (next === null) { unmatched.push(`${agent.name} (status "${agent.status}" has no mapping)`); continue }

  const was = slot.state
  if (was !== next && !advances(was, next)) {
    held.push(`${slot.id} ${slot.name}: ledger says ${was}, ruflo says ${next} — ledger kept`)
    continue
  }
  if (was !== next) { changes.push(`${slot.id} ${slot.name}: ${was} -> ${next}`); slot.state = next }
  /* Keep the first launch time rather than restamping it on every run: a
   * restart is not a new start, and the wave panel measures age from this. */
  if (next === 'running' && !slot.startedAt && agent.createdAt) slot.startedAt = agent.createdAt
  /* finishedAt is when the finish was observed. On the run that sees the
   * transition that is now, and it replaces whatever was there: a slot can
   * carry a finishedAt from an earlier cycle, and keeping it would leave an
   * agent claiming it finished before the startedAt beside it. A slot already
   * recorded `done` keeps its existing time, which is likely a human's and is
   * better evidence of when the work actually landed than this run is. */
  if (next === 'done' && (was !== next || !slot.finishedAt)) slot.finishedAt = now
  /* An agent that is running again has not finished; a stale finishedAt beside
   * a running state is the contradiction this file keeps producing by hand. */
  if (next === 'running' && slot.finishedAt) { delete slot.finishedAt; changes.push(`${slot.id} ${slot.name}: cleared finishedAt, it is running again`) }
}

/* Matching nothing is not the same as finding nothing changed. `asOf` is the
 * claim "the ring was checked against reality just now", and the deck trusts
 * it for a day before it stops believing a `running` state. If no ruflo agent
 * mapped to any slot — the whole team named off-scheme, say — then no slot was
 * checked, and bumping the stamp would manufacture confidence out of a naming
 * mistake. Refuse, and say which names were seen. */
const matched = found.length - unmatched.length
if (matched === 0) {
  for (const u of unmatched) console.error(`    ${u}`)
  console.error(`stamp: ${found.length} ruflo agent(s) read but none matched a ring slot, so no slot was`)
  console.error('       checked and asOf is left as it was. Name each ruflo agent after the ring slot')
  console.error('       id ("04") or name ("UI Foundation") it is working as.')
  process.exit(1)
}

const prevAsOf = live.asOf
live.asOf = now

for (const c of changes) console.log(`  ${c}`)
if (held.length) {
  console.log(`  ${held.length} slot(s) where ruflo disagrees with the ledger and the ledger stands:`)
  for (const h of held) console.log(`    ${h}`)
}
if (unmatched.length) {
  console.log(`  ${unmatched.length} ruflo agent(s) matched no ring slot and changed nothing:`)
  for (const u of unmatched) console.log(`    ${u}`)
  console.log('    Name a ruflo agent after a ring slot id or name for it to be stamped.')
}
console.log(`stamp: ${found.length} ruflo agent(s) read, ${changes.length} change(s), asOf ${prevAsOf} -> ${now}`)

if (dryRun) { console.log('stamp: --dry-run, nothing written'); process.exit(0) }
fs.writeFileSync(livePath, JSON.stringify(live, null, 2) + '\n')
console.log(`stamp: wrote ${path.relative(repo, livePath)} — rebuild the deck to show it`)
