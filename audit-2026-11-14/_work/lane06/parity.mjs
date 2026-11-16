import { readFileSync } from 'node:fs'
const c = readFileSync('packages/contract/src/rbac.ts', 'utf8')
const A = {}
const blk = c.slice(c.indexOf('export const PERMS'), c.indexOf('export interface RoleMeta'))
for (const r of blk.matchAll(/^\s*'([a-z]+)': \{ ([^}]*) \},?\s*$/gm)) {
  A[r[1]] = {}
  for (const x of r[2].matchAll(/'([a-z]+)': '([a-z]*)'/g)) A[r[1]][x[1]] = x[2]
}
const s = readFileSync('app/src/data/generated/rbac.ts', 'utf8')
const start = s.indexOf('export const PERMS')
let i = s.indexOf('{', start), depth = 0, end = i
for (; end < s.length; end++) { if (s[end] === '{') depth++; else if (s[end] === '}') { depth--; if (depth === 0) break } }
const B = JSON.parse(s.slice(i, end + 1).replace(/,(\s*})/g, '$1'))
let diff = 0; const out = []
for (const m of new Set([...Object.keys(A), ...Object.keys(B)]))
  for (const r of new Set([...Object.keys(A[m] || {}), ...Object.keys(B[m] || {})]))
    if (((A[m] || {})[r] ?? '') !== ((B[m] || {})[r] ?? '')) { diff++; if (out.length < 15) out.push(`${m}.${r}: contract='${(A[m]||{})[r]}' app='${(B[m]||{})[r]}'`) }
console.log('contract modules', Object.keys(A).length, 'app modules', Object.keys(B).length, 'cell differences', diff)
console.log(out.join('\n'))
