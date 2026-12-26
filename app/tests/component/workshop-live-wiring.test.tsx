import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { WorkshopQC } from '@/screens/workshop/WorkshopQC'
import { WorkshopReports } from '@/screens/workshop/WorkshopReports'
import { OBDDiagnostics } from '@/screens/workshop/OBDDiagnostics'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { PurchaseAgentPayments } from '@/screens/portals/purchase/PurchaseAgentPayments'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The live half of the F-029 wiring. Each screen has two paths: the accessor is
 *  present and it shows real server data (here), or the accessor is null and it
 *  keeps its honest gap state (the tranche-3 gap tests, which mock nothing so the
 *  accessors are null). This file mocks `@/data/repository` so every workshop
 *  accessor is live, and each test configures what its screen consumes through
 *  the hoisted `wire` holder.
 *
 *  The mock spreads the real module, so `repository`, `RepositoryError`,
 *  `mockRepository` and the session token plumbing are untouched — only the
 *  workshop accessors and, where a screen reads its record from a collection, the
 *  `estimates` collection, are overridden. */
const wire = vi.hoisted(() => ({
  approvalsList: null as null | (() => Promise<unknown>),
  historyEstimate: null as null | ((id: string) => Promise<unknown>),
  historyJob: null as null | ((id: string) => Promise<unknown>),
  workshopReport: null as null | (() => Promise<unknown>),
  diagIntegrations: null as null | (() => Promise<unknown>),
  diagCommand: null as null | ((deviceId: string) => Promise<unknown>),
  diagReadings: null as null | ((deviceId: string) => Promise<unknown>),
  otpRequest: null as null | ((id: string) => Promise<unknown>),
  otpVerify: null as null | ((id: string, challengeId: string, code: string) => Promise<unknown>),
  otpSign: null as null | ((id: string, body: Record<string, unknown>) => Promise<unknown>),
  estimateRows: null as null | Record<string, unknown>[],
  estimateGet: null as null | ((id: string) => Promise<unknown>),
  purchaseOrderRows: null as null | Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    approvals: { list: () => wire.approvalsList!() },
    history: {
      estimate: (id: string) => wire.historyEstimate!(id),
      job: (id: string) => wire.historyJob!(id),
    },
    workshopReports: { workshop: () => wire.workshopReport!() },
    diagnostics: {
      integrations: () => wire.diagIntegrations!(),
      rescan: (id: string) => wire.diagCommand!(id),
      clearCodes: (id: string) => wire.diagCommand!(id),
      readings: (id: string) => wire.diagReadings!(id),
    },
    estimateOtp: {
      request: (id: string) => wire.otpRequest!(id),
      verify: (id: string, challengeId: string, code: string) => wire.otpVerify!(id, challengeId, code),
      sign: (id: string, body: Record<string, unknown>) => wire.otpSign!(id, body),
    },
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        list: (query?: unknown) =>
          wire.estimateRows
            ? Promise.resolve({
                rows: wire.estimateRows,
                page: { page: 1, pageSize: 50, total: wire.estimateRows.length, totalPages: 1 },
              })
            : mod.repository.estimates.list(query as never),
        /* EstimateDetail fetches its record by id (DEF-002), so a row the
         * test serves through `estimateRows` must be gettable too — as the
         * server's GET /estimates/:id resolves a code or a ULID. */
        get: (id: string) => {
          if (wire.estimateGet) return wire.estimateGet(id)
          const served = wire.estimateRows?.find((r) => r.id === id || r._id === id)
          return served ? Promise.resolve(served) : mod.repository.estimates.get(id)
        },
      },
      purchaseOrders: {
        ...mod.repository.purchaseOrders,
        list: (query?: unknown) =>
          wire.purchaseOrderRows
            ? Promise.resolve({
                rows: wire.purchaseOrderRows,
                page: { page: 1, pageSize: 50, total: wire.purchaseOrderRows.length, totalPages: 1 },
              })
            : mod.repository.purchaseOrders.list(query as never),
      },
    },
  }
})

