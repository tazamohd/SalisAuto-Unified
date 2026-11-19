// 2026-11-19 repo cleanup — run once, then keep as the record of what was removed.
// Policy (audit D-24): default KEEP. Hard-delete only high-confidence shell-fragment
// garbage (names containing shell metacharacters, swap files, debug logs, digit-only
// or single-letter names at root/app top level). QUARANTINE anything that could be
// another agent's in-flight work — moved to _quarantine-2026-11-19/, never deleted.
// Tracked files, content directories and .env* are never touched.
import { readFileSync, unlinkSync, mkdirSync, renameSync, existsSync, statSync } from 'node:fs'
import { dirname, basename, join } from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = process.cwd()
const QUARANTINE = join(ROOT, '_quarantine-2026-11-19')

const raw = execFileSync('git', ['status', '--porcelain', '--untracked-files=all', '-z'], { cwd: ROOT })
  .toString('utf8')
  .split('\0')
  .filter(Boolean)
const untracked = raw
  .filter((e) => e.startsWith('?? '))
  .map((e) => e.slice(3))
  .filter((p) => !p.endsWith('/'))

// Files this audit owns at the root (handled separately, not by the classifier).
const MINE = (p) => p.startsWith('audit-2026-11-18') || /^audit-2026-11-18-.*\.log$/.test(p)

const SHELL_JUNK = /[(){}$`'"\\;,<>|[\]]/
const isJunkName = (rel) => {
  const name = basename(rel)
  if (name.endsWith('.swp') || name.endsWith('.swo')) return true
  if (name === '.DS_Store' || name === 'desktop.ini' || name === 'firebase-debug.log') return true
  if (SHELL_JUNK.test(name)) return true
  if (name.startsWith('!') || name.startsWith('-')) return true
  // digit-only or single-letter accidents at root or directly under app/
  const topLevel = rel.includes('/') ? dirname(rel) : '.'
  if ((topLevel === '.' || topLevel === 'app') && (/^\d+([.,`-]\d*)*$/.test(name) || /^[a-z]$/i.test(name))) return true
  if (/^\d+\.\d+/.test(name) && topLevel === '.') return true // e.g. 6.3.0-beta.0
  return false
}

// Could be someone's work in flight: keep recoverable, out of the tree's way.
const QUARANTINE_LIST = new Set([
  'SALISAUTO_UNIFIED_REPORT.txt',
  'WorkshopSignature',
  '.claude/_tmp_br.mjs',
  'app/scripts/_tmp-gap-analysis.py',
  'app/scripts/exit',
  'app/src/screens/portals/inv.status',
  'server/tests/procurement-inventory-chain.test.ts',
  'app/tests/accounting-integration.test.tsx',
])

const deleted = []
const quarantined = []
const kept = []
const errors = []

for (const rel of untracked) {
  if (MINE(rel)) { kept.push(rel + '  (audit-owned)'); continue }
  const abs = join(ROOT, rel)
  let isFile = false
  try { isFile = statSync(abs).isFile() } catch { errors.push(`stat ${rel}`); continue }
  if (!isFile) { kept.push(rel + '  (dir)'); continue }
  if (QUARANTINE_LIST.has(rel)) {
    try {
      const dest = join(QUARANTINE, rel)
      mkdirSync(dirname(dest), { recursive: true })
      renameSync(abs, dest)
      quarantined.push(rel)
    } catch (e) { errors.push(`quarantine ${rel}: ${e.message}`) }
    continue
  }
  if (isJunkName(rel)) {
    try { unlinkSync(abs); deleted.push(rel) } catch (e) { errors.push(`delete ${rel}: ${e.message}`) }
    continue
  }
  kept.push(rel)
}

console.log(`DELETED (${deleted.length}):`)
deleted.forEach((p) => console.log('  ' + p))
console.log(`\nQUARANTINED -> _quarantine-2026-11-19/ (${quarantined.length}):`)
quarantined.forEach((p) => console.log('  ' + p))
console.log(`\nKEPT/UNTOUCHED (${kept.length})`)
console.log(`\nERRORS (${errors.length}):`)
errors.forEach((p) => console.log('  ' + p))
