/** The TecDoc parts catalogue — the boundary, and what is behind it.
 *
 *  What these pin down, one line each:
 *
 *  - the port's **unconfigured default refuses**: a lookup is a 503 with the
 *    contract's `external_dependency_unavailable`, a reason in both languages
 *    naming whose move it is, and **no lookup row** — nothing happened and the
 *    log says so;
 *  - the **mock transport invents nothing**: it answers with no article,
 *    `mock: true`, `source: 'mock'`, and that answer *is* logged, as a mock;
 *  - a repeated question inside the cache window is **served from the log**
 *    (`cached: true`, the first lookup's id) and asks nothing;
 *  - a vehicle question is about **one of the workshop's own vehicles**:
 *    another organization's vehicle is a 404, not an answer;
 *  - **references** on a part are the workshop's own data: recorded,
 *    normalised for uniqueness, withdrawn with a soft delete, audited, held to
 *    `inventory` grants, and invisible across the tenant boundary;
 *  - the Integration Center entry is **tenant-scoped with an adapter**: a
 *    workshop can save its TecAlliance credentials, a partial set names the
 *    missing field, a complete set reads `needs_credentials` under the
 *    unconfigured transport (no adapter can use it) and `sandbox` under the
 *    mock — and nothing here reaches `live`;
 *  - the portal scopes reach none of it.
 */
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { INTEGRATION_CATALOG, PARTS_CATALOG_CREDENTIAL_KEYS, integrationCatalogEntry, normalizePartNumber } from '@salis/contract'
import { auditLog, partCatalogReferences, parts, partsCatalogLookups, vehicles } from '../src/db/schema'
import { loadIntegrationConfig, type IntegrationConfig } from '../src/integrations/config'
import {
  PartsCatalogUnavailable,
  missingCatalogCredentials,
  mockPartsCatalog,
  partsCatalogFor,
  unconfiguredPartsCatalog,
} from '../src/integrations/tecdoc'
import { buildApp } from '../src/app'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform } from './workshop-ops-b-helpers'

function api(app: FastifyInstance) {
  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
    })
  return {
    get: (url: string, bearer: string) => send('GET', url, bearer),
    post: (url: string, bearer: string, body: unknown = {}) => send('POST', url, bearer, body),
    put: (url: string, bearer: string, body: unknown) => send('PUT', url, bearer, body),
    del: (url: string, bearer: string) => send('DELETE', url, bearer),
  }
}

/** The deployment with the mock catalogue selected — the sandbox case. */
function mockConfig(): IntegrationConfig {
  return loadIntegrationConfig({
    PAYMENT_GATEWAY: 'mock',
    MESSAGING_TRANSPORT: 'mock',
    TECDOC_TRANSPORT: 'mock',
  } as NodeJS.ProcessEnv)
}

/** The default deployment: nothing selected, which is every environment this
 *  code has run in. */
function unconfiguredConfig(): IntegrationConfig {
  return loadIntegrationConfig({ PAYMENT_GATEWAY: 'mock', MESSAGING_TRANSPORT: 'mock' } as NodeJS.ProcessEnv)
}

async function lookupRows(harness: Harness) {
  return asPlatform(harness, (tx) =>
    tx.select().from(partsCatalogLookups).where(eq(partsCatalogLookups.orgId, SEED.orgId)),
  )
}

