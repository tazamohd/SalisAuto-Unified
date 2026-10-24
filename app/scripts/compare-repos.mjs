/** Divergence report between the two SALIS AUTO working copies.
 *
 *  SalisAuto-Unified (github tazamohd/SalisAuto-Unified, branch main) and
 *  SlClNe (github tazamohd/SlClNe, branch claude/obsidian-integration-*) share
 *  a common ancestor and have since forked. Neither strictly supersedes the
 *  other, so "which is source of truth" cannot be answered per-repo — only
 *  per-file. This produces the per-file evidence needed to merge them.
 *
 *      node app/scripts/compare-repos.mjs
 *
 *  Writes project-control/REPO_DIVERGENCE.json and
 *  docs/REPO_DIVERGENCE_REPORT.md.
 *
 *  Note on method: the per-file delta is a LINE-MULTISET difference (how many
 *  distinct lines each side holds that the other does not), not a positional
 *  diff. It answers "how much has moved apart and in which direction", which
 *  is what a merge triage needs. Run a real `git diff`/`diff` on any file
 *  before actually merging it.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const A = { name: 'SalisAuto-Unified', root: 'C:\\Users\\Salisco\\OneDrive\\Desktop\\SalisAuto-Unified' }
const B = { name: 'SlClNe', root: 'C:\\Users\\Salisco\\OneDrive\\Desktop\\SlClNe' }
const OUT_JSON = path.join(A.root, 'project-control', 'REPO_DIVERGENCE.json')
const OUT_MD = path.join(A.root, 'docs', 'REPO_DIVERGENCE_REPORT.md')

// Compared subtrees: the code that documentation has to be accurate about.
const SUBTREES = ['server/src', 'server/drizzle', 'app/src', 'packages']

// Risk tiers decide merge order. A wrong merge in the first two tiers produces
// silently incorrect data or a security regression; the rest is recoverable.
const TIERS = [
  [/^server\/drizzle\//, 'CRITICAL', 'database schema / isolation'],
  [/^server\/src\/(db|security|auth)\//, 'CRITICAL', 'data model, authz, authn'],
  [/^packages\/contract\//, 'CRITICAL', 'shared request/response contract'],
  [/^app\/src\/data\/rbac/, 'CRITICAL', 'permission model'],
  [/^server\/src\/(routes|http|integrations|audit)\//, 'HIGH', 'API surface and side effects'],
  [/^app\/src\/(routes|providers|lib)\//, 'HIGH', 'client routing, auth plumbing'],
  [/^app\/src\/screens\//, 'MEDIUM', 'UI screens'],
  [/^app\/src\/components\//, 'MEDIUM', 'shared UI'],
]
const tierOf = (p) => {
  for (const [re, tier, why] of TIERS) if (re.test(p)) return { tier, why }
  return { tier: 'LOW', why: 'supporting files' }
}
const RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }

/** file -> most recent commit date/subject that touched it, from one git pass. */
function lastTouched(root) {
  const map = new Map()
  let raw = ''
  try {
    raw = execFileSync('git', ['log', '--date=short', '--pretty=format:%ad%h%s', '--name-only'],
      { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  } catch { return map }
  let cur = null
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('')) {
      const [, date, hash, subject] = line.split('')
      cur = { date, hash, subject }
    } else if (line.trim() && cur) {
      const k = line.trim()
      if (!map.has(k)) map.set(k, cur) // first occurrence == most recent
    }
  }
  return map
}

function walk(root, sub, out = []) {
  const dir = path.join(root, sub)
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'dist') continue
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(root, path.join(sub, name), out)
    else out.push(path.join(sub, name).split(path.sep).join('/'))
  }
  return out
}

const norm = (s) => s.replace(/\r\n/g, '\n')
const readLines = (p) => norm(fs.readFileSync(p, 'utf8')).split('\n')

