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
import { sortedNames } from './order.mjs'

function walk(dir, out = []) {
  let entries
  try {
    entries = sortedNames(dir)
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

const VERB_WRAPPERS = new Set(['get', 'post', 'put', 'patch', 'delete', 'del'])
const VERB_METHOD = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', delete: 'DELETE', del: 'DELETE' }

/** `const PATH = '/compliance/obligations'` — the path constants a spec file
 *  builds its request URLs from. Only plain string literals starting with
 *  `/`: anything computed is left unresolved rather than guessed at. */
function pathConstants(source) {
  const constants = new Map()
  for (const m of source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(['"])(\/[^'"`\n]*)\2/g)) {
    if (!constants.has(m[1])) constants.set(m[1], m[3])
  }
  return constants
}

/** A wrapper that forwards to HTTP with the URL built from its parameter:
 *  `function call(method, url, …) { … url: `/api/v1${url}` … }`,
 *  `function get(url, …) { … method: 'GET', url: `/api/v1${url}` … }`.
 *  Returns name → { methodParam, urlParam, impliedMethod }. A `call`-shaped
 *  wrapper takes the method from its first argument; a verb-named one
 *  (`get`, `post`, …) implies it. Anything else is left alone: resolving a
 *  helper that does not forward to HTTP would invent coverage. */
function httpWrappers(source) {
  const wrappers = new Map()
  const defs = [
    ...source.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g),
    ...source.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/g),
  ]
  for (const m of defs) {
    const name = m[1]
    const params = m[2].split(',').map((p) => p.trim().split(/[:=]/)[0].trim()).filter(Boolean)
    const bodyStart = m.index + m[0].length
    const body = source.slice(bodyStart, bodyStart + 1200)
    // The forwarding shape: the URL is `/api/v1` plus one of the parameters.
    const forward = body.match(/['"`]\/api\/v1\$\{([A-Za-z_$][\w$]*)\}[^'"`]*['"`]/)
    if (!forward) continue
    if (!params.includes(forward[1])) continue
    const implied = VERB_WRAPPERS.has(name) ? VERB_METHOD[name] : null
    const methodParam = implied ? null : params[0]
    wrappers.set(name, { methodParam, urlParam: forward[1], impliedMethod: implied })
  }
  return wrappers
}

/** Resolve a call-site path argument to a concrete path string: a literal, a
 *  known constant, or a template opening on one (`${PATH}/:id`). Returns null
 *  when the argument names nothing resolvable — an unknown identifier, a
 *  concatenation, a template opening on an unknown value. */
function resolveArg(arg, constants) {
  const text = arg.trim()
  const literal = text.match(/^(['"])(\/[^'"]*)\1$/)
  if (literal) return literal[2]
  if (/^[A-Za-z_$][\w$]*$/.test(text) && constants.has(text)) return constants.get(text)
  const template = text.match(/^[`"']\$\{([A-Za-z_$][\w$]*)\}(.*)[`"']$/s)
  if (template && constants.has(template[1])) return constants.get(template[1]) + template[2].replace(/\$\{[^}]*\}/g, '${id}')
  return null
}

const CALL_SITE = /([A-Za-z_$][\w$]*)\s*\(\s*([^,()]*)(?:,([^,()]*))?/g

export function touchesIn(source) {
  const touches = []
  const seen = new Set()
  const add = (method, path) => {
    const norm = normalizeApiPath(path)
    if (!norm) return
    const key = `${method ?? '*'} ${norm}`
    if (seen.has(key)) return
    seen.add(key)
    touches.push({ method, path, norm })
  }
  for (const m of source.matchAll(PATH_LITERAL)) {
    add(methodNear(source, m.index), m[2])
  }
  // The indirection the literal pass cannot see: `call('GET', PATH, …)`,
  // `` call('GET', `${PATH}/${id}`, …) ``, `get('/audit-log', …)` through a
  // local forwarding wrapper. `compliance-registers.test.ts` exercises
  // `GET/PATCH /compliance/obligations/:id` entirely through
  // `create(PATH, …)` / `patch(PATH, id, …)` helpers, and every one of those
  // endpoints read as untested for it.
  const constants = pathConstants(source)
  if (constants.size) {
    const wrappers = httpWrappers(source)
    if (wrappers.size) {
      for (const m of source.matchAll(CALL_SITE)) {
        const wrapper = wrappers.get(m[1])
        if (!wrapper) continue
        const args = [m[2] ?? '', m[3] ?? ''].map((a) => a.trim())
        let method = wrapper.impliedMethod
        let pathArg = ''
        if (wrapper.methodParam) {
          const methodLiteral = (args[0].match(/^['"`](GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)['"`]$/) ?? [])[1]
          if (!methodLiteral) continue
          method = methodLiteral
          pathArg = args[1]
        } else {
          pathArg = args[0]
        }
        const resolved = resolveArg(pathArg, constants)
        if (resolved) add(method, resolved)
      }
    }
    // Templates over a known constant outside any wrapper call —
    // `` url: `${PATH}/${id}` `` passed straight to inject.
    for (const m of source.matchAll(/[`"']\$\{([A-Za-z_$][\w$]*)\}([^`"']*)[`"']/g)) {
      if (constants.has(m[1])) add(null, constants.get(m[1]) + m[2].replace(/\$\{[^}]*\}/g, '${id}'))
    }
  }
  return touches.slice(0, 200)
}

export function extractTests() {
  const files = [
    ...walk(P.serverTests),
    /* The contract package's own suite. It was missing from this list, and the
     * omission read as a gap in the product rather than in this extractor: a
     * business rule proved in `packages/contract/test` counted as unenforced
     * however plainly its test named it — `checkPurchaseOrderSendable` has a
     * `describe` block of exactly that name and was still reported as having
     * no test naming it. Pure rules are tested where they live, so this is
     * where a `GUARD` or `CALCULATION` is most often pinned. */
    ...walk(P.contractTests),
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
      surface: rel.startsWith('server/')
        ? 'server'
        : rel.startsWith('packages/')
          ? 'contract'
          : rel.includes('/e2e/')
            ? 'browser'
            : 'app',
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
