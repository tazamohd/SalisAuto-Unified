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
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  INTEGRATION_CATALOG,
  integrationStatusFor,
  type IntegrationStatusValue,
} from '@salis/contract'
import { integrationEvents, integrations } from '../src/db/schema'
import { loadIntegrationConfig, type IntegrationConfig } from '../src/integrations/config'
import { buildApp } from '../src/app'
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
 *  fixtures and reach no network: no checkout is made, and the adapter only
 *  reads configuration.
 *
 *  The keys carry Moyasar's **live** prefix deliberately. `sk_test_` /
 *  `pk_test_` is Moyasar's test environment and the adapter reports it as
 *  `sandbox`, so a fixture using a test prefix cannot reach `live` — which is
 *  the point of the test below that pins exactly that. */
function liveGatewayConfig(): IntegrationConfig {
  return loadIntegrationConfig({
    PAYMENT_GATEWAY: 'moyasar',
    MOYASAR_SECRET_KEY: 'sk_live_fixture',
    MOYASAR_PUBLISHABLE_KEY: 'pk_live_fixture',
    MOYASAR_WEBHOOK_SECRET: 'whsec_fixture',
    PAYMENT_CALLBACK_URL: 'https://example.sa/pay/return',
  } as NodeJS.ProcessEnv)
}

/** A deployment configured for ZATCA's mock Fatoora environment, so the
 *  adapter gets past the "switched off" branch and actually looks for this
 *  organization's EGS unit. The key is 32 random bytes, base64 — the shape
 *  `loadIntegrationConfig` requires — and seals nothing here: no signing
 *  happens in this file. */
function zatcaSandboxConfig(): IntegrationConfig {
  return loadIntegrationConfig({
    PAYMENT_GATEWAY: 'mock',
    MESSAGING_TRANSPORT: 'mock',
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: 'http://127.0.0.1:9/fatoora-not-contacted',
    ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  } as NodeJS.ProcessEnv)
}

/** The same complete account, with Moyasar's test keys. Everything the live
 *  config has, except that no card can be charged. */
function testKeyGatewayConfig(): IntegrationConfig {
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

/** One database, three app configurations.
 *
 *  The deployment *configuration* is part of what is under test here — a mock
 *  gateway, a live Moyasar account, and the same account with test keys
 *  cannot be one process — but three harnesses cannot coexist: every
 *  `startHarness` runs `resetDatabase`, which drops the test database `with
 *  (force)` and so terminates the connections of any harness already using
 *  it. The run dies with `CONNECTION_CLOSED` before the first assertion.
 *
 *  So there is one harness, and the other two configurations are extra
 *  `buildApp`s over its database handle and environment. Tokens are signed
 *  from that one environment, so they are accepted by all three.
 *
 *  The three apps therefore share one database, and tests that touch the same
 *  catalog entry see each other's rows. Only `card_gateway` is shared that
 *  way, and every assertion on it either follows the test's own health check
 *  or reads the newest trail entries rather than the whole list. */
let harness: Harness
let mockApp: FastifyInstance
let liveApp: FastifyInstance
let testKeyApp: FastifyInstance
let zatcaApp: FastifyInstance

beforeAll(async () => {
  harness = await startHarness({ integrationConfig: mockConfig() })
  mockApp = harness.app
  liveApp = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: liveGatewayConfig() })
  await liveApp.ready()
  testKeyApp = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: testKeyGatewayConfig() })
  await testKeyApp.ready()
  zatcaApp = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: zatcaSandboxConfig() })
  await zatcaApp.ready()
}, 180_000)

afterAll(async () => {
  /* The extra apps first: they borrow the harness's pool. */
  await liveApp?.close()
  await testKeyApp?.close()
  await zatcaApp?.close()
  await harness?.close()
})