/** Multiset line delta: lines each side holds that the other does not. */
function delta(aLines, bLines) {
  const count = (ls) => { const m = new Map(); for (const l of ls) { const k = l.trim(); if (k) m.set(k, (m.get(k) ?? 0) + 1) } return m }
  const ma = count(aLines), mb = count(bLines)
  let onlyA = 0, onlyB = 0
  for (const [k, n] of ma) onlyA += Math.max(0, n - (mb.get(k) ?? 0))
  for (const [k, n] of mb) onlyB += Math.max(0, n - (ma.get(k) ?? 0))
  return { onlyA, onlyB }
}

const gitA = lastTouched(A.root)
const gitB = lastTouched(B.root)

const filesA = new Set(SUBTREES.flatMap((s) => walk(A.root, s)))
const filesB = new Set(SUBTREES.flatMap((s) => walk(B.root, s)))
const all = [...new Set([...filesA, ...filesB])].sort()

const rows = []
for (const rel of all) {
  const inA = filesA.has(rel), inB = filesB.has(rel)
  const { tier, why } = tierOf(rel)
  const pa = path.join(A.root, rel), pb = path.join(B.root, rel)
  const row = { path: rel, tier, tier_reason: why, in_unified: inA, in_slclne: inB,
    last_touched_unified: gitA.get(rel) ?? null, last_touched_slclne: gitB.get(rel) ?? null }

  if (inA && !inB) { row.status = 'ONLY_IN_UNIFIED'; row.recommendation = 'Keep (SlClNe never had it) — confirm it is not deliberately deleted there.' }
  else if (!inA && inB) { row.status = 'ONLY_IN_SLCLNE'; row.recommendation = 'Port into Unified, or confirm intentionally dropped.' }
  else {
    const a = readLines(pa), b = readLines(pb)
    if (norm(a.join('\n')) === norm(b.join('\n'))) { row.status = 'IDENTICAL' }
    else {
      const d = delta(a, b)
      row.status = 'DIVERGED'
      row.lines_unified = a.length
      row.lines_slclne = b.length
      row.unique_lines_unified = d.onlyA
      row.unique_lines_slclne = d.onlyB
      row.direction = d.onlyA > d.onlyB * 2 ? 'Unified ahead' : d.onlyB > d.onlyA * 2 ? 'SlClNe ahead' : 'both changed'
    }
  }
  rows.push(row)
}

const interesting = rows.filter((r) => r.status !== 'IDENTICAL')
interesting.sort((x, y) => RANK[x.tier] - RANK[y.tier] ||
  ((y.unique_lines_unified ?? 0) + (y.unique_lines_slclne ?? 0)) - ((x.unique_lines_unified ?? 0) + (x.unique_lines_slclne ?? 0)) ||
  x.path.localeCompare(y.path))

const totals = {
  compared: rows.length,
  identical: rows.filter((r) => r.status === 'IDENTICAL').length,
  diverged: rows.filter((r) => r.status === 'DIVERGED').length,
  only_in_unified: rows.filter((r) => r.status === 'ONLY_IN_UNIFIED').length,
  only_in_slclne: rows.filter((r) => r.status === 'ONLY_IN_SLCLNE').length,
  by_tier: {},
}
for (const t of ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']) {
  totals.by_tier[t] = interesting.filter((r) => r.tier === t).length
}

fs.writeFileSync(OUT_JSON, JSON.stringify({
  generated_at: new Date().toISOString().slice(0, 10),
  generator: 'app/scripts/compare-repos.mjs',
  method: 'line-multiset delta, not a positional diff — run git diff before merging any single file',
  repos: { unified: A, slclne: B },
  subtrees_compared: SUBTREES,
  totals,
  files: interesting,
}, null, 2) + '\n')

