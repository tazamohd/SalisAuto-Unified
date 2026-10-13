#!/usr/bin/env node
/** Licence audit (RC1, Batch 12 S14-T2).
 *
 *  `npm audit` answers "is anything we ship known to be vulnerable"; nothing
 *  answered "is anything we ship under a licence we may not ship". This does,
 *  from the lockfiles alone — no install, no network — so it runs anywhere the
 *  repository is checked out and gives the same answer every time.
 *
 *  For each workspace in `project-control/LICENCE_ALLOWLIST.json`:
 *
 *  - A **production** package (no `dev` flag in `package-lock.json`, i.e. one
 *    that reaches a user's device or our server) must carry a licence the
 *    allow-list names, or an entry in `exceptions` with its reason. SPDX
 *    expressions are honoured: `A OR B` passes when either is allowed, `A AND
 *    B` only when both are. A missing licence fails: "unknown" is not "fine".
 *  - A **development-only** package is reported, never failed — a test runner
 *    does not ship — but one under a `denied` licence is listed by name so the
 *    report shows it.
 *
 *  Exit code 1 when any production package fails, 0 otherwise. `--json` prints
 *  the full report; `--out <path>` also writes it. Package names and licence
 *  identifiers only; nothing else from the lockfile is printed.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** `node_modules/@scope/name` or nested `…/node_modules/x/node_modules/y` → `y`'s name. */
export function packageName(lockPath) {
  const tail = lockPath.split('node_modules/').pop() ?? lockPath
  return tail.replace(/\/$/, '')
}

/** Normalises the forms lockfiles carry: a string, a legacy `{type}` object,
 *  or a legacy array of them. */
export function licenceOf(entry) {
  const raw = entry.license ?? entry.licenses
  if (!raw) return ''
  if (typeof raw === 'string') return raw.trim()
  if (Array.isArray(raw)) return raw.map((item) => (typeof item === 'string' ? item : item?.type ?? '')).filter(Boolean).join(' OR ')
  return String(raw.type ?? '').trim()
}

/** Evaluates an SPDX expression against a predicate on single identifiers.
 *  Supports OR, AND, parentheses and `WITH <exception>` (the exception is
 *  dropped: it only ever relaxes the base licence). Precedence: AND over OR. */
export function satisfies(expression, isAllowed) {
  const tokens = expression.replace(/\(/g, ' ( ').replace(/\)/g, ' ) ').split(/\s+/).filter(Boolean)
  let position = 0
  const peek = () => tokens[position]
  const next = () => tokens[position++]

  function primary() {
    const token = next()
    if (token === undefined) return false
    if (token === '(') {
      const value = orExpr()
      if (next() !== ')') return false
      return value
    }
    if (peek()?.toUpperCase() === 'WITH') {
      next()
      next()
    }
    return isAllowed(token.replace(/\+$/, ''))
  }
  function andExpr() {
    let value = primary()
    while (peek()?.toUpperCase() === 'AND') {
      next()
      value = primary() && value
    }
    return value
  }
  function orExpr() {
    let value = andExpr()
    while (peek()?.toUpperCase() === 'OR') {
      next()
      value = andExpr() || value
    }
    return value
  }
  const result = orExpr()
  return position === tokens.length ? result : false
}

export function auditWorkspace(lock, policy, workspace) {
  const allowed = new Set(policy.allowed)
  const denied = new Set(policy.denied ?? [])
  const exceptions = new Map((policy.exceptions ?? []).map((item) => [item.package, item]))
  const result = { workspace, production: 0, development: 0, licences: {}, failures: [], deniedInDevelopment: [] }

  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    if (path === '' || entry.link) continue
    const name = entry.name ?? packageName(path)
    const licence = licenceOf(entry)
    const development = entry.dev === true
    if (development) {
      result.development += 1
      if (licence && satisfies(licence, (id) => denied.has(id)) && !satisfies(licence, (id) => allowed.has(id))) {
        result.deniedInDevelopment.push({ package: name, version: entry.version, licence })
      }
      continue
    }
    result.production += 1
    const key = licence || '(none)'
    result.licences[key] = (result.licences[key] ?? 0) + 1
    if (licence && satisfies(licence, (id) => allowed.has(id))) continue
    /* An exception excuses a package only when it carries the approval the
     * allow-list demands — a reason and a reviewer (its $comment: "with a
     * reason and a reviewer … record who decided"). A bare `{ package }`
     * placeholder is not an approval, so it does not turn the legal gate green. */
    const exception = exceptions.get(name)
    if (exception && String(exception.reason ?? '').trim() && String(exception.reviewer ?? '').trim()) continue
    result.failures.push({ package: name, version: entry.version, licence: key })
  }
  return result
}

export function runAudit({ root = ROOT, policyPath = join(root, 'project-control', 'LICENCE_ALLOWLIST.json') } = {}) {
  const policy = JSON.parse(readFileSync(policyPath, 'utf8'))
  const workspaces = policy.workspaces.map((workspace) => {
    const lock = JSON.parse(readFileSync(join(root, workspace, 'package-lock.json'), 'utf8'))
    return auditWorkspace(lock, policy, workspace)
  })
  const failures = workspaces.reduce((sum, item) => sum + item.failures.length, 0)
  return {
    generator: 'tools/security/licence-audit.mjs',
    generatedAt: new Date().toISOString(),
    policy: { status: policy.status ?? null, ratifiedBy: policy.ratifiedBy ?? null, reviewedAt: policy.reviewedAt },
    verdict: failures === 0 ? 'PASS' : 'FAIL',
    failures,
    workspaces,
  }
}

function main(argv) {
  const report = runAudit()
  const outIndex = argv.indexOf('--out')
  if (outIndex >= 0 && argv[outIndex + 1]) writeFileSync(resolve(argv[outIndex + 1]), `${JSON.stringify(report, null, 2)}\n`)
  if (argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
  } else {
    for (const item of report.workspaces) {
      const summary = Object.entries(item.licences).map(([id, n]) => `${id} ${n}`).join(', ') || 'none'
      process.stdout.write(`${item.workspace}: ${item.production} production packages (${summary}); ${item.development} development-only\n`)
      for (const failure of item.failures) {
        process.stdout.write(`  FAIL ${failure.package}@${failure.version}: ${failure.licence} is not on the allow-list\n`)
      }
      for (const note of item.deniedInDevelopment) {
        process.stdout.write(`  note (dev only, does not ship) ${note.package}@${note.version}: ${note.licence}\n`)
      }
    }
    process.stdout.write(`Licence audit: ${report.verdict} (${report.failures} production package(s) outside the allow-list)\n`)
    if (report.policy.ratifiedBy === null) {
      process.stdout.write('The allow-list is a proposed default awaiting owner/counsel ratification.\n')
    }
  }
  return report.verdict === 'PASS' ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
