/* lane02 audit helper: static scan of every route call site in server/src. Read-only. */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
const ROOT = '../../../server/src'
const files = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts')) files.push(p) } }
walk(ROOT)
const BASE = ['requirePermission','requireStaticPermission','requireCollectionPermission','requireAnyPermission','requirePlatformOperator','requireImpersonationOperator','requireCustomer','requireLinkedCustomer','requirePersona','hasPermission','requireStaff','requireOperator','assertPermission']
const helperNames = new Set()
const fnRe = /(?:function\s+([A-Za-z0-9_]+)\s*[<(]|(?:const|let)\s+([A-Za-z0-9_]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z0-9_]+)\s*(?::[^=]{0,200})?=>)/g
for (let pass = 0; pass < 0; pass++) for (const f of files) {
  const src = readFileSync(f, 'utf8')
  let m
  fnRe.lastIndex = 0
  while ((m = fnRe.exec(src))) {
    const name = m[1] || m[2]
    if (BASE.includes(name) || /^register/.test(name)) continue
    const body = src.slice(m.index, m.index + 1200)
    const all = BASE
    if (all.some((g) => g !== name && body.includes(g + '('))) helperNames.add(name)
  }
}
const GUARDS = [...BASE, ...helperNames]
const rows = []
const routeRe = /\b(app|api|hooks)\.(get|post|put|patch|delete)\s*(<)?/g
for (const f of files) {
  const src = readFileSync(f, 'utf8')
  const rel = relative('../../../server', f).split(sep).join('/')
  const hits = []
  let m
  routeRe.lastIndex = 0
  while ((m = routeRe.exec(src))) {
    let i = m.index + m[0].length
    if (m[3]) { let depth = 1; while (depth && i < src.length) { if (src[i] === '<') depth++; else if (src[i] === '>') depth--; i++ } }
    while (/\s/.test(src[i])) i++
    if (src[i] !== '(') continue
    i++
    while (/\s/.test(src[i])) i++
    let path
    if (`'"\``.includes(src[i])) { const q = src[i]; path = src.slice(i + 1, src.indexOf(q, i + 1)) }
    else path = '<expr:' + (/^[A-Za-z0-9_.]+/.exec(src.slice(i))?.[0]) + '>'
    hits.push({ idx: m.index, method: m[2].toUpperCase(), path, line: src.slice(0, m.index).split('\n').length })
  }
  hits.forEach((h, k) => {
    const body = src.slice(h.idx, k + 1 < hits.length ? hits[k + 1].idx : Math.min(src.length, h.idx + 8000))
    const guards = GUARDS.filter((g) => body.includes(g + '(') && new RegExp('(^|[^A-Za-z0-9_])' + g + '\\s*[(<]').test(body))
    const perm = /require(?:Static)?Permission\(\s*[^,()]+,\s*([A-Za-z_.'"]+)\s*,\s*['"]([a-z])['"]/.exec(body)
    rows.push({ file: rel, line: h.line, method: h.method, path: h.path, guards, permModule: perm?.[1]?.replace(/['"]/g, ''), permAction: perm?.[2],
      zodContract: /from '@salis\/contract'/.test(src), localZod: /z\.object\(/.test(body), parseCall: (body.match(/\b(parse[A-Za-z0-9]*|safeParse)\s*\(/g) || []).slice(0, 4),
      withTenant: /withTenant\s*\(/.test(body), withAuthPlane: /withAuthPlane\s*\(/.test(body),
      rawDb: /deps\.db\.(select|insert|update|delete|execute|transaction|query)\b/.test(body),
      zod: /(safeParse|\.parse|[^A-Za-z]parse[A-Z]?[A-Za-z]*)\s*\(/.test(body),
      readsBody: /request\.body|req\.body/.test(body), readsQuery: /request\.query/.test(body), readsParams: /request\.params/.test(body),
      forbidden: /forbidden\s*\(|code\(403\)/.test(body) })
  })
}
writeFileSync('static-routes.json', JSON.stringify({ helperNames: [...helperNames], rows }, null, 1))
console.log('route call sites', rows.length, 'helpers', helperNames.size)
