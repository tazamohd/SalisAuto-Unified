// Generates a self-contained dashboard.html from the current ledger — no build
// step, no external scripts, opens straight in a browser on either device.
// Follows the repo convention (template with tokens replaced by embedded JSON).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { summary as usageSummary } from '../src/usage.mjs'
import { diagnose } from '../src/scheduler.mjs'
import { STATUS } from '../src/ledger.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))

export function buildDashboard(cfg, ledger) {
  const now = new Date()
  const budgets = cfg.agents.map((a) => ({ ...usageSummary(ledger.usage, a, now), kind: a.kind, costTier: a.costTier }))
  const lanes = cfg.devices.map((d) => ({
    id: d.id, label: d.label, agents: d.agents, reviewers: d.reviewers || [], maxConcurrent: d.maxConcurrent,
    active: ledger.tasks.filter((t) => t.device === d.id && [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(t.status)).map((t) => ({ id: t.id, title: t.title, agent: t.agent, status: t.status })),
  }))
  const waiting = ledger.tasks
    .filter((t) => [STATUS.READY, STATUS.CHANGES_REQUESTED].includes(t.status))
    .map((t) => ({ id: t.id, title: t.title, priority: t.priority, reason: diagnose(cfg, ledger, t, now) }))

  const data = {
    generatedAt: now.toISOString(),
    store: cfg.store.active,
    permissions: cfg.permissions.mode,
    counts: countByStatus(ledger.tasks),
    tasks: ledger.tasks.map((t) => ({ id: t.id, title: t.title, sprint: t.sprint, status: t.status, device: t.device, agent: t.agent, reviewer: t.review?.by || null, priority: t.priority, pr: t.pr || null, attempts: t.attempts, updatedAt: t.updatedAt })),
    budgets, lanes, waiting,
    humanQueue: ledger.humanQueue.filter((q) => q.status === 'open'),
    events: ledger.events.slice(-40).reverse(),
  }

  let html = fs.readFileSync(path.join(HERE, 'template.html'), 'utf8')
  html = html.replace('__DATA__', JSON.stringify(data))
  const out = path.join(HERE, 'dashboard.html')
  fs.writeFileSync(out, html)
  return out
}

function countByStatus(tasks) {
  const c = {}
  for (const t of tasks) c[t.status] = (c[t.status] || 0) + 1
  return c
}
