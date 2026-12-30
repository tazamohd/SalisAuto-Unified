/** The API surface, read out of the route files rather than transcribed.
 *
 *  Two shapes produce endpoints and both are covered:
 *
 *  1. `server/src/registry/` describes each collection once, and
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
import { dirname, join, relative } from 'node:path'
import { P } from './paths.mjs'
import { sortedDirents, sortedNames } from './order.mjs'

const PREFIX = '/api/v1'

function blankComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length))
}

/** The slice of source belonging to one handler: from its `app.verb(` to the
 *  next one, which is close enough to attribute a `requirePermission` call to
 *  the route that makes it.
 *
 *  The path argument comes in four shapes and all four have to match. Two are
 *  quoted — `'/estimates'` and a `${base}/:id` template — the third is a bare
 *  identifier: `app.get(base, …)` is how the generic router registers a
 *  collection's list and its create route, and the fourth is a Fastify
 *  generic before the path (`app.get<{ Querystring: … }>('/x', …)`), which
 *  part-requests, org-decisions and the portal-messages route use. Matching
 *  only the bare forms dropped both quoted-generic forms — 78 in all, plus
 *  the three generic-annotated routes — while the totals still read as
 *  complete. An endpoint missing from the catalogue is worse than one
 *  documented badly: nothing in the output suggests there is anything to
 *  look for. */