describe('the parts catalogue port', () => {
  it('selects the mock only when asked, and refuses by default', () => {
    expect(partsCatalogFor(mockConfig())).toBe(mockPartsCatalog)
    expect(partsCatalogFor(unconfiguredConfig())).toBe(unconfiguredPartsCatalog)
    /* No transport is a live one. */
    expect(mockPartsCatalog.configured).toBe(false)
    expect(unconfiguredPartsCatalog.configured).toBe(false)
    expect(mockConfig().tecdocConfigured).toBe(false)
  })

  it('refuses with the missing credential names, never a value', async () => {
    const attempt = unconfiguredPartsCatalog.searchArticles({
      orgId: SEED.orgId,
      storedCredentialKeys: ['TECDOC_API_KEY'],
      query: '0 986 494 104',
      searchType: 'article_number',
      limit: 10,
    })
    await expect(attempt).rejects.toBeInstanceOf(PartsCatalogUnavailable)
    const error = (await attempt.catch((e: unknown) => e)) as PartsCatalogUnavailable
    expect(error.requires).toEqual(['TECDOC_PROVIDER_ID'])
    expect(error.messageEn).toContain('TECDOC_PROVIDER_ID')
    expect(error.messageAr).toContain('TECDOC_PROVIDER_ID')
    expect(error.providerKey).toBe('tecdoc')
    expect(error.doc).toBe('docs/gov-access/tecdoc.md')
    /* With everything on record the refusal names the adapter, not a key. */
    expect(missingCatalogCredentials([...PARTS_CATALOG_CREDENTIAL_KEYS])).toEqual([])
    const complete = (await unconfiguredPartsCatalog
      .searchArticles({
        orgId: SEED.orgId,
        storedCredentialKeys: [...PARTS_CATALOG_CREDENTIAL_KEYS],
        query: 'brake pad',
        searchType: 'text',
        limit: 10,
      })
      .catch((e: unknown) => e)) as PartsCatalogUnavailable
    expect(complete.requires).toEqual([])
    expect(complete.messageEn).toContain('no live TecDoc adapter')
  })

  it('the mock lists no article and says it is a mock', async () => {
    const answer = await mockPartsCatalog.searchArticles({
      orgId: SEED.orgId,
      storedCredentialKeys: [],
      query: 'brake pad',
      searchType: 'text',
      limit: 10,
    })
    expect(answer).toMatchObject({ articles: [], total: 0, source: 'mock', mock: true })
  })

  it('is in the Integration Center catalog as a tenant-scoped entry with an adapter', () => {
    const entry = integrationCatalogEntry('tecdoc')
    expect(entry).toBeDefined()
    expect(entry?.scope).toBe('tenant')
    expect(entry?.hasAdapter).toBe(true)
    expect(entry?.credentialKeys).toEqual(['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'])
    expect(INTEGRATION_CATALOG.filter((e) => e.hasAdapter).map((e) => e.key)).toContain('tecdoc')
  })

  it('normalises part numbers the way the uniqueness rule compares them', () => {
    expect(normalizePartNumber(' 34 11 6 794 300 ')).toBe('34116794300')
    expect(normalizePartNumber('0 986 494 104')).toBe(normalizePartNumber('0986494104'))
    expect(normalizePartNumber('a1k-23.4/x')).toBe('A1K234X')
  })
})

/** One database, two deployments: the mock catalogue (the harness's app) and
 *  the unconfigured default, as an extra `buildApp` over the same handle — the
 *  same arrangement `integration-center.test.ts` uses, for the same reason. */
let harness: Harness
let mockApp: FastifyInstance
let unconfiguredApp: FastifyInstance
let vehicleId: string
let otherOrgVehicleId: string | null
let partId: string

beforeAll(async () => {
  /* A sealing key, so a tenant credential can be stored. 32 bytes, hex — the
   * shape `auth/config.ts` requires — and it seals nothing but this suite's
   * fixtures. */
  process.env.AUTH_ENCRYPTION_KEY = randomBytes(32).toString('hex')
  harness = await startHarness({ integrationConfig: mockConfig() })
  mockApp = harness.app
  unconfiguredApp = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: unconfiguredConfig() })
  await unconfiguredApp.ready()

  const seeded = await asPlatform(harness, async (tx) => {
    const [vehicle] = await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.orgId, SEED.orgId)).limit(1)
    const [other] = await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.orgId, SEED.otherOrgId)).limit(1)
    const [part] = await tx.select({ id: parts.id }).from(parts).where(eq(parts.orgId, SEED.orgId)).limit(1)
    return { vehicle: vehicle?.id, other: other?.id ?? null, part: part?.id }
  })
  if (!seeded.vehicle || !seeded.part) throw new Error('the seed has no vehicle or no part for the main organization')
  vehicleId = seeded.vehicle
  otherOrgVehicleId = seeded.other
  partId = seeded.part
}, 180_000)

afterAll(async () => {
  await unconfiguredApp?.close()
  await harness?.close()
  delete process.env.AUTH_ENCRYPTION_KEY
})

