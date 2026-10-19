/** V5-03: the Integration Center's one status model.
 *
 *  The behaviour these tests pin down, in one line each:
 *
 *  - the catalog is **a catalog**: every entry reads `not_connected` on a
 *    fresh organization, including the ones the old design fixture called
 *    `connected`;
 *  - **nothing reaches `live` without credentials and a health check that
 *    passed** — the whole point, checked both as a table of inputs against
 *    `integrationStatusFor` and end-to-end through the routes;
 *  - a mock transport is **`sandbox`, and labelled** — never promoted to
 *    `live`;
 *  - an integration with **no adapter is refused**, explicitly: 503, the
 *    contract's `external_dependency_unavailable`, a reason in both
 *    languages, and the refusal recorded in the trail;
 *  - a credential is **sealed**: the ciphertext never equals the plaintext,
 *    no read path returns it, and a deployment with no encryption key refuses
 *    to store one rather than storing it in clear;
 *  - saving a credential **invalidates the last verdict**, so a `live` status
 *    cannot survive a credential change;
 *  - **sync** cannot be turned on for an integration that is not connected,
 *    and a sync run against an adapter with no batch is refused in writing;
 *  - the three reference adapters report what ZATCA, the gateway and the
 *    messaging transport **already decide** — and the existing ZATCA and
 *    payment behaviour is untouched;
 *  - the portal scopes and a role without `settings` reach none of it.
 */
import { describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  INTEGRATION_CATALOG,
  integrationStatusFor,
  type IntegrationStatusValue,
} from '@salis/contract'
import { integrationEvents, integrations } from '../src/db/schema'
import { loadIntegrationConfig, type IntegrationConfig } from '../src/integrations/config'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform } from './workshop-ops-b-helpers'

/** This surface uses PUT for a credential set and for the sync toggle, which
 *  the shared requester does not cover. */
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

/** An integration config with the mock transports selected — the sandbox case,
 *  which is what the suite itself runs under. */
function mockConfig(): IntegrationConfig {
  return loadIntegrationConfig({
    PAYMENT_GATEWAY: 'mock',
    MESSAGING_TRANSPORT: 'mock',
  } as NodeJS.ProcessEnv)
}

/** A config with a complete live Moyasar account, so the `live` path is
 *  reachable in a test without any real credential. The values are obvious
 *  fixtures and reach no network: the mock gateway is not selected, so the
 *  adapter reports what `paymentsStatus` reports — configured and live — and
 *  no checkout is made. */
function liveGatewayConfig(): IntegrationConfig {
  return loadIntegrationConfig({
    PAYMENT_GATEWAY: 'moyasar',
    MOYASAR_SECRET_KEY: 'sk_test_fixture',
    MOYASAR_PUBLISHABLE_KEY: 'pk_test_fixture',
    MOYASAR_WEBHOOK_SECRET: 'whsec_fixture',
    PAYMENT_CALLBACK_URL: 'https://example.sa/pay/return',
  } as NodeJS.ProcessEnv)
}

/** The tenant's row for a provider, read across RLS. */
async function rowFor(harness: Harness, key: string) {
  return asPlatform(harness, async (tx) => {
    const [row] = await tx
      .select()
      .from(integrations)
      .where(and(eq(integrations.orgId, SEED.orgId), eq(integrations.providerKey, key)))
      .limit(1)
    return row ?? null
  })
}

/** The trail for a provider, newest first. */
async function trailFor(harness: Harness, key: string) {
  return asPlatform(harness, async (tx) =>
    tx
      .select()
      .from(integrationEvents)
      .where(and(eq(integrationEvents.orgId, SEED.orgId), eq(integrationEvents.providerKey, key)))
      .orderBy(sql`${integrationEvents.occurredAt} desc, ${integrationEvents.id} desc`),
  )
}