// The real error class (from the spread), for the §40 503 refusals.
const dep503 = (message: string) =>
  new RepositoryError('external_dependency_unavailable' as never, message, { status: 503 })

afterEach(() => {
  for (const key of Object.keys(wire) as (keyof typeof wire)[]) wire[key] = null as never
  vi.clearAllMocks()
})

/* ------------------------------------------------------------- ApprovalInbox */

describe('ApprovalInbox — live queue (approvals.list)', () => {
  beforeEach(() => {
    wire.approvalsList = () =>
      Promise.resolve({
        rows: [
          approval('EST-9001', 'Ahmed', 125_000, {
            canApprove: true,
            withinCeiling: true,
            isSubmitter: false,
          }),
          approval('EST-9002', 'Mohammed', 9_900_000, {
            canApprove: false,
            withinCeiling: false,
            isSubmitter: false,
          }),
          approval('EST-9003', 'Sara', 48_000, {
            canApprove: false,
            withinCeiling: true,
            isSubmitter: true,
          }),
        ],
        summary: { count: 3, pendingHalalas: 0, byModule: {} },
      })
  })

  function approval(
    reference: string,
    customerName: string,
    amountHalalas: number,
    standing: { canApprove: boolean; withinCeiling: boolean; isSubmitter: boolean }
  ) {
    return {
      kind: 'estimate',
      module: 'workshop',
      entityId: `id-${reference}`,
      reference,
      title: reference,
      customerName,
      vehicleLabel: 'Toyota Camry',
      amountHalalas,
      amount: `${(amountHalalas / 100).toLocaleString()} SAR`,
      submittedBy: 'Layla',
      status: 'sent',
      submittedAt: '2026-08-01',
      approval: { ceilingHalalas: 5_000_000, ...standing },
    }
  }

  it('renders the server rows the unified queue returned', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    expect(await screen.findByText('EST-9001')).toBeInTheDocument()
    expect(screen.getByText('EST-9002')).toBeInTheDocument()
    expect(screen.getByText('EST-9003')).toBeInTheDocument()
  })

  it('gates the approve button on the server canApprove standing', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    // Row EST-9001 (canApprove) offers an enabled Approve; the others do not.
    const enabled = (await screen.findAllByRole('button', { name: /^Approve$/ })).filter(
      (b) => !(b as HTMLButtonElement).disabled
    )
    expect(enabled.length).toBe(1)
  })

  it('explains an over-ceiling refusal as Escalate', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-9002')
    expect(screen.getByRole('button', { name: /Escalate/ })).toBeInTheDocument()
  })

  it('flags the estimate the caller raised as their own', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-9003')
    expect(screen.getByText('You raised this')).toBeInTheDocument()
  })
})

/* ------------------------------------------------------------ EstimateDetail */

