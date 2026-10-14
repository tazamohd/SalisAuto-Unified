import { readFileSync } from 'node:fs'
import { extractApi, extractCollections } from './tools/docs/lib/extract-api.mjs'
import { extractTests } from './tools/docs/lib/extract-tests.mjs'
import { writeFileSync } from 'node:fs'

const api = extractApi(extractCollections())
import { P } from './tools/docs/lib/paths.mjs'
// Only the hand-written suites count as the linkage baseline; the generated
// proof files are the OUTPUT of this pipeline, not inputs to it.
const allSuites = extractTests()
const tests = allSuites.filter((t) => !t.file.includes('/proof-'))
const eps = Array.isArray(api) ? api : (api.endpoints ?? api.api ?? [])
console.log('extracted endpoints:', eps.length)
const linked = (e) => tests.some((t) => t.touchesPaths.some((p) => e.path.endsWith(p) || p === e.path.replace('/api/v1', '')))
const missing = eps.filter((e) => !linked(e))
console.log('missing:', missing.length)
const full = JSON.parse(readFileSync('project-control/API_REGISTRY.json', 'utf8'))
// join registry metadata (domain) by method+path
const byKey = new Map(full.endpoints.map((e) => [e.method + ' ' + e.path, e]))
const out = missing.map((e) => {
  const r = byKey.get(e.method + ' ' + e.path) ?? {}
  return { method: e.method, path: e.path, domain: r.domain ?? null, module: r.module ?? null, table: r.table ?? null }
})
writeFileSync('scratch-missing.json', JSON.stringify(out, null, 1))

