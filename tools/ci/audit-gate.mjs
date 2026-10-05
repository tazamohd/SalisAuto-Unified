#!/usr/bin/env node
/** Dependency-audit gate with an explicit, advisory-scoped acceptance list.
 *
 *  `npm audit --audit-level=high` judges a workspace by severity alone, which
 *  leaves no way to accept one specific unfixable advisory without going
 *  blind to every future high. That is the situation braces put us in: the
 *  advisory below covers every published release, so neither `npm audit fix`
 *  nor an `overrides` pin can clear it, and the only remedy npm offers is a
 *  semver-major Tailwind migration. Lowering the threshold to get green would
 *  silence advisories nobody has looked at; this script instead fails on any
 *  high or critical advisory that is not individually accepted below, with
 *  the reason and the removal condition written next to the id.
 *
 *  Usage: node tools/ci/audit-gate.mjs <workspace-dir>
 *  Exit 1 on any high/critical advisory not in ACCEPTED; moderates and lows
 *  are printed (the audit is not filtered, only the verdict is) but never
 *  fail the gate, matching the old `--audit-level=high` behaviour.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

/** Accepted advisories. An entry here is a decision, not a convenience:
 *  it names who gets to remove it and when. Keep this list short — the
 *  moment an entry's `removeWhen` is true, the next run warns until the
 *  entry is deleted. */
const ACCEPTED = {
  'GHSA-vfj7-8cjw-p6xm': {
    workspace: 'app',
    package: 'braces',
    reason:
      'Stack-exhaustion DoS via deeply nested glob patterns. The advisory ' +
      'covers every published braces release (<=3.0.3, the latest), so no ' +
      'patched version exists to pin. It is reached only through ' +
      'tailwindcss@3’s build-time chain (chokidar/micromatch/fast-glob); ' +
      'no runtime code path feeds attacker-controlled patterns to it.',
    removeWhen:
      'A patched braces release exists, or the app migrates to Tailwind 4 ' +
      '(which drops the chain entirely).',
    accepted: '2026-10-05',
  },
}

const dir = process.argv[2]
if (!dir || !existsSync(resolve(dir, 'package-lock.json'))) {
  console.error(`usage: node tools/ci/audit-gate.mjs <workspace-dir with package-lock.json>; got ${dir ?? 'nothing'}`)
  process.exit(2)
}

// npm audit exits non-zero whenever it finds anything, so the exit code is
// useless here; the JSON is the result. A failure to produce JSON at all
// (registry unreachable, malformed lockfile) must fail the gate, not pass it.
const run = spawnSync('npm', ['audit', '--json'], {
  cwd: resolve(dir),
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
let report
try {
  report = JSON.parse(run.stdout)
} catch {
  console.error(`npm audit produced no JSON for ${dir} (exit ${run.status}).`)
  console.error(run.stderr || run.stdout)
  process.exit(2)
}
if (report.error) {
  console.error(`npm audit failed for ${dir}: ${report.error.summary ?? JSON.stringify(report.error)}`)
  process.exit(2)
}

// Advisories are the dict entries in each vulnerability's `via`; string
// entries are transitive pointers at another listed package, so walking the
// dicts alone still sees every root cause exactly once.
const advisories = new Map()
for (const vuln of Object.values(report.vulnerabilities ?? {})) {
  for (const via of vuln.via ?? []) {
    if (typeof via !== 'object') continue
    const id = (via.url ?? '').split('/').pop() || String(via.source)
    advisories.set(id, { severity: via.severity, name: via.name, title: via.title, range: via.range })
  }
}

const order = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 }
const rows = [...advisories.entries()].sort((a, b) => (order[a[1].severity] ?? 9) - (order[b[1].severity] ?? 9))

let failed = false
const seenAccepted = new Set()
for (const [id, a] of rows) {
  const gating = a.severity === 'critical' || a.severity === 'high'
  const accepted = gating && ACCEPTED[id]?.workspace === dir ? ACCEPTED[id] : undefined
  if (accepted) seenAccepted.add(id)
  const verdict = !gating ? 'below threshold' : accepted ? 'ACCEPTED' : 'FAIL'
  console.log(`${a.severity.padEnd(8)} ${id.padEnd(24)} ${a.name} (${a.range}) — ${a.title} [${verdict}]`)
  if (accepted) {
    console.log(`         accepted ${accepted.accepted}: ${accepted.reason}`)
    console.log(`         remove when: ${accepted.removeWhen}`)
  }
  if (gating && !accepted) failed = true
}

// An acceptance names the one workspace it was granted for; the staleness
// nag fires only there, so the other workspaces' runs stay quiet about it.
for (const [id, a] of Object.entries(ACCEPTED)) {
  if (a.workspace === dir && !seenAccepted.has(id)) {
    console.log(`::warning::Accepted advisory ${id} no longer appears in ${dir}'s audit — delete its entry from tools/ci/audit-gate.mjs.`)
  }
}

if (failed) {
  console.error(`\n${dir}: high/critical advisories above are not accepted. Fix the dependency, or — only with a written reason and removal condition — add the advisory to ACCEPTED in tools/ci/audit-gate.mjs.`)
  process.exit(1)
}
console.log(`\n${dir}: no unaccepted high or critical advisories (${rows.length} total findings printed above).`)
