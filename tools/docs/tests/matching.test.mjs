/** Unit tests for the two parsers the Sprint-5 fixes touched: endpoint↔test
 *  matching (normalizeApiPath, apiPathsMatch, touchesIn) and guard
 *  recognition (guardsIn, publicAuthSurface).
 *
 *  Run: `node --test tools/docs/tests/` — plain node:test, no dependency.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apiPathsMatch, normalizeApiPath, touchesIn } from '../lib/extract-tests.mjs'
import { extractApi, extractCollections, guardsIn, publicAuthSurface, statesGuard } from '../lib/extract-api.mjs'

// ── normalizeApiPath ────────────────────────────────────────────────────────

test('strips the /api/v1 prefix and keeps literal segments', () => {
  assert.equal(normalizeApiPath('/api/v1/customers'), 'customers')
  assert.equal(normalizeApiPath('/customers'), 'customers')
  assert.equal(normalizeApiPath('/health'), 'health')
})

test('wildcards route parameters, template interpolations and literal ids', () => {
  assert.equal(normalizeApiPath('/api/v1/invoices/:id/post'), 'invoices/*/post')
  assert.equal(normalizeApiPath('/invoices/${created.id}/post'), 'invoices/*/post')
  assert.equal(normalizeApiPath('/customers/01HXK3M9ABCDEF0123456789AB'), 'customers/*')
  assert.equal(normalizeApiPath('/customers/123'), 'customers/*')
  assert.equal(normalizeApiPath('/invoices/INV-000123'), 'invoices/*')
  assert.equal(normalizeApiPath('/jobs/550e8400-e29b-41d4-a716-446655440000'), 'jobs/*')
})

test('does not wildcard ordinary route words', () => {
  assert.equal(normalizeApiPath('/auth/2fa/enrol'), 'auth/2fa/enrol')
  assert.equal(normalizeApiPath('/customers/bulk-update'), 'customers/bulk-update')
})

test('drops query strings and information-free paths', () => {
  assert.equal(normalizeApiPath('/customers?search=x'), 'customers')
  // `/api/v1${url}` — the shape every inject helper builds — carries nothing.
  assert.equal(normalizeApiPath('/api/v1${url}'), null)
  assert.equal(normalizeApiPath('/${anything}/rows'), null)
  assert.equal(normalizeApiPath('/api/v2/customers'), null)
})

// ── apiPathsMatch ───────────────────────────────────────────────────────────

test('matches segment-wise with wildcards on either side', () => {
  assert.ok(apiPathsMatch('invoices/*/post', 'invoices/:id/post'.replace(':id', '*')))
  assert.ok(apiPathsMatch('customers/*', 'customers/*'))
  assert.ok(apiPathsMatch('customers/abc', 'customers/*'))
})

test('refuses the suffix matches the old endsWith comparison allowed', () => {
  assert.ok(!apiPathsMatch('jobs', 'portal/jobs'))
  assert.ok(!apiPathsMatch('customers', 'customers/*'))
  assert.ok(!apiPathsMatch(null, 'customers'))
})

// ── touchesIn ───────────────────────────────────────────────────────────────

test('captures template-literal paths and the method where the call site shows it', () => {
  const source = [
    "const a = await call('POST', '/estimates', body)",
    'const b = await get(`/invoices/${created.id}`)',
    "const c = await app.inject({ method: 'PATCH', url: `/api/v1/customers/${id}` })",
    "const d = await request(method, '/payments')",
  ].join('\n')
  const touches = touchesIn(source)
  const by = (norm) => touches.find((t) => t.norm === norm)
  assert.deepEqual({ method: by('estimates').method }, { method: 'POST' })
  assert.equal(by('invoices/*').method, 'GET')
  assert.equal(by('customers/*').method, 'PATCH')
  // Method held in a variable: visible as a path touch, method unknown.
  assert.equal(by('payments').method, null)
})

test('ignores paths with no information and non-path strings', () => {
  const source = 'const url = `/api/v1${url}`\nconst t = "application/json"'
  assert.deepEqual(touchesIn(source), [])
})

// ── guardsIn ────────────────────────────────────────────────────────────────

test('still reads requirePermission as before', () => {
  const g = guardsIn("requirePermission(principal, 'invoices', 'c')")
  assert.equal(g.permissionModule, 'invoices')
  assert.equal(g.permissionAction, 'c')
  assert.deepEqual(g.guards, [{ kind: 'permission', module: 'invoices', action: 'c' }])
})

test('recognises requirePlatformOperator as a named guard', () => {
  const g = guardsIn("requirePlatformOperator(principal, 'v')")
  assert.deepEqual(g.guards, [{ kind: 'platform-operator', action: 'v' }])
  assert.ok(statesGuard({ permissionModule: null, guards: g.guards }))
})

test('recognises requireAnyPermission and records its grants', () => {
  const g = guardsIn("requireAnyPermission(principal, [\n  ['vehicles', 'e'],\n  ['jobcards', 'e'],\n])")
  assert.deepEqual(g.guards, [
    { kind: 'any-permission', grants: [{ module: 'vehicles', action: 'e' }, { module: 'jobcards', action: 'e' }] },
  ])
  const constant = guardsIn('requireAnyPermission(principal, RECORDERS)')
  assert.deepEqual(constant.guards, [{ kind: 'any-permission', grants: '(constant: RECORDERS)' }])
  assert.ok(statesGuard({ permissionModule: null, guards: constant.guards }))
})

