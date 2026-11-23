/** Boot-time hardening of the environment (S0-T10, S0-T11) — no database.
 *
 *  Three settings that used to be permissive by default, each of which a real
 *  deployment could run on without noticing:
 *
 *  - **`TRUST_PROXY`** — the app trusted `X-Forwarded-For` from anyone, so a
 *    client could name its own address: a fresh rate-limit bucket per request
 *    and a forged IP in the audit log. Now false unless configured, and a
 *    value that would be silently ignored (a hop count) fails boot instead.
 *  - **`JWT_SECRET` length** — production refuses a key shorter than 32 bytes.
 *    Non-production is untouched, because CI runs on `ci-test-secret`.
 *  - **`PUBLIC_LEAD_ORG_ID`** — production must name its own organization;
 *    the demo org default is for development and test only.
 *  - **`FIELD_ENCRYPTION_KEYS`** (OC-02) — production refuses to boot without
 *    a key for the sealed identifier columns, and a malformed keyring fails
 *    boot in every environment rather than at the first row that needs it.
 *
 *  The last describe drives a real request through `buildApp` to prove the
 *  setting reaches `request.ip`, which is what the rate limiter keys on.
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import type { Database } from '../src/db/client'
import { loadEnv } from '../src/env'

const DEMO_ORG = '01JAAAAAAAAAAAAAAAAAAAAAA1'
const REAL_ORG = '01JZZZZZZZZZZZZZZZZZZZZZZ9'
/** The value `deploy/staging/README.md` and `PRODUCTION_SETUP_CHECKLIST.md`
 *  tell an operator to write into `.env` before the first organization exists. */
const PLACEHOLDER_ORG = '0'.repeat(26)

const base = {
  DATABASE_URL: 'postgresql://example.invalid/salis',
  JWT_SECRET: 'unit-test-secret',
}

/** A 32-byte field-encryption key. A literal is fine in a unit test and
 *  nowhere else: nothing is sealed with it and no database sees it. */
const FIELD_KEY = `1:${'k'.repeat(43)}=`

/** A production environment that passes every check, for each test to break
 *  one thing in. */
const production = {
  ...base,
  NODE_ENV: 'production',
  JWT_SECRET: 'p'.repeat(32),
  PUBLIC_LEAD_ORG_ID: REAL_ORG,
  /* OC-02: sealed identifier columns cannot be read or written without a key,
   * so production refuses to boot without one. Part of the baseline here
   * rather than a per-test addition, so that a test about some *other* guard
   * is not really testing this one. */
  FIELD_ENCRYPTION_KEYS: FIELD_KEY,
  /* Same reasoning as the key above. `APPROVAL_LINK_URL_BASE` defaults to
   * `http://localhost:5173/estimate-approval`, and production additionally
   * requires a public host and https — a token in that link is a credential.
   * Left unset, every test below would throw on this guard instead of the one
   * it names. */
  APPROVAL_LINK_URL_BASE: 'https://portal.example.sa/estimate-approval',
  /* Likewise the vehicle-history share link base (asserted in
   * `email-delivery-boundary.test.ts`). */
  VEHICLE_HISTORY_URL_BASE: 'https://portal.example.sa/shared-vehicle-history',
}

describe('JWT_SECRET strength in production', () => {
  it('refuses a secret shorter than 32 bytes', () => {
    expect(() => loadEnv({ ...production, JWT_SECRET: 'x'.repeat(31) })).toThrow(/at least 32 bytes/)
  })

  it('accepts exactly 32 bytes', () => {
    expect(loadEnv({ ...production, JWT_SECRET: 'x'.repeat(32) }).JWT_SECRET).toHaveLength(32)
  })

  it('counts bytes, not characters', () => {
    // 16 two-byte characters: 16 characters, 32 bytes.
    expect(() => loadEnv({ ...production, JWT_SECRET: 'é'.repeat(16) })).not.toThrow()
    // 15 of them is 30 bytes.
    expect(() => loadEnv({ ...production, JWT_SECRET: 'é'.repeat(15) })).toThrow(/at least 32 bytes/)
  })

  it('still reports a missing secret as missing, before its length', () => {
    expect(() => loadEnv({ ...production, JWT_SECRET: undefined })).toThrow(/JWT_SECRET is required/)
  })

  it('leaves development and test alone, so CI’s short secret still boots', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'development', JWT_SECRET: 'ci-test-secret' })).not.toThrow()
    expect(() => loadEnv({ ...base, NODE_ENV: 'test', JWT_SECRET: 'ci-test-secret' })).not.toThrow()
  })
})