describe('EstimateDetail — live VAT split and audit trail', () => {
  beforeEach(() => {
    wire.estimateRows = [
      {
        _id: 'id-EST-9001',
        id: 'EST-9001',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        amount: '1,437.50 SAR',
        status: 'approved',
        subtotalHalalas: 125_000,
        taxHalalas: 18_750,
        discountHalalas: 0,
        totalHalalas: 143_750,
        submittedBy: 'Layla Advisor',
        approvedBy: 'Omar Owner',
      },
    ]
  })

  it('shows the server VAT split — subtotal, VAT and grand total', async () => {
    wire.historyEstimate = () => Promise.resolve({ entityId: 'EST-9001', entries: [], sodConflicts: [] })
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-9001' })
    await screen.findByRole('heading', { name: 'EST-9001' })
    expect(screen.getByText('Subtotal')).toBeInTheDocument()
    expect(screen.getByText('VAT')).toBeInTheDocument()
    expect(screen.getByText('Grand total')).toBeInTheDocument()
    // Every figure is a server value, formatted not summed.
    expect(screen.getByText(/1,250\.00\s*SAR/)).toBeInTheDocument()
    expect(screen.getByText(/187\.50\s*SAR/)).toBeInTheDocument()
  })

  it('names who raised versus who approved, and flags a SOD conflict', async () => {
    wire.historyEstimate = () =>
      Promise.resolve({
        entityId: 'EST-9001',
        entries: [
          {
            id: 'h1',
            actorId: 'u-omar',
            actorRole: 'owner',
            action: 'estimate.raise',
            at: '2026-08-01',
            reason: null,
            before: null,
            after: null,
            activities: ['Raise estimate'],
          },
          {
            id: 'h2',
            actorId: 'u-omar',
            actorRole: 'owner',
            action: 'estimate.approve',
            at: '2026-08-02',
            reason: null,
            before: null,
            after: null,
            activities: ['Approve estimate'],
          },
        ],
        sodConflicts: [
          { actorId: 'u-omar', a: 'Raise estimate', b: 'Approve estimate', risk: 'self-approval' },
        ],
      })
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-9001' })
    await screen.findByRole('heading', { name: 'EST-9001' })
    // The trail resolves a tick after the estimate loads.
    expect((await screen.findAllByText('Layla Advisor')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Omar Owner').length).toBeGreaterThan(0)
    expect(await screen.findByText('Segregation-of-duties conflict')).toBeInTheDocument()
  })

  it('keeps the honest note when the estimate carries no VAT split (gap within live)', async () => {
    wire.estimateRows = [
      { _id: 'id-x', id: 'EST-9009', cust: 'Test', veh: 'Kia', amount: '500 SAR', status: 'sent' },
    ]
    wire.historyEstimate = () => Promise.resolve({ entityId: 'EST-9009', entries: [], sodConflicts: [] })
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-9009' })
    await screen.findByRole('heading', { name: 'EST-9009' })
    expect(screen.queryByText('Subtotal')).toBeNull()
    expect(screen.getByText('Grand total')).toBeInTheDocument()
  })
})

/* -------------------------------------------------------------- WorkshopQC */

describe('WorkshopQC — live audit trail (history.job)', () => {
  it('renders the trail and highlights a segregation-of-duties conflict', async () => {
    wire.historyJob = () =>
      Promise.resolve({
        entityId: 'A3F8B2C1',
        entries: [
          {
            id: 'j1',
            actorId: 'u-mgr',
            actorRole: 'manager',
            action: 'job.repair',
            at: '2026-08-01',
            reason: null,
            before: null,
            after: null,
            activities: ['Perform repair'],
          },
        ],
        sodConflicts: [
          { actorId: 'u-mgr', a: 'Perform repair', b: 'Pass quality check', risk: 'self-QC' },
        ],
      })
    renderWithProviders(<WorkshopQC />, { role: 'manager' })
    expect(await screen.findByText('Audit trail')).toBeInTheDocument()
    expect(await screen.findByText('Segregation-of-duties conflict')).toBeInTheDocument()
  })
})

/* ------------------------------------------------------------ WorkshopReports */

describe('WorkshopReports — live analytics (workshopReports.workshop)', () => {
  it('shows the server QC pass rate, bay time and technician hours', async () => {
    wire.workshopReport = () =>
      Promise.resolve({
        jobs: { total: 12, byStatus: [], byStage: [], serviceMix: [] },
        qc: { decisions: 10, passes: 9, reworks: 1, passRatePct: 90 },
        bay: { appointments: 8, totalBayMinutes: 960, averageBayMinutes: 120 },
        technicians: [
          { technicianId: 't1', name: 'Khalid', appointments: 4, bayMinutes: 480, hours: 8 },
          { technicianId: 't2', name: 'Nora', appointments: 4, bayMinutes: 480, hours: 8.5 },
        ],
        diagnostics: { rateBps: 1500, subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
      })
    renderWithProviders(<WorkshopReports />, { role: 'owner' })
    expect(await screen.findByText('QC pass rate')).toBeInTheDocument()
    expect(screen.getByText('90.0%')).toBeInTheDocument()
    expect(screen.getByText(/120 /)).toBeInTheDocument()
    // Technician hours summed server-side (8 + 8.5).
    expect(screen.getByText(/16\.5 /)).toBeInTheDocument()
    // The gap banner is gone in live mode.
    expect(screen.queryByText(/Awaiting GET \/reports\/workshop/)).toBeNull()
  })
})

/* ------------------------------------------------------------ OBDDiagnostics */

describe('OBDDiagnostics — live commands and integration status', () => {
  beforeEach(() => {
    wire.diagIntegrations = () =>
      Promise.resolve({
        integrations: [
          {
            id: 'obd-bridge',
            configured: false,
            requires: ['OBD_BRIDGE_URL'],
            state: 'EXTERNAL_DEPENDENCY',
            dependency: 'the OBD bridge',
          },
        ],
      })
    wire.diagReadings = () => Promise.resolve({ rows: [] })
  })

  it('renders the EXTERNAL_DEPENDENCY banner from diagnostics.integrations', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    expect(
      await screen.findByText(/The OBD bridge is not configured in this deployment/)
    ).toBeInTheDocument()
  })

  it('handles a 503 from a device command as the honest bridge-not-connected state', async () => {
    const user = userEvent.setup()
    wire.diagCommand = () => Promise.reject(dep503('The OBD bridge is not connected.'))
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await user.click(await screen.findByRole('button', { name: /Re-scan/ }))
    expect(await screen.findByText('OBD bridge not connected')).toBeInTheDocument()
  })

  it('shows the per-device DTC readings from diagnostics.readings', async () => {
    wire.diagReadings = () =>
      Promise.resolve({
        rows: [
          {
            _id: 'r1',
            deviceId: 'OBD-014',
            deviceCode: 'OBD-014',
            dtc: 'P0301',
            desc: 'Cylinder 1 misfire',
            severity: 'high',
            source: 'scan',
            cleared: false,
            at: '2026-08-10',
            mock: true,
          },
        ],
      })
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    expect(await screen.findByText('P0301')).toBeInTheDocument()
    expect(screen.getByText('Cylinder 1 misfire')).toBeInTheDocument()
  })
})

/* ----------------------------------------------------------- CustomerApproval */

describe('CustomerApproval — live OTP e-signature (estimateOtp)', () => {
  /* The signature step belongs to an estimate the server has: a link whose id
   * the server does not know has nothing to sign (SAL-12). Every test in
   * this block is about the code, so the estimate is served. */
  beforeEach(() => {
    wire.estimateGet = (id) =>
      id === 'EST-9001'
        ? Promise.resolve({
            _id: 'id-EST-9001',
            id: 'EST-9001',
            cust: 'Test Customer',
            veh: 'Toyota Camry 2024',
            amount: 'SAR 500.00',
            totalHalalas: 50_000,
            _version: 3,
            status: 'sent',
            validUntil: null,
          })
        : Promise.reject(new RepositoryError('not_found' as never, `No record with id "${id}".`))
  })

  it('handles the SMS 503 as the honest not-connected state', async () => {
    const user = userEvent.setup()
    wire.otpRequest = () => Promise.reject(dep503('SMS provider is not configured.'))
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    expect(await screen.findByText('SMS not connected')).toBeInTheDocument()
  })

  it('completes the sign-off when the code verifies and a signature is captured', async () => {
    const user = userEvent.setup()
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    const verify = vi.fn(() => Promise.resolve({ verified: true }))
    wire.otpVerify = verify
    const sign = vi.fn(() => Promise.resolve({ signed: true }))
    wire.otpSign = sign
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    const input = await screen.findByPlaceholderText('One-time code')
    await user.type(input, '123456')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    /* The code is sent with the challenge the request returned: the server
     * binds each approval code to one estimate and checks the pair (DEF-004). */
    expect(verify).toHaveBeenCalledWith(expect.any(String), 'c1', '123456')
    /* A proven code signs nothing by itself: the signature step follows, and
     * the sign call carries the proven challenge with the captured signature. */
    expect(await screen.findByText('Code confirmed. Add your signature, then approve.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Type' }))
    await user.type(screen.getByPlaceholderText('Type your full name'), 'Test Customer')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Approve and sign/ }))
    expect(sign).toHaveBeenCalledWith(expect.any(String), {
      challengeId: 'c1',
      version: 3,
      totalHalalas: 50_000,
      signatureShape: 'typed',
      fullName: 'Test Customer',
      consent: true,
    })
    expect(await screen.findByText('Signed and authorised')).toBeInTheDocument()
  })

  /* After signing, the screen refetches the estimate, which now carries
   * `customerSignedAt`. The person who just signed must still see the
   * confirmation, not the "already signed" notice meant for a later visit. */
  it('keeps the confirmation after the refetch shows the estimate signed', async () => {
    const user = userEvent.setup()
    let signed = false
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9001',
        id: 'EST-9001',
        cust: 'Test Customer',
        veh: 'Toyota Camry 2024',
        amount: 'SAR 500.00',
        totalHalalas: 50_000,
        _version: signed ? 4 : 3,
        status: 'sent',
        validUntil: null,
        ...(signed ? { customerSignedAt: '2026-12-09T10:00:00Z', customerSignatureChannel: 'otp' } : {}),
      })
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    wire.otpVerify = () => Promise.resolve({ verified: true, challengeId: 'c1' })
    wire.otpSign = () => {
      signed = true
      return Promise.resolve({ signed: true })
    }
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '123456')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    await user.click(await screen.findByRole('tab', { name: 'Type' }))
    await user.type(screen.getByPlaceholderText('Type your full name'), 'Test Customer')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Approve and sign/ }))
    expect(await screen.findByText('Signed and authorised')).toBeInTheDocument()
    expect(screen.queryByText('This estimate has already been signed by the customer.')).toBeNull()
  })

  /* The estimate was repriced while the customer was signing. The signature
   * must name what they were shown, the refusal must not read as "signed", and
   * the new total must be on screen before they start again. */
  it('says the estimate changed, shows the new total and signs nothing', async () => {
    const user = userEvent.setup()
    let revised = false
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9001',
        id: 'EST-9001',
        cust: 'Test Customer',
        veh: 'Toyota Camry 2024',
        amount: revised ? 'SAR 900.00' : 'SAR 500.00',
        totalHalalas: revised ? 90_000 : 50_000,
        _version: revised ? 4 : 3,
        status: 'sent',
        validUntil: null,
      })
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    wire.otpVerify = () => Promise.resolve({ verified: true, challengeId: 'c1' })
    const sign = vi.fn(() => {
      revised = true
      return Promise.reject(new RepositoryError('version_conflict', 'This estimate changed.', { status: 409 }))
    })
    wire.otpSign = sign
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '123456')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    await user.click(await screen.findByRole('tab', { name: 'Type' }))
    await user.type(screen.getByPlaceholderText('Type your full name'), 'Test Customer')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Approve and sign/ }))

    expect(
      await screen.findByText('This estimate changed while you were signing. Check the new total, then send a new code.'),
    ).toBeInTheDocument()
    expect(sign).toHaveBeenCalledWith('id-EST-9001', expect.objectContaining({ version: 3, totalHalalas: 50_000 }))
    expect(screen.getByText(/900\.00\s*SAR/)).toBeInTheDocument()
    expect(screen.queryByText('Signed and authorised')).toBeNull()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeEnabled()
    /* The signature was for the old estimate, so it is not carried over. */
    await user.click(screen.getByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '654321')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    await user.click(await screen.findByRole('tab', { name: 'Type' }))
    expect(screen.getByPlaceholderText('Type your full name')).toHaveValue('')
  })

  /* The server answers a wrong code with 401 and a dead challenge with 410,
   * each carrying `{ verified: false, reason }`; estimateOtp.verify resolves
   * with that verdict (tests/unit/estimate-otp-api.test.ts pins the
   * transport). These pin what the customer then sees. */
  it('a wrong code keeps the input and says how many attempts remain', async () => {
    const user = userEvent.setup()
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    wire.otpVerify = () => Promise.resolve({ verified: false, reason: 'wrong_code', attemptsLeft: 2 })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '000000')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    expect(await screen.findByText(/The code did not match\. Attempts left: 2/)).toBeInTheDocument()
    // Never the raw machine token.
    expect(screen.queryByText(/wrong_code/)).toBeNull()
    expect(screen.getByPlaceholderText('One-time code')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
  })

  it('an expired challenge says so and offers a new code', async () => {
    const user = userEvent.setup()
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    wire.otpVerify = () => Promise.resolve({ verified: false, reason: 'expired' })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '123456')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    expect(await screen.findByText('This code has expired. Send a new one.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeEnabled()
    expect(screen.queryByPlaceholderText('One-time code')).toBeNull()
  })

  it('keeps Verify code disabled for a code shorter than the server accepts', async () => {
    const user = userEvent.setup()
    wire.otpRequest = () =>
      Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    wire.otpVerify = vi.fn(() => Promise.resolve({ verified: true }))
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9001',
    })
    await user.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    await user.type(await screen.findByPlaceholderText('One-time code'), '123')
    expect(screen.getByRole('button', { name: /Verify code/ })).toBeDisabled()
    await user.type(screen.getByPlaceholderText('One-time code'), '4')
    expect(screen.getByRole('button', { name: /Verify code/ })).toBeEnabled()
    expect(wire.otpVerify).not.toHaveBeenCalled()
  })

  it('says the link carries no estimate rather than offering a signature for nothing', async () => {
    wire.otpRequest = () => Promise.resolve({ challengeId: '', expiresAt: '', destination: '' })
    renderWithProviders(<CustomerApproval />, { role: 'customer' })
    /* SAL-12: without an estimate there is nothing to sign, so there is no
     * signature step to offer and no work to approve. */
    expect(await screen.findByText('No estimate attached')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).not.toBeInTheDocument()
  })
})

