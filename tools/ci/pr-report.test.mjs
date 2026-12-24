/*  The PR status comment's verdict — `Collect & Post Results` in ci.yml.
 *
 *  Run: `node --test tools/ci/pr-report.test.mjs` — plain node:test, no
 *  dependency.
 *
 *  That job has no checkout, so its script cannot `import` anything and has to
 *  live inline in the workflow. This suite therefore lifts the script back out
 *  of `.github/workflows/ci.yml` and runs the real text, rather than a copy
 *  that can drift away from what ships.
 *
 *  What it is here to hold: a commit can carry two check runs of the same name,
 *  because a superseded run (a reopened pull request, a cancel-in-progress)
 *  leaves its jobs `cancelled` beside the live run's real results. The report
 *  collapses by name, and it used to prefer the cancelled copy and call it a
 *  failure — including its own cancelled copy, so it failed on its own ghost
 *  while every real check was green. The cases below pin both halves of the
 *  fix, and the four cases that were always right, so the next edit cannot
 *  trade one for the other.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/* Lift the inline script out of the workflow.
 *
 * Deliberately textual: the repository adds no dependencies, so there is no
 * YAML parser to reach for in a job that does not install. The assertions below
 * fail loudly if the block moves, which is the right outcome — a silent empty
 * extraction would make every case pass for no reason.
 */
function aggregatorScript() {
  const yaml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')
  const lines = yaml.split('\n')
  const job = lines.findIndex((l) => l === '  report:')
  assert.ok(job > 0, 'the `report:` job is no longer in ci.yml under that key')
  const open = lines.findIndex((l, i) => i > job && l.trimEnd() === '          script: |')
  assert.ok(open > job, 'the report job no longer holds a `script: |` block at that indent')

  const body = []
  for (let i = open + 1; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '') { body.push(''); continue }
    if (!line.startsWith('            ')) break
    body.push(line.slice(12))
  }
  const script = body.join('\n')
  assert.match(script, /SELF_CHECK_RUN_ID/, 'extracted the wrong block — no SELF_CHECK_RUN_ID in it')
  assert.match(script, /salis-ci-pr-report/, 'extracted the wrong block — no report marker in it')
  return script
}

const SCRIPT = aggregatorScript()
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor

const ACTIONS = { slug: 'github-actions' }
/* A check run in the shape the script reads. */
const run_ = (id, name, status, conclusion, startedAt, app = ACTIONS) => ({
  id, name, status, conclusion, started_at: startedAt,
  html_url: `https://example.invalid/${id}`, app, output: { title: null },
})

/* Run the real script against a fixed set of checks.
 *
 * The script waits POLL_MS between polls and SETTLE_MS before believing that
 * nothing is still running — minutes of real time. So the clock is virtual: a
 * sleep advances it instead of spending it. Only `Date.now` and `setTimeout`
 * are stubbed; `new Date(...)`, which the tie-break on `started_at` uses, is
 * left alone.
 */
async function report({ checks, statuses = [], selfId }) {
  const realNow = Date.now
  const realSetTimeout = globalThis.setTimeout
  let clock = Date.parse('2026-01-01T00:00:00Z')
  Date.now = () => clock
  globalThis.setTimeout = (fn, ms) => { clock += ms; queueMicrotask(fn); return 0 }

  const failures = []
  let comment = null
  try {
    const github = {
      paginate: async (fn) => (fn === 'listForRef' ? checks : []),
      rest: {
        checks: {
          listForRef: 'listForRef',
          get: async ({ check_run_id: id }) => {
            const self = checks.find((c) => c.id === id)
            if (!self) throw new Error(`no check run ${id}`)
            return { data: { name: self.name } }
          },
        },
        repos: { getCombinedStatusForRef: async () => ({ data: { statuses } }) },
        issues: {
          listComments: 'listComments',
          createComment: async ({ body }) => { comment = body },
          updateComment: async ({ body }) => { comment = body },
          deleteComment: async () => {},
        },
      },
    }
    const context = {
      payload: { pull_request: { head: { sha: '0'.repeat(40) } } },
      repo: { owner: 'owner', repo: 'repo' },
      issue: { number: 1 },
    }
    const core = { setFailed: (m) => failures.push(m), info: () => {}, warning: () => {} }
    const proc = { env: { SELF_CHECK_RUN_ID: String(selfId) } }

    await new AsyncFunction('github', 'context', 'core', 'process', SCRIPT)(github, context, core, proc)
  } finally {
    Date.now = realNow
    globalThis.setTimeout = realSetTimeout
  }
  return { failures, comment, headline: (comment ?? '').split('\n').find((l) => l.startsWith('## ')) ?? '' }
}

/* The live job, mid-flight, is `in_progress` — it is not complete while it is
 * the thing doing the waiting. */
const SELF_LIVE = (id) => run_(id, 'Collect & Post Results', 'in_progress', null, '2026-01-01T00:05:00Z')

