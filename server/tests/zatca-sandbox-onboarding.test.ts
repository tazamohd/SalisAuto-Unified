/** 7.1.2 — the CSID handshake, proved without the sandbox.
 *
 *  The ZATCA sandbox is reachable only by the owner, who alone holds the
 *  Fatoora portal credentials. So the code path is proved here, against the
 *  **local Fatoora mock** — a real HTTP server with Fatoora's request and
 *  response shapes — and against a **closed local port**, which is what an
 *  unreachable authority looks like.
 *
 *  WHAT IS PROVED, and why each of it matters:
 *
 *   - the four steps run in order and the unit ends `active`;
 *   - the seller identity on the unit is the organization's own record, not
 *     anything the caller typed;
 *   - the EGS private key and both CSID secrets are sealed in the database,
 *     open only under the right key and the right organization, and no
 *     plaintext of either is stored anywhere;
 *   - the OTP, the CSID token and the secrets reach neither the audit log
 *     nor any response;
 *   - a closed port stops the walk where it is, with no CSID written, and
 *     leaves every other organization untouched;
 *   - the command line refuses to call anything without an explicit
 *     confirmation, and a dry run calls nothing and writes nothing.
 *
 *  WHAT IS NOT PROVED HERE: that ZATCA accepts these documents. The mock
 *  applies no BR-KSA business rules. Only the owner can run the real
 *  compliance checks — see `docs/gov-access/zatca-sandbox-onboarding.md`. */
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import type { Database } from '../src/db/client'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { loadIntegrationConfig } from '../src/integrations/config'
import { runCsidOnboarding } from '../src/modules/zatca/onboarding'
import { generateKeyAndCsr } from '../src/modules/zatca/zatca.service'
import { unseal } from '../src/zatca/keys'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { ZatcaService, ZATCA_JOB_USER_ID } from '../src/zatca/service'
import { missingSandboxArgs, parseSandboxArgs, runSandbox } from '../scripts/zatca-sandbox'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const mock = new MockFatoora()
let mockBase = ''
const KEK = randomBytes(32).toString('base64')

/** The neighbour organization: a second tenant, so the closed-port case
 *  cannot disturb the organization the happy path uses. */
const NEIGHBOUR_VAT = '311222222200003'
const NEIGHBOUR_CR = '2020020000'

/** The OTP the mock accepts. The real one comes from the Fatoora portal. */
const OTP = '123345'

const CSR_INPUT = {
  commonName: 'SalisAuto-EGS-1',
  organizationalUnit: 'Riyadh Main',
  egsSerialNumber: '1-SalisAuto|2-Server|3-sandbox01',
  location: 'Riyadh',
  industry: 'Automotive',
  invoiceType: '1100',
  seller: {
    address: {
      street: 'King Fahd Road',
      buildingNumber: '1234',
      district: 'Olaya',
      city: 'Riyadh',
      postalCode: '12345',
    },
  },
}

interface UnitRow {
  id: string
  org_id: string
  status: string
  vat_number: string
  cr_number: string
  private_key_sealed: string
  csr: string
  compliance_request_id: string | null
  compliance_token: string | null
  compliance_secret_sealed: string | null
  production_token: string | null
  production_secret_sealed: string | null
  certificate: string | null
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function unitOf(orgId: string): Promise<UnitRow | undefined> {
  const [row] = await rows<UnitRow>(
    sql`select id, org_id, status, vat_number, cr_number, private_key_sealed, csr, compliance_request_id,
                compliance_token, compliance_secret_sealed, production_token, production_secret_sealed, certificate
           from zatca_egs_units where org_id = ${orgId} and status <> 'revoked' order by created_at desc limit 1`,
  )
  return row
}

/** A port nothing is listening on: bound, then closed. */
async function closedPort(): Promise<number> {
  const server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as AddressInfo).port
  await new Promise<void>((resolve) => server.close(() => resolve()))
  return port
}

/** Runs `fn` with the environment it names, and puts the environment back. */
async function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<number>,
): Promise<number> {
  const saved: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    return await fn()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

beforeAll(async () => {
  mockBase = await mock.start()
  const integrationConfig = loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: mockBase,
    ZATCA_KEY_ENCRYPTION_KEY: KEK,
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
  expect(integrationConfig.zatcaConfigured).toBe(true)
  harness = await startHarness({ integrationConfig })
  /* Onboarding reads the seller identity from the organization's own record;
   * the seed records no CR number, so the test does, as an admin would in
   * Settings → Organization. */
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(
      sql`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`,
    ),
  )
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(
      sql`update organizations set vat_number = ${NEIGHBOUR_VAT}, cr_number = ${NEIGHBOUR_CR} where id = ${SEED.otherOrgId}`,
    ),
  )
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock.stop()
})