describe('FIELD_ENCRYPTION_KEYS in production (OC-02)', () => {
  it('is required: production refuses to boot without it', () => {
    /* The alternative is a process that boots and then mints a random key, as
     * development deliberately does — which in production would write rows no
     * later process could read, and would do it quietly. */
    expect(() => loadEnv({ ...production, FIELD_ENCRYPTION_KEYS: undefined })).toThrow(
      /FIELD_ENCRYPTION_KEYS is required in production/,
    )
    expect(() => loadEnv({ ...production, FIELD_ENCRYPTION_KEYS: '   ' })).toThrow(
      /FIELD_ENCRYPTION_KEYS is required in production/,
    )
  })

  it('refuses a malformed keyring at boot, in every environment', () => {
    /* Not only in production: a typo that dropped a version would otherwise
     * surface as a failed decryption of some row, long after the deploy. */
    expect(() => loadEnv({ ...base, FIELD_ENCRYPTION_KEYS: 'no-version-prefix' })).toThrow(
      /<version>:<key>/,
    )
    expect(() => loadEnv({ ...base, FIELD_ENCRYPTION_KEYS: '1:short' })).toThrow(/32 bytes/)
    expect(() =>
      loadEnv({ ...base, FIELD_ENCRYPTION_KEYS: FIELD_KEY, FIELD_ENCRYPTION_KEY_VERSION: '2' }),
    ).toThrow(/does not contain/)
  })

  it('is optional outside production, where a random key is minted per process', () => {
    /* What keeps the server suite and a first `npm run dev` working without a
     * key ceremony. `fieldCrypto()` warns when it takes that path. */
    expect(() => loadEnv({ ...base, NODE_ENV: 'development' })).not.toThrow()
    expect(loadEnv({ ...base, NODE_ENV: 'test' }).FIELD_ENCRYPTION_KEYS).toBe('')
  })

  it('defaults the primary version to 1', () => {
    expect(loadEnv({ ...production }).FIELD_ENCRYPTION_KEY_VERSION).toBe(1)
  })
})

describe('PUBLIC_LEAD_ORG_ID in production', () => {
  it('is required: production refuses to boot without it', () => {
    expect(() => loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: undefined })).toThrow(
      /PUBLIC_LEAD_ORG_ID is required/,
    )
    // `PUBLIC_LEAD_ORG_ID=` in a .env file arrives as the empty string.
    expect(() => loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: '' })).toThrow(/PUBLIC_LEAD_ORG_ID is required/)
  })

  it('refuses the demo organization', () => {
    expect(() => loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: DEMO_ORG })).toThrow(/demo/)
  })

  /* The guard used to compare against the demo id alone, while both runbooks
   * told the operator to write 26 zeros into `.env` for the first deploy. That
   * value is 26 characters, so the schema took it, production booted clean, and
   * every public lead failed its foreign key with nothing to show for it until
   * a real visitor used the marketing form. */
  it('refuses the placeholder the runbooks hand out', () => {
    expect(() => loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: PLACEHOLDER_ORG })).toThrow(
      /placeholder, not an organization id/,
    )
  })

  it('refuses any id of one repeated character', () => {
    for (const filler of ['A', 'X', '1']) {
      expect(() => loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: filler.repeat(26) })).toThrow(
        /placeholder/,
      )
    }
  })

  /* The first organization is made by signing up against the running API, so
   * the first boot cannot name one. Without the escape hatch the refusal above
   * would make the documented first deploy impossible. */
  it('allows a placeholder for the first deploy when PUBLIC_LEAD_BOOTSTRAP is set', () => {
    const bootstrapping = {
      ...production,
      PUBLIC_LEAD_ORG_ID: PLACEHOLDER_ORG,
      PUBLIC_LEAD_BOOTSTRAP: 'true',
    }
    expect(loadEnv(bootstrapping).PUBLIC_LEAD_ORG_ID).toBe(PLACEHOLDER_ORG)
  })

  /* Bootstrap is for the fill-in value, not for development config that
   * followed someone into production. */
  it('does not let the bootstrap flag excuse the demo organization', () => {
    expect(() =>
      loadEnv({ ...production, PUBLIC_LEAD_ORG_ID: DEMO_ORG, PUBLIC_LEAD_BOOTSTRAP: 'true' }),
    ).toThrow(/demo/)
  })

  it('ignores a bootstrap flag that is not "true"', () => {
    for (const raw of ['1', 'yes', 'false', '']) {
      expect(() =>
        loadEnv({
          ...production,
          PUBLIC_LEAD_ORG_ID: PLACEHOLDER_ORG,
          PUBLIC_LEAD_BOOTSTRAP: raw,
        }),
      ).toThrow(/placeholder/)
    }
  })

  it('accepts a real organization id', () => {
    expect(loadEnv(production).PUBLIC_LEAD_ORG_ID).toBe(REAL_ORG)
  })

  it('defaults to the demo organization outside production, unset or empty', () => {
    expect(loadEnv({ ...base, NODE_ENV: 'development' }).PUBLIC_LEAD_ORG_ID).toBe(DEMO_ORG)
    expect(loadEnv({ ...base, NODE_ENV: 'test', PUBLIC_LEAD_ORG_ID: '' }).PUBLIC_LEAD_ORG_ID).toBe(DEMO_ORG)
  })

  it('refuses a value that is not an organization id, in any environment', () => {
    expect(() => loadEnv({ ...base, PUBLIC_LEAD_ORG_ID: 'short' })).toThrow(/PUBLIC_LEAD_ORG_ID/)
  })
})

