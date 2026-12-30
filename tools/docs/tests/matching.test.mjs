/** Unit tests for the parsers the Sprint-5 fixes and the MVP-04 extractor
 *  repairs touched: endpoint↔test matching (normalizeApiPath, apiPathsMatch,
 *  touchesIn), guard recognition (guardsIn, publicAuthSurface, statesGuard),
 *  and RLS extraction (parseSecuritySql — the regression fixtures for the
 *  wrapped-call RLS loops of migrations 0114 and 0128 that six tables once
 *  fell through).
 *
 *  Run: `node --test tools/docs/tests/` — plain node:test, no dependency.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apiPathsMatch, normalizeApiPath, touchesIn } from '../lib/extract-tests.mjs'
import { extractApi, extractCollections, guardsIn, publicAuthSurface, statesGuard } from '../lib/extract-api.mjs'
import { extractSecurity, newAccumulator, parseSecuritySql } from '../lib/extract-security.mjs'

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

test('reads the provider webhooks from app.ts PUBLIC_PATHS (MVP-04)', () => {
  const surface = publicAuthSurface()
  // Full `/api/v1/...` spellings in app.ts arrive stripped of the prefix.
  assert.ok(surface.paths.has('/webhooks/payments/moyasar/:workshop/:account'))
  assert.ok(surface.paths.has('/webhooks/messaging/unifonic'))
  // They are HMAC-verified, not bearer-authenticated, in the catalogue.
  const api = extractApi(extractCollections())
  const webhook = api.find((e) => e.path === '/api/v1/webhooks/payments/moyasar/:workshop/:account')
  assert.ok(webhook, 'webhook endpoint extracted')
  assert.ok(webhook.authentication.startsWith('None'))
  assert.ok(webhook.guards.some((g) => g.kind === 'webhook-signature'))
})

// ── guardsIn: the helpers the gap report once read as "unguarded" (MVP-04) ──

test('requireStaticPermission gates like requirePermission, with the module constant resolved', () => {
  const constants = new Map([['MODULE', 'admin']])
  const g = guardsIn("requireStaticPermission(principal, MODULE, 'v')", constants)
  assert.equal(g.permissionModule, 'admin')
  assert.equal(g.permissionAction, 'v')
  assert.ok(statesGuard({ permissionModule: g.permissionModule, guards: g.guards }))
})

test('the principal argument may be an expression: principalOf(request)', () => {
  const g = guardsIn("requirePermission(principalOf(request), 'payments', 'v')")
  assert.equal(g.permissionModule, 'payments')
  assert.equal(g.permissionAction, 'v')
})

test('a module lookup expression stays dynamic but still counts as a gate', () => {
  const g = guardsIn("requirePermission(principal, MODULE_FOR_KIND[input.kind], 'c')")
  assert.equal(g.permissionModule, '(dynamic: MODULE_FOR_KIND[input.kind])')
  assert.ok(statesGuard({ permissionModule: g.permissionModule, guards: g.guards }))
})

test('requirePersona resolves the persona constant to its module', () => {
  const personas = new Map([['CUSTOMER', 'portalcustomer']])
  const g = guardsIn("requirePersona(principal, CUSTOMER, 'v')", new Map(), new Map(), new Set(), personas)
  assert.deepEqual(g.guards, [{ kind: 'permission', module: 'portalcustomer', action: 'v', via: 'requirePersona' }])
  // An unresolved persona is still a gate, named as what it is.
  const unknown = guardsIn("requirePersona(principal, SUPPLIER, 'v')")
  assert.equal(unknown.guards[0].kind, 'permission')
  assert.match(unknown.guards[0].module, /^\(persona: SUPPLIER\)$/)
})

test('requireImpersonationOperator is a named gate', () => {
  const g = guardsIn("requireImpersonationOperator(principal, 'c')")
  assert.deepEqual(g.guards, [{ kind: 'impersonation-operator', action: 'c' }])
  assert.ok(statesGuard({ permissionModule: null, guards: g.guards }))
})

test('a webhook HMAC check is recorded as its own guard kind', () => {
  const g = guardsIn("verifyHmacSignature(secret, raw, header)\nthrow unauthenticated('no')")
  assert.deepEqual(g.guards, [{ kind: 'webhook-signature' }])
})

test('an impersonated-session gate is recognised (auth/impersonation/end)', () => {
  const g = guardsIn('const active = principal.impersonation\nif (!active) throw forbidden(...)')
  assert.ok(g.guards.some((g2) => g2.kind === 'impersonation-session'))
})

test('extracted API: integration-center writes are gated via their wrappers', () => {
  const api = extractApi(extractCollections())
  const put = api.find((e) => e.path === '/api/v1/integration-center/:key/credentials' && e.method === 'PUT')
  assert.ok(put, 'endpoint extracted')
  assert.equal(put.permissionModule, 'settings')
  assert.equal(put.permissionAction, 'e')
  assert.ok(put.guards.some((g2) => g2.kind === 'permission' && g2.via === 'write'))

  /* Card keys have routes of their own, behind the owner's check. */
  const keys = api.find((e) => e.path === '/api/v1/card-accounts/:id/keys' && e.method === 'PUT')
  assert.ok(keys, 'endpoint extracted')
  assert.equal(keys.permissionModule, 'settings')
  assert.ok(keys.guards.some((g2) => g2.kind === 'permission' && g2.via === 'owner'))

  const sync = api.find((e) => e.path === '/api/v1/integration-center/:key/sync' && e.method === 'PUT')
  assert.ok(sync, 'endpoint extracted')
  assert.equal(sync.permissionModule, 'settings')
  assert.equal(sync.permissionAction, 'e')
  assert.ok(sync.guards.some((g2) => g2.kind === 'permission' && g2.via === 'write'))
})