describe('the handshake against the local Fatoora mock', () => {
  it('runs the four steps in order and leaves the unit active', async () => {
    const principal = systemPrincipal(SEED.orgId, ZATCA_JOB_USER_ID)
    const zatca = new ZatcaService(
      loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'mock',
        ZATCA_API_BASE: mockBase,
        ZATCA_KEY_ENCRYPTION_KEY: KEK,
        ZATCA_HTTP_TIMEOUT_MS: '5000',
      }),
      harness.handle.db,
      null,
    )
    try {
      const report = await runCsidOnboarding(
        { db: harness.handle.db, zatca, principal },
        { csr: CSR_INPUT, otp: OTP },
      )
      expect(report.steps.map((s) => s.step)).toEqual([
        'csr',
        'compliance_csid',
        'compliance_checks',
        'production_csid',
      ])
      expect(report.steps.map((s) => s.ok)).toEqual([true, true, true, true])
      expect(report.steps.map((s) => s.status)).toEqual([
        'csr_generated',
        'compliance_issued',
        'compliance_checked',
        'active',
      ])
      expect(report.completed).toBe(true)
      expect(report.compliance?.passed).toBe(true)
      /* Six samples: a tax invoice, a credit note and a debit note for each
       * profile the CSR's invoice-type flag enables. */
      expect(report.compliance?.results).toHaveLength(6)

      const row = await unitOf(SEED.orgId)
      expect(row?.status).toBe('active')
      expect(row?.compliance_token).toBeTruthy()
      expect(row?.production_token).toBeTruthy()
      expect(row?.compliance_request_id).toBeTruthy()
      expect(row?.certificate).toBeTruthy()
    } finally {
      zatca.close()
    }
  })

  it('takes the seller identity from the organization\'s own record', async () => {
    const row = await unitOf(SEED.orgId)
    const [org] = await rows<{ vat_number: string | null; cr_number: string | null }>(
      sql`select vat_number, cr_number from organizations where id = ${SEED.orgId}`,
    )
    expect(row?.vat_number).toBe(org!.vat_number)
    expect(row?.cr_number).toBe(org!.cr_number)
    /* The seeded registration is a demo number; the mock accepts it, and it
     * is the organization's own row that carries it either way. */
    expect(row?.vat_number).toBe('300123456700003')
    expect(row?.cr_number).toBe('1010010000')
  })

  it('seals the private key and both CSID secrets, and stores no plaintext', async () => {
    const row = await unitOf(SEED.orgId)
    const kek = Buffer.from(KEK, 'base64')

    expect(row!.private_key_sealed).toMatch(/^v1:/)
    expect(row!.compliance_secret_sealed).toMatch(/^v1:/)
    expect(row!.production_secret_sealed).toMatch(/^v1:/)

    /* The plaintext exists — under the key and the organization — and the
     * stored ciphertext does not contain it. */
    const key = unseal(kek, SEED.orgId, 'egs-private-key', row!.private_key_sealed)
    expect(key.reveal()).toContain('PRIVATE KEY')
    expect(row!.private_key_sealed).not.toContain('PRIVATE KEY')

    const complianceSecret = unseal(kek, SEED.orgId, 'compliance-secret', row!.compliance_secret_sealed!)
    expect(complianceSecret.reveal().length).toBeGreaterThan(0)
    expect(row!.compliance_secret_sealed).not.toContain(complianceSecret.reveal())

    const productionSecret = unseal(kek, SEED.orgId, 'production-secret', row!.production_secret_sealed!)
    expect(productionSecret.reveal().length).toBeGreaterThan(0)
    expect(row!.production_secret_sealed).not.toContain(productionSecret.reveal())

    /* The seal is bound to the organization: another tenant's copy of the
     * same ciphertext does not open. */
    expect(() => unseal(kek, SEED.otherOrgId, 'egs-private-key', row!.private_key_sealed)).toThrow()
  })

  it('writes no OTP, token or secret into the audit log', async () => {
    const audit = await rows<{ action: string; after: unknown; reason: string; source: string }>(
      sql`select action, after, reason, source from audit_log
           where entity = 'zatca_egs_unit' and org_id = ${SEED.orgId} order by ts`,
    )
    expect(audit.map((a) => a.reason)).toEqual([
      'ZATCA onboarding: key and CSR generated',
      'ZATCA onboarding: compliance CSID issued',
      'ZATCA onboarding: compliance checks passed',
      'ZATCA onboarding: production CSID issued; the unit signs from now on',
    ])
    /* The script is not a request, and the log must not say it was one. */
    expect(audit.every((a) => a.source === 'job')).toBe(true)
    const text = JSON.stringify(audit)
    expect(text).not.toContain(OTP)
    expect(text).not.toMatch(/PRIVATE KEY|binarySecurityToken|v1:[A-Za-z0-9+/]{20}/)
  })

  it('keeps the OTP out of the database entirely', async () => {
    /* The pattern is one parameter, not a pattern built around one: Postgres
     * cannot infer the type of a parameter that sits inside a LIKE pattern. */
    const pattern = `%${OTP}%`
    const [found] = await rows<{ n: number }>(
      sql`select count(*)::int as n from zatca_egs_units where org_id = ${SEED.orgId} and
              (private_key_sealed like ${pattern} or compliance_secret_sealed like ${pattern}
               or production_secret_sealed like ${pattern} or csr like ${pattern})`,
    )
    expect(Number(found?.n ?? 0)).toBe(0)
  })
})

