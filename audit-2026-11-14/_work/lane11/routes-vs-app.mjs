// Lane 11: list every bespoke server route (app.<verb>('...')) and whether the
// app source references its path. Read-only. Run from repo root:
//   node audit-2026-11-14/_work/lane11/routes-vs-app.mjs
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'generated') continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

const serverFiles = walk('server/src')
const routes = []
const re = /app\.(get|post|patch|put|delete)\(\s*['`]([^'`]+)['`]/g
for (const f of serverFiles) {
  const src = readFileSync(f, 'utf8')
  let m
  while ((m = re.exec(src))) routes.push({ method: m[1].toUpperCase(), path: m[2], file: f.replace(/\\/g, '/') })
}

const appSrc = walk('app/src').map((f) => readFileSync(f, 'utf8')).join('\n')

// Turn "/invoices/:id/payments" into a set of literal segments that must all appear in order.
function referenced(path) {
  const segs = path.split('/').filter(Boolean)
  const lits = segs.filter((s) => !s.startsWith(':'))
  if (lits.length === 0) return false
  // Look for the static tail after the last param, plus the first segment.
  const last = segs.lastIndexOf(segs.filter((s) => s.startsWith(':')).pop() ?? '__none__')
  const tail = last >= 0 ? segs.slice(last + 1).join('/') : segs.join('/')
  const head = lits[0]
  if (!tail) return appSrc.includes(`${head}/`) || appSrc.includes(`'${head}`) || appSrc.includes(`/${head}`)
  return appSrc.includes(tail) && appSrc.includes(head)
}

const rows = routes.map((r) => ({ ...r, inApp: referenced(r.path) }))
const missing = rows.filter((r) => !r.inApp)
writeFileSync(
  'audit-2026-11-14/_work/lane11/routes-vs-app.json',
  JSON.stringify({ total: rows.length, referenced: rows.length - missing.length, missing }, null, 1),
)
console.log('bespoke routes', rows.length, 'referenced-in-app (heuristic)', rows.length - missing.length, 'not referenced', missing.length)
for (const r of missing) console.log(r.method, r.path, '  ', r.file)
