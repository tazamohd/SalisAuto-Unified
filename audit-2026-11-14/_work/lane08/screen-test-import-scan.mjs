// Run from app/: node ../audit-2026-11-14/_work/lane08/screen-test-import-scan.mjs
// Counts screen component files under src/screens that at least one vitest file imports via '@/screens/...'.
import fs from 'node:fs'
import path from 'node:path'

const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p, o)
    else o.push(p)
  }
  return o
}
const norm = (f) => f.split(path.sep).join('/')
const screens = walk('src/screens').filter((f) => f.endsWith('.tsx') && !f.includes('.test.')).map(norm)
const tests = walk('tests').concat(walk('src').filter((f) => f.includes('.test.'))).filter((f) => /\.test\.tsx?$/.test(f))
const blob = tests.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const imported = new Set([...blob.matchAll(/from\s+['"]@\/screens\/([^'"]+)['"]/g)].map((m) => m[1]))
const byDir = {}
let covered = 0
for (const f of screens) {
  const rel = f.replace('src/screens/', '').replace(/\.tsx$/, '')
  const dir = rel.split('/')[0]
  byDir[dir] ??= { files: 0, imp: 0 }
  byDir[dir].files++
  const hit = [...imported].some((i) => i === rel || i === rel.replace(/\/index$/, '') || i.startsWith(rel + '/'))
  if (hit) { byDir[dir].imp++; covered++ }
}
console.log('screen files', screens.length, 'imported by >=1 test', covered)
console.log(Object.entries(byDir).sort((a, b) => b[1].files - a[1].files).map(([k, v]) => `${k}:${v.imp}/${v.files}`).join('  '))