describe('GET /parts-catalog/status', () => {
  it('says the deployment is unconfigured and the workshop has saved nothing', async () => {
    const token = await harness.token('parts')
    const res = await api(unconfiguredApp).get('/parts-catalog/status', token)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()
    expect(body.providerKey).toBe('tecdoc')
    expect(body.transport).toBe('unconfigured')
    expect(body.configured).toBe(false)
    expect(body.integrationStatus).toBe('not_connected')
    expect(body.credentialKeys).toEqual(['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'])
    expect(body.missingCredentialKeys).toEqual(['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'])
    expect(body.detail.en).toContain('TecAlliance')
    expect(body.detail.ar.length).toBeGreaterThan(0)
    expect(body.integrationCenterRoute).toBe('/system-integrations')
  })

  it('labels the mock transport as a mock and is never configured', async () => {
    const token = await harness.token('parts')
    const res = await api(mockApp).get('/parts-catalog/status', token)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().transport).toBe('mock')
    expect(res.json().configured).toBe(false)
    expect(res.json().detail.en).toContain('Mock catalogue')
  })

  it('is refused to the portal scopes', async () => {
    const customer = await harness.token('customer')
    expect((await api(mockApp).get('/parts-catalog/status', customer)).statusCode).toBe(403)
    const supplier = await harness.token('supplier')
    expect((await api(mockApp).get('/parts-catalog/status', supplier)).statusCode).toBe(403)
  })
})

describe('GET /parts-catalog/search', () => {
  it('refuses on the unconfigured deployment and writes no lookup row', async () => {
    const token = await harness.token('parts')
    const before = (await lookupRows(harness)).length
    const res = await api(unconfiguredApp).get('/parts-catalog/search?q=0986494104&type=article_number', token)
    expect(res.statusCode, res.body).toBe(503)
    const body = res.json()
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.messages.en).toContain('TecAlliance')
    expect(body.error.messages.ar.length).toBeGreaterThan(0)
    expect((await lookupRows(harness)).length).toBe(before)
  })

  it('validates the query before anything is logged', async () => {
    const token = await harness.token('parts')
    expect((await api(mockApp).get('/parts-catalog/search?q=a', token)).statusCode).toBe(400)
    expect((await api(mockApp).get('/parts-catalog/search?q=abc&type=serial', token)).statusCode).toBe(400)
    expect((await api(mockApp).get('/parts-catalog/search?q=%20-%20', token)).statusCode).toBe(400)
  })

  it('on the mock answers with no article, flagged, and logs it as a mock', async () => {
    const token = await harness.token('parts')
    const res = await api(mockApp).get('/parts-catalog/search?q=34%2011%206%20794%20300&type=oe_number&limit=5', token)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()
    expect(body).toMatchObject({
      providerKey: 'tecdoc',
      query: '34 11 6 794 300',
      searchType: 'oe_number',
      articles: [],
      total: 0,
      source: 'mock',
      mock: true,
      cached: false,
    })
    const rows = await lookupRows(harness)
    const row = rows.find((r) => r.id === body.lookupId)
    expect(row).toBeDefined()
    expect(row).toMatchObject({
      kind: 'search',
      searchType: 'oe_number',
      query: '34116794300',
      vehicleId: null,
      resultCount: 0,
      source: 'mock',
      mock: true,
      requestedBy: expect.any(String),
    })
    expect(row?.expiresAt).not.toBeNull()
    expect(row?.articles).toEqual([])

    /* The same number, spelled differently, within the window: served from
     * the log, with the first lookup's id, and no new row. */
    const again = await api(mockApp).get('/parts-catalog/search?q=34116794300&type=oe_number', token)
    expect(again.statusCode, again.body).toBe(200)
    expect(again.json().cached).toBe(true)
    expect(again.json().lookupId).toBe(body.lookupId)
    expect(again.json().mock).toBe(true)
    expect((await lookupRows(harness)).length).toBe(rows.length)

    /* A different search type is a different question. */
    const other = await api(mockApp).get('/parts-catalog/search?q=34116794300&type=article_number', token)
    expect(other.json().cached).toBe(false)
    expect(other.json().lookupId).not.toBe(body.lookupId)

    /* The cache is served only under the transport that wrote it: the same
     * question on the unconfigured deployment is refused, not answered from
     * the mock's row. */
    const refused = await api(unconfiguredApp).get('/parts-catalog/search?q=34116794300&type=oe_number', token)
    expect(refused.statusCode, refused.body).toBe(503)
    expect(refused.json().error.code).toBe('external_dependency_unavailable')
  })

  it('a technician may read it; a customer may not', async () => {
    const technician = await harness.token('technician')
    expect((await api(mockApp).get('/parts-catalog/search?q=brake%20pad&type=text', technician)).statusCode).toBe(200)
    const customer = await harness.token('customer')
    expect((await api(mockApp).get('/parts-catalog/search?q=brake%20pad&type=text', customer)).statusCode).toBe(403)
  })
})

