#!/usr/bin/env node
/**
 * `npm audit` for one workspace, with a reviewed allowlist.
 *
 * `npm audit --audit-level=high` has no way to accept a single advisory. The
 * day a high-severity advisory lands against a package that has no patched
 * release, the only exits npm offers are a breaking major upgrade of whatever
 * depends on it, or lowering the threshold for every package at once. Neither
 * is an honest answer to "we read this one and it does not reach us".
 *
 * This runs `npm audit --json`, walks npm's own effects graph, and fails on
 * any advisory at or above the threshold unless that advisory is listed in
 * npm-audit-allowlist.json for this workspace — with a reason, the date it was
 * accepted, and an expiry after which it blocks again so it is re-read rather
 * than forgotten. A package that is only vulnerable *through* an allowed
 * advisory (micromatch through braces, tailwindcss through chokidar) is
 * cleared with it; a package with an unlisted advisory of its own is not.
 *
 * Everything the audit found is still printed, moderate and low included, so
 * nothing is silenced — only the exit code is decided here.
 *
 *   node tools/ci/npm-audit.mjs <workspace> [--level high] [--allowlist <file>]
 *
 * <workspace> is a directory relative to the repository root (app, server,
 * packages/contract). Exit 0 when nothing blocks, 1 when something does, 2
 * when the audit itself could not run.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SEVERITY = { info: 0, low: 1, moderate: 2, high: 3, critical: 4 }

const args = process.argv.slice(2)
let workspace = null
let level = 'high'
let allowlistPath = join(ROOT, 'tools', 'ci', 'npm-audit-allowlist.json')
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--level') level = args[++i]
  else if (args[i] === '--allowlist') allowlistPath = resolve(args[++i])
  else if (workspace === null) workspace = args[i]
  else fail(2, `unexpected argument: ${args[i]}`)
}
if (!workspace) fail(2, 'usage: node tools/ci/npm-audit.mjs <workspace> [--level high] [--allowlist <file>]')
if (!(level in SEVERITY)) fail(2, `unknown level "${level}"; one of ${Object.keys(SEVERITY).join(', ')}`)

const dir = resolve(ROOT, workspace)
if (!existsSync(join(dir, 'package-lock.json'))) fail(2, `${workspace}: no package-lock.json to audit`)

/* ── allowlist ─────────────────────────────────────────────────────────── */

const today = new Date().toISOString().slice(0, 10)
const allowlist = existsSync(allowlistPath) ? JSON.parse(readFileSync(allowlistPath, 'utf8')) : []
if (!Array.isArray(allowlist)) fail(2, `${allowlistPath}: expected a JSON array`)

const allowed = new Map() // advisory id → entry, for this workspace and still in date
const expired = []
for (const entry of allowlist) {
  for (const key of ['advisory', 'package', 'workspaces', 'reason', 'added', 'expires']) {
    if (!(key in entry)) fail(2, `${allowlistPath}: entry ${JSON.stringify(entry)} lacks "${key}"`)
  }
  if (!/^GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(entry.advisory)) {
    fail(2, `${allowlistPath}: "${entry.advisory}" is not a GHSA id`)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.expires) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.added)) {
    fail(2, `${allowlistPath}: ${entry.advisory} needs "added" and "expires" as YYYY-MM-DD`)
  }
  if (!entry.workspaces.includes(workspace)) continue
  if (entry.expires < today) expired.push(entry)
  else allowed.set(entry.advisory, entry)
}

/* ── audit ─────────────────────────────────────────────────────────────── */

const proc = spawnSync('npm', ['audit', '--json'], {
  cwd: dir,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  timeout: 5 * 60 * 1000,
  shell: process.platform === 'win32',
})
let report
try {
  report = JSON.parse(proc.stdout || '')
} catch {
  fail(2, `${workspace}: npm audit produced no JSON (exit ${proc.status}).\n${proc.stderr || ''}`)
}
if (report.error) fail(2, `${workspace}: npm audit: ${report.error.summary ?? report.error.code}`)

