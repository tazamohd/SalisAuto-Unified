import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')

function matchBrace(src, openIdx) {
  const open = src[openIdx]
  const close = { '{': '}', '[': ']', '(': ')' }[open]
  let depth = 0
  let inS = null, esc = false, inLine = false, inBlock = false
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i], n = src[i + 1]
    if (inLine) { if (c === '\n') inLine = false; continue }
    if (inBlock) { if (c === '*' && n === '/') { inBlock = false; i++ } continue }
    if (inS) {
      if (esc) { esc = false; continue }
      if (c === '\\') { esc = true; continue }
      if (c === inS) inS = null
      continue
    }
    if (c === '/' && n === '/') { inLine = true; i++; continue }
    if (c === '/' && n === '*') { inBlock = true; i++; continue }
    if (c === "'" || c === '"' || c === '`') { inS = c; continue }
    if (c === open) depth++
    else if (c === close) { depth--; if (depth === 0) return i }
  }
  return -1
}
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length

function objectKeys(src, varName) {
  const re = new RegExp(`(?:export\\s+)?const\\s+${varName}\\b[^=]*=\\s*\\{`)
  const m = re.exec(src)
  if (!m) return null
  const open = src.indexOf('{', m.index + m[0].length - 1)
  const end = matchBrace(src, open)
  const body = src.slice(open + 1, end)
  const keys = []
  let depth = 0, inS = null, esc = false
  const spans = []
  let segStart = 0
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (inS) {
      if (esc) { esc = false; continue }
      if (c === '\\') { esc = true; continue }
      if (c === inS) inS = null
      continue
    }
    if (c === "'" || c === '"' || c === '`') { inS = c; continue }
    if (c === '{' || c === '[' || c === '(') depth++
    else if (c === '}' || c === ']' || c === ')') depth--
    else if (c === ',' && depth === 0) { spans.push([segStart, i]); segStart = i + 1 }
  }
  spans.push([segStart, body.length])
  for (const [a, b] of spans) {
    const seg = body.slice(a, b)
    const km = /^\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$.]*))\s*:/.exec(seg)
    if (km) {
      const name = km[1] ?? km[2] ?? km[3]
      const off = seg.indexOf(name)
      keys.push({ name, line: lineOf(src, open + 1 + a + (off < 0 ? 0 : off)) })
    }
  }
  return keys
}

function barrelCalls(src) {
  const out = []
  const re = /([A-Za-z_$][\w$]*|'[^']+')\s*:\s*lazyBarrel\(/g
  let m
  while ((m = re.exec(src))) {
    const callOpen = src.indexOf('(', m.index + m[0].length - 1)
    const callEnd = matchBrace(src, callOpen)
    const call = src.slice(callOpen, callEnd)
    const arrOpen = call.indexOf('[')
    if (arrOpen < 0) { out.push({ domain: m[1].replace(/'/g, ''), names: [], line: lineOf(src, m.index) }); continue }
    const arrEnd = matchBrace(call, arrOpen)
    const arr = call.slice(arrOpen, arrEnd)
    const names = []
    const re2 = /'([^']+)'|"([^"]+)"/g
    let n
    while ((n = re2.exec(arr))) {
      names.push({ name: n[1] ?? n[2], line: lineOf(src, callOpen + arrOpen + n.index) })
    }
    out.push({ domain: m[1].replace(/'/g, ''), names, line: lineOf(src, m.index) })
  }
  return out
}

const routerPath = 'app/src/routes/index.tsx'
const router = read(routerPath)

const mapVars = ['PUBLIC_SCREENS', 'APP_SCREENS', 'PROCUREMENT_PORTAL_SCREENS', 'CUSTOMER_APP_SCREENS']
const mapKeys = {}
for (const v of mapVars) mapKeys[v] = objectKeys(router, v) ?? []
const barrels = barrelCalls(router)

const floorNames = []
const floorMatch = /const FLOOR_ROUTES = \[([\s\S]*?)\] as const/.exec(router)
if (floorMatch) {
  const base = floorMatch.index
  const re = /name:\s*'([^']+)'/g
  let m
  while ((m = re.exec(floorMatch[1]))) floorNames.push({ name: m[1], line: lineOf(router, base + m.index) })
}

function jsonArrayEntries(src, varName) {
  const re = new RegExp(`export const ${varName}[^=]*=\\s*\\[`)
  const m = re.exec(src)
  if (!m) return []
  const open = src.indexOf('[', m.index + m[0].length - 1)
  const end = matchBrace(src, open)
  const body = src.slice(open, end)
  const entries = []
  const reObj = /\{([^{}]*)\}/g
  let o
  while ((o = reObj.exec(body))) {
    const get = (k) => {
      const mm = new RegExp(`"${k}":\\s*(null|"([^"]*)")`).exec(o[1])
      return mm ? (mm[1] === 'null' ? null : mm[2]) : undefined
    }
    entries.push({ name: get('name'), route: get('route'), designScreen: get('designScreen'), line: lineOf(src, open + o.index) })
  }
  return entries
}

const SCREENS = jsonArrayEntries(read('app/src/data/generated/screens.ts'), 'SCREENS')
const SPEC = jsonArrayEntries(read('app/src/data/generated/spec-screens.ts'), 'SPEC_SCREENS')

const reg = read('app/src/data/generated/master-registry.ts')
const registry = new Map()
{
  const re = /"name":\s*"([^"]+)"/g
  let m
  while ((m = re.exec(reg))) registry.set(m[1], lineOf(reg, m.index))
}

const barrelDir = 'app/src/screens/domains'
const barrelExports = new Map()
for (const f of fs.readdirSync(path.join(ROOT, barrelDir)).filter((f) => f.endsWith('.ts'))) {
  const src = read(barrelDir + '/' + f)
  const keys = objectKeys(src, 'SCREENS') ?? []
  barrelExports.set(f.replace(/\.ts$/, ''), new Map(keys.map((k) => [k.name, k.line])))
}

console.log(JSON.stringify({
  mapKeys: Object.fromEntries(Object.entries(mapKeys).map(([k, v]) => [k, v.map((x) => x.name)])),
  mapKeyLines: Object.fromEntries(Object.entries(mapKeys).map(([k, v]) => [k, v.map((x) => x.line)])),
  barrels: barrels.map((b) => ({ domain: b.domain, line: b.line, names: b.names.map((n) => n.name) })),
  floorNames,
  screensCount: SCREENS.length,
  specCount: SPEC.length,
  registryCount: registry.size,
  barrelFiles: [...barrelExports.keys()],
}, null, 1))