describe('GET /parts-catalog/vehicles/:vehicleId/articles', () => {
  it('answers for one of the workshop’s own vehicles, as recorded', async () => {
    const token = await harness.token('parts')
    const res = await api(mockApp).get(`/parts-catalog/vehicles/${vehicleId}/articles?q=brake`, token)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()
    expect(body.vehicle.vehicleId).toBe(vehicleId)
    expect(typeof body.vehicle.plate).toBe('string')
    expect(typeof body.vehicle.makeModel).toBe('string')
    expect(body).toMatchObject({ articles: [], total: 0, source: 'mock', mock: true, cached: false, query: 'brake' })
    const row = (await lookupRows(harness)).find((r) => r.id === body.lookupId)
    expect(row).toMatchObject({ kind: 'vehicle_applicability', searchType: null, vehicleId, query: 'brake', mock: true })

    const again = await api(mockApp).get(`/parts-catalog/vehicles/${vehicleId}/articles?q=Brake`, token)
    expect(again.json().cached).toBe(true)
    expect(again.json().lookupId).toBe(body.lookupId)
  })

  it('refuses on the unconfigured deployment, and knows no other organization’s vehicle', async () => {
    const token = await harness.token('parts')
    const refused = await api(unconfiguredApp).get(`/parts-catalog/vehicles/${vehicleId}/articles`, token)
    expect(refused.statusCode, refused.body).toBe(503)
    expect(refused.json().error.code).toBe('external_dependency_unavailable')

    const unknown = await api(mockApp).get('/parts-catalog/vehicles/01JZZZZZZZZZZZZZZZZZZZZZZZ/articles', token)
    expect(unknown.statusCode).toBe(404)
    if (otherOrgVehicleId) {
      const foreign = await api(mockApp).get(`/parts-catalog/vehicles/${otherOrgVehicleId}/articles`, token)
      expect(foreign.statusCode).toBe(404)
    }
  })
})

describe('GET /parts-catalog/lookups', () => {
  it('lists this organization’s lookups newest first, with the total', async () => {
    const token = await harness.token('manager')
    const res = await api(mockApp).get('/parts-catalog/lookups?pageSize=2', token)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()
    expect(body.total).toBeGreaterThanOrEqual(3)
    expect(body.lookups).toHaveLength(2)
    const [first, second] = body.lookups
    expect(first.fetchedAt >= second.fetchedAt).toBe(true)
    for (const row of body.lookups) {
      expect(row.providerKey).toBe('tecdoc')
      expect(row.mock).toBe(true)
      expect(row.source).toBe('mock')
    }
    /* Another organization sees none of them. */
    const outsider = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await api(mockApp).get('/parts-catalog/lookups', outsider)
    expect(theirs.statusCode, theirs.body).toBe(200)
    expect(theirs.json().total).toBe(0)
  })
})