describe('CustomerApproval — the linked estimate itself (estimates.get)', () => {
  it('shows the real customer, vehicle and server-computed total for the linked estimate', async () => {
    wire.estimateGet = (id) =>
      id === 'EST-9010'
        ? Promise.resolve({
            _id: 'id-EST-9010',
            id: 'EST-9010',
            cust: 'Fatima Al-Zahrani',
            veh: 'Lexus ES 350',
            amount: '1,437.50 SAR',
            status: 'sent',
            subtotalHalalas: 125_000,
            taxHalalas: 18_750,
            discountHalalas: 0,
            totalHalalas: 143_750,
            validUntil: null,
          })
        : Promise.reject(new RepositoryError('not_found' as never, `No record with id "${id}".`))
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9010',
    })
    expect(await screen.findByText('Fatima Al-Zahrani · Lexus ES 350')).toBeInTheDocument()
    expect(screen.getByText('Total due')).toBeInTheDocument()
    expect(screen.getByText(/1,437\.50\s*SAR/)).toBeInTheDocument()
    // No trace of the "no estimate attached" legacy copy.
    expect(screen.queryByText(/This link has no estimate attached/)).toBeNull()
  })

  it('allows customer OTP signing when shop-approved but not yet customer-signed', async () => {
    const user = userEvent.setup()
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9011',
        id: 'EST-9011',
        cust: 'Test Customer',
        veh: 'Kia Sportage',
        amount: '500.00 SAR',
        totalHalalas: 50_000,
        _version: 7,
        status: 'approved',
        customerSignedAt: null,
        validUntil: null,
      })
    const otpRequest = vi.fn(() =>
      Promise.resolve({ challengeId: 'c-approved', expiresAt: '2026-12-02T20:00:00Z', destination: '••• 4471' }),
    )
    const otpVerify = vi.fn(() => Promise.resolve({ verified: true }))
    wire.otpRequest = otpRequest
    wire.otpVerify = otpVerify

    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9011',
    })

    expect(
      await screen.findByText('Shop approval is recorded. The customer signature is still required.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Shop approval')).toBeInTheDocument()
    expect(screen.getByText('Customer signature')).toBeInTheDocument()
    expect(screen.getByText('Approved')).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    expect(screen.queryByText('This estimate has already been signed by the customer.')).toBeNull()

    const otpSign = vi.fn(() => Promise.resolve({ signed: true }))
    wire.otpSign = otpSign
    await user.click(screen.getByRole('button', { name: /Send one-time code/ }))
    expect(otpRequest).toHaveBeenCalledWith('id-EST-9011')
    await user.type(await screen.findByPlaceholderText('One-time code'), '123456')
    await user.click(screen.getByRole('button', { name: /Verify code/ }))
    expect(otpVerify).toHaveBeenCalledWith('id-EST-9011', 'c-approved', '123456')
    await user.click(await screen.findByRole('tab', { name: 'Type' }))
    await user.type(screen.getByPlaceholderText('Type your full name'), 'Test Customer')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Approve and sign/ }))
    expect(otpSign).toHaveBeenCalledWith('id-EST-9011', {
      challengeId: 'c-approved',
      version: 7,
      totalHalalas: 50_000,
      signatureShape: 'typed',
      fullName: 'Test Customer',
      consent: true,
    })
    expect(await screen.findByText('Signed and authorised')).toBeInTheDocument()
  })

  it('refuses to sign when customerSignedAt is already recorded', async () => {
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9013',
        id: 'EST-9013',
        cust: 'Test Customer',
        veh: 'Kia Sportage',
        amount: '500.00 SAR',
        status: 'sent',
        customerSignedAt: '2026-12-01T10:30:00.000Z',
        validUntil: null,
      })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9013',
    })
    expect(await screen.findByText('This estimate has already been signed by the customer.')).toBeInTheDocument()
    expect(screen.getByText('Shop approval')).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    /* The status chip and the signature record both say so. */
    expect(screen.getAllByText(/Signed/).length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
  })

  it('refuses to sign a rejected estimate, regardless of OTP configuration', async () => {
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9014',
        id: 'EST-9014',
        cust: 'Test Customer',
        veh: 'Kia Sportage',
        amount: '500.00 SAR',
        status: 'rejected',
        customerSignedAt: null,
        validUntil: null,
      })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9014',
    })
    expect(await screen.findByText('This estimate has already been declined.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
  })

  it('refuses to sign an expired estimate', async () => {
    wire.estimateGet = () =>
      Promise.resolve({
        _id: 'id-EST-9012',
        id: 'EST-9012',
        cust: 'Test Customer',
        veh: 'Kia Sportage',
        amount: '500.00 SAR',
        status: 'sent',
        validUntil: '2020-01-01T00:00:00.000Z',
      })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9012',
    })
    expect(await screen.findByText('This estimate has expired')).toBeInTheDocument()
    expect(screen.getByText('An expired estimate cannot be signed. Ask your advisor for a current one.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
  })

  it('treats an id the server does not have as no estimate at all', async () => {
    wire.estimateGet = (id) => Promise.reject(new RepositoryError('not_found' as never, `No record with id "${id}".`))
    wire.otpRequest = () => Promise.resolve({ challengeId: 'c1', expiresAt: '2026-08-16', destination: '••• 4471' })
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9099',
    })
    /* SAL-12: the server has said there is no such estimate, so there is
     * nothing to sign and nothing to approve. A link whose details merely
     * failed to load is a different case: it can be read again. */
    expect(await screen.findByText('No estimate attached')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).not.toBeInTheDocument()
  })

  it('does not offer a signature while the details have not loaded', async () => {
    wire.estimateGet = () => Promise.reject(new RepositoryError('network_error' as never, 'The server could not be reached.'))
    const request = vi.fn()
    wire.otpRequest = request
    renderWithProviders(<CustomerApproval />, {
      role: 'customer',
      route: '/customer-approval?estimate=EST-9098',
    })
    expect(await screen.findByText('Estimate details are not available here')).toBeInTheDocument()
    /* A signature covers the version and total on screen; with neither there
     * is nothing for the customer to agree to. */
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeDisabled()
    expect(screen.getByText('The estimate has not loaded, so it cannot be signed yet.')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
  })
})

/* ---------------------------------------------- PurchaseAgentPayments
 * Retired here: the screen left purchaseOrders.list for the server-side
 * open-payables report (GET /procurement/reports/open-payables), and its
 * coverage moved with it — tests/purchase-agent-payments.test.tsx pins the
 * two money figures, the supplier-bill boundary and the capture's
 * idempotency key against the shipped reader. */
