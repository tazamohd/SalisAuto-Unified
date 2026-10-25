/** The API surface, read out of the route files rather than transcribed.
 *
 *  Two shapes produce endpoints and both are covered:
 *
 *  1. `server/src/registry.ts` describes each collection once, and
 *     `routes/collections.ts` generates eight uniform routes per collection
 *     (list, export, detail, create, update, delete, bulk-update,
 *     bulk-delete), gated by the collection's permission module. A
 *     hand-written endpoint list would have to be corrected every time a
 *     collection is added; this one follows.
 *  2. Everything with behaviour of its own — estimates, invoices, payments,
 *     procurement, OBD, auth — declares `app.<verb>(path)` explicitly.
 *
 *  Permission, tenant scope and idempotency are read from the handler body
 *  where the source states them, and left `null` where it does not, so an
 *  undocumented guard shows up as a gap instead of an invented claim.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { P } from './paths.mjs'

const PREFIX = '/api/v1'

function blankComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length))
}

/** The slice of source belonging to one handler: from its `app.verb(` to the
 *  next one, which is close enough to attribute a `requirePermission` call to
 *  the route that makes it.
 *
 *  The path argument comes in three shapes and all three have to match. Two
 *  are quoted — `'/estimates'` and a `${base}/:id` template — and the third is
 *  a bare identifier: `app.get(base, …)` is how the generic router registers a
 *  collection's list and its create route. Matching only the quoted forms
 *  dropped both for every collection — 52 list endpoints and 26 create
 *  endpoints, 78 in all — while the totals still read as complete. An endpoint
 *  missing from the catalogue is worse than one documented badly: nothing in
 *  the output suggests there is anything to look for. */