function handlerBodies(source, abs = null) {
  const marks = [
    ...source.matchAll(
      /\n\s*app\.(get|post|patch|put|delete)(?:<[^<>]*(?:<[^<>]*>[^<>]*)*>)?\(\s*(?:([`'"])((?:[^`'"\\]|\\.)*)\2|(\w+)\s*,)/g,
    ),
  ]
  /* A route file may wrap a service function under the same name (a thin
   * adapter that presents the result); both bodies are read, so the guards
   * the service states still count. */
  const helpers = moduleServiceFunctions(source, abs)
  for (const [name, body] of localFunctions(source)) {
    helpers.set(name, helpers.has(name) ? `${body}\n${helpers.get(name)}` : body)
  }
  const out = marks.map((m, i) => {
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
      own,
    }
  })
  /* A route registered in a loop over literal outcomes —
   * `for (const outcome of ['approve', 'reject'] as const) app.post(\`…/${outcome}\`, …)`
   * (workshop-tools) — is one template mark here and N routes at runtime.
   * Expand it when the loop is visible immediately before the mark and the
   * placeholder name matches the loop variable.
   *
   * The second shape is a template inside a parameterised registrar —
   * customer-app's `visibility(segment, …)` helper called once per segment
   * with a literal. There the values live at the helper's call sites, so the
   * enclosing helper is found by scanning back from the mark and each
   * same-file call site's first string literal expands one copy. What can
   * never be expanded statically is left to the caller, exactly as before. */
  const expanded = []
  for (const item of out) {
    const hole = item.rawPath.match(/\$\{(\w+)\}/)
    if (!hole) {
      expanded.push(item)
      continue
    }
    const at = source.indexOf(item.body.slice(0, 40))
    const before = at > 0 ? source.slice(Math.max(0, at - 300), at) : ''
    const loop = before.match(new RegExp(String.raw`for\s*\(\s*const\s+(\w+)\s+of\s*\[([^\]]*)\]\s*as const`))
    if (loop && loop[1] === hole[1]) {
      for (const value of [...loop[2].matchAll(/'([^']+)'/g)].map((v) => v[1])) {
        expanded.push({ ...item, rawPath: item.rawPath.replace(`\${${hole[1]}}`, value) })
      }
      continue
    }
    /* The same loop over an object's keys rather than an array's elements —
     * `for (const kind of Object.keys(KINDS) as DiagnosticKind[])` in
     * diagnostics.ts, five creates written once. The keys are the path
     * segments, so the object literal's own top-level names expand it.
     *
     * Scanned back to the nearest such loop rather than through the 300-char
     * window above: in diagnostics.ts a comment and two `const` lines sit
     * between the `for` and the `app.post`, which is already past 300, and a
     * window wide enough for that file is only a guess about the next one.
     * The loop variable still has to be this path's placeholder, which is
     * what actually ties the two together. */
    const keyLoops = [
      ...source
        .slice(0, at)
        .matchAll(new RegExp(String.raw`for\s*\(\s*const\s+(\w+)\s+of\s*Object\.keys\(\s*(\w+)\s*\)`, 'g')),
    ]
    const keyLoop = keyLoops.length ? keyLoops[keyLoops.length - 1] : null
    if (keyLoop && keyLoop[1] === hole[1]) {
      const keys = objectLiteralKeys(source, keyLoop[2])
      if (keys.length) {
        for (const value of keys) {
          expanded.push({ ...item, rawPath: item.rawPath.replace(`\${${hole[1]}}`, value) })
        }
        continue
      }
    }
    // Call-site expansion: the enclosing helper's name, then its call sites.
    const enclosing = [...source.slice(0, at).matchAll(/\n\s*(?:async\s+)?function\s+(\w+)\s*\(|\n\s*const\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s+)?\(/g)].pop()
    const helperName = enclosing ? (enclosing[1] ?? enclosing[2]) : null
    if (helperName) {
      const sites = [...source.matchAll(new RegExp(String.raw`\b${helperName}\(\s*'([^']+)'`, 'g'))]
      if (sites.length) {
        for (const site of sites) {
          expanded.push({ ...item, rawPath: item.rawPath.replace(`\${${hole[1]}}`, site[1]) })
        }
        continue
      }
    }
    expanded.push(item)
  }
  return expanded
}

/** The functions of the module services a route file imports
 *  (`../modules/<domain>/<domain>.service`). A route that follows the layer
 *  rule calls its service for the audited, transactional work, so a handler's
 *  guards are read through those calls as well as its own text — otherwise
 *  moving `writeAudit` into a service would make the catalogue say the
 *  endpoint is not audited. On a name clash both bodies are read. */
function moduleServiceFunctions(source, abs) {
  const out = new Map()
  if (!abs) return out
  for (const m of source.matchAll(/from\s+'(\.{1,2}\/(?:[\w.-]+\/)*modules\/[\w.-]+\/[\w.-]+\.service)'/g)) {
    const target = join(dirname(abs), `${m[1]}.ts`)
    let text
    try {
      text = readFileSync(target, 'utf8')
    } catch {
      continue
    }
    for (const [name, body] of localFunctions(blankComments(text))) out.set(name, body)
  }
  return out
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

/** The top-level keys of `const <name> = { … }` declared in this file, in
 *  source order; `[]` when there is no such declaration or it does not
 *  balance. Only depth-0 names count, so a nested `collection:` or a method
 *  shorthand inside one of the values is not mistaken for a key of its own.
 *
 *  Used to expand a route registered in a loop over `Object.keys(...)`. */
function objectLiteralKeys(source, name) {
  const decl = new RegExp(String.raw`\bconst\s+${name}\s*(?::[^=\n]+)?=\s*\{`).exec(source)
  if (!decl) return []
  const open = source.indexOf('{', decl.index)
  const close = balancedEnd(source, open, '{', '}')
  if (close === -1) return []
  const body = source.slice(open + 1, close)
  const keys = []
  let depth = 0
  let quote = null
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{' || ch === '[' || ch === '(') {
      depth++
      continue
    }
    if (ch === '}' || ch === ']' || ch === ')') {
      depth--
      continue
    }
    if (depth !== 0) continue
    /* A key only starts a token: after the opening brace, a comma or
     * whitespace — never mid-identifier. */
    if (i > 0 && !/[\s,]/.test(body[i - 1])) continue
    const key = /^(?:async\s+)?(?:'([^']+)'|([A-Za-z_$][\w$]*))\s*[:(]/.exec(body.slice(i))
    if (!key) continue
    keys.push(key[1] ?? key[2])
    i += key[0].length - 1
  }
  return keys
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
    const brace = bodyBrace(source, paramsEnd)
    // An arrow without a block body (`const x = () => y`) ends at its line.
    const arrowExpr = isConst && /^\s*(?::[^=\n{]+)?=>\s*[^{\s]/.test(tail)
    const end = arrowExpr || brace === -1 ? source.indexOf('\n', paramsEnd) : balancedEnd(source, brace, '{', '}')
    if (end === -1) continue
    helpers.set(m[1], source.slice(m.index, end + 1))
  }
  return helpers
}

/** Index of the `{` opening a function body whose parameter list closes at
 *  `paramsEnd`, stepping over a return-type annotation — `Promise<{ a: B }>`
 *  or `{ a: B }` — whose braces are part of the type, not the body. */
function bodyBrace(source, paramsEnd) {
  let i = paramsEnd + 1
  while (/\s/.test(source[i] ?? '')) i++
  if (source[i] !== ':') return source.indexOf('{', paramsEnd)
  let depth = 0
  let prev = ':'
  for (i++; i < source.length; i++) {
    const ch = source[i]
    if (/\s/.test(ch)) continue
    if (depth === 0 && ch === '{' && !':<|&,('.includes(prev)) return i
    // `): T => {` — the arrow ends the type; its body brace follows.
    if (depth === 0 && ch === '=' && source[i + 1] === '>') return source.indexOf('{', i)
    if (depth === 0 && (ch === '=' || ch === ';')) return -1
    if ('<{(['.includes(ch)) depth++
    else if ('>})]'.includes(ch)) depth--
    prev = ch
  }
  return -1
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

/** The guard helpers a route file defines for itself.
 *
 *  A file-local wrapper — `requireWrite` (integration-center), `write` (the
 *  shared write shape there), `runVerification` (document-verification),
 *  `mutate` (maintenance-schedules), `archived` (branded-documents),
 *  `requireSubject`/`requireCatalogueRead` (pdpl, promotions) — that calls
 *  `requirePermission`/`requireStaticPermission` performs the same gate as
 *  the call it wraps. A handler calling the wrapper used to be reported as
 *  stating no gate at all, which read as "unguarded" in the gap report for
 *  endpoints that were gated.
 *
 *  Both declaration shapes are read — `function name(…)` and the
 *  `const name = async (…) =>` form the routers actually favour — with the
 *  body found by brace matching, because these helpers take multi-line
 *  parameters with parentheses of their own. Resolution is two-level, once:
 *  a wrapper whose body calls another resolved wrapper (`write` →
 *  `requireWrite`) inherits its grant. A `require*`-named helper whose grant
 *  is not statically resolvable (the action arrives as a parameter) is
 *  returned in `unresolved` so a caller can say "calls a local guard helper"
 *  instead of "no gate found".
 */
function guardWrappers(source, constants) {
  const bodies = new Map()
  const heads = []
  for (const m of source.matchAll(/\b(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/g)) {
    heads.push({ name: m[1], index: m.index })
  }
  for (const m of source.matchAll(/\bconst\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s+)?(?:\(|[\w]+\s+=>|_\s*=>)/g)) {
    heads.push({ name: m[1], index: m.index })
  }
  /** The brace-matched body of a head: past the parameter list (which may
   *  contain parens and braces of its own — a typed `change: (ctx: {…}) =>`
   *  parameter is exactly what a naive `indexOf('{')` trips over), then
   *  optionally a return type, then the `{…}` block. */
  const bodyOf = (head) => {
    let i = source.indexOf('(', head.index)
    if (i < 0) return null
    let depth = 0
    for (; i < source.length; i++) {
      const c = source[i]
      if (c === '(') depth++
      else if (c === ')') {
        depth--
        if (depth === 0) {
          i++
          break
        }
      }
    }
    const open = source.indexOf('{', i)
    // An expression-bodied arrow has no block; a `{` far past the signature
    // belongs to something else. The gap must be short and declarative.
    if (open < 0 || open - i > 120 || /;/.test(source.slice(i, open))) return null
    depth = 0
    for (let j = open; j < source.length; j++) {
      const c = source[j]
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) return source.slice(open, j + 1)
      }
    }
    return null
  }
  /** A guard-shaped body: it must itself gate or refuse. Presentational
   *  helpers are not candidates and never become "local guard helper" rows. */
  const GUARD_SHAPED = /\brequire[A-Z]\w*\(|\bstaffOnly\(|\brefuseNonStaff\(|\bforbidden\(|\bunauthenticated\(/

  for (const head of heads) {
    if (bodies.has(head.name)) continue
    const body = bodyOf(head)
    if (body && GUARD_SHAPED.test(body)) bodies.set(head.name, body)
  }

  const strictGuard = (body) => {
    const g = body.match(
      new RegExp(String.raw`\brequire(?:Static)?Permission\(\s*${PRINCIPAL}\s*,\s*${MODULE_ARG}\s*,\s*'([vcedax])'`),
    )
    if (!g) return null
    return { module: g[1] ?? constants.get(g[2]) ?? `(dynamic: ${g[2]})`, action: g[3] }
  }
  /* The loose fallback: a guard whose action arrives as a parameter (the
   * `archived(principal, id, action)` shape). The module expression and the
   * fact of the gate are still read; the action is left unknown rather than
   * guessed. */
  const looseGuard = (body) => {
    const g = body.match(
      /\brequire(?:Static)?Permission\(\s*[\w.]+(?:\([^()]*\))?\s*,\s*([^,]+?)\s*,\s*[^,)]+?\s*\)/,
    )
    if (!g) return null
    const raw = g[1].trim()
    const literal = raw.match(/^'([^']+)'$/)
    const module = literal ? literal[1] : constants.get(raw) ?? `(dynamic: ${raw})`
    return { module, action: null }
  }

  const resolved = new Map()
  const unresolved = new Set()
  for (const [name, body] of bodies) {
    /* `requirePersona` is handled by the persona match in `guardsIn` — the
     * persona constant carries the real module, which the generic wrapper
     * resolution cannot know. */
    if (name === 'requirePersona') continue
    const g = strictGuard(body) ?? looseGuard(body)
    if (g) resolved.set(name, { ...g, via: name })
    else unresolved.add(name)
  }
  // One level of wrapping: a helper that calls a resolved helper inherits its
  // grant (`write` staff-gates and then calls `requireWrite`).
  for (const [name, body] of bodies) {
    if (resolved.has(name) || name === 'requirePersona') continue
    for (const [other, guard] of resolved) {
      if (new RegExp(String.raw`\b${other}\(`).test(body)) {
        resolved.set(name, { ...guard, via: name })
        unresolved.delete(name)
        break
      }
    }
  }
  return { resolved, unresolved }
}

/** Persona constants (`const CUSTOMER: Persona = { module: 'portalcustomer', … }`)
 *  so `requirePersona(principal, CUSTOMER, 'v')` reports the module it really
 *  gates rather than a variable name. */
function personaConstants(source) {
  const personas = new Map()
  for (const m of source.matchAll(/const (\w+)\s*(?::[^=]+)?=\s*\{[^}]*?module:\s*'([^']+)'[^}]*\}/g)) {
    personas.set(m[1], m[2])
  }
  return personas
}

/** The guard kinds that gate an endpoint by themselves — a handler carrying
 *  any of these states who may call it, even where it never calls
 *  `requirePermission` with a module and an action. `approval`-class guards
 *  (`requireApproval`, `requireSodClear`, `requireDifferentApprover`)
 *  deliberately do not qualify: they supplement a module guard with a
 *  four-eyes or ceiling check and say nothing about who may call at all. */
export const MODULE_GUARD_KINDS = new Set([
  'permission',
  'platform-operator',
  'any-permission',
  'customer',
  'staff-only',
  'impersonation-operator',
])

/** The first argument of a guard call: `principal`, or an expression such as
 *  `principalOf(request)` — a call with no commas of its own. */
const PRINCIPAL = String.raw`[\w.]+(?:\([^()]*\))?`
/** The module argument: a quoted literal, a MODULE constant, or a lookup
 *  expression such as `MODULE_FOR_KIND[input.kind]`. */
const MODULE_ARG = String.raw`(?:'([^']+)'|([\w.]+(?:\[[^\]]*\])?))`

/** True when the endpoint's handler states a guard that gates access. Used by
 *  the gap report so an endpoint guarded by `requirePlatformOperator` or
 *  `requireAnyPermission` is not flagged as unguarded. */
export function statesGuard(endpoint) {
  if (endpoint.permissionModule && !String(endpoint.permissionModule).startsWith('(')) return true
  return (endpoint.guards ?? []).some((g) => MODULE_GUARD_KINDS.has(g.kind))
}

export function guardsIn(body, constants = new Map(), wrappers = new Map(), unresolvedWrappers = new Set(), personas = new Map(), own = null) {
  /* `requirePermission` and `requireStaticPermission` gate the same way (the
   * static variant reads the shipped matrix instead of the tenant's); a
   * handler carrying either states its module and action. The wrapper lookup
   * runs first so a call to a file-local helper reports the guard the helper
   * performs, with the helper named as the source of the fact.
   *
   * The lookup reads the handler's *own* text, not the merged body: the merged
   * body also carries the bodies of the helpers it calls, and a helper that
   * calls another helper would otherwise be reported in place of the one the
   * handler itself calls (`write` -> `requireWrite`). */
  const wrapperCall = [...wrappers.keys()].find((name) => new RegExp(`\\b${name}\\(`).test(own ?? body))
  /* Every guard the body states, not just the first: a handler may gate on a
   * module the source names outright and, elsewhere, on one that is only
   * known at run time (`data-import` gates on `spec.module` and then on
   * 'admin'). The literal is the module the endpoint really belongs to, so
   * it wins; the dynamic one is kept only when nothing in the body names a
   * module outright. */
  const permissionMatches = [
    ...body.matchAll(
      new RegExp(String.raw`\brequire(?:Static)?Permission\(\s*${PRINCIPAL}\s*,\s*${MODULE_ARG}\s*,\s*'([vcedax])'`, 'g'),
    ),
  ]
  const literalGuard = permissionMatches.find((m) => m[1] !== undefined)
  const constantGuard = permissionMatches.find((m) => m[1] === undefined && constants.has(m[2]))
  const dynamicGuard = permissionMatches.find((m) => m[1] === undefined && !constants.has(m[2]))
  let permissionModule = null
  let permissionAction = null
  if (literalGuard) {
    permissionModule = literalGuard[1]
    permissionAction = literalGuard[3]
  } else if (constantGuard) {
    permissionModule = constants.get(constantGuard[2])
    permissionAction = constantGuard[3]
  } else if (wrapperCall) {
    const w = wrappers.get(wrapperCall)
    permissionModule = w.module
    permissionAction = w.action
  } else if (dynamicGuard) {
    /* A module the source does not name outright — `spec.module`, or a lookup
     * such as `MODULE_FOR_KIND[input.kind]` — is named dynamically. It says
     * the endpoint is gated, and says which module only at run time; saying
     * so is what `(dynamic: …)` means, and it is not a module name a
     * capability can be keyed by. */
    permissionModule = `(dynamic: ${dynamicGuard[2]})`
    permissionAction = dynamicGuard[3]
  }

  /* Every named guard the handler states, each with its kind, so a report can
   * distinguish "no guard stated" from "guarded, but not by requirePermission".
   * These are the real helpers the routers use — requirePlatformOperator
   * (routes/platform.ts), requireAnyPermission (routes/workshop-ops/shared.ts),
   * requireCustomer/requireLinkedCustomer (routes/customer-app.ts),
   * refuseNonStaff and the file-local requireStaff (performance-reviews,
   * integration-center, document-verification), requirePersona
   * (routes/portal.ts), requireImpersonationOperator
   * (routes/platform-impersonation.ts) — not invented classes. */
  const guards = []
  if (permissionModule) {
    guards.push({
      kind: 'permission',
      module: permissionModule,
      action: permissionAction,
      ...(wrapperCall ? { via: wrapperCall } : {}),
    })
  }
  const platform = body.match(new RegExp(String.raw`requirePlatformOperator\(\s*${PRINCIPAL}\s*,\s*'([a-z])'`))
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
  if (/\brefuseNonStaff\(|\brequireStaff\(/.test(body)) guards.push({ kind: 'staff-only' })
  const impersonation = body.match(new RegExp(String.raw`requireImpersonationOperator\(\s*${PRINCIPAL}\s*,\s*'([a-z])'`))
  if (impersonation) guards.push({ kind: 'impersonation-operator', action: impersonation[1] })
  /* The end-from-the-banner route: gated by the session token naming the
   * impersonation it runs under (the principal carries it; the `p_subject_end`
   * RLS policy, migration 0112, lets that session close that one row). */
  if (/principal\.impersonation\b/.test(body)) guards.push({ kind: 'impersonation-session' })
  const persona = body.match(new RegExp(String.raw`requirePersona\(\s*${PRINCIPAL}\s*,\s*(\w+)\s*,\s*'([vcedax])'`))
  if (persona) {
    const personaModule = personas.get(persona[1]) ?? `(persona: ${persona[1]})`
    guards.push({ kind: 'permission', module: personaModule, action: persona[2], via: 'requirePersona' })
    /* The persona's module is the endpoint's gate, so it names the route in
     * the catalogue the way a literal requirePermission would. */
    if (!permissionModule) {
      permissionModule = personaModule
      permissionAction = persona[2]
    }
  }
  if (/verifyHmacSignature\(|\.verifyWebhook\(/.test(body)) guards.push({ kind: 'webhook-signature' })
  /* A scope refusal (`…includes(principal.scope)`, plus a `forbidden` throw)
   * narrows by role even where no module grant is consulted; recorded so a
   * shell read that names its audience is distinguishable from one that names
   * nothing. */
  if (/\.includes\(\s*principal\.scope\s*\)/.test(body) && /forbidden\(/.test(body)) {
    guards.push({ kind: 'scope-refusal' })
  }
  /* A handler that opens no module gate but works entirely inside
   * `withTenant` is narrowed by row-level security rather than by a grant —
   * the shell reads (`/organization`, the feature-flag read, the push-token
   * devices). Recorded so the gap report can classify them as deliberate
   * tenant-scoped surfaces instead of reading them as missing gates; a
   * handler with neither this nor any other guard still lands in the loud
   * list. */
  if (!permissionModule && !wrapperCall && /withTenant\(/.test(body)) {
    guards.push({ kind: 'tenant-scoped' })
  }
  /* A `require*`-named local helper the resolver could not pin a grant on
   * (the action arrives as a parameter). Recorded with its name: the gate
   * exists, its module/action just are not statically resolvable here. */
  if (!permissionModule && !wrapperCall && unresolvedWrappers.size) {
    const helper = [...unresolvedWrappers].find((name) => new RegExp(`\\b${name}\\(`).test(body))
    if (helper) guards.push({ kind: 'local-guard-helper', helper })
  }
  for (const helper of ['requireApproval', 'requireApprover', 'requireSodClear', 'requireDifferentApprover']) {
    if (body.includes(`${helper}(`)) guards.push({ kind: 'approval', helper })
  }

  return {
    permissionModule,
    permissionAction,
    guards,
    requiresApproval: /requireApproval\(/.test(body),
    idempotent: /idempotenc/i.test(body),
    audited: /recordAudit|writeAudit|audit\(/.test(body),
    transactional: /\.transaction\(|withTransaction/.test(body),
    // `parse(schema, body)` is the shared zod wrapper in auth/routes.ts and
    // routes/portal.ts that 19 route files import.
    validates: /\.parse\(|safeParse\(|\bparse\(\s*\w+\s*,/.test(body),
    emitsOtp: /otp/i.test(body),
  }
}

/** The tables a collection's `?q=` searches *through*.
 *
 *  `searchRelations: [{ table: s.journalLines, columns: [...], join: { table:
 *  s.chartOfAccounts, columns: [...] } }]` — the columns behind the relation
 *  are named with their table, because the same column name means different
 *  things on different tables (`narration` is on the entry and on its line).
 *
 *  `undefined` rather than an empty array when there is no relation: the
 *  registry that carries this is read by other tools, and a key that means
 *  "nothing" should not look like a field that was filled in. */
function searchRelations(body) {
  const block = body.match(/searchRelations:\s*\[([\s\S]*?)\n\s{4}\],/)
  if (!block) return undefined
  const names = (text) => [...text.matchAll(/'([^']+)'/g)].map((x) => x[1])
  const relations = []
  /* Each relation is a `table` and its `columns`; a `join` adds a second
   * table and its own columns — the pair the regex finds second is the join. */
  const pairs = [...block[1].matchAll(/table:\s*s\.(\w+)[\s\S]*?columns:\s*\[([^\]]*)\]/g)]
  if (!pairs.length) return undefined
  const [, table, columns] = pairs[0]
  const relation = { table, columns: names(columns) }
  if (pairs.length > 1) {
    const [, joinTable, joinColumns] = pairs[1]
    relation.join = { table: joinTable, columns: names(joinColumns) }
  }
  relations.push(relation)
  return relations
}

/** Which `packages/contract/src/entities/*.ts` file each exported name comes
 *  from. A name two files export says nothing about which one a handler
 *  means, so it is left out. */
function contractOwners() {
  const owners = new Map()
  const shared = new Set()
  for (const file of sortedNames(P.contractEntities).filter((f) => f.endsWith('.ts') && f !== 'index.ts')) {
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

/** The domain files under `server/src/registry/domains/`, in the order their
 *  collections are documented.
 *
 *  `registry/collections.ts` builds `COLLECTIONS` by spreading one array per
 *  domain file (`...WORKSHOP_COLLECTIONS`), each imported from
 *  `./domains/<file>`. That spread order is the runtime order, and a new domain
 *  file is picked up from its spread; a domain file nothing spreads is still
 *  read, last, so a collection is never silently undocumented.
 *
 *  One exception keeps the documented order where it was before the registry
 *  became a folder: `fuel`, `payments` and `workshop-ops` were then sibling
 *  `registry-*.ts` files, read alphabetically ahead of `registry.ts` itself, so
 *  their collections come first in `API_REGISTRY.json`. They still do. */
const REGISTRY_FORMER_SIBLINGS = ['fuel.ts', 'payments.ts', 'workshop-ops.ts']

function registryDomainFiles() {
  const domainsDir = join(P.registryDir, 'domains')
  const present = sortedNames(domainsDir).filter((f) => f.endsWith('.ts'))
  const assembly = blankComments(readFileSync(join(P.registryDir, 'collections.ts'), 'utf8'))
  const fileOf = new Map()
  for (const m of assembly.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/domains\/([\w-]+)'/g)) {
    for (const name of m[1].split(',').map((x) => x.replace(/^\s*type\s+/, '').trim()).filter(Boolean)) {
      fileOf.set(name, `${m[2]}.ts`)
    }
  }
  const body = assembly.slice(assembly.indexOf('export const COLLECTIONS'))
  const spread = []
  for (const m of body.matchAll(/\.\.\.(\w+)/g)) {
    const file = fileOf.get(m[1])
    if (!file) {
      throw new Error(
        `extract-api: registry/collections.ts spreads ${m[1]}, which is not imported from ./domains/. ` +
          'Import each domain array from its own file so the docs can find its collections.',
      )
    }
    if (!spread.includes(file)) spread.push(file)
  }
  const ordered = [
    ...REGISTRY_FORMER_SIBLINGS.filter((f) => present.includes(f)),
    ...spread.filter((f) => !REGISTRY_FORMER_SIBLINGS.includes(f)),
  ]
  return [...ordered, ...present.filter((f) => !ordered.includes(f))].map((f) => join(domainsDir, f))
}

/** `server/src/registry/domains/*.ts` parsed for the fields the API contract
 *  needs. Every domain file defines its collections with the same
 *  `define({...})` shape (from `registry/types.ts`); the order the files are
 *  read in is `registryDomainFiles`'. */
export function extractCollections() {
  const collections = []
  const owners = contractOwners()
  for (const file of registryDomainFiles()) {
    const source = blankComments(readFileSync(file, 'utf8'))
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
        /* A collection may search *through* another table — the ledger reaches
         * the lines an entry posted to and the accounts those lines hit. The
         * relation is read with an `exists` correlated on the parent's id, so
         * the columns behind it belong in the searchable set: a doc that listed
         * only the header's columns would describe a search that is narrower
         * than the one the server actually runs. */
        searchRelations: searchRelations(body),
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
  }
  return collections
}

/** The eight routes `routes/collections.ts` generates, and the grant each one
 *  checks. Read from that file so a change to the guard shows up here. */
function genericRouteShapes() {
  const source = blankComments(readFileSync(join(P.routesDir, 'collections.ts'), 'utf8'))
  const shapes = []
  const constants = moduleConstants(source)
  const { resolved: wrappers, unresolved } = guardWrappers(source, constants)
  const personas = personaConstants(source)
  for (const h of handlerBodies(source)) {
    const suffix = h.rawPath.replace(/^\$\{base\}/, '').replace(/^base$/, '')
    const guards = guardsIn(h.body, constants, wrappers, unresolved, personas, h.own)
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

/** The runtime's public-path list, read from the two sources that enforce it
 *  rather than copied here: `PUBLIC_AUTH_PATHS`/`PUBLIC_AUTH_PREFIXES` in
 *  `server/src/auth/routes.ts` (what the authentication hook consults for the
 *  auth plane) and `PUBLIC_PATHS` in `server/src/app.ts` (the probes and the
 *  provider webhooks, which carry no access token and verify an HMAC
 *  signature instead). A transcribed copy drifted once already (this
 *  extractor marked only `/public*` and the probes public, under-reporting
 *  the unauthenticated surface by 18 endpoints), so the lists are parsed from
 *  the sources that enforce them, and generation fails loudly when either
 *  source changes shape rather than silently reverting to the wrong six. */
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
  /* The webhooks: PUBLIC_PATHS in app.ts, full `/api/v1/...` spellings. The
   * router registers these paths unprefixed, so the prefix is stripped for
   * comparison — but only after reading the real set, so a renamed constant
   * fails loudly here instead of labelling a webhook authenticated. */
  const appSource = blankComments(readFileSync(P.serverApp, 'utf8'))
  const appPaths = appSource.match(/const PUBLIC_PATHS\s*=\s*new Set\(\[([\s\S]*?)\]\)/)
  if (!appPaths) {
    throw new Error(
      'extract-api: could not read PUBLIC_PATHS from server/src/app.ts. The webhook public list moved or ' +
        'changed shape; fix publicAuthSurface() before regenerating, or provider webhooks will be documented ' +
        'as bearer-authenticated endpoints they are not.',
    )
  }
  const prefix = '/api/v1'
  for (const raw of [...appPaths[1].matchAll(/'([^']+)'/g)].map((m) => m[1])) {
    paths.push(raw.startsWith(prefix) ? raw.slice(prefix.length) : raw)
  }
  return { paths: new Set(paths), prefixes }
}

/** Collections whose create is owned by a bespoke router: `BESPOKE_CREATE` in
 *  `routes/collections.ts`. Read from the source that enforces it, so adding a
 *  key there drops the generated create here without a second edit — the
 *  bespoke route file documents its own `POST`, and a transcribed copy would
 *  double-count it. Fails loudly if the constant moves or changes shape. */
function bespokeCreateKeys() {
  const source = blankComments(readFileSync(join(P.routesDir, 'collections.ts'), 'utf8'))
  const m = source.match(/const BESPOKE_CREATE[^=]*=\s*new Set\(\[([\s\S]*?)\]\)/)
  if (!m) {
    throw new Error(
      'extract-api: could not read BESPOKE_CREATE from server/src/routes/collections.ts. ' +
        'The bespoke-create list moved or changed shape; fix bespokeCreateKeys() before regenerating, ' +
        'or the catalogue will double-count every create a bespoke router owns.',
    )
  }
  return new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]))
}

export function extractApi(collections) {
  const endpoints = []
  const publicSurface = publicAuthSurface()
  const owners = contractOwners()

  // 1 — generated collection routes.
  const shapes = genericRouteShapes()
  const bespokeCreate = bespokeCreateKeys()
  for (const collection of collections) {
    if (collection.bespoke) continue
    for (const shape of shapes) {
      const isWrite = ['POST', 'PATCH', 'DELETE'].includes(shape.method)
      if (isWrite && !collection.writable) continue
      const isDelete = shape.method === 'DELETE' || shape.suffix.includes('bulk-delete')
      if (isDelete && !collection.deletable) continue
      /* The uniform create, where a bespoke router owns it instead. */
      if (shape.method === 'POST' && shape.suffix === '' && bespokeCreate.has(collection.key)) continue
      endpoints.push({
        id: `API-${collection.key}-${shape.method}${shape.suffix.replace(/[^a-z-]/gi, '') || '-list'}`.toUpperCase(),
        method: shape.method,
        path: `${PREFIX}/${collection.path}${shape.suffix}`,
        source: 'server/src/routes/collections.ts (generated from server/src/registry.ts)',
        kind: 'GENERATED',
        domain: collection.module,
        contracts: collection.contracts,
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
      })
    }
  }

  // 2 — explicitly declared routes.
  //
  // The walk is recursive: `routes/workshop-ops/*.ts` (the eleven-workshop-
  // features wave) register their own routes with full paths beside the
  // top-level files, and the auth plane's second file — `factor-routes.ts`,
  // where 2FA, WebAuthn and SSO live — was invisible to a single-file read.
  // A route registered at runtime but absent here is exactly what the
  // runtime-parity test exists to catch; it caught all of these.
  const routeFiles = []
  const walkRoutes = (dir) => {
    for (const entry of sortedDirents(dir)) {
      const abs = join(dir, entry.name)
      if (entry.isDirectory()) walkRoutes(abs)
      else if (entry.name.endsWith('.ts') && entry.name !== 'collections.ts') {
        routeFiles.push({ file: `${relative(P.root, abs).replace(/\\/g, '/')}`, abs })
      }
    }
  }
  walkRoutes(P.routesDir)
  for (const entry of sortedDirents(dirname(P.authRoutes))) {
    if (!entry.name.endsWith('.ts')) continue
    const abs = join(dirname(P.authRoutes), entry.name)
    if (/app\.(get|post|patch|put|delete)\(/.test(readFileSync(abs, 'utf8'))) {
      routeFiles.push({ file: `server/src/auth/${entry.name}`, abs })
    }
  }
  const files = routeFiles
  for (const { file, abs } of files) {
    const source = blankComments(readFileSync(abs, 'utf8'))
    const constants = moduleConstants(source)
    const { resolved: wrappers, unresolved } = guardWrappers(source, constants)
    const personas = personaConstants(source)
    for (const h of handlerBodies(source, abs)) {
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
              explicitEndpoint(h, `/${collection.path}/:id/history`, file, collection.module, collections, constants, publicSurface, collection.contracts, wrappers, unresolved, personas),
            )
          }
        }
        continue
      }
      endpoints.push(explicitEndpoint(h, h.rawPath, file, null, collections, constants, publicSurface, contractsIn(h.body, owners), wrappers, unresolved, personas))
    }
  }

  return endpoints.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method))
}

function explicitEndpoint(h, path, file, domainHint, collections, constants, publicSurface, contracts, wrappers = new Map(), unresolvedWrappers = new Set(), personas = new Map()) {
  const found = guardsIn(h.body, constants, wrappers, unresolvedWrappers, personas, h.own)
  const isProbe = path === '/health' || path === '/ready'
  /* The identity plane. Two boundaries name it, and both are needed:
   *
   *   - the auth directory — `server/src/auth/` — where sign-in, the second
   *     factor, passkeys and SSO live. `routes.ts` is one file of it;
   *     `factor-routes.ts` is the other, and it holds every route the
   *     directory's own name would have missed.
   *   - the `/auth/` path namespace — which catches the one identity route
   *     outside that directory, `POST /auth/impersonation/end`
   *     (`server/src/routes/platform-impersonation.ts`), the route that ends
   *     the caller's own impersonation.
   *
   * Naming the namespace rather than a second hand-kept file list is what
   * catches that one: a route added under `/auth/` is in the identity plane
   * without anybody editing this file again. */
  const isAuth = file.startsWith('server/src/auth/') || path.startsWith('/auth/')
  // Mirrors isPublicAuthPath (server/src/auth/routes.ts): the named paths plus
  // the social/invite prefixes, where something follows the prefix. The
  // prefix-matched routes carry a token in the URL — the person holding an
  // invite link has not signed in yet; the link is their first credential.
  const isPublic =
    path.startsWith('/public') ||
    isProbe ||
    publicSurface.paths.has(path) ||
    publicSurface.prefixes.some((prefix) => path.startsWith(prefix) && path.length > prefix.length)
  /* Every non-public route in the identity plane that states no module grant
   * acts on the caller's own session or account (profile, password, sessions,
   * role switch, a second factor, a passkey, ending an impersonation one is
   * inside of) — that is the gate, and it is stated by the plane rather than
   * by a module grant. Recorded as a guard kind so the gap report classifies
   * these as deliberate self-service instead of reading them as missing gates.
   *
   * A route that *does* state a grant is gated by that grant, not by the
   * session it carries: the admin routes of the identity plane
   * (`/admin/staff`, `/admin/sso`) say so, and calling them self-service
   * would claim the opposite of what the code enforces. */
  if (isAuth && !isPublic && !found.permissionModule) found.guards.push({ kind: 'self-service' })
  /* The domain is the capability key: it names exactly one module, because it
   * is both the key the capability map attributes an endpoint by and the name
   * of that endpoint's reference page. A dynamic guard — `(dynamic: …)`, the
   * shape a guard that resolves its module at run time takes — names no
   * single module: `branded-documents` is gated by invoices, estimates or
   * job cards depending on the request's `kind`. It stays in
   * `permissionModule`, where the fact is accurate, and the domain falls
   * back to the plane that owns the path: the identity plane for `/auth/*`,
   * otherwise the module that owns the path. */
  const statedModule = found.permissionModule
  const domain =
    domainHint ??
    (statedModule && !String(statedModule).startsWith('(') ? statedModule : undefined) ??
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
    permissionModule: domainHint ?? found.permissionModule,
    permissionAction: found.permissionAction,
    // Every named guard the handler states, with its kind — so a downstream
    // report can tell `requirePlatformOperator` from "no guard at all".
    guards: found.guards,
    requiresApproval: found.requiresApproval,
    tenantScope: isPublic ? 'none — unauthenticated surface' : 'org_id via Postgres row-level security',
    branchScope: isPublic ? 'n/a' : 'branch_id where the principal is branch-scoped',
    idempotent: found.idempotent,
    audited: found.audited,
    transactional: found.transactional,
    validates: found.validates,
    contracts,
  }
}