describe('catalogue references on a part', () => {
  let referenceId: string

  it('records a typed-in reference, normalised for uniqueness, and audits it', async () => {
    const token = await harness.token('parts')
    const res = await api(mockApp).post(`/parts/${partId}/catalog-references`, token, {
      brandName: 'Bosch',
      articleNumber: '0 986 494 104',
      oeNumbers: ['34 11 6 794 300', '34116794300 ', '34116778320'],
      note: 'front axle',
    })
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json()
    referenceId = body.id
    expect(body).toMatchObject({
      partId,
      providerKey: 'tecdoc',
      source: 'manual',
      brandName: 'Bosch',
      articleNumber: '0 986 494 104',
      articleId: null,
      note: 'front axle',
    })
    expect(body.oeNumbers).toEqual(['34 11 6 794 300', '34116794300', '34116778320'])

    const [stored] = await asPlatform(harness, (tx) =>
      tx.select().from(partCatalogReferences).where(eq(partCatalogReferences.id, referenceId)),
    )
    expect(stored?.articleNumberNormalized).toBe('0986494104')
    const audits = await asPlatform(harness, (tx) =>
      tx.select().from(auditLog).where(and(eq(auditLog.entity, 'partCatalogReference'), eq(auditLog.entityId, referenceId))),
    )
    expect(audits.some((a) => a.action === 'create')).toBe(true)

    /* The same number without its spaces is the same reference. */
    const duplicate = await api(mockApp).post(`/parts/${partId}/catalog-references`, token, {
      brandName: 'BOSCH',
      articleNumber: '0986494104',
    })
    expect(duplicate.statusCode, duplicate.body).toBe(409)
  })

  it('a reference claims catalogue provenance only for an article a catalogue actually returned', async () => {
    const token = await harness.token('manager')
    /* No answer on record names the article (the mock lists none): refused,
     * not saved as typed in. */
    const unknown = await api(mockApp).post(`/parts/${partId}/catalog-references`, token, {
      brandName: 'TRW',
      articleNumber: 'GDB1728',
      articleId: 'tecdoc:12345',
    })
    expect(unknown.statusCode, unknown.body).toBe(422)
    expect(unknown.json().error.code).toBe('rule_violated')
    expect(unknown.json().error.field).toBe('articleId')

    /* A non-mock answer on record — the shape a live adapter will write — and
     * the reference takes its brand, number and OE numbers from that answer,
     * not from the body. */
    await asPlatform(harness, (tx) =>
      tx.insert(partsCatalogLookups).values({
        id: '01JA0K7PAAAAAAAAAAAAAAAAK1',
        orgId: SEED.orgId,
        branchId: null,
        providerKey: 'tecdoc',
        kind: 'search',
        searchType: 'article_number',
        query: 'GDB1728',
        vehicleId: null,
        resultCount: 1,
        source: 'live',
        mock: false,
        fetchedAt: new Date(),
        expiresAt: null,
        articles: [
          {
            articleId: 'tecdoc:12345',
            articleNumber: 'GDB1728',
            brandName: 'TRW',
            genericArticleName: 'Brake Pad Set',
            oeNumbers: ['45022-SNE-A00'],
            tradeNumbers: [],
            eanNumbers: [],
            attributes: [],
            imageUrl: null,
          },
        ],
        requestedBy: null,
      }),
    )
    const res = await api(mockApp).post(`/parts/${partId}/catalog-references`, token, {
      brandName: 'Bosch',
      articleNumber: 'WRONG-1',
      oeNumbers: ['not-from-the-catalogue'],
      articleId: 'tecdoc:12345',
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({
      source: 'catalog',
      articleId: 'tecdoc:12345',
      brandName: 'TRW',
      articleNumber: 'GDB1728',
      oeNumbers: ['45022-SNE-A00'],
    })
  })

  it('lists the part’s references, and nothing across the tenant boundary', async () => {
    const token = await harness.token('advisor')
    const res = await api(mockApp).get(`/parts/${partId}/catalog-references`, token)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().partId).toBe(partId)
    expect(res.json().references.map((r: { articleNumber: string }) => r.articleNumber)).toEqual(['0 986 494 104', 'GDB1728'])

    const outsider = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await api(mockApp).get(`/parts/${partId}/catalog-references`, outsider)).statusCode).toBe(404)
    const unknown = await api(mockApp).get('/parts/01JZZZZZZZZZZZZZZZZZZZZZZZ/catalog-references', token)
    expect(unknown.statusCode).toBe(404)
  })

  it('holds to the inventory grants', async () => {
    const technician = await harness.token('technician')
    expect((await api(mockApp).get(`/parts/${partId}/catalog-references`, technician)).statusCode).toBe(200)
    const write = await api(mockApp).post(`/parts/${partId}/catalog-references`, technician, {
      brandName: 'ATE',
      articleNumber: '13.0460-7218.2',
    })
    expect(write.statusCode).toBe(403)
    const customer = await harness.token('customer')
    expect((await api(mockApp).get(`/parts/${partId}/catalog-references`, customer)).statusCode).toBe(403)
    const invalid = await api(mockApp).post(`/parts/${partId}/catalog-references`, await harness.token('parts'), {
      brandName: '',
      articleNumber: 'X1',
    })
    expect(invalid.statusCode).toBe(400)
  })

  it('withdraws a reference with a soft delete, audited', async () => {
    const token = await harness.token('parts')
    const res = await api(mockApp).del(`/parts/${partId}/catalog-references/${referenceId}`, token)
    expect(res.statusCode, res.body).toBe(204)
    const list = await api(mockApp).get(`/parts/${partId}/catalog-references`, token)
    expect(list.json().references.map((r: { id: string }) => r.id)).not.toContain(referenceId)
    const [stored] = await asPlatform(harness, (tx) =>
      tx.select().from(partCatalogReferences).where(eq(partCatalogReferences.id, referenceId)),
    )
    expect(stored?.deletedAt).not.toBeNull()
    expect((await api(mockApp).del(`/parts/${partId}/catalog-references/${referenceId}`, token)).statusCode).toBe(404)
    /* Withdrawn, the number may be recorded again. */
    const again = await api(mockApp).post(`/parts/${partId}/catalog-references`, token, {
      brandName: 'Bosch',
      articleNumber: '0986494104',
    })
    expect(again.statusCode, again.body).toBe(201)
  })
})

