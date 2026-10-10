// The scheduler: decides which agent on which device gets which task, respecting
// (1) rate limits / token budgets, (2) capability match, (3) cost (cheapest
// capable agent first), (4) per-device concurrency, (5) subscription-per-device
// split so two machines never drain one subscription's limit at once.
import { STATUS, isSchedulable, touch, event } from './ledger.mjs'
import { canAfford, resetAt } from './usage.mjs'

// Agents allowed to run on a device, that still have budget and match the task.
function candidateAgents(cfg, ledger, device, task, now) {
  const allowed = device.agents || []
  return cfg.workers
    .filter((a) => allowed.includes(a.id))
    .filter((a) => capMatch(a, task))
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

// Assign as many schedulable tasks as capacity and budgets allow.
// Returns the list of assignments made.
export function assign(cfg, ledger, { now = new Date() } = {}) {
  const byId = Object.fromEntries(ledger.tasks.map((t) => [t.id, t]))
  const queue = ledger.tasks
    .filter((t) => isSchedulable(t, byId))
    .sort((a, b) => a.priority - b.priority || new Date(a.createdAt) - new Date(b.createdAt))

  const assignments = []
  for (const device of cfg.devices) {
    let free = (device.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice) - activeCountForDevice(ledger, device.id)
    for (const task of queue) {
      if (free <= 0) break
      if (task.status === STATUS.ASSIGNED || task.status === STATUS.IN_PROGRESS) continue
      const cands = candidateAgents(cfg, ledger, device, task, now)
      if (!cands.length) continue
      const agent = cands[0]
      touch(task, 'assigned', { status: STATUS.ASSIGNED, device: device.id, agent: agent.id })
      ledger.events.push(event('assigned', { taskId: task.id, device: device.id, agent: agent.id }))
      assignments.push({ taskId: task.id, device: device.id, agent: agent.id })
      free--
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
