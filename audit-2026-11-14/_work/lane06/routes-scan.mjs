// Read-only scan: every Fastify route under a directory, and whether a guard
// call appears between it and the next route declaration in the same file.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2]
const mode = process.argv[3] ?? 'ungated'
const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.ts')) files.push(p)
  }
}
walk(root)
const norm = (p) => p.split('\\').join('/')
const routeRe = /\b[a-zA-Z]+\.(get|post|put|patch|delete)\s*(?:<[^>]*>)?\(\s*(['"`])(\/[^'"`]*)\2/g
const guardRe =
  /requirePermission|requireStaticPermission|requirePlatformOperator|requireImpersonationOperator|require[A-Z][A-Za-z]*\(|assert[A-Z][A-Za-z]*\(/
let total = 0
let gated = 0
const ungated = []
const all = []
const perFile = {}
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  const ms = [...src.matchAll(routeRe)]
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i]
    const start = m.index
    const end = i + 1 < ms.length ? ms[i + 1].index : src.length
    const body = src.slice(start, end)
    total++
    const line = src.slice(0, start).split('\n').length
    const g = body.match(guardRe)
    perFile[file] = (perFile[file] || 0) + 1
    const perms = [...body.matchAll(/require(?:Static)?Permission\(\s*\w+\s*,\s*'([a-z]+)'\s*,\s*'([a-z])'/g)].map(
      (x) => `${x[1]}:${x[2]}`,
    )
    const entry = `${norm(file)}:${line} ${m[1].toUpperCase()} ${m[3]} [${g ? (perms.join(',') || g[0]) : 'NO-GUARD'}]`
    all.push(entry)
    if (g) gated++
    else ungated.push(entry)
  }
}
console.log(JSON.stringify({ tsFiles: files.length, filesWithRoutes: Object.keys(perFile).length, total, gated, ungated: ungated.length }))
console.log((mode === 'all' ? all : ungated).join('\n'))
