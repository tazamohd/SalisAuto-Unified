// Lane 07: for every key in LIFECYCLES, where does the server consult it?
import fs from 'node:fs'
import path from 'node:path'

function walk(d, out = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === 'node_modules') continue
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(f.name)) out.push(p.split(path.sep).join('/'))
  }
  return out
}
const t = fs.readFileSync('packages/contract/src/rules/transitions.ts', 'utf8')
const start = t.indexOf('export const LIFECYCLES')
const body = t.slice(start)
const keys = [...body.matchAll(/^  ([a-zA-Z]+): \{/gm)].map((m) => m[1])
const tableOf = {}
for (const m of body.matchAll(/^  ([a-zA-Z]+): \{[\s\S]*?table: ([A-Z_]+)/gm)) tableOf[m[1]] = m[2]
const server = walk('server/src').map((f) => [f, fs.readFileSync(f, 'utf8')])
const app = walk('app/src').map((f) => [f, fs.readFileSync(f, 'utf8')])
console.log('LIFECYCLES keys:', keys.length)
let unused = 0
for (const k of keys) {
  const re = new RegExp("(lifecycle: '" + k + "'|\\(\\s*'" + k + "'\\s*,|Transition\\w*\\(\\s*'" + k + "')")
  const s = server.filter(([, x]) => re.test(x)).map(([f]) => path.basename(f))
  const a = app.filter(([, x]) => new RegExp("'" + k + "'\\s*,").test(x) && /Transition|allowedTransitions|isTerminalStatus/.test(x)).length
  if (s.length === 0) unused++
  console.log(k.padEnd(28), (tableOf[k] || '?').padEnd(44), 'server:', s.join(',') || '-- NONE --', '| app:', a)
}
console.log('keys with no server consultation:', unused)
