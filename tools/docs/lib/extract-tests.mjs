/** The test catalogue, read from the spec files themselves.
 *
 *  Coverage claims are the easiest thing in a documentation set to fabricate
 *  and the hardest to notice when fabricated, so nothing here is asserted
 *  without a file and a test title behind it. The catalogue records what the
 *  suites contain; it does not record that they pass. Whether they pass is a
 *  separate, dated, evidence-backed statement in the certification document,
 *  and it is only made when a run has actually happened.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { P } from './paths.mjs'

function walk(dir, out = []) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of entries) {
    const abs = join(dir, name)
    if (statSync(abs).isDirectory()) walk(abs, out)
    else out.push(abs)
  }
  return out
}

const SUITE_KIND = [
  [/authz|rbac|security|isolation|sod/i, 'SECURITY'],
  [/money|estimate-money|finance|invoice|payment/i, 'FINANCIAL_INTEGRITY'],
  [/inventory|procurement/i, 'INVENTORY_INTEGRITY'],
  [/seed|fidelity|coherence/i, 'DATA_FIDELITY'],
  [/a11y|axe/i, 'ACCESSIBILITY'],
  [/\.spec\.ts$/, 'E2E'],
  [/rules|contract/i, 'CONTRACT'],
]

function kindOf(file) {
  for (const [re, kind] of SUITE_KIND) if (re.test(file)) return kind
  return file.includes('/e2e/') ? 'E2E' : 'UNIT_OR_API'
}

/** Test titles, matched non-greedily so a title containing a quote of the
 *  other kind still reads correctly. */
function titlesIn(source) {
  const titles = []
  for (const m of source.matchAll(/\b(it|test)(?:\.\w+)?\(\s*(['"`])((?:[^\\]|\\.)*?)\2/g)) {
    titles.push(m[3])
  }
  return titles
}

function describesIn(source) {
  return [...source.matchAll(/\bdescribe(?:\.\w+)?\(\s*(['"`])((?:[^\\]|\\.)*?)\1/g)].map((m) => m[2])
}

/** One API path, normalised so a test string and a route declaration compare.
 *
 *  Strips the `/api/v1` prefix and turns every segment that carries no
 *  identity into `*`: a declared parameter (`:id`, `:token`), a template
 *  interpolation (`${created.id}`), a literal ULID, UUID, number or business
 *  code (`INV-000123`). Returns null for a path with no information in it —
 *  empty after the prefix, or opening on a wildcard, like the `/api/v1${url}`
 *  every inject helper builds — because `*` alone would match everything and
 *  matching everything is the same as matching nothing.
 */
export function normalizeApiPath(path) {
  let segments = path.replace(/\?.*$/, '').split('/').filter(Boolean)
  if (segments[0] === 'api') {
    if (segments[1] !== 'v1') return null
    segments = segments.slice(2)
  }
  const norm = segments.map((s) =>
    s.startsWith(':') ||
    s.includes('${') ||
    /^\d+$/.test(s) ||
    /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(s) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ||
    /^[A-Za-z]+-\d+$/.test(s)
      ? '*'
      : s,
  )
  if (!norm.length || norm[0] === '*') return null
  return norm.join('/')
}

/** Do two normalised paths describe the same route? Segment-wise: equal
 *  length, each segment equal or wildcarded on either side. `endsWith` — the
 *  previous comparison — matched `/jobs` against `/portal/jobs` and matched
 *  nothing containing a ULID or a template at all. */
export function apiPathsMatch(a, b) {
  if (!a || !b) return false
  const as = a.split('/')
  const bs = b.split('/')
  if (as.length !== bs.length) return false
  return as.every((seg, i) => seg === bs[i] || seg === '*' || bs[i] === '*')
}

const HTTP_METHODS = '(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)'

/** The HTTP method for a path literal, where the source makes it visible in
 *  the preceding few tokens. The three shapes that dominate the suites:
 *
 *    call('POST', '/estimates')         — method literal just before the path
 *    post('/estimates', bearer, body)   — verb-named helper
 *    inject({ method: 'GET', url: `…` })— fastify inject with adjacent fields
 *
 *  Anything else — `request(method, url)` with the method a variable — returns
 *  null, and the touch matches on path alone rather than on a guessed verb. */
function methodNear(source, index) {
  const before = source.slice(Math.max(0, index - 160), index)
  const asArg = before.match(new RegExp(`['"\`]${HTTP_METHODS}['"\`]\\s*,\\s*$`))
  if (asArg) return asArg[1]
  const asHelper = before.match(/\b(get|post|patch|put|delete|del)\s*\(\s*$/)
  if (asHelper) return asHelper[1] === 'del' ? 'DELETE' : asHelper[1].toUpperCase()
  const asField = before.match(new RegExp(`method:\\s*['"\`]${HTTP_METHODS}['"\`](?:\\s*as\\s*['"\`]?\\w+['"\`]?)?\\s*,\\s*url:\\s*$`))
  if (asField) return asField[1]
  return null
}

/** The path strings a spec file touches, as string or template literals
 *  starting with `/`. Template interpolations are captured rather than
 *  breaking the match — `/invoices/${id}/post` was invisible to the previous
 *  pattern, which is most of why 888 endpoints read as untested. */
const PATH_LITERAL = /(['"`])(\/(?:[A-Za-z0-9_\-:.]|\$\{[^}]*\})+(?:\/(?:[A-Za-z0-9_\-:.]|\$\{[^}]*\})+)*\/?)(?:\?[^'"`\n]*)?\1/g

export function touchesIn(source) {
  const touches = []
  const seen = new Set()
  for (const m of source.matchAll(PATH_LITERAL)) {
    const norm = normalizeApiPath(m[2])
    if (!norm) continue
    const method = methodNear(source, m.index)
    const key = `${method ?? '*'} ${norm}`
    if (seen.has(key)) continue
    seen.add(key)
    touches.push({ method, path: m[2], norm })
  }
  return touches.slice(0, 200)
}

export function extractTests() {
  const files = [
    ...walk(P.serverTests),
    ...walk(P.appE2e),
    ...walk(P.appTests),
    ...walk(P.appSrc).filter((f) => /\.test\.tsx?$/.test(f)),
  ].filter((f) => /\.(test|spec)\.[tj]sx?$/.test(f))

  const suites = []
  for (const abs of files) {
    const rel = relative(P.root, abs).replace(/\\/g, '/')
    const source = readFileSync(abs, 'utf8')
    const titles = titlesIn(source)
    suites.push({
      id: `TS-${rel.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}`.toUpperCase(),
      file: rel,
      kind: kindOf(rel),
      surface: rel.startsWith('server/') ? 'server' : rel.includes('/e2e/') ? 'browser' : 'app',
      describes: describesIn(source),
      cases: titles,
      caseCount: titles.length,
      // Which paths the suite touches — normalised, with the HTTP method
      // where the call site shows it — used to link a test back to the
      // endpoint it exercises (lib/model.mjs).
      touches: titles.length ? touchesIn(source) : [],
      touchesRoles: [...new Set([...source.matchAll(/'(owner|superadmin|manager|advisor|technician|qc|parts|accountant|hr|frontdesk|callcenter|procurement|supplier|customer|test)'/g)].map((m) => m[1]))],
    })
  }

  return suites.sort((a, b) => a.file.localeCompare(b.file))
}
