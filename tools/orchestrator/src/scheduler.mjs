// The scheduler: decides which agent on which device gets which task, respecting
// (1) rate limits / token budgets, (2) capability match, (3) cost (cheapest
// capable agent first), (4) per-device concurrency, (5) subscription-per-device
// split so two machines never drain one subscription's limit at once.
import { STATUS, isSchedulable, touch, event } from './ledger.mjs'
import { canAfford, resetAt } from './usage.mjs'

// Per-agent concurrency cap: how many tasks one subscription may run at once.
// Keeping this low (default 2) makes the scheduler SPREAD a device's slots across
// different lanes (glm + opencode + gemini all at once) instead of stacking them
// on the single cheapest lane — real parallelism = faster throughput.
function agentCap(cfg, agent) {
  return agent.maxConcurrent ?? cfg.scheduler.maxPerAgent ?? 2
}

// Agents allowed to run on a device, that still have budget, match the task, and
// are under their per-agent concurrency cap. `load` is the live count of tasks
// already assigned/running per agent (including ones placed earlier this pass).
function candidateAgents(cfg, ledger, device, task, now, load = {}) {
  const allowed = device.agents || []
  return cfg.workers
    .filter((a) => allowed.includes(a.id))
    .filter((a) => capMatch(a, task))
    .filter((a) => (load[a.id] || 0) < agentCap(cfg, a))
    .filter((a) => canAfford(ledger.usage, a, task.estimatedTokens, cfg.scheduler.reserveBudgetPct, now))
    .sort((a, b) => {
      // Soft routing hint: a task's preferredAgent wins when it's a candidate here
      // (allowed on this device, capable, in budget). If it isn't, we fall through
      // to the normal cost/LRU order so work still flows — max subscription use.
      if (task.preferredAgent) {
        if (a.id === task.preferredAgent && b.id !== task.preferredAgent) return -1
        if (b.id === task.preferredAgent && a.id !== task.preferredAgent) return 1
      }
      if (cfg.scheduler.preferCheapestCapableAgent && a.costTier !== b.costTier) return a.costTier - b.costTier
      // tie-break: least-recently-used by request count keeps lanes balanced
      const au = ledger.usage[a.id]?.requests || 0
      const bu = ledger.usage[b.id]?.requests || 0
      return au - bu
    })
}

function capMatch(agent, task) {
  if (!task.capabilities?.length) return true // untagged task: any worker
  return task.capabilities.some((c) => (agent.capabilities || []).includes(c))
}

function activeCountForDevice(ledger, deviceId) {
  return ledger.tasks.filter((t) => t.device === deviceId && [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(t.status)).length
}

// Live per-agent load: tasks already assigned or running, keyed by agent id.
function agentLoadMap(ledger) {
  const m = {}
  for (const t of ledger.tasks) {
    if (t.agent && [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(t.status)) m[t.agent] = (m[t.agent] || 0) + 1
  }
  return m
}

// Assign as many schedulable tasks as capacity and budgets allow. Two passes:
//   Pass 1 honors each task's preferredAgent on that agent's home device, so a
//   task pinned to a DELL lane is never stolen by an HP lane just because HP is
//   iterated first. Pass 2 fills remaining capacity with normal cheapest-capable
//   routing (this is where a pinned task falls back if its lane was full / broke).
// Returns the list of assignments made.
export function assign(cfg, ledger, { now = new Date() } = {}) {
  const byId = Object.fromEntries(ledger.tasks.map((t) => [t.id, t]))
  const queue = ledger.tasks
    .filter((t) => isSchedulable(t, byId))
    .sort((a, b) => a.priority - b.priority || new Date(a.createdAt) - new Date(b.createdAt))

  const assignments = []
  const free = Object.fromEntries(cfg.devices.map((d) => [d.id, (d.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice) - activeCountForDevice(ledger, d.id)]))
  const load = agentLoadMap(ledger) // per-agent concurrency, updated as we place
  const deviceOf = (agentId) => cfg.devices.find((d) => (d.agents || []).includes(agentId))
  const pending = (t) => t.status !== STATUS.ASSIGNED && t.status !== STATUS.IN_PROGRESS
  const place = (task, agent, device) => {
    touch(task, 'assigned', { status: STATUS.ASSIGNED, device: device.id, agent: agent.id })
    ledger.events.push(event('assigned', { taskId: task.id, device: device.id, agent: agent.id }))
    assignments.push({ taskId: task.id, device: device.id, agent: agent.id })
    free[device.id]--
    load[agent.id] = (load[agent.id] || 0) + 1
  }

  // Pass 1 — preferredAgent on its home device (respecting its per-agent cap).
  for (const task of queue) {
    if (!pending(task) || !task.preferredAgent) continue
    const agent = cfg.agentsById[task.preferredAgent]
    const device = deviceOf(task.preferredAgent)
    if (!agent || !device || free[device.id] <= 0) continue
    if (!capMatch(agent, task)) continue
    if ((load[agent.id] || 0) >= agentCap(cfg, agent)) continue
    if (!canAfford(ledger.usage, agent, task.estimatedTokens, cfg.scheduler.reserveBudgetPct, now)) continue
    place(task, agent, device)
  }

  // Pass 2 — fill remaining capacity, spreading across lanes (per-agent cap).
  for (const device of cfg.devices) {
    for (const task of queue) {
      if (free[device.id] <= 0) break
      if (!pending(task)) continue
      const cands = candidateAgents(cfg, ledger, device, task, now, load)
      if (!cands.length) continue
      place(task, cands[0], device)
    }
  }
  return assignments
}

// Why is a task not getting assigned? Explains the blockers for `fleet status`.
export function diagnose(cfg, ledger, task, now = new Date()) {
  const byId = Object.fromEntries(ledger.tasks.map((t) => [t.id, t]))
  if (!isSchedulable(task, byId)) {
    const unmet = (task.dependsOn || []).filter((d) => {
      const dep = byId[d]
      return !dep || ![STATUS.PUSHED, STATUS.DONE].includes(dep.status)
    })
    if (unmet.length) return `waiting on dependencies: ${unmet.join(', ')}`
    return `status is ${task.status} (not ready)`
  }
  const reasons = []
  for (const device of cfg.devices) {
    const allowed = (device.agents || []).map((id) => cfg.agentsById[id]).filter(Boolean)
    for (const a of allowed) {
      if (!capMatch(a, task)) continue
      if (!canAfford(ledger.usage, a, task.estimatedTokens, cfg.scheduler.reserveBudgetPct, now)) {
        reasons.push(`${a.id} out of budget (resets ${resetAt(ledger.usage, a, now).toISOString()})`)
      }
    }
  }
  const capAgents = cfg.workers.filter((a) => capMatch(a, task))
  if (!capAgents.length) return `no worker has capabilities [${task.capabilities.join(', ')}]`
  return reasons.length ? reasons.join('; ') : 'capacity full on all devices'
}