describe('against a closed local port', () => {
  it('stops at the compliance CSID, writes no CSID, and touches no other tenant', async () => {
    const port = await closedPort()
    const principal = systemPrincipal(SEED.otherOrgId, ZATCA_JOB_USER_ID)
    const zatca = new ZatcaService(
      loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'mock',
        ZATCA_API_BASE: `http://127.0.0.1:${port}`,
        ZATCA_KEY_ENCRYPTION_KEY: KEK,
        ZATCA_HTTP_TIMEOUT_MS: '3000',
      }),
      harness.handle.db,
      null,
    )
    try {
      await expect(
        runCsidOnboarding({ db: harness.handle.db, zatca, principal }, { csr: CSR_INPUT, otp: OTP }),
      ).rejects.toThrow(/Compliance CSID request/)
    } finally {
      zatca.close()
    }

    /* The CSR step never touches the network, so the unit exists — at
     * `csr_generated`, with a sealed key and no CSID. */
    const row = await unitOf(SEED.otherOrgId)
    expect(row?.status).toBe('csr_generated')
    expect(row?.compliance_token).toBeNull()
    expect(row?.compliance_secret_sealed).toBeNull()
    expect(row?.production_token).toBeNull()

    /* And the organization that did finish is untouched. */
    expect((await unitOf(SEED.orgId))?.status).toBe('active')
  })
})

describe('two onboardings of one organization at once', () => {
  it('stops before spending its OTP on a unit another run generated', async () => {
    const principal = systemPrincipal(SEED.otherOrgId, ZATCA_JOB_USER_ID)
    const zatca = new ZatcaService(
      loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'mock',
        ZATCA_API_BASE: mockBase,
        ZATCA_KEY_ENCRYPTION_KEY: KEK,
        ZATCA_HTTP_TIMEOUT_MS: '5000',
      }),
      harness.handle.db,
      null,
    )
    const db = harness.handle.db
    let opened = 0
    /* The other run's CSR lands between this run's first and second
     * transactions: after its own CSR, before it reads the unit back. */
    const interleaved = new Proxy(db, {
      get(target, key) {
        if (key !== 'transaction') return Reflect.get(target, key, target) as unknown
        return async (...args: Parameters<Database['transaction']>) => {
          opened += 1
          if (opened === 2) {
            await withTenant(db, principal, (tx) =>
              generateKeyAndCsr(tx, principal, CSR_INPUT, zatca.require().kek, zatca.environment),
            )
          }
          return target.transaction(...args)
        }
      },
    })
    try {
      await expect(
        runCsidOnboarding({ db: interleaved, zatca, principal }, { csr: CSR_INPUT, otp: OTP }),
      ).rejects.toMatchObject({ code: 'conflict' })
    } finally {
      zatca.close()
    }
    /* The other run's unit is untouched: no CSID was asked for or stored. */
    const row = await unitOf(SEED.otherOrgId)
    expect(row?.status).toBe('csr_generated')
    expect(row?.compliance_token).toBeNull()
  })
})

