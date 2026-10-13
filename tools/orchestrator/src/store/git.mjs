// Git-backed store (default, zero extra infrastructure).
//
// The ledger lives as JSON files on a dedicated control branch (default
// `fleet/control`), checked out in its OWN git worktree so ledger commits never
// touch the branch you are coding on. A transaction is: pull the control branch,
// read the files, mutate, commit, push (with a rebase-retry loop so two devices
// writing at once resolve cleanly instead of corrupting state — directly
// addressing risk R-01, divergent histories).
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { REPO, readJson, writeJson, log } from '../util.mjs'
import { emptyLedger } from './index.mjs'

const DOC_FILES = { tasks: 'tasks.json', usage: 'usage.json', humanQueue: 'human-queue.json', events: 'events.json' }

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}
function gitTry(args, cwd) {
  try { return { ok: true, out: git(args, cwd) } }
  catch (e) { return { ok: false, out: (e.stderr || e.stdout || e.message || '').toString() } }
}

export class GitStore {
  constructor(cfg) {
    this.cfg = cfg
    this.g = cfg.store.git
    this.worktree = path.join(REPO, cfg.paths.worktreeBase, '_control')
    this.ledgerDir = path.join(this.worktree, this.g.ledgerDir)
  }

  ensureWorktree() {
    if (fs.existsSync(path.join(this.worktree, '.git'))) return
    const branch = this.g.controlBranch
    const remote = this.g.remote || 'origin'
    // Make sure the control branch exists locally, branching from the remote
    // one if present, else from the current HEAD.
    gitTry(['fetch', remote, branch], REPO)
    const hasRemote = gitTry(['rev-parse', '--verify', `${remote}/${branch}`], REPO).ok
    const hasLocal = gitTry(['rev-parse', '--verify', branch], REPO).ok
    fs.mkdirSync(path.dirname(this.worktree), { recursive: true })
    if (hasRemote) {
      git(['worktree', 'add', '-B', branch, this.worktree, `${remote}/${branch}`], REPO)
    } else if (hasLocal) {
      // Branch exists but its worktree was removed — re-attach without resetting it.
      git(['worktree', 'add', this.worktree, branch], REPO)
    } else {
      // First time: create the branch from current HEAD so the worktree is valid.
      git(['worktree', 'add', '-b', branch, this.worktree], REPO)
      writeJson(path.join(this.ledgerDir, DOC_FILES.tasks), [])
      writeJson(path.join(this.ledgerDir, DOC_FILES.usage), {})
      writeJson(path.join(this.ledgerDir, DOC_FILES.humanQueue), [])
      writeJson(path.join(this.ledgerDir, DOC_FILES.events), [])
    }
  }

  pull() {
    if (!this.g.pullBeforeRead) return
    const remote = this.g.remote || 'origin'
    gitTry(['fetch', remote, this.g.controlBranch], this.worktree)
    gitTry(['reset', '--hard', `${remote}/${this.g.controlBranch}`], this.worktree)
  }

  readFiles() {
    const l = emptyLedger()
    l.tasks = readJson(path.join(this.ledgerDir, DOC_FILES.tasks), [])
    l.usage = readJson(path.join(this.ledgerDir, DOC_FILES.usage), {})
    l.humanQueue = readJson(path.join(this.ledgerDir, DOC_FILES.humanQueue), [])
    l.events = readJson(path.join(this.ledgerDir, DOC_FILES.events), [])
    return l
  }

  writeFiles(l) {
    writeJson(path.join(this.ledgerDir, DOC_FILES.tasks), l.tasks)
    writeJson(path.join(this.ledgerDir, DOC_FILES.usage), l.usage)
    writeJson(path.join(this.ledgerDir, DOC_FILES.humanQueue), l.humanQueue)
    writeJson(path.join(this.ledgerDir, DOC_FILES.events), l.events)
  }

  async read() {
    this.ensureWorktree()
    this.pull()
    return this.readFiles()
  }

  async transaction(fn, { message = 'fleet: update ledger' } = {}) {
    this.ensureWorktree()
    const remote = this.g.remote || 'origin'
    const branch = this.g.controlBranch
    for (let attempt = 0; attempt < 5; attempt++) {
      this.pull()
      const ledger = this.readFiles()
      const result = await fn(ledger)
      this.writeFiles(ledger)
      gitTry(['add', '-A', this.g.ledgerDir], this.worktree)
      const diff = gitTry(['diff', '--cached', '--quiet'], this.worktree)
      if (diff.ok) return result // nothing changed
      git(['commit', '-m', message], this.worktree)
      // FLEET_GIT_NO_PUSH keeps ledger commits local (testing / offline work).
      if (!this.g.pushAfterWrite || process.env.FLEET_GIT_NO_PUSH) return result
      const pushed = gitTry(['push', remote, `HEAD:${branch}`], this.worktree)
      if (pushed.ok) return result
      // Someone pushed first: drop our commit, re-sync, replay fn. Backoff.
      log('WARN', `control push rejected (attempt ${attempt + 1}), rebasing ledger`)
      gitTry(['reset', '--hard', `${remote}/${branch}`], this.worktree)
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)))
    }
    throw new Error('git store: could not push ledger after 5 attempts (control branch contention)')
  }
}
