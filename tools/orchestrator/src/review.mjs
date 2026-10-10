// The review gate. Three phases, same lock discipline as the runner:
//
//   claimReview(cfg, ledger)              [LOCKED]   take a NEEDS_REVIEW task,
//                                                    mark IN_REVIEW.
//   executeReview(cfg, task, device)      [UNLOCKED] static gates (free) + model
//                                                    reviewer; on approve commit,
//                                                    push, open draft PR.
//   applyReview(cfg, ledger, task, res)   [LOCKED]   record usage, set status.
//
// This gate is the ONLY component that commits or pushes, and only after approval.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { REPO, log } from './util.mjs'
import { STATUS, touch, event } from './ledger.mjs'
import { buildReviewerPrompt, parseResult } from './prompt.mjs'
import { isConfigured } from './invoke.mjs'
import { runCli } from './exec/cli.mjs'
import { record, canAfford } from './usage.mjs'

function git(args, cwd) { return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim() }
function gitTry(args, cwd) {
  try { return { ok: true, out: git(args, cwd) } } catch (e) { return { ok: false, out: (e.stderr || e.message).toString() } }
}

function worktreeDir(cfg, task) {
  return task.worktree ? path.join(REPO, task.worktree) : path.join(REPO, cfg.paths.worktreeBase, task.id)
}

// [LOCKED] Claim a task needing review.
export function claimReview(cfg, ledger) {
  const task = ledger.tasks.find((t) => t.status === STATUS.NEEDS_REVIEW)
  if (!task) return null
  touch(task, 'review-started', { status: STATUS.IN_REVIEW })
  ledger.events.push(event('in_review', { taskId: task.id }))
  return task
}

function diffAgainstBase(cfg, dir) {
  const base = cfg.review?.baseBranch || 'main'
  const remote = cfg.store.git?.remote || 'origin'
  const baseRef = gitTry(['rev-parse', '--verify', `${remote}/${base}`], dir).ok ? `${remote}/${base}` : base
  gitTry(['add', '-A'], dir)
  return { base, baseRef, diff: gitTry(['diff', '--cached', baseRef], dir).out || '' }
}

// Repo-relative paths touched by a diff (from the `+++ b/<path>` lines).
function changedFiles(diff) {
  const out = []
  for (const line of diff.split('\n')) {
    const m = /^\+\+\+ b\/(.+)$/.exec(line)
    if (m && m[1] !== '/dev/null') out.push(m[1])
  }
  return out
}

function runStaticGates(cfg, dir) {
  return (cfg.review.staticGates || []).map((cmd) => {
    const res = spawnSync(cmd, { cwd: dir, shell: true, encoding: 'utf8', timeout: 10 * 60_000, maxBuffer: 32 * 1024 * 1024 })
    return { cmd, ok: res.status === 0, out: (res.stdout || '') + (res.stderr || '') }
  })
}

function pickReviewer(cfg, ledger, device) {
  const prefer = (device?.reviewers || cfg.review.reviewers || []).map((id) => cfg.agentsById[id]).filter(Boolean)
  const all = [...prefer, ...cfg.reviewers.filter((r) => !prefer.includes(r))]
  return all.find((r) => isConfigured(r) && canAfford(ledger.usage, r, 200000, cfg.scheduler.reserveBudgetPct)) || all[0] || null
}

// [UNLOCKED] Review the task. Does the git push on approve. Returns a plain result.
export function executeReview(cfg, task, { device, ledgerUsageSnapshot, dryRun = false } = {}) {
  const dir = worktreeDir(cfg, task)
  if (!fs.existsSync(path.join(dir, '.git'))) {
    return { decision: 'changes_requested', by: 'gate', notes: [`no workspace for this task on this machine (${path.relative(REPO, dir)}). Run the task here first: ready -> assign -> run.`] }
  }
  const { baseRef, diff } = diffAgainstBase(cfg, dir)

  if (!diff.trim()) {
    return { decision: 'changes_requested', by: 'gate', notes: ['no diff vs base — the agent produced no change'] }
  }

  // Stage 1: static gates (free) — only when the change touches paths the gates
  // cover (default app/). A docs-only or tooling-only change skips the UI gates.
  const gatePaths = cfg.review.staticGatePaths || ['app/']
  const changed = changedFiles(diff)
  const touchesGated = changed.some((f) => gatePaths.some((p) => f.startsWith(p)))
  if (cfg.review.requireStaticGates && touchesGated) {
    const results = runStaticGates(cfg, dir)
    // A gate that CRASHED (missing deps / not a clean violation) is a setup issue,
    // not a real failure — flag it but don't block. A clean non-zero exit blocks.
    const crashed = (out) => /cannot find module|module_not_found|err_module_not_found|node\.js v\d/i.test(out)
    const realFails = results.filter((g) => !g.ok && !crashed(g.out))
    const crashes = results.filter((g) => !g.ok && crashed(g.out))
    if (realFails.length) {
      return {
        decision: 'changes_requested', by: 'static-gates',
        notes: realFails.map((g) => `static gate failed: ${g.cmd} — ${g.out.split('\n').filter(Boolean).slice(-2).join(' ').slice(0, 160)}`),
      }
    }
    if (crashes.length) log('WARN', `static gates could not run (missing deps?): ${crashes.map((g) => g.cmd).join(', ')} — skipped`)
  }

  // Stage 2: model reviewer.
  const reviewer = pickReviewer(cfg, { usage: ledgerUsageSnapshot || {} }, device)

  // FLEET_SKIP_REVIEWER bypasses the model reviewer and approves on static gates
  // alone. For trusted/low-risk changes or bring-up testing — not for normal use.
  if (process.env.FLEET_SKIP_REVIEWER) {
    return finalizeApprove(cfg, task, { by: 'gates-only (reviewer skipped)', notes: ['FLEET_SKIP_REVIEWER set: approved on static gates'], severity: 'none', reviewerId: null, tokens: 0, rateLimited: false, dryRun })
  }

  if (!reviewer) return { decision: 'no-reviewer', notes: ['no reviewer configured'] }

  let verdict = { verdict: 'approve', notes: ['static gates passed'], severity: 'none' }
  let tokens = 0, rateLimited = false
  if (!dryRun && isConfigured(reviewer)) {
    // Route through runCli (the exec layer) so the reviewer's env overrides apply —
    // notably ANTHROPIC_* = null, which makes `claude` use the claude.ai login
    // instead of an org API key (that key 400s with "not scoped to a workspace").
    // invokeCli alone ignores agent.env, so the reviewer was always using the wrong
    // credential. runCli is synchronous for cli-kind agents (both reviewers are).
    const run = runCli(reviewer, buildReviewerPrompt(task, diff.slice(0, 120_000)), dir)
    tokens = run.tokens ?? 150000
    rateLimited = !!run.rateLimited
    const parsed = parseResult(run.stdout || '')
    verdict = parsed || { verdict: 'changes_requested', notes: ['reviewer produced no parseable verdict'], severity: 'low' }
  } else if (!isConfigured(reviewer)) {
    verdict = { verdict: 'approve', notes: [`reviewer ${reviewer.id} not configured — approved on static gates only`], severity: 'none' }
  }

  if (verdict.verdict !== 'approve') {
    return { decision: 'changes_requested', by: reviewer.id, reviewerId: reviewer.id, tokens, rateLimited, notes: verdict.notes || [], severity: verdict.severity }
  }
  return finalizeApprove(cfg, task, { by: reviewer.id, reviewerId: reviewer.id, tokens, rateLimited, notes: verdict.notes || [], severity: verdict.severity, dryRun })
}

