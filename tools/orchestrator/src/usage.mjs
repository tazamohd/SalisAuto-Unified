// Per-subscription usage + limit accounting. This is the brain that stops the
// "You're out of usage, resets at 3:55 PM" problem: before a task is assigned,
// the scheduler asks this module whether the agent can afford it right now.
import { nowIso } from './util.mjs'

// Compute the start of the current limit window for an agent, so we know when a
// counter should reset to zero.
function windowStart(agent, now = new Date()) {
  const w = agent.limits?.window || 'daily'
  if (w === 'daily') {
    const anchor = agent.limits.resetAnchor || '00:00'
    const [h, m] = anchor.split(':').map(Number)
    const d = new Date(now)
    d.setHours(h || 0, m || 0, 0, 0)
    if (d > now) d.setDate(d.getDate() - 1) // today's reset hasn't happened yet
    return d
  }
  if (w === 'monthly') {
    return new Date(now.getFullYear(), now.getMonth(), 1)
  }
  // rolling windows (e.g. "5h") reset per-record, handled in getCounter below.
  return null
}

function windowMs(agent) {
  const w = agent.limits?.window || 'daily'
  const m = /^(\d+)h$/.exec(w)
  if (m) return Number(m[1]) * 3600_000
  if (w === 'daily') return 24 * 3600_000
  if (w === 'monthly') return 31 * 24 * 3600_000
  return 24 * 3600_000
}

// usageDoc: { [agentId]: { windowStartedAt, tokens, requests, blockedUntil } }
export function getCounter(usageDoc, agent, now = new Date()) {
  const rec = usageDoc[agent.id] || { windowStartedAt: null, tokens: 0, requests: 0, blockedUntil: null }
  const w = agent.limits?.window || 'daily'

  if (/^(\d+)h$/.test(w)) {
    // Rolling window: if the window elapsed since it started, reset.
    if (rec.windowStartedAt && now - new Date(rec.windowStartedAt) >= windowMs(agent)) {
      return { windowStartedAt: null, tokens: 0, requests: 0, blockedUntil: null }
    }
    return rec
  }

  // Fixed window (daily/monthly): reset if we've crossed the anchor boundary.
  const start = windowStart(agent, now)
  if (!rec.windowStartedAt || new Date(rec.windowStartedAt) < start) {
    return { windowStartedAt: start.toISOString(), tokens: 0, requests: 0, blockedUntil: null }
  }
  return rec
}

export function resetAt(usageDoc, agent, now = new Date()) {
  const rec = getCounter(usageDoc, agent, now)
  const w = agent.limits?.window || 'daily'
  if (/^(\d+)h$/.test(w)) {
    const started = rec.windowStartedAt ? new Date(rec.windowStartedAt) : now
    return new Date(started.getTime() + windowMs(agent))
  }
  const start = windowStart(agent, now)
  const next = new Date(start)
  if (w === 'monthly') next.setMonth(next.getMonth() + 1)
  else next.setDate(next.getDate() + 1)
  return next
}

// Can this agent afford `estimatedTokens` right now, keeping reservePct headroom?
export function canAfford(usageDoc, agent, estimatedTokens, reservePct = 10, now = new Date()) {
  const rec = getCounter(usageDoc, agent, now)
  if (rec.blockedUntil && new Date(rec.blockedUntil) > now) return false
  const budget = agent.limits?.tokenBudget ?? Infinity
  const reqBudget = agent.limits?.requestBudget ?? Infinity
  const usableTokens = budget * (1 - reservePct / 100)
  if (rec.tokens + estimatedTokens > usableTokens) return false
  if (rec.requests + 1 > reqBudget) return false
  return true
}

// Record consumption after a run. `blockedUntil` is set when the CLI itself
// reported a rate-limit (parsed by the runner), overriding our estimate.
export function record(usageDoc, agent, { tokens = 0, requests = 1, blockedUntil = null } = {}, now = new Date()) {
  const rec = getCounter(usageDoc, agent, now)
  const next = {
    windowStartedAt: rec.windowStartedAt || now.toISOString(),
    tokens: rec.tokens + tokens,
    requests: rec.requests + requests,
    blockedUntil: blockedUntil || rec.blockedUntil || null,
    updatedAt: nowIso(),
  }
  usageDoc[agent.id] = next
  return next
}

// A compact view for the dashboard.
export function summary(usageDoc, agent, now = new Date()) {
  const rec = getCounter(usageDoc, agent, now)
  const budget = agent.limits?.tokenBudget ?? 0
  return {
    agent: agent.id,
    label: agent.label,
    tokens: rec.tokens,
    tokenBudget: budget,
    pct: budget ? Math.round((rec.tokens / budget) * 100) : 0,
    requests: rec.requests,
    requestBudget: agent.limits?.requestBudget ?? 0,
    blockedUntil: rec.blockedUntil,
    resetsAt: resetAt(usageDoc, agent, now).toISOString(),
  }
}