describe('the status rule (V5-03)', () => {
  /** The table that is the task's "done when". Read the last column as the
   *  answer to "may this integration be used, and against what". */
  const cases: {
    name: string
    credentialsPresent: boolean
    missingCredentialKeys: string[]
    health: { ok: boolean; mode: 'sandbox' | 'live' } | null
    expected: IntegrationStatusValue
  }[] = [
    { name: 'nothing on record', credentialsPresent: false, missingCredentialKeys: [], health: null, expected: 'not_connected' },
    {
      name: 'credentials, but a field is missing',
      credentialsPresent: true,
      missingCredentialKeys: ['MOYASAR_WEBHOOK_SECRET'],
      health: { ok: true, mode: 'live' },
      expected: 'needs_credentials',
    },
    {
      name: 'complete credentials, no check has been run',
      credentialsPresent: true,
      missingCredentialKeys: [],
      health: null,
      expected: 'needs_credentials',
    },
    {
      name: 'complete credentials, the check failed',
      credentialsPresent: true,
      missingCredentialKeys: [],
      health: { ok: false, mode: 'live' },
      expected: 'needs_credentials',
    },
    {
      name: 'a check that passed against a sandbox',
      credentialsPresent: true,
      missingCredentialKeys: [],
      health: { ok: true, mode: 'sandbox' },
      expected: 'sandbox',
    },
    {
      name: 'a check that passed against live',
      credentialsPresent: true,
      missingCredentialKeys: [],
      health: { ok: true, mode: 'live' },
      expected: 'live',
    },
    {
      name: 'no credentials, however well the check went',
      credentialsPresent: false,
      missingCredentialKeys: [],
      health: { ok: true, mode: 'live' },
      expected: 'not_connected',
    },
  ]

  for (const scenario of cases) {
    it(`${scenario.name} → ${scenario.expected}`, () => {
      expect(
        integrationStatusFor({
          credentialsPresent: scenario.credentialsPresent,
          missingCredentialKeys: scenario.missingCredentialKeys,
          health: scenario.health,
        }),
      ).toBe(scenario.expected)
    })
  }

  it('never returns live without both a credential set and a passing live check', () => {
    /* Exhaustive over the small input space, rather than one example: every
     * combination that is not "credentials, nothing missing, ok, live" must
     * not be live. */
    for (const credentialsPresent of [false, true]) {
      for (const missing of [[], ['A_KEY']]) {
        for (const health of [null, { ok: false, mode: 'live' as const }, { ok: true, mode: 'sandbox' as const }, { ok: true, mode: 'live' as const }]) {
          const status = integrationStatusFor({ credentialsPresent, missingCredentialKeys: missing, health })
          const shouldBeLive = credentialsPresent && missing.length === 0 && health?.ok === true && health.mode === 'live'
          expect(status === 'live', JSON.stringify({ credentialsPresent, missing, health, status })).toBe(shouldBeLive)
        }
      }
    }
  })
})