// Commit the agent's work, push its branch, open a draft PR. Shared by the normal
// approve path and the reviewer-skip path.
function finalizeApprove(cfg, task, { by, reviewerId, tokens = 0, rateLimited = false, notes = [], severity = 'none', dryRun = false }) {
  const dir = worktreeDir(cfg, task)
  const branch = task.branch || `fleet/${task.id}`
  const remote = cfg.store.git?.remote || 'origin'
  let pr = null, pushed = false
  if (cfg.review.autoCommitOnApprove) {
    gitTry(['add', '-A'], dir)
    if (!gitTry(['diff', '--cached', '--quiet'], dir).ok) git(['commit', '-m', commitMessage(task, by)], dir)
    if (cfg.review.autoPushOnApprove && !dryRun) {
      const p = gitTry(['push', '-u', remote, `HEAD:${branch}`], dir)
      if (!p.ok) return { decision: 'push-failed', by, reviewerId, tokens, rateLimited, notes: [p.out.slice(0, 160)] }
      pushed = true
      if (cfg.review.openDraftPr) pr = openDraftPr(dir, cfg, task)
    }
  }
  return { decision: pushed ? 'pushed' : 'approved', by, reviewerId, tokens, rateLimited, notes, severity, branch, pr }
}

// [LOCKED] Fold the review result into the ledger.
export function applyReview(cfg, ledger, task, res) {
  if (res.reviewerId) {
    const reviewer = cfg.agentsById[res.reviewerId]
    if (reviewer) record(ledger.usage, reviewer, { tokens: res.tokens || 0, requests: 1, blockedUntil: res.rateLimited ? new Date(Date.now() + 3600_000).toISOString() : null })
  }
  const review = { verdict: res.decision === 'pushed' || res.decision === 'approved' ? 'approve' : 'changes_requested', by: res.by, at: new Date().toISOString(), notes: res.notes || [], severity: res.severity || 'none' }

  if (res.decision === 'no-reviewer') { touch(task, 'review-stalled', { status: STATUS.NEEDS_REVIEW }); return 'no-reviewer' }
  if (res.decision === 'push-failed') { touch(task, 'push-failed', { status: STATUS.APPROVED, review }); ledger.events.push(event('push_failed', { taskId: task.id, notes: res.notes })); return 'push-failed' }
  if (review.verdict !== 'approve') {
    task.attempts = (task.attempts || 0) + 1
    touch(task, 'changes-requested', { status: STATUS.CHANGES_REQUESTED, review, device: null, agent: null })
    ledger.events.push(event('changes_requested', { taskId: task.id, by: res.by, notes: review.notes }))
    return 'changes_requested'
  }
  if (res.decision === 'pushed') {
    touch(task, 'pushed', { status: STATUS.PUSHED, review, pr: res.pr || null })
    ledger.events.push(event('pushed', { taskId: task.id, branch: res.branch, pr: res.pr || null, by: res.by }))
    return 'pushed'
  }
  touch(task, 'approved', { status: STATUS.APPROVED, review })
  ledger.events.push(event('approved', { taskId: task.id, by: res.by }))
  return 'approved'
}

function commitMessage(task, by) {
  return `${task.title}\n\nFleet task ${task.id}. Approved by ${by}.`
}

function openDraftPr(dir, cfg, task) {
  const base = cfg.review?.baseBranch || 'main'
  const branch = task.branch || `fleet/${task.id}`
  const res = spawnSync('gh', ['pr', 'create', '--draft', '--base', base, '--head', branch, '--title', task.title, '--body', `Fleet task ${task.id}.`], { cwd: dir, encoding: 'utf8' })
  if (res.status === 0) return (res.stdout || '').trim().split('\n').pop()
  log('INFO', `gh unavailable or PR exists; branch ${branch} pushed — open the PR manually.`)
  return null
}