function handlerBodies(source) {
  const marks = [
    ...source.matchAll(
      /\n\s*app\.(get|post|patch|put|delete)\(\s*(?:([`'"])((?:[^`'"\\]|\\.)*)\2|(\w+)\s*,)/g,
    ),
  ]
  const helpers = localFunctions(source)
  return marks.map((m, i) => {
    // The handler ends at the `)` closing its `app.verb(` call. Slicing to the
    // next registration instead credited a helper declared between two
    // handlers (`mutate` in maintenance-schedules.ts, `bookMovement` after the
    // last inventory route) to whichever handler happened to precede it.
    const open = source.indexOf('(', m.index)
    const close = balancedEnd(source, open, '(', ')')
    const end = close === -1 ? (i + 1 < marks.length ? marks[i + 1].index : source.length) : close + 1
    const own = source.slice(m.index, end)
    return {
      method: m[1].toUpperCase(),
      // A bare identifier is the router's base path variable: no suffix.
      rawPath: m[3] !== undefined ? m[3] : '${base}',
      body: [own, ...calledHelpers(own, helpers)].join('\n'),
    }
  })
}

/** Index of the bracket closing the one at `open`, skipping string and
 *  template literals; -1 when the text does not balance. Comments are blanked
 *  before this runs. */
function balancedEnd(source, open, o, c) {
  let depth = 0
  let quote = null
  for (let i = open; i < source.length; i++) {
    const ch = source[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch
    else if (ch === o) depth++
    else if (ch === c && --depth === 0) return i
  }
  return -1
}

/** The functions a route file declares for its handlers to call —
 *  `function x(`, `async function x(` and `const x = (async) (…) =>` — each
 *  with its full text, so a guard a helper states is credited to the handlers
 *  that call it rather than to none of them. */
function localFunctions(source) {
  const helpers = new Map()
  const decls = /(?:^|\n)[ \t]*(?:export\s+)?(?:async\s+function\s+|function\s+|const\s+)(\w+)\s*(?:=\s*(?:async\s*)?)?(?:<[^>]*>)?\(/g
  for (const m of source.matchAll(decls)) {
    const isConst = /\bconst\s+$/.test(m[0].slice(0, m[0].indexOf(m[1])))
    const params = source.indexOf('(', m.index + m[0].indexOf(m[1]))
    const paramsEnd = balancedEnd(source, params, '(', ')')
    if (paramsEnd === -1) continue
    const tail = source.slice(paramsEnd + 1)
    // `const x = (a + b)` is an expression, not a function.
    if (isConst && !/^\s*(?::[^=\n{]+)?=>/.test(tail)) continue
    const brace = source.indexOf('{', paramsEnd)
    // An arrow without a block body (`const x = () => y`) ends at its line.
    const arrowExpr = isConst && /^\s*(?::[^=\n{]+)?=>\s*[^{\s]/.test(tail)
    const end = arrowExpr || brace === -1 ? source.indexOf('\n', paramsEnd) : balancedEnd(source, brace, '{', '}')
    if (end === -1) continue
    helpers.set(m[1], source.slice(m.index, end + 1))
  }
  return helpers
}

/** Bodies of the local helpers `text` calls, followed transitively. */
function calledHelpers(text, helpers, seen = new Set()) {
  const bodies = []
  for (const m of text.matchAll(/\b(\w+)\s*\(/g)) {
    const name = m[1]
    if (seen.has(name) || !helpers.has(name)) continue
    seen.add(name)
    const body = helpers.get(name)
    bodies.push(body, ...calledHelpers(body, helpers, seen))
  }
  return bodies
}

/** Module constants declared at the top of a route file
 *  (`const CLAIM_MODULE = 'insurance'`). A handler that guards with the
 *  constant rather than a literal would otherwise report its permission as
 *  `(dynamic: …)`, which is accurate but useless — the value is right there in
 *  the file. */
function moduleConstants(source) {
  const constants = new Map()
  for (const m of source.matchAll(/const (\w*MODULE\w*)\s*(?::[^=]+)?=\s*'([^']+)'/g)) {
    constants.set(m[1], m[2])
  }
  return constants
}

/** The guard kinds that gate an endpoint by themselves — a handler carrying
 *  any of these states who may call it, even where it never calls
 *  `requirePermission` with a module and an action. `approval`-class guards
 *  (`requireApproval`, `requireApprover`, `requireSodClear`, `requireDifferentApprover`)
 *  deliberately do not qualify: they supplement a module guard with a
 *  four-eyes or ceiling check and say nothing about who may call at all. */
export const MODULE_GUARD_KINDS = new Set(['permission', 'platform-operator', 'any-permission', 'customer', 'staff-only'])

/** True when the endpoint's handler states a guard that gates access. Used by
 *  the gap report so an endpoint guarded by `requirePlatformOperator` or
 *  `requireAnyPermission` is not flagged as unguarded. */
export function statesGuard(endpoint) {
  if (endpoint.permissionModule && !String(endpoint.permissionModule).startsWith('(')) return true
  return (endpoint.guards ?? []).some((g) => MODULE_GUARD_KINDS.has(g.kind))
}

export function guardsIn(body, constants = new Map()) {
  const permission = body.match(/requirePermission\(\s*\w+\s*,\s*'([^']+)'\s*,\s*'([^']+)'/)
  const dynamicPermission = body.match(/requirePermission\(\s*\w+\s*,\s*([\w.]+)\s*,\s*'([^']+)'/)
  const resolved = dynamicPermission ? constants.get(dynamicPermission[1]) : null
  const permissionModule = permission
    ? permission[1]
    : resolved
      ? resolved
      : dynamicPermission
        ? `(dynamic: ${dynamicPermission[1]})`
        : null
  const permissionAction = permission ? permission[2] : dynamicPermission ? dynamicPermission[2] : null

  /* Every named guard the handler states, each with its kind, so a report can
   * distinguish "no guard stated" from "guarded, but not by requirePermission".
   * These are the real helpers the routers use — requirePlatformOperator
   * (routes/platform.ts), requireAnyPermission (routes/workshop-ops/shared.ts),
   * requireCustomer/requireLinkedCustomer (routes/customer-app.ts) and
   * refuseNonStaff (routes/performance-reviews.ts) — not invented classes. */
  const guards = []
  if (permissionModule) guards.push({ kind: 'permission', module: permissionModule, action: permissionAction })
  const platform = body.match(/requirePlatformOperator\(\s*[\w.]+\s*,\s*'([a-z])'/)
  if (platform) guards.push({ kind: 'platform-operator', action: platform[1] })
  const anyPermission = body.match(/requireAnyPermission\(\s*[\w.]+\s*,\s*(\[[\s\S]*?\](?:\s|,)*\]|[\w.]+)/)
  if (anyPermission) {
    guards.push({
      kind: 'any-permission',
      grants: anyPermission[1].startsWith('[')
        ? [...anyPermission[1].matchAll(/\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)].map((g) => ({ module: g[1], action: g[2] }))
        : `(constant: ${anyPermission[1]})`,
    })
  }
  if (/\brequire(?:Linked)?Customer\(/.test(body)) guards.push({ kind: 'customer' })
  if (/\brefuseNonStaff\(/.test(body)) guards.push({ kind: 'staff-only' })
  for (const helper of ['requireApproval', 'requireApprover', 'requireSodClear', 'requireDifferentApprover']) {
    if (body.includes(`${helper}(`)) guards.push({ kind: 'approval', helper })
  }

  return {
    permissionModule,
    permissionAction,
    guards,
    requiresApproval: /\brequireApprov(?:al|er)\(/.test(body),
    idempotent: /idempotenc/i.test(body),
    audited: /recordAudit|writeAudit|audit\(/.test(body),
    transactional: /\.transaction\(|withTransaction/.test(body),
    // `parse(schema, body)` is the shared zod wrapper in auth/routes.ts and
    // routes/portal.ts that 19 route files import.
    validates: /\.parse\(|safeParse\(|\bparse\(\s*\w+\s*,/.test(body),
    emitsOtp: /otp/i.test(body),
  }
}

/** Which `packages/contract/src/entities/*.ts` file each exported name comes
 *  from. A name two files export says nothing about which one a handler
 *  means, so it is left out. */
function contractOwners() {
  const owners = new Map()
  const shared = new Set()
  for (const file of readdirSync(P.contractEntities).filter((f) => f.endsWith('.ts') && f !== 'index.ts')) {
    const entity = file.replace(/\.ts$/, '')
    const source = readFileSync(join(P.contractEntities, file), 'utf8')
    for (const m of source.matchAll(/export (?:const|function|type|interface|enum)\s+(\w+)/g)) {
      if (owners.has(m[1]) && owners.get(m[1]) !== entity) shared.add(m[1])
      else owners.set(m[1], entity)
    }
  }
  for (const name of shared) owners.delete(name)
  return owners
}

/** The contract names a piece of route source refers to, as
 *  `<entity file>.<export>` — what places a lifecycle in the domain whose
 *  handlers use its contract. */
function contractsIn(text, owners) {
  const refs = new Set()
  for (const m of text.matchAll(/\b[A-Za-z_]\w{3,}\b/g)) if (owners.has(m[0])) refs.add(`${owners.get(m[0])}.${m[0]}`)
  return [...refs].sort()
}

/** `server/src/registry.ts` parsed for the fields the API contract needs. */
export function extractCollections() {
  const source = blankComments(readFileSync(P.collections, 'utf8'))
  const owners = contractOwners()
  const collections = []
  for (const m of source.matchAll(/define\(\{([\s\S]*?)\n  \}\)/g)) {
    const body = m[1]
    const str = (field) => {
      const hit = body.match(new RegExp(`\\b${field}:\\s*'([^']*)'`))
      return hit ? hit[1] : null
    }
    const list = (field) => {
      const hit = body.match(new RegExp(`\\b${field}:\\s*\\[([^\\]]*)\\]`))
      return hit ? [...hit[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
    }
    const key = str('key')
    if (!key) continue
    const defaultSort = body.match(/defaultSort:\s*\{\s*column:\s*'([^']+)'\s*,\s*dir:\s*'([^']+)'/)
    collections.push({
      key,
      path: str('path') ?? key,
      table: (body.match(/table:\s*s\.(\w+)/) ?? [])[1] ?? null,
      module: str('module'),
      entity: str('entity'),
      search: list('search'),
      sortable: list('sortable'),
      filterable: list('filterable'),
      codeColumn: str('codeColumn'),
      defaultSort: defaultSort ? { column: defaultSort[1], dir: defaultSort[2] } : null,
      writable: /writable:\s*true/.test(body),
      bespoke: /bespoke:\s*true/.test(body),
      /* `deletable: false` keeps the two delete routes off a writable
       * collection (`registerOne` returns before registering them). */
      deletable: !/deletable:\s*false/.test(body),
      contracts: contractsIn(body, owners),
    })
  }
  return collections
}

/** The eight routes `routes/collections.ts` generates, and the grant each one
 *  checks. Read from that file so a change to the guard shows up here. */
function genericRouteShapes() {
  const source = blankComments(readFileSync(join(P.routesDir, 'collections.ts'), 'utf8'))
  const shapes = []
  const constants = moduleConstants(source)
  for (const h of handlerBodies(source)) {
    const suffix = h.rawPath.replace(/^\$\{base\}/, '').replace(/^base$/, '')
    const guards = guardsIn(h.body, constants)
    const action = (h.body.match(/requirePermission\([^)]*?'([vcedax])'\s*\)/) ?? [])[1] ?? guards.permissionAction
    shapes.push({
      method: h.method,
      suffix: suffix === 'base' ? '' : suffix,
      action,
      guards,
      purpose:
        suffix.includes('export') ? 'Export the filtered collection as a file'
        : suffix.includes('bulk-update') ? 'Apply one patch to many rows'
        : suffix.includes('bulk-delete') ? 'Soft-delete many rows'
        : suffix.includes(':id') && h.method === 'GET' ? 'Read one row by ULID or business code'
        : suffix.includes(':id') && h.method === 'PATCH' ? 'Update one row (optimistic concurrency on version)'
        : suffix.includes(':id') && h.method === 'DELETE' ? 'Soft-delete one row'
        : h.method === 'POST' ? 'Create one row'
        : 'List the collection with search, sort, filter and pagination',
    })
  }
  return shapes
}

/** The runtime's public-path list, read from `server/src/auth/routes.ts`
 *  rather than copied here. `isPublicAuthPath` in that file is what the
 *  authentication hook actually consults — the 15 `/auth` paths in
 *  `PUBLIC_AUTH_PATHS` plus the `/auth/social/` and `/auth/invite/` prefixes
 *  skip the access-token check at runtime. A transcribed copy drifted once
 *  already (this extractor marked only `/public*` and the probes public, under-
 *  reporting the unauthenticated surface by 18 endpoints), so the list is
 *  parsed from the source that enforces it, and generation fails loudly when
 *  that source changes shape rather than silently reverting to the wrong six. */
export function publicAuthSurface() {
  const source = blankComments(readFileSync(P.authRoutes, 'utf8'))
  const arr = (name) => {
    const m = source.match(new RegExp(`const ${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`))
    return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
  }
  const paths = arr('PUBLIC_AUTH_PATHS')
  const prefixes = arr('PUBLIC_AUTH_PREFIXES')
  if (!paths.length || !prefixes.length || !source.includes('isPublicAuthPath') || paths.some((p) => !p.startsWith('/'))) {
    throw new Error(
      'extract-api: could not read PUBLIC_AUTH_PATHS / PUBLIC_AUTH_PREFIXES from server/src/auth/routes.ts. ' +
        'The runtime public-path list moved or changed shape; fix publicAuthSurface() before regenerating, ' +
        'or the documentation will mislabel unauthenticated endpoints as authenticated.',
    )
  }
  return { paths: new Set(paths), prefixes }
}

export function extractApi(collections) {
  const endpoints = []
  const publicSurface = publicAuthSurface()
  const owners = contractOwners()

  // 1 — generated collection routes.
  const shapes = genericRouteShapes()
  for (const collection of collections) {
    if (collection.bespoke) continue
    for (const shape of shapes) {
      const isWrite = ['POST', 'PATCH', 'DELETE'].includes(shape.method)
      if (isWrite && !collection.writable) continue
      const isDelete = shape.method === 'DELETE' || shape.suffix.includes('bulk-delete')
      if (isDelete && !collection.deletable) continue
      endpoints.push({
        id: `API-${collection.key}-${shape.method}${shape.suffix.replace(/[^a-z-]/gi, '') || '-list'}`.toUpperCase(),
        method: shape.method,
        path: `${PREFIX}/${collection.path}${shape.suffix}`,
        source: 'server/src/routes/collections.ts (generated from server/src/registry.ts)',
        kind: 'GENERATED',
        domain: collection.module,
        purpose: `${shape.purpose} — ${collection.entity ?? collection.key}.`,
        authentication: 'Bearer access token (required; app.ts authenticates by default)',
        permissionModule: collection.module,
        permissionAction: shape.action,
        tenantScope: 'org_id via Postgres row-level security (server/drizzle/0001_rls.sql)',
        branchScope: 'branch_id where the principal is branch-scoped',
        entity: collection.entity,
        table: collection.table,
        search: collection.search,
        sortable: collection.sortable,
        filterable: collection.filterable,
        defaultSort: collection.defaultSort,
        idempotent: shape.guards.idempotent,
        audited: shape.guards.audited,
        contracts: collection.contracts,
      })
    }
  }

  // 2 — explicitly declared routes.
  const files = [
    ...readdirSync(P.routesDir).filter((f) => f.endsWith('.ts') && f !== 'collections.ts').map((f) => ({ file: `server/src/routes/${f}`, abs: join(P.routesDir, f) })),
    { file: 'server/src/auth/routes.ts', abs: P.authRoutes },
  ]
  for (const { file, abs } of files) {
    const source = blankComments(readFileSync(abs, 'utf8'))
    const constants = moduleConstants(source)
    for (const h of handlerBodies(source)) {
      if (h.rawPath.includes('${')) {
        // `routes/history.ts` generates `/<collection>/:id/history` for the
        // collections its `registerOne(app, deps, '<key>', …)` calls name —
        // estimates and jobs today — so expand exactly those. Expanding it
        // for every collection listed ~97 routes the server never registers
        // (each answers the router's own 404), which read as untested
        // endpoints and invited tests that pinned a route's absence.
        if (file.endsWith('history.ts')) {
          const registered = new Set([...source.matchAll(/registerOne\(\s*app\s*,\s*deps\s*,\s*'([^']+)'/g)].map((m) => m[1]))
          const registersAll = /for\s*\(\s*const\s+def\s+of\s+COLLECTIONS\s*\)\s*registerOne\(\s*app\s*,\s*deps\s*,\s*def\.key\s*,\s*def\.module\s*\)/.test(source)
          const historyCollections = registersAll ? collections : collections.filter((c) => registered.has(c.key))
          if (!historyCollections.length && /\/:id\/history/.test(source)) {
            throw new Error(
              'extract-api: routes/history.ts serves a history route but no registered collection key matched the registry. ' +
                'Fix the history expansion before regenerating, or the documentation will omit endpoints that exist.',
            )
          }
          for (const collection of historyCollections) {
            endpoints.push(
              explicitEndpoint(h, `/${collection.path}/:id/history`, file, collection.module, collections, constants, publicSurface, collection.contracts),
            )
          }
        }
        continue
      }
      endpoints.push(explicitEndpoint(h, h.rawPath, file, null, collections, constants, publicSurface, contractsIn(h.body, owners)))
    }
  }

  return endpoints.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method))
}

function explicitEndpoint(h, path, file, domainHint, collections, constants, publicSurface, contracts) {
  const guards = guardsIn(h.body, constants)
  const isProbe = path === '/health' || path === '/ready'
  const isAuth = file.includes('auth/routes.ts')
  // Mirrors isPublicAuthPath (server/src/auth/routes.ts): the named paths plus
  // the social/invite prefixes, where something follows the prefix. The
  // prefix-matched routes carry a token in the URL — the person holding an
  // invite link has not signed in yet; the link is their first credential.
  const isPublic =
    path.startsWith('/public') ||
    isProbe ||
    publicSurface.paths.has(path) ||
    publicSurface.prefixes.some((prefix) => path.startsWith(prefix) && path.length > prefix.length)
  const domain =
    domainHint ??
    guards.permissionModule ??
    (isAuth ? 'auth' : collections.find((c) => path.startsWith(`/${c.path}`))?.module ?? 'platform')
  return {
    id: `API-${h.method}-${path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}`.toUpperCase(),
    method: h.method,
    path: isProbe ? path : `${PREFIX}${path}`,
    source: file,
    kind: 'EXPLICIT',
    domain,
    purpose: null,
    authentication: isPublic
      ? 'None — listed in PUBLIC_PATHS or isPublicAuthPath (server/src/app.ts)'
      : 'Bearer access token (required)',
    // `routes/history.ts` resolves its module from the collection definition
    // at runtime, so the literal in the source is a variable. The caller knows
    // which collection this expansion is for; prefer that over `(dynamic: …)`.
    permissionModule: domainHint ?? guards.permissionModule,
    permissionAction: guards.permissionAction,
    // Every named guard the handler states, with its kind — so a downstream
    // report can tell `requirePlatformOperator` from "no guard at all".
    guards: guards.guards,
    requiresApproval: guards.requiresApproval,
    tenantScope: isPublic ? 'none — unauthenticated surface' : 'org_id via Postgres row-level security',
    branchScope: isPublic ? 'n/a' : 'branch_id where the principal is branch-scoped',
    idempotent: guards.idempotent,
    audited: guards.audited,
    transactional: guards.transactional,
    validates: guards.validates,
    contracts,
  }
}
