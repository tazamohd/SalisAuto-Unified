// Lane 07: static import graph for one package root. Usage: node import-graph.mjs <root> [alias=dir ...]
// Reports: file count, edges, strongly connected components (cycles), top-level directory dependency matrix.
import fs from 'node:fs'
import path from 'node:path'

const root = process.argv[2]
const aliases = Object.fromEntries(process.argv.slice(3).map((a) => a.split('=')))
const norm = (p) => p.split(path.sep).join('/')

function walk(d, out = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === 'node_modules' || f.name === 'generated') continue
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(f.name) && !/\.(test|spec)\.tsx?$/.test(f.name) && !f.name.endsWith('.d.ts')) out.push(norm(p))
  }
  return out
}
const files = walk(root)
const set = new Set(files)
function resolve(from, spec) {
  let base
  if (spec.startsWith('.')) base = norm(path.join(path.dirname(from), spec))
  else {
    const a = Object.keys(aliases).find((k) => spec === k || spec.startsWith(k + '/'))
    if (!a) return null
    base = norm(path.join(aliases[a], spec.slice(a.length)))
  }
  for (const c of [base, base + '.ts', base + '.tsx', base + '/index.ts', base + '/index.tsx']) if (set.has(c)) return c
  return null
}
const graph = new Map()
const typeOnlyEdges = new Set()
let edges = 0
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8')
  const deps = new Set()
  const re = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'"`;]*?\sfrom\s+)?['"]([^'"]+)['"]/g
  for (const m of t.matchAll(re)) {
    const r = resolve(f, m[3])
    if (r && r !== f) {
      deps.add(r)
      if (m[2]) typeOnlyEdges.add(f + '>' + r)
    }
  }
  for (const m of t.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const r = resolve(f, m[1])
    if (r && r !== f) deps.add(r)
  }
  graph.set(f, deps)
  edges += deps.size
}
console.log('root', root, 'files', files.length, 'edges', edges)

// Tarjan SCC, value edges only (type-only imports erased at compile time).
function scc(includeTypeOnly) {
  let index = 0
  const stack = []
  const idx = new Map(), low = new Map(), on = new Set()
  const out = []
  const visit = (v) => {
    const work = [[v, [...graph.get(v)].filter((w) => includeTypeOnly || !typeOnlyEdges.has(v + '>' + w)), 0]]
    idx.set(v, index); low.set(v, index); index++; stack.push(v); on.add(v)
    while (work.length) {
      const frame = work[work.length - 1]
      const [node, ds] = frame
      if (frame[2] < ds.length) {
        const w = ds[frame[2]++]
        if (!idx.has(w)) {
          idx.set(w, index); low.set(w, index); index++; stack.push(w); on.add(w)
          work.push([w, [...graph.get(w)].filter((x) => includeTypeOnly || !typeOnlyEdges.has(w + '>' + x)), 0])
        } else if (on.has(w)) low.set(node, Math.min(low.get(node), idx.get(w)))
      } else {
        if (low.get(node) === idx.get(node)) {
          const comp = []
          let w
          do { w = stack.pop(); on.delete(w); comp.push(w) } while (w !== node)
          if (comp.length > 1) out.push(comp)
        }
        work.pop()
        if (work.length) {
          const parent = work[work.length - 1][0]
          low.set(parent, Math.min(low.get(parent), low.get(node)))
        }
      }
    }
  }
  for (const f of files) if (!idx.has(f)) visit(f)
  return out.sort((a, b) => b.length - a.length)
}
for (const mode of [false, true]) {
  const comps = scc(mode)
  console.log(`\ncycles (${mode ? 'including' : 'excluding'} type-only imports): ${comps.length} components, ${comps.reduce((n, c) => n + c.length, 0)} files`)
  for (const c of comps.slice(0, 12)) console.log('  size', c.length, ':', c.slice(0, 8).map((x) => x.replace(root + '/', '')).join(', ') + (c.length > 8 ? ', …' : ''))
}

// Directory dependency matrix (first path segment under root; files directly under root grouped as "(root)").
const top = (f) => {
  const rel = f.replace(root + '/', '')
  return rel.includes('/') ? rel.split('/')[0] : '(root)'
}
const matrix = new Map()
for (const [f, deps] of graph) for (const d of deps) {
  const a = top(f), b = top(d)
  if (a === b) continue
  const k = a + ' -> ' + b
  matrix.set(k, (matrix.get(k) || 0) + 1)
}
console.log('\ndirectory edges (count of file-level imports):')
for (const [k, n] of [...matrix].sort((a, b) => b[1] - a[1])) console.log('  ' + String(n).padStart(4), k)
const pairs = new Set([...matrix.keys()])
const mutual = [...pairs].filter((k) => { const [a, b] = k.split(' -> '); return a < b && pairs.has(b + ' -> ' + a) })
console.log('\nmutually dependent directory pairs:', mutual.length)
for (const k of mutual) { const [a, b] = k.split(' -> '); console.log('  ', a, '<->', b, `(${matrix.get(k)} / ${matrix.get(b + ' -> ' + a)})`) }

// Fan-in leaders.
const fanIn = new Map()
for (const deps of graph.values()) for (const d of deps) fanIn.set(d, (fanIn.get(d) || 0) + 1)
console.log('\ntop fan-in:')
for (const [f, n] of [...fanIn].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log('  ' + String(n).padStart(4), f.replace(root + '/', ''))
