import { readFileSync } from 'node:fs'
const src = readFileSync('packages/contract/src/rbac.ts', 'utf8')
const a = src.indexOf('export const PERMS')
const b = src.indexOf('export interface RoleMeta')
const block = src.slice(a, b)
const rows = [...block.matchAll(/^\s*'([a-z]+)': \{ ([^}]*) \},?\s*$/gm)]
const roles = {}; let cells = 0, granted = 0; const letters = {}
for (const r of rows) for (const c of r[2].matchAll(/'([a-z]+)': '([a-z]*)'/g)) {
  cells++; roles[c[1]] ??= 0
  if (c[2]) { granted++; roles[c[1]]++; for (const l of c[2]) letters[l] = (letters[l] || 0) + 1 }
}
console.log('modules', rows.length, 'roles', Object.keys(roles).length, 'cells', cells, 'granted', granted)
console.log(JSON.stringify(roles)); console.log(JSON.stringify(letters))
console.log(rows.map(r => r[1]).join(','))
