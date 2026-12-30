import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { arabic, renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { expectEndpointKept, expectNoDeveloperText } from './helpers/server-gap'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { VATSettings } from '@/screens/compliance/VATSettings'
import { ZATCASettings } from '@/screens/compliance/ZATCASettings'
import { ZakatSettings } from '@/screens/compliance/ZakatSettings'

/** BLK-004 — the three tax-compliance screens.
 *
 *  What is under test is not "does 15% render". A test asserting that would have
 *  passed against the hardcoded `'15%'` these screens used to carry, which is
 *  exactly the defect. Each assertion here pins the *source*: the rate follows
 *  whatever the server reports (proved with a deployment at 5%, not 15%), the
 *  registration number is whatever the organization's row records (proved by the
 *  null case, which must read as "not recorded" and never as a number), and no
 *  monetary figure appears unless the server computed it.
 *
 *  The fabricated literals are asserted *absent* by value, so a future edit that
 *  reintroduces one fails here.
 */

const flags = vi.hoisted(() => ({ live: false }))
const org = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  fail: false,
  /** The server answers 404: no organization row for this account. */
  missing: false,
}))
const finance = vi.hoisted(() => ({ tax: null as Record<string, unknown> | null }))
/** `GET /zatca/status` and `GET /zatca/submissions`; null is a build with no API. */
const zatca = vi.hoisted(() => ({
  status: null as Record<string, unknown> | null,
  submissions: null as Record<string, unknown> | null,
  forbidSubmissions: false,
  forbidStatus: false,
}))

vi.mock('@/data/repository/apis-zatca', async () => {
  const { RepositoryError } = await import('@/data/repository/types')
  return {
    get zatcaAdminApi() {
      return zatca.status
        ? {
            status: async () => {
              if (zatca.forbidStatus) throw new RepositoryError('forbidden', 'Forbidden.', { status: 403 })
              return zatca.status
            },
            submissions: async () => {
              if (zatca.forbidSubmissions) throw new RepositoryError('forbidden', 'Forbidden.', { status: 403 })
              return zatca.submissions ?? { rows: [] }
            },
          }
        : null
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
    /* Null on the fixture path, exactly as the real accessor is when
     * `VITE_API_URL` is unset — there is no mock tax profile, by design. */
    get organizationApi() {
      return org.profile || org.fail || org.missing
        ? {
            taxProfile: async () => {
              if (org.fail) throw new Error('boom')
              if (org.missing) throw new mod.RepositoryError('not_found', 'Organization not found.', { status: 404 })
              return org.profile
            },
          }
        : null
    },
  }
})

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useInvoicesSummary: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
  useTaxReturn: () => ({ data: finance.tax, isLoading: false, error: null, refetch: () => undefined }),
  useTrialBalance: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
}))

/** A registration number of the right shape that is *not* the one the old
 *  screens hardcoded, so "renders the recorded number" cannot pass by accident. */
const RECORDED_VAT = '300123456700003'
const FABRICATED = ['311234567890003', '300075588700003']

const profile = (over: Record<string, unknown> = {}) => ({
  name: 'SALIS AUTO Riyadh',
  nameAr: null,
  vatNumber: RECORDED_VAT,
  crNumber: '1010999888',
  vatRateBps: 1500,
  vatRateSource: 'deployment-configuration',
  ...over,
})

const TAX_RETURN = {
  range: { from: null, to: null },
  rateBps: 1500,
  invoiceCount: 3,
  taxableSalesHalalas: 500_000,
  grossSalesHalalas: 575_000,
  outputVatHalalas: 75_000,
  inputVatModelled: false,
  inputVatHalalas: 0,
  netVatPayableHalalas: 75_000,
}

beforeEach(() => {
  flags.live = false
  org.profile = null
  org.fail = false
  org.missing = false
  finance.tax = null
  zatca.status = null
  zatca.submissions = null
  zatca.forbidSubmissions = false
  zatca.forbidStatus = false
})