test('extracted API: the document-verification checks are gated via runVerification', () => {
  const api = extractApi(extractCollections())
  const verify = api.find((e) => e.path === '/api/v1/vehicle-driver-documents/:id/verify')
  assert.ok(verify, 'endpoint extracted')
  assert.ok(verify.guards.some((g2) => g2.kind === 'permission' && g2.via === 'runVerification'))
})

test('extracted API: portal persona routes carry their module', () => {
  const api = extractApi(extractCollections())
  const summary = api.find((e) => e.path === '/api/v1/portal/customer/summary')
  assert.ok(summary, 'endpoint extracted')
  assert.equal(summary.permissionModule, 'portalcustomer')
})

test('extracted API: non-public auth-plane routes are classified self-service', () => {
  const api = extractApi(extractCollections())
  const me = api.find((e) => e.path === '/api/v1/auth/me')
  assert.ok(me.guards.some((g2) => g2.kind === 'self-service'))
})

test('a handler with withTenant and no gate is classified tenant-scoped, not gated', () => {
  const g = guardsIn('const principal = principalOf(request)\nreturn withTenant(deps.db, principal, async (tx) => rows(tx))')
  assert.deepEqual(g.guards, [{ kind: 'tenant-scoped' }])
  assert.ok(!statesGuard({ permissionModule: null, guards: g.guards }))
})

// ── parseSecuritySql: the wrapped-call RLS loops (MVP-04) ───────────────────

const LOOP_SQL = [
  '-- regression fixture: the shape migrations 0114 and 0128 use',
  'DO $$',
  'DECLARE t text;',
  'BEGIN',
  "  FOREACH t IN ARRAY ARRAY['organization_activities','organization_licences','organization_representatives']",
  '  LOOP',
  "    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);",
  "    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);",
  '    EXECUTE format($f$',
  '      CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL',
  "        USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))",
  "        WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))",
  '    $f$, t);',
  '    EXECUTE format($f$',
  '      CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL',
  '      USING (',
  "        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')",
  '        OR branch_id IS NULL',
  '      )',
  '    $f$, t);',
  '  END LOOP;',
  'END $$;',
].join('\n')

test('a FOREACH-array wrapped-call loop covers its tables, forced, with policies', () => {
  const acc = newAccumulator()
  parseSecuritySql(LOOP_SQL, '0114_business_registration.sql', acc)
  for (const t of ['organization_activities', 'organization_licences', 'organization_representatives']) {
    assert.ok(acc.rlsTables.has(t), `${t} covered`)
    assert.ok(acc.forced.has(t), `${t} forced`)
  }
  // Two policies per table, each carrying the real USING text.
  const tenant = acc.policies.filter((p) => p.name === 'p_tenant')
  assert.equal(tenant.length, 3)
  assert.ok(tenant.every((p) => p.appliesTo !== 'every table in the tenant_tables array'))
  assert.ok(tenant[0].predicate.includes('app_org()'))
  const branch = acc.policies.filter((p) => p.name === 'r_branch')
  assert.equal(branch.length, 3)
  assert.ok(branch[0].predicate.includes('branch_id'))
})

test('a FOREACH loop that only adds triggers covers nothing (0046 shape)', () => {
  const sql = [
    'DO $$',
    'DECLARE t text;',
    'BEGIN',
    "  FOREACH t IN ARRAY ARRAY['document_templates','documents'] LOOP",
    "    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION bump_version()', t || '_bump_version', t);",
    '  END LOOP;',
    'END $$;',
  ].join('\n')
  const acc = newAccumulator()
  parseSecuritySql(sql, '0046_admin_remainder.sql', acc)
  assert.equal(acc.rlsTables.size, 0)
  assert.equal(acc.forced.size, 0)
})

test('CREATE OR REPLACE TRIGGER re-points the trigger it names (0230 shape)', () => {
  const acc = newAccumulator()
  parseSecuritySql('CREATE TRIGGER doc_lock BEFORE UPDATE ON "invoices"\n  FOR EACH ROW EXECUTE FUNCTION old_rule();', '0047_a.sql', acc)
  parseSecuritySql('CREATE OR REPLACE TRIGGER doc_lock BEFORE UPDATE ON "invoices"\n  FOR EACH ROW EXECUTE FUNCTION new_rule();', '0230_b.sql', acc)
  assert.deepEqual(acc.triggers.map((t) => [t.name, t.function]), [['doc_lock', 'new_rule']])
  assert.match(acc.triggers[0].file, /0230_b\.sql$/)
})

test('plain ALTER statements still cover, quoted or bare', () => {
  const acc = newAccumulator()
  parseSecuritySql('ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;\nALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;', '0001_rls.sql', acc)
  parseSecuritySql('ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;', '0002_more.sql', acc)
  assert.ok(acc.rlsTables.has('invoices'))
  assert.ok(acc.forced.has('invoices'))
})

test('the six 0114/0128 tables are covered against the real migrations', () => {
  const entities = [
    { table: 'brand_profiles', tenantScoped: true },
    { table: 'brand_branch_details', tenantScoped: true },
    { table: 'branded_documents', tenantScoped: true },
    { table: 'organization_activities', tenantScoped: true },
    { table: 'organization_licences', tenantScoped: true },
    { table: 'organization_representatives', tenantScoped: true },
  ]
  const sec = extractSecurity(entities)
  assert.deepEqual(sec.coverage.tenantScopedWithoutRls, [])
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