test('recognises the customer-app helpers and refuseNonStaff', () => {
  assert.deepEqual(guardsIn("requireCustomer(principal, 'Notifications')").guards, [{ kind: 'customer' }])
  assert.deepEqual(guardsIn('const id = requireLinkedCustomer(principal)').guards, [{ kind: 'customer' }])
  assert.deepEqual(guardsIn('refuseNonStaff(principal)').guards, [{ kind: 'staff-only' }])
})

test('approval-class guards supplement, and do not replace, a module guard', () => {
  const g = guardsIn('requireDifferentApprover(principal, before.createdBy)')
  assert.deepEqual(g.guards, [{ kind: 'approval', helper: 'requireDifferentApprover' }])
  // An approval check alone does not say who may call: still unguarded.
  assert.ok(!statesGuard({ permissionModule: null, guards: g.guards }))
  const sod = guardsIn("requirePermission(principal, 'inventory', 'a')\nawait requireSodClear(deps.db, tx, principal, {})")
  assert.equal(sod.guards.length, 2)
  assert.ok(statesGuard({ permissionModule: 'inventory', guards: sod.guards }))
})

test('an endpoint with no stated guard is still reported unguarded', () => {
  const g = guardsIn('const rows = await tx.select().from(table)')
  assert.deepEqual(g.guards, [])
  assert.ok(!statesGuard({ permissionModule: null, guards: g.guards }))
})

test('bespoke collections do not receive generic CRUD endpoints', () => {
  const collections = extractCollections()
  const matrix = collections.find((collection) => collection.key === 'rbacMatrix')
  assert.equal(matrix?.bespoke, true)

  const endpoints = extractApi(collections)
  assert.ok(endpoints.some((endpoint) => endpoint.kind === 'GENERATED' && endpoint.path === '/api/v1/customers'))
  assert.ok(!endpoints.some((endpoint) => endpoint.kind === 'GENERATED' && endpoint.path.startsWith('/api/v1/admin/rbac-matrix')))
})

// ── publicAuthSurface ───────────────────────────────────────────────────────

test('reads the runtime public list from auth/routes.ts rather than a copy', () => {
  const surface = publicAuthSurface()
  assert.ok(surface.paths.has('/auth/login'))
  assert.ok(surface.paths.has('/public/garages'))
  assert.deepEqual(surface.prefixes, ['/auth/social/', '/auth/invite/'])
  // The fence: a route merely under /auth is NOT public unless named.
  assert.ok(!surface.paths.has('/auth/me'))
})

// ── handler bodies and local helpers ────────────────────────────────────────

test('a guard stated in a local helper is credited to the handlers that call it', () => {
  const endpoints = extractApi(extractCollections())
  const find = (method, path) => endpoints.find((e) => e.method === method && e.path === path)
  // `mutate` in maintenance-schedules.ts calls requirePermission for these.
  for (const action of ['serviced', 'snooze', 'unsnooze']) {
    const e = find('POST', `/api/v1/maintenance-schedules/:id/${action}`)
    assert.equal(e?.permissionModule, 'vehicles', action)
    assert.equal(e?.permissionAction, 'e', action)
  }
  // `bookMovement` follows the last inventory route in the file; its
  // segregation-of-duties check belongs to the route that books, not the read.
  assert.ok(find('POST', '/api/v1/inventory/:id/movement').guards.some((g) => g.helper === 'requireSodClear'))
  assert.ok(!find('GET', '/api/v1/inventory/:id/movements').guards.some((g) => g.helper === 'requireSodClear'))
})

// ── columns redefined over a spread ─────────────────────────────────────────

test('a column a table redefines over its spread is listed once, as redefined', async () => {
  const { extractEntities } = await import('../lib/extract-entities.mjs')
  const queue = extractEntities().entities.find((e) => e.table === 'reception_queue_entries')
  const branch = queue.columns.filter((c) => c.column === 'branch_id')
  assert.equal(branch.length, 1)
  assert.equal(branch[0].notNull, true)
})

// ── lifecycle placement ─────────────────────────────────────────────────────

test('a lifecycle is placed by the contract its handlers use, not a table-name prefix', async () => {
  const { buildModel } = await import('../lib/model.mjs')
  const { lifecycleHomes } = await import('../generators/domains.mjs')
  const model = buildModel()
  const homes = lifecycleHomes(model)
  const reception = model.stateMachines.find((m) => m.name === 'RECEPTION_QUEUE_TRANSITIONS')
  assert.deepEqual(homes.get(reception.id), ['CAP-WORKSHOP'])
  // Borrowing a generic helper from compliance.ts does not move its
  // lifecycles to the borrower's domain.
  const obligations = model.stateMachines.find((m) => m.name === 'COMPLIANCE_OBLIGATION_TRANSITIONS')
  assert.deepEqual(homes.get(obligations.id), ['CAP-GOVERNANCE'])
  assert.ok(model.stateMachines.every((m) => homes.get(m.id).length > 0))
})
