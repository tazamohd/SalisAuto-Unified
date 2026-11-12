import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')

// Replace comment text with spaces, preserving offsets and newlines, so every
// later regex sees code only.
function maskComments(src) {
  const out = src.split('')
  let inS = null, esc = false, i = 0
  while (i < src.length) {
    const c = src[i], n = src[i + 1]
    if (inS) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === inS) inS = null
      i++
      continue
    }
    if (c === "'" || c === '"' || c === '`') { inS = c; i++; continue }
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') { out[i] = ' '; i++ }
      continue
    }
    if (c === '/' && n === '*') {
      out[i] = ' '; out[i + 1] = ' '; i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] !== '\n') out[i] = ' '
        i++
      }
      if (i < src.length) { out[i] = ' '; out[i + 1] = ' '; i += 2 }
      continue
    }
    i++
  }
  return out.join('')
}

function matchBrace(src, openIdx) {
  const open = src[openIdx]
  const close = { '{': '}', '[': ']', '(': ')' }[open]
  let depth = 0, inS = null, esc = false
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i]
    if (inS) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === inS) inS = null
      continue
    }
    if (c === "'" || c === '"' || c === '`') { inS = c; continue }
    if (c === open) depth++
    else if (c === close) { depth--; if (depth === 0) return i }
  }
  return -1
}
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length

// top-level entries of an object literal: name, line, raw value text
function objectEntries(src, varName) {
  const re = new RegExp(`(?:export\\s+)?const\\s+${varName}\\b[^=]*=\\s*\\{`)
  const m = re.exec(src)
  if (!m) return null
  const open = src.indexOf('{', m.index + m[0].length - 1)
  const end = matchBrace(src, open)
  const body = src.slice(open + 1, end)
  const spans = []
  let depth = 0, inS = null, esc = false, segStart = 0
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (inS) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === inS) inS = null
      continue
    }
    if (c === "'" || c === '"' || c === '`') { inS = c; continue }
    if (c === '{' || c === '[' || c === '(') depth++
    else if (c === '}' || c === ']' || c === ')') depth--
    else if (c === ',' && depth === 0) { spans.push([segStart, i]); segStart = i + 1 }
  }
  spans.push([segStart, body.length])
  const out = []
  for (const [a, b] of spans) {
    const seg = body.slice(a, b)
    const km = /^\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$.]*))\s*:/.exec(seg)
    if (km) {
      const name = km[1] ?? km[2] ?? km[3]
      const off = seg.indexOf(name)
      out.push({ name, line: lineOf(src, open + 1 + a + Math.max(off, 0)), value: seg.slice(km[0].length).trim() })
    }
  }
  return out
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
    while ((n = re2.exec(arr))) names.push({ name: n[1] ?? n[2], line: lineOf(src, callOpen + arrOpen + n.index) })
    out.push({ domain: m[1].replace(/'/g, ''), names, line: lineOf(src, m.index) })
  }
  return out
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

const routerPath = 'app/src/routes/index.tsx'
const rawRouter = read(routerPath)
const router = maskComments(rawRouter)

const mapVars = ['PUBLIC_SCREENS', 'APP_SCREENS', 'PROCUREMENT_PORTAL_SCREENS', 'CUSTOMER_APP_SCREENS']
const mapEntries = {}
for (const v of mapVars) mapEntries[v] = objectEntries(router, v) ?? []

const barrels = barrelCalls(router)
const floorNames = []
{
  const fm = /const FLOOR_ROUTES = \[([\s\S]*?)\] as const/.exec(router)
  if (fm) {
    const re = /name:\s*'([^']+)'/g
    let m
    while ((m = re.exec(fm[1]))) floorNames.push({ name: m[1], line: lineOf(router, fm.index + m.index) })
  }
}

const SCREENS = jsonArrayEntries(maskComments(read('app/src/data/generated/screens.ts')), 'SCREENS')
const SPEC = jsonArrayEntries(maskComments(read('app/src/data/generated/spec-screens.ts')), 'SPEC_SCREENS')

const rawReg = read('app/src/data/generated/master-registry.ts')
const registry = new Map()
{
  const re = /"name":\s*"([^"]+)"/g
  let m
  while ((m = re.exec(rawReg))) registry.set(m[1], lineOf(rawReg, m.index))
}

