// The runner. Runs on each device. Split into three phases so the long CLI run
// never holds the store lock:
//
//   claimOne(cfg, ledger, device)        [LOCKED]   pick an ASSIGNED task for
//                                                    this device, mark IN_PROGRESS.
//   executeTask(cfg, task, device)       [UNLOCKED] worktree + invoke the CLI,
//                                                    return a plain outcome object.
//   applyOutcome(cfg, ledger, task, out) [LOCKED]   record usage, queue questions,
//                                                    set the next status.
//
// The runner NEVER commits or pushes — only the review gate does, after approval.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { REPO, log } from './util.mjs'
import { STATUS, touch, event, humanAsk } from './ledger.mjs'
import { buildWorkerPrompt, parseResult } from './prompt.mjs'
import { record } from './usage.mjs'
import { runExec } from './exec/index.mjs'

function git(args, cwd = REPO) { return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim() }
function gitTry(args, cwd = REPO) {
  try { return { ok: true, out: git(args, cwd) } } catch (e) { return { ok: false, out: (e.stderr || e.message).toString() } }
}

// [LOCKED] Claim the next assigned task for this device.
export function claimOne(cfg, ledger, device) {
  const task = ledger.tasks.find((t) => t.device === device.id && t.status === STATUS.ASSIGNED)
  if (!task) return null
  touch(task, 'started', { status: STATUS.IN_PROGRESS })
  ledger.events.push(event('in_progress', { taskId: task.id, agent: task.agent, device: device.id }))
  return task
}

function ensureTaskWorktree(cfg, task) {
  const base = cfg.review?.baseBranch || 'main'
  const remote = cfg.store.git?.remote || 'origin'
  const branch = task.branch || `fleet/${task.id}`
  const dir = path.join(REPO, cfg.paths.worktreeBase, task.id)
  if (!fs.existsSync(path.join(dir, '.git'))) {
    gitTry(['fetch', remote, base])
    fs.mkdirSync(path.dirname(dir), { recursive: true })
    const baseRef = gitTry(['rev-parse', '--verify', `${remote}/${base}`]).ok ? `${remote}/${base}` : base
    git(['worktree', 'add', '-B', branch, dir, baseRef])
  }
  return { dir, branch }
}

// [UNLOCKED] Execute the task through the agent's execution adapter
// (cli / api / queue / gui). Returns a plain outcome; mutates no ledger.
export async function executeTask(cfg, task, device, { dryRun = false } = {}) {
  const agent = cfg.agentsById[task.agent]
  if (!agent) return { outcome: 'blocked', reason: `unknown agent ${task.agent}` }

  const { dir, branch } = ensureTaskWorktree(cfg, task)
  const worktree = path.relative(REPO, dir)
  const prompt = buildWorkerPrompt(task, { permissionMode: cfg.permissions.mode })

  if (dryRun) return { outcome: 'dry-run', worktree, branch, tokens: 0 }

  log('INFO', `running ${task.id} with ${agent.id} (${agent.exec?.kind || cfg.execution?.defaultKind || 'cli'}) on ${device.id}`)
  const ex = await runExec(cfg, agent, prompt, dir, task)

  if (ex.kind === 'unconfigured') return { outcome: 'unconfigured', worktree, branch, agentId: agent.id, reason: ex.reason }
  if (ex.kind === 'pending') return { outcome: 'pending', worktree, branch, note: ex.note }

  const out = `${ex.stdout}\n${ex.error || ''}`
  const result = parseResult(ex.stdout)
  return {
    outcome: result?.outcome || (ex.code === 0 ? 'done' : 'blocked'),
    worktree, branch,
    tokens: ex.tokens ?? task.estimatedTokens,
    rateLimited: ex.rateLimited,
    code: ex.code,
    summary: result?.summary || ex.error || `exit ${ex.code}`,
    files: result?.files || [],
    questions: result?.questions || [],
  }
}

// [LOCKED] Fold the outcome back into the ledger.
export function applyOutcome(cfg, ledger, task, out, device) {
  const agent = cfg.agentsById[task.agent]
  if (out.worktree) task.worktree = out.worktree
  if (out.branch) task.branch = out.branch

  if (out.outcome === 'dry-run') {
    record(ledger.usage, agent, { tokens: 0, requests: 0 })
    touch(task, 'dry-run', {})
    ledger.events.push(event('dry-run', { taskId: task.id, agent: agent?.id, device: device.id }))
    return 'dry-run'
  }

  if (out.outcome === 'unconfigured') {
    ledger.humanQueue.push(humanAsk({
      taskId: task.id, agent: out.agentId, device: device.id, kind: 'blocker',
      text: out.reason || `Agent "${out.agentId}" is not configured yet (config/agents.json). Fill it in, then re-run.`,
    }))
    touch(task, 'needs-config', { status: STATUS.NEEDS_HUMAN })
    ledger.events.push(event('needs_human', { taskId: task.id, reason: 'agent-unconfigured' }))
    return 'needs_human'
  }

  if (out.outcome === 'pending') {
    // Human-assisted (queue) or GUI lane: parked until a person submits the result.
    ledger.humanQueue.push(humanAsk({
      taskId: task.id, agent: task.agent, device: device.id, kind: 'exec',
      text: out.note || `Run this task in ${agent?.label || task.agent} and submit with: fleet submit ${task.id}`,
    }))
    touch(task, 'awaiting-exec', { status: STATUS.AWAITING_EXEC })
    ledger.events.push(event('awaiting_exec', { taskId: task.id, agent: task.agent, device: device.id }))
    return 'awaiting_exec'
  }

  record(ledger.usage, agent, {
    tokens: out.tokens || 0,
    requests: 1,
    blockedUntil: out.rateLimited ? new Date(Date.now() + rateLimitParkMs(agent)).toISOString() : null,
  })
  for (const q of out.questions || []) {
    ledger.humanQueue.push(humanAsk({ taskId: task.id, agent: agent.id, device: device.id, kind: q.kind, text: q.text, options: q.options }))
  }

  if (out.rateLimited && out.outcome !== 'done') {
    touch(task, 'rate-limited', { status: STATUS.READY, device: null, agent: null })
    ledger.events.push(event('rate_limited', { taskId: task.id, agent: agent.id }))
    return 'rate_limited'
  }
  if (out.outcome === 'needs_human') {
    touch(task, 'agent-asked', { status: STATUS.NEEDS_HUMAN })
    ledger.events.push(event('needs_human', { taskId: task.id, agent: agent.id, summary: out.summary }))
    return 'needs_human'
  }
  if (out.outcome === 'blocked') {
    task.attempts = (task.attempts || 0) + 1
    touch(task, 'blocked', { status: STATUS.BLOCKED })
    ledger.events.push(event('blocked', { taskId: task.id, reason: out.summary }))
    return 'blocked'
  }

  touch(task, 'completed-by-agent', { status: STATUS.NEEDS_REVIEW, review: null })
  ledger.events.push(event('needs_review', { taskId: task.id, agent: agent.id, summary: out.summary, files: out.files }))
  return 'needs_review'
}

function rateLimitParkMs(agent) {
  const m = /^(\d+)h$/.exec(agent.limits?.window || 'daily')
  return m ? Number(m[1]) * 3600_000 : 3600_000
}