// ── VATSettings ──────────────────────────────────────────────────────────────

describe('VATSettings', () => {
  it('fixture: shows the contract rate from the shared constant, not a literal', async () => {
    const { VAT_RATE_BPS } = await import('@/screens/finance/money')
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    /* Follows the constant the pricing rule uses: change the constant and this
     * assertion moves with it. */
    expect(screen.getByText(`${(VAT_RATE_BPS / 100).toFixed(2)}%`)).toBeInTheDocument()
    expect(screen.getByText('Contract standard rate')).toBeInTheDocument()
  })

  it('live: shows the rate this deployment enforces — 5%, not 15%', async () => {
    flags.live = true
    org.profile = profile({ vatRateBps: 500 })
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText('5.00%')).toBeInTheDocument()
    expect(screen.queryByText('15.00%')).not.toBeInTheDocument()
    expect(screen.getByText('Deployment configuration')).toBeInTheDocument()
  })

  it('live: shows the VAT number the organization record holds', async () => {
    flags.live = true
    org.profile = profile()
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText('1010999888')).toBeInTheDocument()
  })

  it('live: an organization with no VAT number reads as not recorded, with the consequence', async () => {
    flags.live = true
    org.profile = profile({ vatNumber: null, crNumber: null })
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findAllByText('Not recorded')).toHaveLength(2)
    expect(screen.getByText(/refuses to issue an invoice/)).toBeInTheDocument()
  })

  it('live: a failed read is an error state, never a substituted number', async () => {
    flags.live = true
    org.fail = true
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText('Could not read the organization record')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: output VAT is the server’s figure, and no net VAT is shown', async () => {
    flags.live = true
    org.profile = profile()
    finance.tax = TAX_RETURN
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText('750.00 SAR')).toBeInTheDocument() // outputVatHalalas
    expect(screen.getByText('Not modelled')).toBeInTheDocument()
    /* `netVatPayableHalalas` is in the payload and deliberately never rendered:
     * with input VAT unmodelled it is not a filing figure. */
    expect(screen.queryByText(/Net VAT/)).not.toBeInTheDocument()
  })

  /* ── a6-defects/minors ── */
  it('live: input VAT recorded on supplier bills is shown, with the server’s net payable', async () => {
    flags.live = true
    org.profile = profile()
    finance.tax = {
      ...TAX_RETURN,
      inputVatModelled: true,
      inputVatStatus: 'recorded',
      inputVatReason: 'Input VAT is the VAT on posted supplier bills dated in the period.',
      inputVatHalalas: 18_400,
      netVatPayableHalalas: 56_600,
    }
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText('750.00 SAR')).toBeInTheDocument() // outputVatHalalas
    expect(screen.getByText('184.00 SAR')).toBeInTheDocument() // inputVatHalalas
    expect(screen.getByText('566.00 SAR')).toBeInTheDocument() // netVatPayableHalalas, the server's
    expect(screen.getByText(/Net VAT payable/)).toBeInTheDocument()
    expect(screen.queryByText('Not modelled')).not.toBeInTheDocument()
  })

  it('live: recorded input VAT still shows when no invoice has been issued yet', async () => {
    flags.live = true
    org.profile = profile()
    finance.tax = {
      ...TAX_RETURN,
      invoiceCount: 0,
      taxableSalesHalalas: 0,
      grossSalesHalalas: 0,
      outputVatHalalas: 0,
      inputVatModelled: true,
      inputVatStatus: 'recorded',
      inputVatHalalas: 18_400,
      netVatPayableHalalas: -18_400,
    }
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText('No output VAT charged yet')).toBeInTheDocument()
    expect(screen.getByText('184.00 SAR')).toBeInTheDocument()
    expect(screen.queryByText('Not modelled')).not.toBeInTheDocument()
  })
  /* ── end ── */

  it('fixture: discloses the VAT-return gap instead of a period total', async () => {
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expectEndpointKept(/GET \/accounting\/tax\/return/)
  })

  it('no fabricated registration number or invented tax total survives', async () => {
    flags.live = true
    org.profile = profile()
    finance.tax = TAX_RETURN
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    await screen.findByText(RECORDED_VAT)
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
    // The old SUMMARY figures: 187,500 / 62,300 / 125,200.
    for (const amount of ['187,500.00 SAR', '62,300.00 SAR', '125,200.00 SAR']) {
      expect(screen.queryByText(amount)).not.toBeInTheDocument()
    }
    // The old CONFIG filing fields.
    expect(screen.queryByText('Quarterly')).not.toBeInTheDocument()
    expect(screen.queryByText('2026-09-30')).not.toBeInTheDocument()
    expect(screen.getByText(/no filing frequency or filing date is recorded/)).toBeInTheDocument()
  })
})