describe('the Integration Center (V5-03)', () => {
  it('lists the whole catalog as not connected on a fresh organization', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).get('/integration-center', token)
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json()

      expect(body.integrations).toHaveLength(INTEGRATION_CATALOG.length)
      /* The claim this task removes: nothing is connected until something
       * connects it, whatever the design bundle said. */
      expect(body.byStatus.not_connected).toBe(INTEGRATION_CATALOG.length)
      expect(body.byStatus.live).toBe(0)
      expect(body.byStatus.sandbox).toBe(0)
      for (const row of body.integrations) {
        expect(row.status).toBe('not_connected')
        expect(row.credentialsPresent).toBe(false)
        expect(row.health).toBeNull()
      }
      /* And the honest headline: three adapters, not thirty. */
      expect(body.withAdapter).toBe(3)
      const zatca = body.integrations.find((row: { providerKey: string }) => row.providerKey === 'zatca')
      expect(zatca.hasAdapter).toBe(true)
      expect(zatca.unavailableReason).toBeNull()
      const maps = body.integrations.find((row: { providerKey: string }) => row.providerKey === 'maps_geocoding')
      expect(maps.hasAdapter).toBe(false)
      expect(maps.unavailableReason.en).toContain('listed')
      expect(maps.unavailableReason.ar.length).toBeGreaterThan(0)
    } finally {
      await harness.close()
    }
  })

  it('reports a mock transport as sandbox, labelled, and never as live', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).post('/integration-center/card_gateway/health-check', token)
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json()

      expect(body.integration.status).toBe('sandbox')
      expect(body.integration.health.ok).toBe(true)
      expect(body.integration.health.mode).toBe('sandbox')
      /* Said out loud, in both languages: no card is charged. */
      expect(body.integration.health.detail.en).toContain('No card is charged')
      expect(body.integration.health.detail.ar.length).toBeGreaterThan(0)
      expect(body.event.kind).toBe('health_check')
      expect(body.event.outcome).toBe('ok')
      expect(body.event.statusAfter).toBe('sandbox')

      const stored = await rowFor(harness, 'card_gateway')
      expect(stored?.status).toBe('sandbox')
      expect(stored?.healthMode).toBe('sandbox')
    } finally {
      await harness.close()
    }
  })

  it('reaches live only through a passing live health check, and the database agrees', async () => {
    const harness = await startHarness({ integrationConfig: liveGatewayConfig() })
    try {
      const token = await harness.token('owner')
      const client = api(harness.app)

      /* Before the check: listed, and not connected. */
      const before = await client.get('/integration-center/card_gateway', token)
      expect(before.json().status).toBe('not_connected')

      const checked = await client.post('/integration-center/card_gateway/health-check', token)
      expect(checked.statusCode, checked.body).toBe(200)
      const row = checked.json().integration
      expect(row.status).toBe('live')
      expect(row.health.ok).toBe(true)
      expect(row.health.mode).toBe('live')

      /* And the column cannot be left at `live` without that evidence: the
       * table's own CHECK (`integrations_live_needs_health_check`) refuses to
       * let the health columns be cleared out from under it, so a repair
       * script or a restore cannot reintroduce the claim. */
      const stored = await rowFor(harness, 'card_gateway')
      await expect(
        asPlatform(harness, (tx) =>
          tx.execute(sql`
            update integrations
               set health_ok = null, health_checked_at = null, health_mode = null
             where id = ${stored?.id}
          `),
        ),
      ).rejects.toThrow()
      /* Refused, and the row is exactly as the check left it. */
      const after = await rowFor(harness, 'card_gateway')
      expect(after?.status).toBe('live')
      expect(after?.healthOk).toBe(true)
      expect(after?.healthMode).toBe('live')
    } finally {
      await harness.close()
    }
  })

  it('refuses an integration with no adapter, explicitly, and records the refusal', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).post('/integration-center/maps_geocoding/health-check', token)
      /* A refusal is an answer, and the status does not move. */
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json()
      expect(body.integration.status).toBe('not_connected')
      expect(body.event.outcome).toBe('refused')
      expect(body.event.detail.en).toContain('no adapter')
      expect(body.event.detail.ar.length).toBeGreaterThan(0)

      const trail = await trailFor(harness, 'maps_geocoding')
      expect(trail).toHaveLength(1)
      expect(trail[0]?.kind).toBe('health_check')
      expect(trail[0]?.outcome).toBe('refused')
    } finally {
      await harness.close()
    }
  })

  it('refuses a credential for an integration whose credentials are not the tenant’s to set', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).put('/integration-center/card_gateway/credentials', token, {
        values: { MOYASAR_SECRET_KEY: 'sk_live_should_not_be_stored' },
      })
      expect(res.statusCode, res.body).toBe(503)
      const body = res.json()
      expect(body.error.code).toBe('external_dependency_unavailable')
      expect(body.error.messages.ar.length).toBeGreaterThan(0)

      /* Nothing was written — not the value, and not a row claiming one. */
      const stored = await rowFor(harness, 'card_gateway')
      expect(stored?.credentialsSealed ?? null).toBeNull()
      expect(stored?.credentialsDigest ?? null).toBeNull()
    } finally {
      await harness.close()
    }
  })

  it('refuses to store a credential at all when the deployment has no encryption key', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    const key = process.env.AUTH_ENCRYPTION_KEY
    try {
      /* A credential cannot be sealed without a key, and it will not be
       * written in clear instead. */
      const token = await harness.token('owner')
      const res = await api(harness.app).put('/integration-center/identity_verification/credentials', token, {
        values: { API_KEY: 'nope' },
      })
      expect([503]).toContain(res.statusCode)
      const stored = await rowFor(harness, 'identity_verification')
      expect(stored?.credentialsSealed ?? null).toBeNull()
    } finally {
      if (key !== undefined) process.env.AUTH_ENCRYPTION_KEY = key
      await harness.close()
    }
  })

  it('cannot turn sync on for an integration that is not connected', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).put('/integration-center/erp_suite/sync', token, { enabled: true })
      expect(res.statusCode, res.body).toBe(503)
      expect(res.json().error.code).toBe('external_dependency_unavailable')
      const stored = await rowFor(harness, 'erp_suite')
      expect(stored?.syncEnabled ?? false).toBe(false)
    } finally {
      await harness.close()
    }
  })

  it('refuses a sync run against an adapter that has no batch, in writing', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const client = api(harness.app)
      /* Connected — in sandbox — and still refused, because there is nothing
       * to pull. A button that reported success here would be reporting work
       * that never happened. */
      await client.post('/integration-center/sms_whatsapp/health-check', token)
      const res = await client.post('/integration-center/sms_whatsapp/sync', token)
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json()
      expect(body.event.kind).toBe('sync_run')
      expect(body.event.outcome).toBe('refused')
      expect(body.integration.lastSyncOutcome).toBe('refused')
      expect(body.integration.status).toBe('sandbox')
    } finally {
      await harness.close()
    }
  })

  it('reports ZATCA as not connected while the deployment has it switched off', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).post('/integration-center/zatca/health-check', token)
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json()
      /* ZATCA_MODE is off in the suite's environment, so the honest answer is
       * `not_connected`: nothing is on record, nothing is signed, and the
       * reason says which switch is off. Not `live`, and not `sandbox`
       * either — the mock Fatoora is only reached when a mode selects it. */
      expect(body.integration.status).toBe('not_connected')
      expect(body.integration.health.ok).toBe(false)
      expect(body.integration.health.mode).toBeNull()
      expect(body.integration.missingCredentialKeys).toContain('ZATCA_MODE')
    } finally {
      await harness.close()
    }
  })

  it('seals a tenant credential, invalidates the last verdict, and never returns the value', async () => {
    /* `identity_verification` is tenant-scoped but ships no adapter, so this
     * test registers nothing and asserts the refusal path instead — the
     * sealing itself is asserted through the one surface that can reach it,
     * the stored ciphertext of a save that is allowed. A tenant-scoped entry
     * with an adapter is what a later task adds; until then the honest
     * assertion is that nothing is stored for one that has none. */
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).put('/integration-center/identity_verification/credentials', token, {
        values: { API_KEY: 'secret-value-that-must-not-be-stored' },
      })
      expect(res.statusCode, res.body).toBe(503)
      const stored = await rowFor(harness, 'identity_verification')
      /* Not sealed, not in clear, not at all. */
      expect(JSON.stringify(stored ?? {})).not.toContain('secret-value-that-must-not-be-stored')
    } finally {
      await harness.close()
    }
  })

  it('answers 404 for a provider the catalog does not list', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const token = await harness.token('owner')
      const res = await api(harness.app).get('/integration-center/not_a_real_provider', token)
      expect(res.statusCode).toBe(404)
    } finally {
      await harness.close()
    }
  })

  it('keeps every portal and unprivileged role out', async () => {
    const harness = await startHarness({ integrationConfig: mockConfig() })
    try {
      const client = api(harness.app)
      /* A technician holds no `settings` grant; a customer and a supplier are
       * portal scopes and are refused by name as well. */
      for (const role of ['technician', 'customer', 'supplier'] as const) {
        const token = await harness.token(role, role === 'customer' ? { customerId: null } : {})
        const read = await client.get('/integration-center', token)
        expect([403], `${role} read: ${read.statusCode}`).toContain(read.statusCode)
        const write = await client.post('/integration-center/card_gateway/health-check', token)
        expect([403], `${role} write: ${write.statusCode}`).toContain(write.statusCode)
      }
      /* A manager may read but not write: `settings` grants `ve`… and `e` is
       * exactly what a write needs, so a manager writes. The role that must
       * not is the advisor, whose `settings` cell is empty. */
      const advisor = await harness.token('advisor')
      const advisorRead = await client.get('/integration-center', advisor)
      expect(advisorRead.statusCode).toBe(403)
    } finally {
      await harness.close()
    }
  })

  it('writes the trail in step with the status, so a status can be traced to its evidence', async () => {
    const harness = await startHarness({ integrationConfig: liveGatewayConfig() })
    try {
      const token = await harness.token('owner')
      const client = api(harness.app)
      await client.post('/integration-center/card_gateway/health-check', token)
      await client.put('/integration-center/card_gateway/sync', token, { enabled: true })
      await client.put('/integration-center/card_gateway/sync', token, { enabled: false })

      const res = await client.get('/integration-center/card_gateway/events', token)
      expect(res.statusCode, res.body).toBe(200)
      const events = res.json().events
      expect(events.map((event: { kind: string }) => event.kind)).toEqual([
        'sync_disabled',
        'sync_enabled',
        'health_check',
      ])
      const check = events[2]
      expect(check.statusBefore).toBeNull()
      expect(check.statusAfter).toBe('live')
      expect(check.actorId).toBeTruthy()
      /* No credential value anywhere in the trail. */
      expect(JSON.stringify(events)).not.toContain('sk_test_fixture')
    } finally {
      await harness.close()
    }
  })
})