describe('the command line', () => {
  const complete = [
    '--org',
    SEED.orgId,
    '--common-name',
    'SalisAuto-EGS-1',
    '--organizational-unit',
    'Riyadh Main',
    '--egs-serial',
    '1-SalisAuto|2-Server|3-sandbox01',
    '--location',
    'Riyadh',
    '--street',
    'King Fahd Road',
    '--building-number',
    '1234',
    '--district',
    'Olaya',
    '--city',
    'Riyadh',
    '--postal-code',
    '12345',
  ]

  it('reads a flag as a value or as --flag=value', () => {
    const { args, error } = parseSandboxArgs([
      '--org',
      '01JAAA',
      '--city=Riyadh',
      '--confirm',
      '--dry-run',
    ])
    expect(error).toBeNull()
    expect(args.org).toBe('01JAAA')
    expect(args.city).toBe('Riyadh')
    expect(args.confirm).toBe(true)
    expect(args.dryRun).toBe(true)
  })

  it('refuses an unknown flag rather than defaulting it', () => {
    expect(parseSandboxArgs(['--organisation', 'x']).error).toMatch(/unknown flag/)
    expect(parseSandboxArgs(['--org']).error).toMatch(/needs a value/)
    expect(parseSandboxArgs(['nope']).error).toMatch(/unexpected argument/)
  })

  it('names the flags that are missing', () => {
    const { args } = parseSandboxArgs(['--org', SEED.orgId])
    expect(missingSandboxArgs(args)).toContain('--common-name')
    expect(missingSandboxArgs(args)).not.toContain('--org')
    expect(missingSandboxArgs(parseSandboxArgs(complete).args)).toEqual([])
  })

  it('refuses to call anything without an explicit confirmation', async () => {
    const code = await withEnv(
      { ZATCA_MODE: 'mock', ZATCA_API_BASE: mockBase, ZATCA_KEY_ENCRYPTION_KEY: KEK },
      () => runSandbox(complete),
    )
    expect(code).toBe(2)
  })

  it('refuses a mode that submits nothing', async () => {
    const code = await withEnv(
      { ZATCA_MODE: 'off', ZATCA_API_BASE: '', ZATCA_KEY_ENCRYPTION_KEY: '' },
      () => runSandbox([...complete, '--confirm']),
    )
    expect(code).toBe(2)
  })

  it('a dry run calls nothing and writes nothing', async () => {
    const before = await rows<{ n: number }>(
      sql`select count(*)::int as n from zatca_egs_units where org_id = ${SEED.orgId}`,
    )
    /* The mock is the file's, and the handshake above already sent the
     * six compliance samples through it — so the count is compared with what
     * it was, not with zero. A dry run sends nothing more. */
    const sentBefore = mock.submissions.length
    const code = await withEnv(
      { ZATCA_MODE: 'mock', ZATCA_API_BASE: mockBase, ZATCA_KEY_ENCRYPTION_KEY: KEK },
      () => runSandbox([...complete, '--dry-run']),
    )
    expect(code).toBe(0)
    const after = await rows<{ n: number }>(
      sql`select count(*)::int as n from zatca_egs_units where org_id = ${SEED.orgId}`,
    )
    expect(Number(after[0]!.n)).toBe(Number(before[0]!.n))
    /* And the mock saw no document submission, because nothing was sent. */
    expect(mock.submissions).toHaveLength(sentBefore)
  })

  it('prints every warning of a run that passed', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    mock.warnings = ['The certificate does not certify this key']
    let printed = ''
    try {
      const code = await withEnv(
        { ZATCA_MODE: 'mock', ZATCA_API_BASE: mockBase, ZATCA_KEY_ENCRYPTION_KEY: KEK },
        () =>
          runSandbox([...complete.map((a) => (a === SEED.orgId ? SEED.otherOrgId : a)), '--confirm', '--otp', OTP]),
      )
      printed = log.mock.calls.map((call) => call.join(' ')).join('\n')
      expect(code, printed).toBe(0)
    } finally {
      mock.warnings = []
      log.mockRestore()
    }
    expect(printed.match(/warning  .*The certificate does not certify this key/g)).toHaveLength(6)
    expect(printed).toContain('The unit is active.')
  })

  it('refuses an organization whose record carries no CR number', async () => {
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update organizations set cr_number = null where id = ${SEED.otherOrgId}`),
    )
    try {
      const code = await withEnv(
        { ZATCA_MODE: 'mock', ZATCA_API_BASE: mockBase, ZATCA_KEY_ENCRYPTION_KEY: KEK },
        () => runSandbox([...complete.map((a) => (a === SEED.orgId ? SEED.otherOrgId : a)), '--confirm']),
      )
      expect(code).toBe(1)
    } finally {
      await withAuthPlane(harness.handle.db, (tx) =>
        tx.execute(sql`update organizations set cr_number = ${NEIGHBOUR_CR} where id = ${SEED.otherOrgId}`),
      )
    }
  })
})