test('a superseded run\'s cancelled copy does not outvote the live run\'s success', async () => {
  const { failures, headline } = await report({
    selfId: 9,
    checks: [
      SELF_LIVE(9),
      run_(1, 'Golden paths', 'completed', 'cancelled', '2026-01-01T00:01:00Z'),
      run_(2, 'Golden paths', 'completed', 'success', '2026-01-01T00:04:00Z'),
      run_(3, 'Server / Unit Tests', 'completed', 'success', '2026-01-01T00:04:00Z'),
    ],
  })
  assert.deepEqual(failures, [], 'a cancelled copy was read as this check\'s verdict')
  assert.match(headline, /All \d+ repository checks passed/)
})

test('the report does not fail on its own cancelled copy', async () => {
  /* The live commit that found this: every real check green, the only
   * objection the job's own ghost from the run a reopen cancelled. */
  const { failures, headline, comment } = await report({
    selfId: 2,
    checks: [
      run_(1, 'Collect & Post Results', 'completed', 'cancelled', '2026-01-01T00:01:00Z'),
      SELF_LIVE(2),
      run_(3, 'Typecheck, build and gates', 'completed', 'success', '2026-01-01T00:04:00Z'),
      run_(4, 'Server / Unit Tests', 'completed', 'success', '2026-01-01T00:04:00Z'),
      run_(5, 'Documentation matches the implementation', 'completed', 'success', '2026-01-01T00:04:00Z'),
      run_(6, 'Server / Typecheck', 'completed', 'success', '2026-01-01T00:04:00Z'),
    ],
  })
  assert.deepEqual(failures, [], 'the report failed on a check run of its own name')
  assert.match(headline, /All 4 repository checks passed/)
  assert.ok(!comment.includes('| [Collect & Post Results]'), 'the report listed itself as a check it reports on')
})

test('a check whose only copy is cancelled is not a pass, and is not called a failure', async () => {
  const { failures, headline, comment } = await report({
    selfId: 9,
    checks: [
      SELF_LIVE(9),
      run_(1, 'Golden paths', 'completed', 'cancelled', '2026-01-01T00:01:00Z'),
      run_(2, 'Server / Unit Tests', 'completed', 'success', '2026-01-01T00:04:00Z'),
    ],
  })
  assert.equal(failures.length, 1, 'silence was treated as a pass')
  assert.match(failures[0], /^Reached no verdict: Golden paths$/)
  assert.match(headline, /reported no verdict/)
  assert.match(comment, /### Reached no verdict/)
})

test('two real runs that disagree still report the failure', async () => {
  /* Unchanged on purpose. Where both copies reached a verdict, the red one is
   * still the fact worth showing, even when it is the older. */
  const { failures } = await report({
    selfId: 9,
    checks: [
      SELF_LIVE(9),
      run_(1, 'Golden paths', 'completed', 'failure', '2026-01-01T00:01:00Z'),
      run_(2, 'Golden paths', 'completed', 'success', '2026-01-01T00:04:00Z'),
    ],
  })
  assert.equal(failures.length, 1)
  assert.match(failures[0], /repository check\(s\) failed: Golden paths/)
})

test('a genuine failure is still red', async () => {
  const { failures, headline } = await report({
    selfId: 9,
    checks: [
      SELF_LIVE(9),
      run_(1, 'Typecheck, build and gates', 'completed', 'failure', '2026-01-01T00:04:00Z'),
      run_(2, 'Server / Unit Tests', 'completed', 'success', '2026-01-01T00:04:00Z'),
    ],
  })
  assert.match(failures[0] ?? '', /Typecheck, build and gates/)
  assert.match(headline, /checks failed/)
})

test('timed_out and action_required stay failures, not absent verdicts', async () => {
  for (const conclusion of ['timed_out', 'action_required']) {
    const { failures } = await report({
      selfId: 9,
      checks: [SELF_LIVE(9), run_(1, 'Golden paths', 'completed', conclusion, '2026-01-01T00:04:00Z')],
    })
    assert.match(failures[0] ?? '', /repository check\(s\) failed: Golden paths/, `${conclusion} was not treated as a failure`)
  }
})

test('a check still running holds the report open and is named', async () => {
  const { failures } = await report({
    selfId: 9,
    checks: [SELF_LIVE(9), run_(1, 'Golden paths', 'queued', null, '2026-01-01T00:04:00Z')],
  })
  assert.match(failures[0] ?? '', /^Gave up waiting on: Golden paths$/)
})

test('an external service is reported but does not gate', async () => {
  const { failures, comment } = await report({
    selfId: 9,
    checks: [
      SELF_LIVE(9),
      run_(1, 'Server / Unit Tests', 'completed', 'success', '2026-01-01T00:04:00Z'),
      run_(2, 'Supabase Preview', 'completed', 'failure', '2026-01-01T00:04:00Z', { slug: 'supabase' }),
    ],
  })
  assert.deepEqual(failures, [], 'an external service gated the verdict')
  assert.match(comment, /Reported, not gated/)
})