const vulns = report.vulnerabilities ?? {}
const counts = report.metadata?.vulnerabilities ?? {}

/** The advisories a package carries itself (not inherited from a dependency). */
function ownAdvisories(name) {
  return (vulns[name]?.via ?? []).filter((v) => typeof v === 'object')
}
function advisoryId(adv) {
  const m = /GHSA-[a-z0-9-]+/.exec(adv.url ?? '')
  return m ? m[0] : adv.url ?? String(adv.source)
}

/** Why a package blocks: its own unlisted advisories at or above the threshold,
 *  plus those of anything it is vulnerable through. Memoised; npm's graph can
 *  cycle on peer edges, so a package on the current path counts as clear. */
const memo = new Map()
function blockingReasons(name, path = new Set()) {
  if (memo.has(name)) return memo.get(name)
  if (path.has(name)) return []
  path.add(name)
  const reasons = []
  for (const adv of ownAdvisories(name)) {
    if (SEVERITY[adv.severity] < SEVERITY[level]) continue
    if (allowed.has(advisoryId(adv))) continue
    reasons.push(`${name}: ${advisoryId(adv)} (${adv.severity}) — ${adv.title}`)
  }
  for (const via of vulns[name]?.via ?? []) {
    if (typeof via === 'string') reasons.push(...blockingReasons(via, path))
  }
  path.delete(name)
  memo.set(name, reasons)
  return reasons
}

/* ── report ────────────────────────────────────────────────────────────── */

const used = new Set()
const blocking = new Map() // reason → first package it was reached through
console.log(`npm audit in ${workspace}/ — ${['critical', 'high', 'moderate', 'low'].map((s) => `${counts[s] ?? 0} ${s}`).join(', ')}`)
for (const name of Object.keys(vulns).sort()) {
  const v = vulns[name]
  const own = ownAdvisories(name)
  const through = (v.via ?? []).filter((x) => typeof x === 'string')
  const reasons = blockingReasons(name)
  let verdict
  if (reasons.length) verdict = 'BLOCKING'
  else if (SEVERITY[v.severity] >= SEVERITY[level]) verdict = 'allowed'
  else verdict = `below ${level}`
  console.log(`  ${verdict.padEnd(11)} ${name} ${v.range ?? ''} (${v.severity}${v.isDirect ? ', direct' : ''})`)
  for (const adv of own) {
    const id = advisoryId(adv)
    const entry = allowed.get(id)
    if (entry && SEVERITY[adv.severity] >= SEVERITY[level]) used.add(id)
    console.log(`               ${id} ${adv.severity}: ${adv.title}${entry ? ` — allowed until ${entry.expires}: ${entry.reason}` : ''}`)
  }
  if (through.length) console.log(`               via ${through.join(', ')}`)
  for (const r of reasons) if (!blocking.has(r)) blocking.set(r, name)
}

for (const entry of expired) {
  console.log(`::error::${workspace}: the allowance for ${entry.advisory} (${entry.package}) expired on ${entry.expires}. Re-read the advisory: drop the entry if a fix shipped, or extend it with the reason it still does not reach us.`)
}
for (const [id, entry] of allowed) {
  if (!used.has(id)) console.log(`::warning::${workspace}: ${id} (${entry.package}) is allowed but npm audit no longer reports it at ${level} or above — the entry can go.`)
}

const expiredHits = expired.filter((e) => [...blocking.keys()].some((r) => r.includes(e.advisory)))
if (blocking.size || expiredHits.length) {
  for (const r of blocking.keys()) console.log(`::error::${workspace}: ${r}`)
  console.log(`\n${workspace}: ${blocking.size} advisory/advisories at ${level} or above block. Fix, or — only once it has been read and shown not to reach us — list it in tools/ci/npm-audit-allowlist.json with a reason and an expiry.`)
  process.exit(1)
}
console.log(`\n${workspace}: nothing at ${level} or above outside the allowlist${allowed.size ? ` (${used.size} allowed advisory/advisories in effect)` : ''}.`)

function fail(code, message) {
  console.error(message)
  process.exit(code)
}