describe('who may open these screens', () => {
  /** The screens are gated on the same module as the endpoints behind them
   *  (`accounting:v`, server-side), so no role can open a screen whose data it
   *  would be refused. This narrows access — they were ungated — and widens
   *  nothing: the module and its grants already existed. */
  it('follows the accounting module, the same gate the endpoints enforce', async () => {
    const { canScreen } = await import('@/data/rbac')
    for (const screen of ['VAT-Settings', 'ZATCA-Settings', 'Zakat-Settings']) {
      for (const role of ['owner', 'superadmin', 'manager', 'accountant', 'test']) {
        expect(canScreen(screen, role), `${role} on ${screen}`).toBe(true)
      }
      for (const role of ['technician', 'frontdesk', 'parts', 'advisor', 'qc', 'hr', 'customer', 'supplier']) {
        expect(canScreen(screen, role), `${role} on ${screen}`).toBe(false)
      }
    }
  })
})

describe('the mobile branch renders the same sourced values', () => {
  beforeEach(() => {
    setViewportWidth(390)
  })

  afterEach(() => {
    setViewportWidth(1440)
  })

  it('VATSettings: the enforced rate and the recorded number, on a phone', async () => {
    flags.live = true
    org.profile = profile({ vatRateBps: 500 })
    finance.tax = TAX_RETURN
    const { VATSettings } = await import('@/screens/compliance/VATSettings')
    renderScreen(VATSettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText('5.00%')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('ZATCASettings: the seller identity and the integration gap, on a phone', async () => {
    flags.live = true
    org.profile = profile()
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText(/e-invoicing status is read from the workshop's server, which this build is not connected to/)).toBeInTheDocument()
    expectNoDeveloperText()
  })

  it('ZakatSettings: the filing registration and the zakat gap, on a phone', async () => {
    flags.live = true
    org.profile = profile()
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText(/no zakat base, zakat due/)).toBeInTheDocument()
  })
})

// ── ZATCASettings ────────────────────────────────────────────────────────────

describe('ZATCASettings', () => {
  it('live: the seller VAT number is the recorded one, and the rate follows the server', async () => {
    flags.live = true
    org.profile = profile({ vatRateBps: 500 })
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText('5.00%')).toBeInTheDocument()
  })

  it('drops the fabricated status, phase and sync, and offers no write control', async () => {
    flags.live = true
    org.profile = profile()
    zatca.status = { mode: 'off', configured: false, missing: [], unit: null, seller: { name: 'SALIS AUTO Riyadh', vatNumber: RECORDED_VAT, crNumber: '1010999888', problems: [] }, queue: {} }
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    await screen.findByText(RECORDED_VAT)
    expect(await screen.findByText(/ZATCA mode is off in this deployment/)).toBeInTheDocument()
    expect(screen.getByText('No EGS unit has been onboarded for this organization.')).toBeInTheDocument()
    expect(screen.queryByText('Connected')).not.toBeInTheDocument()
    expect(screen.queryByText('Phase 2')).not.toBeInTheDocument()
    expect(screen.queryByText('2026-08-17 14:32')).not.toBeInTheDocument()
    /* Renewal, sandbox tests and the old "Test Connection" all write to the
     * authority; this screen has no button at all. */
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('live: presents the unit, the certificate expiry and the stored submission status', async () => {
    flags.live = true
    org.profile = profile()
    zatca.status = {
      mode: 'simulation',
      configured: true,
      missing: [],
      unit: {
        id: 'u1',
        status: 'active',
        environment: 'simulation',
        commonName: 'EGS-TEST-7',
        egsSerialNumber: '1-a|2-b|3-c',
        invoiceType: '1100',
        seller: {
          name: 'SALIS AUTO Riyadh',
          vatNumber: RECORDED_VAT,
          crNumber: '1010999888',
          address: { street: 'Olaya St', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12211', country: 'SA', additionalNumber: null },
        },
        complianceRequestId: 'r1',
        complianceChecks: { passed: true, at: '2026-10-01T00:00:00.000Z', results: [] },
        hasComplianceCsid: true,
        hasProductionCsid: true,
        certificate: { issuer: 'x', serialNumber: '1', expiresAt: '2099-01-01T00:00:00.000Z' },
        createdAt: '2026-10-01T00:00:00.000Z',
        updatedAt: '2026-10-01T00:00:00.000Z',
        version: 3,
      },
      seller: { name: 'SALIS AUTO Riyadh', vatNumber: RECORDED_VAT, crNumber: '1010999888', problems: [] },
      queue: { done: 2, pending: 1 },
    }
    zatca.submissions = {
      rows: [
        { id: 's1', documentType: 'invoice', documentId: 'DOC-CLEARED-1', mode: 'clearance', status: 'done', attempts: 1, nextAttemptAt: '2026-10-02T00:00:00.000Z', deadlineAt: '2026-10-03T00:00:00.000Z', lastHttpStatus: 200, lastError: null, response: null },
        { id: 's2', documentType: 'credit_note', documentId: 'DOC-PENDING-2', mode: 'reporting', status: 'pending', attempts: 2, nextAttemptAt: '2026-10-02T00:00:00.000Z', deadlineAt: '2026-10-03T00:00:00.000Z', lastHttpStatus: 503, lastError: 'timeout', response: null },
      ],
    }
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'owner' })
    expect(await screen.findByText('DOC-CLEARED-1')).toBeInTheDocument()
    expect(screen.getByText('Clearance done')).toBeInTheDocument()
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(1)
    expect(screen.getByText(/Certificate expires/)).toBeInTheDocument()
    expect(screen.getByText('Riyadh · Olaya · 1234 Olaya St')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/certified|compliant|approved/i)
  })

  it('names the sample VAT and the placeholder CR as stand-ins, in Arabic and on a phone', async () => {
    flags.live = true
    org.profile = profile({ vatNumber: '300000000000003', crNumber: '0000000000' })
    /* The sandbox tolerates both, so onboarding goes on — the page still says
     * what they are. */
    zatca.status = {
      mode: 'sandbox',
      configured: true,
      missing: [],
      unit: null,
      seller: {
        name: 'SALIS AUTO Riyadh',
        vatNumber: '300000000000003',
        crNumber: '0000000000',
        problems: ['vat_test_number', 'cr_test_number'],
      },
      queue: {},
    }
    const notes = [
      'The recorded VAT registration number is a published sample or demo number, not a real registration.',
      'The recorded commercial registration number is a placeholder (0000000000), not a real registration.',
    ]
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    const { unmount } = renderScreen(ZATCASettings, { role: 'accountant' })
    for (const note of notes) expect(await screen.findByText(note)).toBeInTheDocument()
    unmount()

    setViewportWidth(390)
    try {
      renderScreen(ZATCASettings, { role: 'accountant', language: 'ar' })
      for (const note of notes) {
        expect(arabic(note)).not.toBe(note)
        expect(await screen.findByText(arabic(note))).toBeInTheDocument()
      }
    } finally {
      setViewportWidth(1440)
    }
  })

  it('warns of documents near or past the limit and of a certificate under thirty days, on a computer and an Arabic phone', async () => {
    const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()
    const seller = { name: 'SALIS AUTO Riyadh', vatNumber: RECORDED_VAT, crNumber: '1010999888', problems: [] }
    const statusWith = (days: number, deadlines: { close: number; passed: number }) => ({
      mode: 'mock',
      configured: true,
      missing: [],
      unit: {
        id: 'u1',
        status: 'active',
        environment: 'mock',
        commonName: 'EGS-TEST-7',
        egsSerialNumber: '1-a|2-b|3-c',
        invoiceType: '1100',
        seller: { ...seller, address: { street: 'Olaya St', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12211', country: 'SA', additionalNumber: null } },
        complianceRequestId: 'r1',
        complianceChecks: null,
        hasComplianceCsid: true,
        hasProductionCsid: true,
        certificate: { issuer: 'x', serialNumber: '1', expiresAt: inDays(days) },
        createdAt: inDays(-300),
        updatedAt: inDays(-300),
        version: 3,
      },
      seller,
      queue: { pending: deadlines.close + deadlines.passed },
      deadlines,
    })
    const CLOSE = 'Documents waiting with under 6 hours left:'
    const PASSED = 'Documents still waiting past the time limit:'
    const CERTIFICATE = 'Days until the certificate expires:'
    /* The warning style is the orange icon beside the words. */
    const warned = (label: string) => screen.getByText((_, el) => el?.tagName === 'P' && el.textContent!.startsWith(label)).querySelector('.text-salis-orange-ink')

    flags.live = true
    org.profile = profile()
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')

    /* Nothing near a limit: no count, and the certificate is a plain line. */
    zatca.status = statusWith(31, { close: 0, passed: 0 })
    const calm = renderScreen(ZATCASettings, { role: 'owner' })
    await screen.findByText(CERTIFICATE)
    expect(warned(CERTIFICATE)).toBeNull()
    expect(screen.queryByText(CLOSE)).not.toBeInTheDocument()
    expect(screen.queryByText(PASSED)).not.toBeInTheDocument()
    calm.unmount()

    zatca.status = statusWith(29.5, { close: 2, passed: 1 })
    const desktop = renderScreen(ZATCASettings, { role: 'owner' })
    await screen.findByText(CERTIFICATE)
    for (const label of [CERTIFICATE, CLOSE, PASSED]) expect(warned(label)).not.toBeNull()
    expect(screen.getByText(CLOSE)).toHaveTextContent('2')
    expect(screen.getByText(PASSED)).toHaveTextContent('1')
    desktop.unmount()

    setViewportWidth(390)
    try {
      renderScreen(ZATCASettings, { role: 'owner', language: 'ar' })
      await screen.findByText(arabic(CERTIFICATE))
      for (const label of [CERTIFICATE, CLOSE, PASSED]) {
        expect(arabic(label)).not.toBe(label)
        expect(warned(arabic(label))).not.toBeNull()
      }
    } finally {
      setViewportWidth(1440)
    }
  })

  it('counts the documents near the limit for an accountant, who may read the queue and not the status', async () => {
    flags.live = true
    org.profile = profile()
    zatca.status = {}
    zatca.forbidStatus = true
    zatca.submissions = { rows: [], deadlines: { close: 1, passed: 0 } }
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText('Documents waiting with under 6 hours left:')).toHaveTextContent('1')
    expect(screen.getByText(/needs the admin permission/)).toBeInTheDocument()
  })

  it('live: a branch-scoped refusal of the queue is named, not retried', async () => {
    flags.live = true
    org.profile = profile()
    zatca.status = { mode: 'sandbox', configured: true, missing: [], unit: null, seller: { name: 'SALIS AUTO Riyadh', vatNumber: RECORDED_VAT, crNumber: '1010999888', problems: [] }, queue: {} }
    zatca.forbidSubmissions = true
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText(/needs an organization-wide role/)).toBeInTheDocument()
  })

  it('drops the fabricated organization TIN entirely — nothing records one', async () => {
    flags.live = true
    org.profile = profile()
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    await screen.findByText(RECORDED_VAT)
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
    expect(screen.queryByText('Organization TIN')).not.toBeInTheDocument()
  })

  it('live: neither registration number recorded is said once, and the rows still name each field', async () => {
    flags.live = true
    org.profile = profile({ vatNumber: null, crNumber: null })
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText('No registration numbers recorded yet')).toBeInTheDocument()
    expect(screen.getAllByText('Not recorded')).toHaveLength(2)
    expect(screen.getByText(/refuses to issue an invoice/)).toBeInTheDocument()
  })

  it('live: one recorded number shows no empty state', async () => {
    flags.live = true
    org.profile = profile({ crNumber: null })
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    await screen.findByText(RECORDED_VAT)
    expect(screen.queryByText('No registration numbers recorded yet')).not.toBeInTheDocument()
  })

  it('live: a missing organization record is an empty state, not a retry', async () => {
    flags.live = true
    org.missing = true
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(await screen.findByText('Organization not set up yet')).toBeInTheDocument()
    expect(screen.queryByText('Could not read the organization record')).not.toBeInTheDocument()
  })

  it('fixture: shows no registration number at all rather than a stand-in', async () => {
    const { ZATCASettings } = await import('@/screens/compliance/ZATCASettings')
    renderScreen(ZATCASettings, { role: 'accountant' })
    expect(screen.getByText(/can only be read from the workshop’s server, which this build is not connected to/)).toBeInTheDocument()
    expectNoDeveloperText()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

// ── ZakatSettings ────────────────────────────────────────────────────────────

describe('ZakatSettings', () => {
  it('declares the zakat gap and shows no invented base or amount', async () => {
    flags.live = true
    org.profile = profile()
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    expect(await screen.findByText(RECORDED_VAT)).toBeInTheDocument()
    expect(screen.getByText(/no zakat base, zakat due, assessment year or filing status/)).toBeInTheDocument()
    // The old CONFIG: zakatBase 4,850,000 and estimatedZakat 121,250.
    for (const amount of ['4,850,000.00 SAR', '121,250.00 SAR', '4,850,000 SAR', '121,250 SAR']) {
      expect(screen.queryByText(amount)).not.toBeInTheDocument()
    }
    expect(screen.queryByText('Pending')).not.toBeInTheDocument()
    expect(screen.queryByText('2026')).not.toBeInTheDocument()
  })

  it('states the statutory rate as law, not as a configured setting', async () => {
    flags.live = true
    org.profile = profile()
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    await screen.findByText(RECORDED_VAT)
    expect(screen.getByText(/stated here as law, not as a setting/)).toBeInTheDocument()
    /* The rate never appears as a value row of its own. */
    expect(screen.queryByText('2.5%')).not.toBeInTheDocument()
  })

  it('live: no registration to file under is said once, beside the not-recorded rows', async () => {
    flags.live = true
    org.profile = profile({ vatNumber: null, crNumber: null })
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    expect(await screen.findByText('No registration numbers recorded yet')).toBeInTheDocument()
    expect(screen.getAllByText('Not recorded')).toHaveLength(2)
  })

  it('live: a missing organization record is an empty state, not a retry', async () => {
    flags.live = true
    org.missing = true
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    expect(await screen.findByText('Organization not set up yet')).toBeInTheDocument()
    expect(screen.queryByText('Could not read the organization record')).not.toBeInTheDocument()
  })

  it('fixture: reads no registration number rather than inventing one', async () => {
    const { ZakatSettings } = await import('@/screens/compliance/ZakatSettings')
    renderScreen(ZakatSettings, { role: 'accountant' })
    expect(screen.getByText(/can only be read from the API/)).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