const md = []
const p = (s = '') => md.push(s)
p('# SALIS AUTO — Repository Divergence Report')
p('')
p('| Field | Value |')
p('|---|---|')
p(`| Generated | ${new Date().toISOString().slice(0, 10)} by \`app/scripts/compare-repos.mjs\` |`)
p('| Type | Generated — do not hand-edit |')
p(`| Compared | \`${A.name}\` (main) vs \`${B.name}\` (claude/obsidian-integration-*) |`)
p(`| Subtrees | ${SUBTREES.map((s) => `\`${s}\``).join(', ')} |`)
p('')
p('> These are two **separate GitHub repositories** that share an ancestor and have')
p('> since forked. Neither supersedes the other: each is ahead of the other on')
p('> different files. "One fact, one source of truth" cannot be restored by picking')
p('> a repo — it has to be settled per file. This is that worksheet.')
p('')
p('**Method.** Per-file figures are a line-multiset delta (how many distinct lines')
p('each side has that the other lacks), not a positional diff. It ranks how far')
p('apart two copies are and which way. Run a real `git diff` on a file before')
p('merging it.')
p('')

p('## Summary')
p('')
p('| Metric | Count |')
p('|---|---|')
p(`| Files compared | ${totals.compared} |`)
p(`| Identical | ${totals.identical} |`)
p(`| **Diverged (same path, different content)** | **${totals.diverged}** |`)
p(`| Only in ${A.name} | ${totals.only_in_unified} |`)
p(`| Only in ${B.name} | ${totals.only_in_slclne} |`)
p('')
p('Needing a decision, by risk tier:')
p('')
p('| Tier | Files | Why it matters |')
p('|---|---|---|')
p(`| CRITICAL | ${totals.by_tier.CRITICAL} | schema, isolation, authz, contract — a wrong merge is silent data or security damage |`)
p(`| HIGH | ${totals.by_tier.HIGH} | API surface, routing, side effects |`)
p(`| MEDIUM | ${totals.by_tier.MEDIUM} | UI screens and shared components |`)
p(`| LOW | ${totals.by_tier.LOW} | supporting files |`)
p('')
p('Work top-down. Nothing below CRITICAL should be merged until CRITICAL is settled,')
p('because the lower tiers are written against whatever the top tier decides.')
p('')

for (const tier of ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']) {
  const set = interesting.filter((r) => r.tier === tier)
  if (!set.length) continue
  p(`## ${tier} — ${set.length} file(s)`)
  p('')
  p('| File | Status | Unified | SlClNe | Direction | Last touched (U) | Last touched (S) |')
  p('|---|---|---|---|---|---|---|')
  for (const r of set) {
    const u = r.status === 'DIVERGED' ? `${r.lines_unified}L / +${r.unique_lines_unified}` : r.in_unified ? 'present' : '—'
    const s = r.status === 'DIVERGED' ? `${r.lines_slclne}L / +${r.unique_lines_slclne}` : r.in_slclne ? 'present' : '—'
    const du = r.last_touched_unified ? `${r.last_touched_unified.date}` : '—'
    const ds = r.last_touched_slclne ? `${r.last_touched_slclne.date}` : '—'
    p(`| \`${r.path}\` | ${r.status} | ${u} | ${s} | ${r.direction ?? '—'} | ${du} | ${ds} |`)
  }
  p('')
}

p('## How to work this list')
p('')
p('For each CRITICAL row, in order:')
p('')
p('1. `git -C <repo> log --oneline -- <path>` on both sides to see intent.')
p('2. `diff` the two files directly — this report ranks, it does not merge.')
p('3. Decide: take Unified, take SlClNe, or hand-merge.')
p('4. Record the decision. A merged file with no recorded reason becomes the next fork.')
p('')
p('Until the CRITICAL tier is settled, generated documentation describing the data')
p('model, permissions or API is accurate for **one** repo at most, and should say which.')
p('')
fs.writeFileSync(OUT_MD, md.join('\n'))

console.log(`compared ${totals.compared} files across ${SUBTREES.length} subtrees`)
console.log(`  identical        : ${totals.identical}`)
console.log(`  diverged         : ${totals.diverged}`)
console.log(`  only in Unified  : ${totals.only_in_unified}`)
console.log(`  only in SlClNe   : ${totals.only_in_slclne}`)
console.log(`  by tier          : CRITICAL ${totals.by_tier.CRITICAL} | HIGH ${totals.by_tier.HIGH} | MEDIUM ${totals.by_tier.MEDIUM} | LOW ${totals.by_tier.LOW}`)
console.log(`\nwrote ${path.relative(A.root, OUT_JSON)} and ${path.relative(A.root, OUT_MD)}`)