describe('the Integration Center entry', () => {
  it('starts not connected, and a partial credential set names the missing field', async () => {
    const owner = await harness.token('owner')
    const fresh = await api(mockApp).get('/integration-center/tecdoc', owner)
    expect(fresh.statusCode, fresh.body).toBe(200)
    expect(fresh.json()).toMatchObject({ status: 'not_connected', hasAdapter: true, scope: 'tenant', unavailableReason: null })

    const partial = await api(mockApp).put('/integration-center/tecdoc/credentials', owner, {
      values: { TECDOC_API_KEY: 'fixture-key-not-a-real-credential' },
    })
    expect(partial.statusCode, partial.body).toBe(200)
    expect(partial.json().integration.status).toBe('needs_credentials')
    expect(partial.json().integration.missingCredentialKeys).toEqual(['TECDOC_PROVIDER_ID'])

    const check = await api(mockApp).post('/integration-center/tecdoc/health-check', owner)
    expect(check.statusCode, check.body).toBe(200)
    expect(check.json().integration.status).toBe('needs_credentials')
    expect(check.json().integration.health.ok).toBe(false)
    expect(check.json().integration.health.detail.en).toContain('TECDOC_PROVIDER_ID')

    /* And the catalogue's own status now knows one field is on record. */
    const status = await api(mockApp).get('/parts-catalog/status', owner)
    expect(status.json().integrationStatus).toBe('needs_credentials')
    expect(status.json().missingCredentialKeys).toEqual(['TECDOC_PROVIDER_ID'])
  })

  it('with a complete set: needs_credentials under the unconfigured transport, sandbox under the mock, never live', async () => {
    const owner = await harness.token('owner')
    const saved = await api(mockApp).put('/integration-center/tecdoc/credentials', owner, {
      values: { TECDOC_API_KEY: 'fixture-key-not-a-real-credential', TECDOC_PROVIDER_ID: '0' },
    })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.json().integration.status).toBe('needs_credentials')
    expect(saved.json().integration.missingCredentialKeys).toEqual([])

    /* No adapter can use the set: the check fails and says so. */
    const unconfigured = await api(unconfiguredApp).post('/integration-center/tecdoc/health-check', owner)
    expect(unconfigured.statusCode, unconfigured.body).toBe(200)
    expect(unconfigured.json().integration.status).toBe('needs_credentials')
    expect(unconfigured.json().integration.health.ok).toBe(false)
    expect(unconfigured.json().integration.health.detail.en).toContain('no live TecDoc adapter')
    expect(unconfigured.json().event.outcome).toBe('failed')

    /* The mock is a sandbox, labelled. */
    const sandbox = await api(mockApp).post('/integration-center/tecdoc/health-check', owner)
    expect(sandbox.statusCode, sandbox.body).toBe(200)
    expect(sandbox.json().integration.status).toBe('sandbox')
    expect(sandbox.json().integration.health.mode).toBe('sandbox')
    expect(sandbox.json().integration.health.detail.en).toContain('mock')

    const status = await api(mockApp).get('/parts-catalog/status', owner)
    expect(status.json().integrationStatus).toBe('sandbox')
    expect(status.json().missingCredentialKeys).toEqual([])
    expect(status.json().configured).toBe(false)

    /* The lookup refusal on the unconfigured deployment now names the
     * adapter rather than a credential. */
    const refused = await api(unconfiguredApp).get('/parts-catalog/search?q=GDB1728&type=article_number', owner)
    expect(refused.statusCode, refused.body).toBe(503)
    expect(refused.json().error.messages.en).toContain('no live TecDoc adapter')

    const list = await api(mockApp).get('/integration-center', owner)
    expect(list.json().byStatus.live).toBe(0)
  })
})