// barrels
const barrelDir = 'app/src/screens/domains'
const barrelInfo = new Map() // domain -> { file, exports: Map(name->{line, value}), imports: Map(local->module) }
for (const f of fs.readdirSync(path.join(ROOT, barrelDir)).filter((x) => x.endsWith('.ts'))) {
  const p = `${barrelDir}/${f}`
  const src = maskComments(read(p))
  const entries = objectEntries(src, 'SCREENS') ?? []
  const imports = new Map()
  {
    const re = /import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g
    let m
    while ((m = re.exec(src))) {
      for (const part of m[1].split(',')) {
        const bits = part.trim().split(/\s+as\s+/)
        if (!bits[0]) continue
        imports.set((bits[1] ?? bits[0]).trim(), m[2])
      }
    }
  }
  barrelInfo.set(f.replace(/\.ts$/, ''), {
    file: p,
    exports: new Map(entries.map((e) => [e.name, { line: e.line, value: e.value }])),
    imports,
  })
}

const screensByName = new Map(SCREENS.map((s) => [s.name, s]))
const specByName = new Map(SPEC.map((s) => [s.name, s]))

// Build the router-known name table
const known = new Map() // name -> { via, domain, line, route, designScreen }
function add(name, info) {
  if (!known.has(name)) known.set(name, info)
}

for (const v of mapVars) {
  for (const e of mapEntries[v]) {
    add(e.name, { via: `SCREEN_ENTRIES.legacy:${v}`, domain: v, line: e.line, value: e.value })
  }
}
for (const b of barrels) {
  for (const n of b.names) add(n.name, { via: `lazyBarrel(${b.domain})`, domain: b.domain, line: n.line })
}
for (const f of floorNames) add(f.name, { via: 'FLOOR_ROUTES', domain: 'workshop', line: f.line })

const ROUTED = []
for (const [name, info] of known) {
  const s = screensByName.get(name)
  const sp = specByName.get(name)
  const isSpecRouted = sp && sp.designScreen === null
  const route = s?.route ?? sp?.route ?? null
  if (!route) continue // declared in a barrel but the router builds no <Route> for it
  ROUTED.push({
    name,
    route,
    routeSource: s ? `screens.ts:${s.line}` : `spec-screens.ts:${sp.line}${isSpecRouted ? '' : ' (has design, routed via SCREENS)'}`,
    via: info.via,
    domain: info.domain,
    routerLine: info.line,
    inRegistry: registry.has(name),
  })
}

// names declared in SCREEN_ENTRIES that never get a Route (no SCREENS/SPEC entry)
const declaredNoRoute = [...known.entries()]
  .filter(([n]) => !screensByName.has(n) && !specByName.has(n))
  .map(([name, info]) => ({ name, via: info.via, domain: info.domain, routerLine: info.line }))

const unregistered = ROUTED.filter((r) => !r.inRegistry)

// component resolution
function componentFor(domain, name) {
  if (domain === 'PUBLIC_SCREENS' || domain === 'APP_SCREENS' || domain === 'PROCUREMENT_PORTAL_SCREENS' || domain === 'CUSTOMER_APP_SCREENS') {
    const seg = mapEntries[domain].find((e) => e.name === name)
    if (!seg) return null
    const m = /import\(\s*'([^']+)'\s*\)\s*,\s*'([^']+)'/.exec(seg.value)
    if (m) return { module: m[1].replace(/^@\//, 'app/src/'), exportName: m[2], line: seg.line }
    return { module: '(inline)', exportName: null, line: seg.line }
  }
  const b = barrelInfo.get(domain)
  if (!b) return null
  const e = b.exports.get(name)
  if (!e) return null
  const local = /^([A-Za-z_$][\w$]*)/.exec(e.value)?.[1] ?? null
  const mod = local ? b.imports.get(local) : null
  return { module: mod ?? b.file, exportName: local ?? name, line: e.line }
}

const detail = unregistered.map((r) => ({
  name: r.name,
  route: r.route,
  routeSource: r.routeSource,
  via: r.via,
  domain: r.domain,
  routerLine: r.routerLine,
  component: componentFor(r.domain, r.name),
  barrel: barrelInfo.has(r.domain) ? barrelInfo.get(r.domain).file : routerPath,
}))

console.log(JSON.stringify({
  counts: {
    screens: SCREENS.length, spec: SPEC.length, registry: registry.size,
    knownNames: known.size, routed: ROUTED.length, unregistered: unregistered.length,
    declaredNoRoute: declaredNoRoute.length,
  },
  unregistered: detail,
  declaredNoRoute,
}, null, 1))