describe('TRUST_PROXY parsing', () => {
  const parse = (value: string | undefined) => loadEnv({ ...base, TRUST_PROXY: value }).TRUST_PROXY

  it('is false when unset, empty, "false" or "0" — in every environment', () => {
    expect(parse(undefined)).toBe(false)
    expect(parse('')).toBe(false)
    expect(parse('false')).toBe(false)
    expect(parse('0')).toBe(false)
    expect(loadEnv(production).TRUST_PROXY).toBe(false)
  })

  it('accepts "true"', () => {
    expect(parse('true')).toBe(true)
  })

  it('accepts a comma-separated list of addresses, CIDRs and presets', () => {
    expect(parse('10.0.0.1, 192.168.0.0/16')).toEqual(['10.0.0.1', '192.168.0.0/16'])
    expect(parse('::1')).toEqual(['::1'])
    expect(parse('fd00::/8')).toEqual(['fd00::/8'])
    expect(parse('loopback')).toEqual(['loopback'])
  })

  it('refuses anything else by name, rather than trusting the wrong peer', () => {
    expect(() => parse('banana')).toThrow(/TRUST_PROXY/)
    expect(() => parse('10.0.0.0/33')).toThrow(/TRUST_PROXY/)
    expect(() => parse('::1/129')).toThrow(/TRUST_PROXY/)
    expect(() => parse('10.0.0.1,')).not.toThrow()
    expect(() => parse(',')).toThrow(/TRUST_PROXY/)
  })

  it('refuses a hop count: Fastify would ignore it and trust nothing, silently', () => {
    expect(() => parse('1')).toThrow(/hop count is not supported/)
    expect(() => parse('2')).toThrow(/TRUST_PROXY/)
  })
})

describe('TRUST_PROXY reaches request.ip', () => {
  let app: FastifyInstance | undefined

  afterEach(async () => {
    await app?.close()
    app = undefined
  })

  /** The address the app attributed an unauthenticated request to. Read in an
   *  `onResponse` hook because every non-public route answers 401 first, and
   *  the 401 is itself the interesting case: it is exactly the request an
   *  attacker rotating `X-Forwarded-For` would be sending. */
  async function ipSeen(trustProxy: string | undefined): Promise<string> {
    app = await buildApp({ db: {} as Database, env: loadEnv({ ...base, TRUST_PROXY: trustProxy }) })
    let seen: string | undefined
    app.addHook('onResponse', async (request) => {
      seen = request.ip
    })
    await app.ready()
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { 'x-forwarded-for': '203.0.113.7' },
    })
    expect(response.statusCode, response.body).toBe(401)
    expect(seen).toBeDefined()
    return seen as string
  }

  it('ignores a spoofed X-Forwarded-For by default', async () => {
    expect(await ipSeen(undefined)).toBe('127.0.0.1')
  })

  it('honours it from a configured proxy address', async () => {
    expect(await ipSeen('127.0.0.1')).toBe('203.0.113.7')
  })

  it('ignores it from a peer that is not the configured proxy', async () => {
    expect(await ipSeen('10.0.0.1')).toBe('127.0.0.1')
  })
})