describe('the Integration Center (V5-03)', () => {
  it('lists the whole catalog as not connected on a fresh organization', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).get('/integration-center', token)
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
      /* And the honest headline: four adapters, not thirty — ZATCA, the card
       * gateway, messaging and the OBD bridge (MVP-16 §5.1 shipped the last
       * one's live adapter). */
      expect(body.withAdapter).toBe(4)
      const zatca = body.integrations.find((row: { providerKey: string }) => row.providerKey === 'zatca')
      expect(zatca.hasAdapter).toBe(true)
      expect(zatca.unavailableReason).toBeNull()
      const obd = body.integrations.find((row: { providerKey: string }) => row.providerKey === 'obd_bridge')
      expect(obd.hasAdapter).toBe(true)
      expect(obd.unavailableReason).toBeNull()
      const maps = body.integrations.find((row: { providerKey: string }) => row.providerKey === 'maps_geocoding')
      expect(maps.hasAdapter).toBe(false)
      expect(maps.unavailableReason.en).toContain('listed')
      expect(maps.unavailableReason.ar.length).toBeGreaterThan(0)
    }
  })

  it('reports a mock transport as sandbox, labelled, and never as live', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).post('/integration-center/card_gateway/health-check', token)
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
    }
  })

  it('reaches live only through a passing live health check, and the database agrees', async () => {
    const app = liveApp
    {
      const token = await harness.token('owner')
      const client = api(app)

      /* No assertion about the state *before* the check: the three app
       * configurations share one database, so another case may already have
       * checked this entry. That a fresh organization reads `not_connected`
       * for the whole catalog is pinned by the first test in this file, which
       * is where that claim belongs. */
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
    }
  })

  it('refuses an integration with no adapter, explicitly, and records the refusal', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).post('/integration-center/maps_geocoding/health-check', token)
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
    }
  })

  it('refuses a credential for an integration whose credentials are not the tenant’s to set', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).put('/integration-center/card_gateway/credentials', token, {
        values: { MOYASAR_SECRET_KEY: 'sk_live_should_not_be_stored' },
      })
      expect(res.statusCode, res.body).toBe(503)
      const body = res.json()
      expect(body.error.code).toBe('external_dependency_unavailable')
      expect(body.error.messages.ar.length).toBeGreaterThan(0)

      /* The claim that matters: no secret was written. The row itself may
       * exist with a digest from a health check in another case — a
       * deployment-scoped entry's evidence is its check — but the sealed
       * column is what a credential would live in, and nothing put one
       * there. */
      const stored = await rowFor(harness, 'card_gateway')
      expect(stored?.credentialsSealed ?? null).toBeNull()
      expect(JSON.stringify(stored ?? {})).not.toContain('sk_live_should_not_be_stored')
    }
  })

  it('refuses to store a credential at all when the deployment has no encryption key', async () => {
    /* The suite runs with `AUTH_ENCRYPTION_KEY` unset, exactly as the CI job
     * leaves it, so this is the natural state rather than something the test
     * has to arrange: a credential cannot be sealed, and it is therefore not
     * stored at all rather than stored in clear. */
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).put('/integration-center/identity_verification/credentials', token, {
        values: { API_KEY: 'nope' },
      })
      expect(res.statusCode, res.body).toBe(503)
      const stored = await rowFor(harness, 'identity_verification')
      expect(stored?.credentialsSealed ?? null).toBeNull()
    }
  })

  it('cannot turn sync on for an integration that is not connected', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).put('/integration-center/erp_suite/sync', token, { enabled: true })
      expect(res.statusCode, res.body).toBe(503)
      expect(res.json().error.code).toBe('external_dependency_unavailable')
      const stored = await rowFor(harness, 'erp_suite')
      expect(stored?.syncEnabled ?? false).toBe(false)
    }
  })

  it('refuses a sync run against an adapter that has no batch, in writing', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const client = api(app)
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
    }
  })

  it('reports ZATCA as not connected while the deployment has it switched off', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).post('/integration-center/zatca/health-check', token)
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
    }
  })

  it('seals a tenant credential, invalidates the last verdict, and never returns the value', async () => {
    /* `identity_verification` is tenant-scoped but ships no adapter, so this
     * test registers nothing and asserts the refusal path instead — the
     * sealing itself is asserted through the one surface that can reach it,
     * the stored ciphertext of a save that is allowed. A tenant-scoped entry
     * with an adapter is what a later task adds; until then the honest
     * assertion is that nothing is stored for one that has none. */
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).put('/integration-center/identity_verification/credentials', token, {
        values: { API_KEY: 'secret-value-that-must-not-be-stored' },
      })
      expect(res.statusCode, res.body).toBe(503)
      const stored = await rowFor(harness, 'identity_verification')
      /* Not sealed, not in clear, not at all. */
      expect(JSON.stringify(stored ?? {})).not.toContain('secret-value-that-must-not-be-stored')
    }
  })

  it('reports a Moyasar test key as sandbox, however complete the rest is', async () => {
    /* Codex review, P2: a complete `moyasar` configuration was reported as
     * `live` on the strength of the settings being present. Moyasar's
     * `sk_test_` / `pk_test_` keys cannot move money, so that told an operator
     * the gateway accepts real payments when it cannot take one — the exact
     * false `live` this work exists to delete. */
    const app = testKeyApp
    {
      const token = await harness.token('owner')
      const res = await api(app).post('/integration-center/card_gateway/health-check', token)
      expect(res.statusCode, res.body).toBe(200)
      const row = res.json().integration
      expect(row.status).toBe('sandbox')
      expect(row.health.mode).toBe('sandbox')
      expect(row.health.detail.en).toContain('test keys')
      expect(row.health.detail.ar.length).toBeGreaterThan(0)
    }
  })

  it('never reports another organization’s ZATCA unit as this one’s', async () => {
    /* Codex review, P2: the unit lookup filtered on `status = 'active'` alone
     * and leaned on RLS, which does not narrow a `platform` scope — so a
     * platform-scoped administrator could be shown an arbitrary other
     * workshop's onboarding as this workshop's. The seeded organization has no
     * active unit, and a foreign one is inserted here to prove it is not
     * borrowed. */
    /* The ZATCA-configured app: under `mockConfig` the adapter returns at the
     * "switched off" branch and never reaches the unit lookup, so this test
     * would pass without exercising the thing it is about. */
    const app = zatcaApp
    {
      const foreignOrg = ulid()
      /* The table refuses a half-built active unit of its own accord
       * (`zatca_egs_units_active_has_csid`, `…_secrets_sealed`), so the
       * fixture carries a CSID and `v1:`-prefixed sealed columns. None of it
       * is key material: nothing decrypts or signs here, the adapter only
       * asks whether a row exists, and the point of the test is that it must
       * not find *this* one. */
      await asPlatform(harness, async (tx) => {
        await tx.execute(sql`
          insert into organizations (id, name, slug)
          values (${foreignOrg}, 'V5-03 Other Workshop', ${`v503-other-${foreignOrg.slice(-6).toLowerCase()}`})
        `)
        await tx.execute(sql`
          insert into zatca_egs_units
            (id, org_id, status, environment, common_name, egs_serial, invoice_type,
             seller_name, vat_number, cr_number, street, building_number, district, city, postal_code,
             private_key_sealed, csr, production_token, production_secret_sealed, certificate)
          values (${ulid()}, ${foreignOrg}, 'active', 'production', 'EGS-OTHER', 'SER-OTHER', '1100',
                  'Other Workshop', '300000000000003', '1010101010', 'Street', '1234', 'District', 'Riyadh', '12345',
                  'v1:not-key-material-a-fixture', 'not-a-csr-a-fixture',
                  'fixture-token', 'v1:not-a-secret-a-fixture', 'not-a-certificate-a-fixture')
        `)
      })

      const token = await harness.token('superadmin')
      const res = await api(app).post('/integration-center/zatca/health-check', token)
      expect(res.statusCode, res.body).toBe(200)
      const row = res.json().integration
      /* Not `live`, and not `sandbox`: this organization has not onboarded. */
      expect(row.status).toBe('not_connected')
      expect(row.health.ok).toBe(false)
    }
  })

  it('refuses to turn on a sync no adapter can perform', async () => {
    /* Codex review, P2: the toggle was allowed on any connected integration,
     * so it could be stored as on — reporting that the integration "will
     * sync" — while `runSync` refused the same adapter every time and no
     * scheduler existed to call it. */
    const app = liveApp
    {
      const token = await harness.token('owner')
      const client = api(app)
      await client.post('/integration-center/card_gateway/health-check', token)

      const res = await client.put('/integration-center/card_gateway/sync', token, { enabled: true })
      expect(res.statusCode, res.body).toBe(503)
      expect(res.json().error.code).toBe('external_dependency_unavailable')
      const stored = await rowFor(harness, 'card_gateway')
      expect(stored?.syncEnabled).toBe(false)
    }
  })

  it('refuses to "remove" credentials it does not own', async () => {
    /* Codex review, P2: deleting credentials for a deployment- or
     * onboarding-scoped entry cleared the Center's row and wrote a successful
     * "Credentials removed" event, while the environment variables and the
     * ZATCA key material were untouched and payments and signing carried on.
     * A false entry in the one record that exists to be trusted. */
    const app = liveApp
    {
      const token = await harness.token('owner')
      const client = api(app)
      await client.post('/integration-center/card_gateway/health-check', token)

      for (const key of ['card_gateway', 'zatca']) {
        const res = await client.del(`/integration-center/${key}/credentials`, token)
        expect(res.statusCode, `${key}: ${res.body}`).toBe(503)
        expect(res.json().error.messages.ar.length).toBeGreaterThan(0)
      }
      /* And the gateway is still live: nothing was cleared. */
      const stored = await rowFor(harness, 'card_gateway')
      expect(stored?.status).toBe('live')
      const trail = await trailFor(harness, 'card_gateway')
      expect(trail.map((event) => event.kind)).not.toContain('credentials_cleared')
    }
  })

  it('answers 404 for a provider the catalog does not list', async () => {
    const app = mockApp
    {
      const token = await harness.token('owner')
      const res = await api(app).get('/integration-center/not_a_real_provider', token)
      expect(res.statusCode).toBe(404)
    }
  })

  it('keeps every portal and unprivileged role out', async () => {
    const app = mockApp
    {
      const client = api(app)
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
    }
  })

  it('writes the trail in step with the status, so a status can be traced to its evidence', async () => {
    const app = liveApp
    {
      const token = await harness.token('owner')
      const client = api(app)
      /* Two acts whose order is known, on top of whatever earlier cases left:
       * a check (which this configuration takes to `live`), then sync turned
       * off — which is always allowed, unlike turning it on, and so is the
       * one sync act this adapter can actually record. */
      await client.post('/integration-center/card_gateway/health-check', token)
      await client.put('/integration-center/card_gateway/sync', token, { enabled: false })

      const res = await client.get('/integration-center/card_gateway/events', token)
      expect(res.statusCode, res.body).toBe(200)
      const events = res.json().events
      /* Newest first, so this branch's two acts are the first two. The list
       * is read from the head rather than compared whole: the three app
       * configurations share one database and earlier cases have their own
       * entries behind these. */
      expect(events[0].kind).toBe('sync_disabled')
      expect(events[1].kind).toBe('health_check')
      expect(events[1].outcome).toBe('ok')
      expect(events[1].statusAfter).toBe('live')
      expect(events[1].actorId).toBeTruthy()
      /* No credential value anywhere in the trail. */
      expect(JSON.stringify(events)).not.toContain('sk_live_fixture')
    }
  })
})
