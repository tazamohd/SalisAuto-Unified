import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form). */
import { FleetCheckIn } from '@/screens/fleet/FleetCheckIn'
import { FleetEstimate } from '@/screens/fleet/FleetEstimate'
import { FleetRepairQc } from '@/screens/fleet/FleetRepairQc'
import { FleetRelease } from '@/screens/fleet/FleetRelease'
import { FleetManagerHome } from '@/screens/fleet/FleetManagerHome'
import { FleetManagerApprovals } from '@/screens/fleet/FleetManagerApprovals'
import { FleetManagerStatement } from '@/screens/fleet/FleetManagerStatement'
import { FleetFinanceBilling } from '@/screens/fleet/FleetFinanceBilling'
import { FleetManagerShell } from '@/screens/fleet/fleetManagerShell'

/** The fleet flow screens G1–G4, F1–F3 and X1 (`screens/fleet/Fleet*.tsx`).
 *  The server's answers are mocked at the repository seam, so what is proven
 *  is each screen's own behaviour: only the fleet manager decides, a refusal
 *  blocks in the server's own words, totals come from the server or are
 *  computed, and nothing is sent that the contract forbids. */

const api = vi.hoisted(() => ({
  home: vi.fn(),
  vehicles: vi.fn(),
  garages: vi.fn(),
  createServiceRequest: vi.fn(),
  serviceRequests: vi.fn(),
  cancelServiceRequest: vi.fn(),
  decideWalkIn: vi.fn(),
  approvals: vi.fn(),
  approval: vi.fn(),
  decideApproval: vi.fn(),
  settings: vi.fn(),
  saveSettings: vi.fn(),
  setPickupCode: vi.fn(),
  statements: vi.fn(),
  statement: vi.fn(),
  dispute: vi.fn(),
  pay: vi.fn(),
  account: vi.fn(),
  setReleaseTerms: vi.fn(),
  checkIn: vi.fn(),
  uploadCheckInPhoto: vi.fn(),
  estimateVersions: vi.fn(),
  reviseEstimate: vi.fn(),
  sendExtraWork: vi.fn(),
  sendVersion: vi.fn(),
  qcRounds: vi.fn(),
  recordQcRound: vi.fn(),
  releaseGate: vi.fn(),
  release: vi.fn(),
  collectorCheck: vi.fn(),
  gatePass: vi.fn(),
  requestOverride: vi.fn(),
  billing: vi.fn(),
  decideOverride: vi.fn(),
  issueStatements: vi.fn(),
  allocateNotice: vi.fn(),
  fixAndResubmit: vi.fn(),
  resolveDispute: vi.fn(),
  rejectNotice: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, fleetFlowApi: api }
})

const { RepositoryError } = await import('@/data/repository')
const { FLEET_FLOW_MESSAGES } = await import('@contract')

const ID = (n: number) => `01HZZZZZZZZZZZZZZZZZZZZ${String(n).padStart(3, '0')}`
const NOW = '2026-11-29T08:00:00.000Z'

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  window.localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function account(overrides: Record<string, unknown> = {}) {
  return {
    fleetId: ID(1),
    partnerId: ID(2),
    name: 'Najd Logistics',
    status: 'active',
    creditUsedHalalas: 400_000,
    creditLimitHalalas: 1_000_000,
    onHold: false,
    overdue: false,
    oldestOverdueDays: null,
    autoApprovalLimitHalalas: null,
    poRequired: false,
    releaseMode: 'on_account',
    pickupCodeSet: true,
    ...overrides,
  }
}

/* ═══════════════════════════════════════════════════════════════ G1 */

describe('G1 · Fleet check-in', () => {
  async function fillWalkIn() {
    fireEvent.click(screen.getByRole('tab', { name: 'Walk-in' }))
    fireEvent.change(screen.getByLabelText(/^Plate/), { target: { value: 'ABC 1234' } })
    fireEvent.change(screen.getByLabelText(/^Odometer/), { target: { value: '84500' } })
    fireEvent.change(screen.getByLabelText(/^Driver dropping off/), { target: { value: 'Faisal Al-Otaibi' } })
    fireEvent.change(screen.getByLabelText(/^ID, last 4 digits/), { target: { value: '4821' } })
    fireEvent.change(screen.getByLabelText(/^Fleet complaint/), { target: { value: 'Brake noise' } })
  }
  async function addPhotos(slots: string[]) {
    for (const name of slots) {
      const before = api.uploadCheckInPhoto.mock.calls.length
      const file = new File(['x'], `${name}.jpg`, { type: 'image/jpeg' })
      fireEvent.change(screen.getByLabelText(`Photo · ${name}`), { target: { files: [file] } })
      await waitFor(() => expect(api.uploadCheckInPhoto).toHaveBeenCalledTimes(before + 1))
    }
  }
  const ALL = ['Front', 'Rear', 'Right side', 'Left side', 'Dashboard', 'Existing damage']

  it('keeps the submit disabled until all six photos are uploaded, then sends a walk-in with no request id', async () => {
    let n = 0
    api.uploadCheckInPhoto.mockImplementation(async () => ({ id: ID(300 + n++) }))
    api.checkIn.mockResolvedValue({ jobCardId: ID(5), jobCode: 'JC-2026-04500', status: 'awaiting_fleet_confirmation', serviceRequestId: null, fleetId: ID(1), fleetNotified: true })
    api.account.mockResolvedValue(account())
    renderScreen(FleetCheckIn, { role: 'frontdesk', route: '/fleet-check-in' })

    await fillWalkIn()
    const submit = screen.getByRole('button', { name: /Open job card and ask the fleet to confirm/ })
    expect(submit).toBeDisabled()
    await addPhotos(ALL.slice(0, 5))
    expect(submit).toBeDisabled()
    await addPhotos(ALL.slice(5))
    await waitFor(() => expect(submit).toBeEnabled())

    fireEvent.click(submit)
    await waitFor(() => expect(api.checkIn).toHaveBeenCalledTimes(1))
    const body = api.checkIn.mock.calls[0]![0]
    expect(body.serviceRequestId).toBeNull()
    expect(body.photos.map((p: { slot: string }) => p.slot).sort()).toEqual(['dashboard', 'existing_damage', 'front', 'left', 'rear', 'right'])
    expect(body.dropOffDriverIdLast4).toBe('4821')

    /* A walk-in on a fleet register: no estimate until the fleet confirms. */
    expect(await screen.findByTestId('fleet-walk-in-note')).toHaveTextContent(/No estimate is sent until the fleet confirms/)
    expect(await screen.findByTestId('fleet-account')).toHaveTextContent('Najd Logistics')
  })

  it('shows the server refusal for a missing photo in the server’s own words', async () => {
    api.uploadCheckInPhoto.mockResolvedValue({ id: ID(300) })
    api.checkIn.mockRejectedValue(
      new RepositoryError('rule_violated', FLEET_FLOW_MESSAGES.photosMissing.en, { status: 422, field: 'photos', messages: FLEET_FLOW_MESSAGES.photosMissing }),
    )
    renderScreen(FleetCheckIn, { role: 'frontdesk', route: '/fleet-check-in' })
    await fillWalkIn()
    await addPhotos(ALL)
    const submit = screen.getByRole('button', { name: /Open job card and ask the fleet to confirm/ })
    await waitFor(() => expect(submit).toBeEnabled())
    fireEvent.click(submit)
    expect(await screen.findByTestId('fleet-refusal-photosMissing')).toHaveTextContent(FLEET_FLOW_MESSAGES.photosMissing.en)
  })
})

/* ═══════════════════════════════════════════════════════════════ G2 */

describe('G2 · Fleet estimate', () => {
  function version(overrides: Record<string, unknown> = {}) {
    return {
      id: ID(10),
      estimateId: ID(9),
      jobCardId: ID(5),
      versionNo: 1,
      supplementary: false,
      status: 'decided',
      note: null,
      sentAt: NOW,
      decidedAt: NOW,
      createdAt: NOW,
      createdBy: null,
      lines: [
        { id: ID(11), versionId: ID(10), estimateId: ID(9), type: 'part', description: 'Front brake pads', descriptionAr: null, qty: 1, unitHalalas: 80_000, totalHalalas: 80_000, partSku: null, decision: 'approved', approvedHalalas: null, reason: null, photoCount: 0, rework: false, recommendNextVisit: false, sort: 1 },
        { id: ID(12), versionId: ID(10), estimateId: ID(9), type: 'labour', description: 'Fit pads', descriptionAr: null, qty: 1, unitHalalas: 20_000, totalHalalas: 20_000, partSku: null, decision: 'approved', approvedHalalas: null, reason: null, photoCount: 0, rework: false, recommendNextVisit: false, sort: 2 },
      ],
      totals: {
        requested: { subtotalHalalas: 100_000, vatHalalas: 15_000, totalHalalas: 115_000 },
        approved: { subtotalHalalas: 100_000, vatHalalas: 15_000, totalHalalas: 115_000 },
      },
      approvals: [{ id: ID(20), versionId: ID(10), lineIds: [ID(11), ID(12)], userId: ID(30), at: NOW, channel: 'auto', note: null }],
      ...overrides,
    }
  }

  it('offers no approve or reject control for a fleet version, labels the auto channel and links to the work', async () => {
    api.estimateVersions.mockResolvedValue({ rows: [version()] })
    renderScreen(FleetEstimate, { role: 'advisor', route: `/fleet-estimate?estimate=${ID(9)}` })

    const totals = await screen.findByTestId('fleet-approved-totals')
    expect(totals).toHaveTextContent(/1,150\.00/)
    expect(screen.getAllByText('Channel: auto').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /approve|reject/i })).toBeNull()
    expect(screen.getByRole('link', { name: /Start approved work/ })).toHaveAttribute('href', `/fleet-repair-qc?job=${ID(5)}&estimate=${ID(9)}`)
  })

  it('shows the approval rules with the fleet’s limit, and says extra work always needs a new approval', async () => {
    api.estimateVersions.mockResolvedValue({ rows: [version({ status: 'sent', approvals: [], lines: [] })] })
    api.account.mockResolvedValue(account({ autoApprovalLimitHalalas: 500_000 }))
    renderScreen(FleetEstimate, { role: 'advisor', route: `/fleet-estimate?estimate=${ID(9)}&fleet=${ID(1)}` })

    const rules = await screen.findByTestId('fleet-rules')
    await waitFor(() => expect(rules).toHaveTextContent(/5,000\.00/))
    expect(rules).toHaveTextContent(/Extra work found during repair always needs a new approval/)
    expect(screen.queryByRole('link', { name: /Start approved work/ })).toBeNull()
  })
})

/* ═══════════════════════════════════════════════════════════════ G3 */

describe('G3 · Fleet repair and QC', () => {
  const passAll = async () => {
    for (const name of ['Road test', 'No warning lights', 'Fluid levels correct', 'Wheel nuts torqued to spec', 'No leaks', 'Clean, no new damage']) {
      fireEvent.click(within(screen.getByRole('radiogroup', { name: new RegExp(name) })).getByLabelText('Pass'))
    }
  }

  it('needs all six items marked and sends a clean pass with no rework', async () => {
    api.qcRounds.mockResolvedValue({ rows: [] })
    api.recordQcRound.mockResolvedValue({ round: { id: ID(40), jobCardId: ID(5), roundNo: 1, items: {}, passed: true, recordedBy: null, recordedAt: NOW }, reworkRequired: false, reworkLineIds: [], stage: 'ready' })
    renderScreen(FleetRepairQc, { role: 'qc', route: `/fleet-repair-qc?job=${ID(5)}` })

    const record = await screen.findByRole('button', { name: /Record the quality check/ })
    expect(record).toBeDisabled()
    expect(screen.getByText('Rework is never billed')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ready for release/ })).toBeNull()

    await passAll()
    await waitFor(() => expect(record).toBeEnabled())
    fireEvent.click(record)
    await waitFor(() => expect(api.recordQcRound).toHaveBeenCalledTimes(1))
    const [jobId, body] = api.recordQcRound.mock.calls[0]!
    expect(jobId).toBe(ID(5))
    expect(body.items).toHaveLength(6)
    expect(body.items.every((item: { pass: boolean }) => item.pass)).toBe(true)
    expect(body.rework).toBeUndefined()
  })

  it('requires a reason for a failed item and sends rework lines with the round', async () => {
    api.qcRounds.mockResolvedValue({ rows: [] })
    api.recordQcRound.mockResolvedValue({ round: { id: ID(41), jobCardId: ID(5), roundNo: 1, items: {}, passed: false, recordedBy: null, recordedAt: NOW }, reworkRequired: true, reworkLineIds: [ID(50)], stage: 'rework' })
    renderScreen(FleetRepairQc, { role: 'qc', route: `/fleet-repair-qc?job=${ID(5)}` })

    const record = await screen.findByRole('button', { name: /Record the quality check/ })
    for (const name of ['Road test', 'No warning lights', 'Fluid levels correct', 'Wheel nuts torqued to spec', 'No leaks']) {
      fireEvent.click(within(screen.getByRole('radiogroup', { name: new RegExp(name) })).getByLabelText('Pass'))
    }
    fireEvent.click(within(screen.getByRole('radiogroup', { name: /Clean, no new damage/ })).getByLabelText('Fail'))
    expect(record).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/^Reason · Clean, no new damage/), { target: { value: 'Scratch on the left door' } })
    fireEvent.click(screen.getByRole('button', { name: /Add a rework line/ }))
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Polish the left door' } })
    await waitFor(() => expect(record).toBeEnabled())
    fireEvent.click(record)

    await waitFor(() => expect(api.recordQcRound).toHaveBeenCalledTimes(1))
    const body = api.recordQcRound.mock.calls[0]![1]
    expect(body.items.find((item: { key: string }) => item.key === 'clean_no_new_damage')).toEqual({ key: 'clean_no_new_damage', pass: false, reason: 'Scratch on the left door' })
    expect(body.rework).toEqual([{ type: 'labour', description: 'Polish the left door', qty: 1 }])
    expect(await screen.findByText('Back for rework')).toBeInTheDocument()
  })

  it('offers release only after the latest round passed', async () => {
    api.qcRounds.mockResolvedValue({ rows: [{ id: ID(42), jobCardId: ID(5), roundNo: 1, items: {}, passed: true, recordedBy: null, recordedAt: NOW }] })
    renderScreen(FleetRepairQc, { role: 'qc', route: `/fleet-repair-qc?job=${ID(5)}` })
    expect(await screen.findByRole('link', { name: /Ready for release/ })).toHaveAttribute('href', `/fleet-release?job=${ID(5)}`)
  })
})

/* ═══════════════════════════════════════════════════════════════ G4 */

describe('G4 · Fleet release', () => {
  function release(overrides: Record<string, unknown> = {}) {
    return {
      jobCardId: ID(5),
      jobCode: 'JC-2026-04500',
      fleetId: ID(1),
      releaseMode: 'on_account',
      canRelease: true,
      checks: [
        { key: 'lines_decided', ok: true, blockingReason: null, blockingReasonAr: null },
        { key: 'qc_passed', ok: true, blockingReason: null, blockingReasonAr: null },
        { key: 'parts_issued', ok: true, blockingReason: null, blockingReasonAr: null },
        { key: 'fleet_credit', ok: true, blockingReason: null, blockingReasonAr: null },
      ],
      invoiceTotalHalalas: 115_000,
      creditUsedAfterHalalas: 515_000,
      creditLimitHalalas: 1_000_000,
      overLimitHalalas: 0,
      options: [],
      override: null,
      dropOffDriverName: 'Faisal Al-Otaibi',
      ...overrides,
    }
  }
  async function collector(code: string) {
    fireEvent.change(await screen.findByLabelText(/^Driver collecting/), { target: { value: 'Salem Al-Harbi' } })
    fireEvent.change(screen.getByLabelText(/^ID, last 4 digits/), { target: { value: '9012' } })
    fireEvent.change(screen.getByLabelText(/^Fleet pickup code/), { target: { value: code } })
  }

  it('shows the computed available credit and a wrong pickup code blocks in the server’s words', async () => {
    api.release.mockResolvedValue(release())
    api.account.mockResolvedValue(account())
    api.gatePass.mockRejectedValue(
      new RepositoryError('rule_violated', FLEET_FLOW_MESSAGES.pickupCodeWrong.en, { status: 422, field: 'pickupCode', messages: FLEET_FLOW_MESSAGES.pickupCodeWrong }),
    )
    renderScreen(FleetRelease, { role: 'frontdesk', route: `/fleet-release?job=${ID(5)}` })

    /* 10,000.00 limit − 5,150.00 used after this invoice = 4,850.00 available. */
    expect(await screen.findByText(/Credit available after this invoice/)).toBeInTheDocument()
    expect(screen.getAllByText(/4,850\.00/).length).toBeGreaterThan(0)

    await collector('000000')
    fireEvent.click(screen.getByRole('button', { name: /Issue gate pass on account/ }))
    expect(await screen.findByTestId('fleet-refusal-pickupCodeWrong')).toHaveTextContent(FLEET_FLOW_MESSAGES.pickupCodeWrong.en)
    expect(api.gatePass).toHaveBeenCalledWith(ID(5), { driverName: 'Salem Al-Harbi', driverIdLast4: '9012', pickupCode: '000000' })
    expect(screen.queryByTestId('fleet-gate-pass')).toBeNull()
  })

  it('issues the gate pass with the collector details when the server accepts', async () => {
    api.release.mockResolvedValue(release())
    api.account.mockResolvedValue(account())
    api.gatePass.mockResolvedValue({ gatePassId: ID(60), gatePassCode: 'GP-2026-0091', collector: { codeMatches: true, differentDriver: true, fleetNotified: false }, invoiceIds: [ID(61)], statementId: null, overrideId: null, fleetNotified: true })
    renderScreen(FleetRelease, { role: 'frontdesk', route: `/fleet-release?job=${ID(5)}` })
    await collector('482915')
    fireEvent.click(screen.getByRole('button', { name: /Issue gate pass on account/ }))
    const done = await screen.findByTestId('fleet-gate-pass')
    expect(done).toHaveTextContent('GP-2026-0091')
    expect(done).toHaveTextContent(/not the driver who dropped the vehicle off/)
  })

  it('asks finance for an override rather than granting one, and the collector form stays hidden while blocked', async () => {
    api.release.mockResolvedValue(
      release({
        canRelease: false,
        checks: [{ key: 'fleet_credit', ok: false, blockingReason: 'Over the credit limit.', blockingReasonAr: 'تجاوز حد الائتمان.' }],
        creditUsedAfterHalalas: 1_150_000,
        overLimitHalalas: 150_000,
        options: ['finance_override', 'take_payment', 'keep_and_notify'],
      }),
    )
    api.account.mockResolvedValue(account())
    api.requestOverride.mockResolvedValue({})
    renderScreen(FleetRelease, { role: 'frontdesk', route: `/fleet-release?job=${ID(5)}` })

    const blocked = await screen.findByTestId('fleet-blocked')
    expect(screen.queryByLabelText(/^Driver collecting/)).toBeNull()
    expect(screen.getByText('Over the credit limit.')).toBeInTheDocument()
    fireEvent.click(within(blocked).getByRole('button', { name: /Ask finance to approve this release/ }))
    const send = within(blocked).getByRole('button', { name: /Send to finance/ })
    expect(send).toBeDisabled()
    fireEvent.change(within(blocked).getByLabelText(/^Why this release should go ahead/), { target: { value: 'Payment is due on Thursday' } })
    fireEvent.click(send)
    await waitFor(() => expect(api.requestOverride).toHaveBeenCalledWith(ID(5), { reason: 'Payment is due on Thursday' }))
    expect(api.decideOverride).not.toHaveBeenCalled()
  })

  it('shows the error state when the release cannot be read', async () => {
    api.release.mockRejectedValue(new RepositoryError('unavailable', 'down', { status: 503 }))
    renderScreen(FleetRelease, { role: 'frontdesk', route: `/fleet-release?job=${ID(5)}` })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})

/* ═══════════════════════════════════════════════════════════════ F1 */

describe('F1 · Fleet manager dashboard', () => {
  const home = {
    fleet: { id: ID(1), name: 'Najd Logistics' },
    kpis: { inGarage: 1, awaitingApproval: 1, readyForPickup: 0, owedHalalas: 230_000, creditLimitHalalas: 1_000_000 },
    vehicles: [
      { jobCardId: ID(5), jobCode: 'JC-2026-04500', plate: 'ABC 1234', vehicleLabel: 'Toyota Hilux', branchId: ID(7), garageName: 'Riyadh North', stage: 'awaiting_approval', action: 'review_approval', versionId: ID(10) },
    ],
    garages: [{ branchId: ID(7), name: 'Riyadh North', count: 1 }],
    walkIns: [],
  }
  function mockAll(settings: Record<string, unknown> = {}) {
    api.home.mockResolvedValue(home)
    api.vehicles.mockResolvedValue([])
    api.garages.mockResolvedValue([])
    api.serviceRequests.mockResolvedValue([])
    api.settings.mockResolvedValue({ autoApprovalEnabled: false, autoApprovalLimitHalalas: null, poRequired: false, pickupCodeSet: false, pickupCodeRotatedAt: null, updatedBy: null, updatedAt: null, ...settings })
  }

  it('starts with auto-approval off and saves a limit that is compared with the total including VAT', async () => {
    mockAll()
    api.saveSettings.mockResolvedValue({})
    renderScreen(FleetManagerHome, { role: 'fleet_manager', route: '/fleet-manager' })

    const toggle = await screen.findByRole('checkbox', { name: /Approve estimates automatically up to my limit/ })
    expect(toggle).not.toBeChecked()
    expect(screen.getByText(/The limit is compared with the estimate total including VAT/)).toBeInTheDocument()

    fireEvent.click(toggle)
    const save = screen.getByRole('button', { name: /Save settings/ })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/^Auto-approval limit \(SAR, including VAT\)/), { target: { value: '5000' } })
    await waitFor(() => expect(save).toBeEnabled())
    fireEvent.click(save)
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith({ autoApprovalEnabled: true, autoApprovalLimitHalalas: 500_000, poRequired: false }))
  })

  it('links a vehicle waiting for approval to its estimate in the fleet portal', async () => {
    mockAll()
    renderScreen(FleetManagerHome, { role: 'fleet_manager', route: '/fleet-manager' })
    const review = await screen.findByRole('link', { name: /Review/ })
    expect(review).toHaveAttribute('href', `/fleet-manager/approvals?id=${ID(10)}`)
  })
})

/* ═══════════════════════════════════════════════════════════════ F2 */

describe('F2 · Fleet approvals', () => {
  function line(n: number, description: string, total: number, recommended = false) {
    return { lineId: ID(n), description, descriptionAr: null, type: 'part', qty: 1, partsHalalas: total, labourHalalas: 0, totalHalalas: total, photoMediaIds: [], recommended, decision: 'pending', reason: null }
  }
  const item = { versionId: ID(10), estimateId: ID(9), jobCardId: ID(5), jobCode: 'JC-2026-04500', plate: 'ABC 1234', vehicleLabel: 'Toyota Hilux', garageName: 'Riyadh North', kind: 'estimate', versionNo: 1, totalHalalas: 115_000, aboveLimit: true, sentAt: NOW, reminderDue: false }
  const detail = {
    item,
    garageNote: null,
    lines: [line(11, 'Front brake pads', 50_000), line(12, 'Rear shock absorbers', 30_000, true), line(13, 'Wiper blades', 20_000)],
    totals: { requested: { subtotalHalalas: 100_000, vatHalalas: 15_000, totalHalalas: 115_000 }, approved: { subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 } },
    autoApprovalLimitHalalas: null,
    versions: [{ versionId: ID(10), versionNo: 1, status: 'sent', supplementary: false }],
    history: [],
  }

  it('approves the ticked lines only, computing what you approve and never taking an amount', async () => {
    api.approvals.mockResolvedValue([item])
    api.approval.mockResolvedValue(detail)
    api.decideApproval.mockResolvedValue({ versionId: ID(10), action: 'approve_selected', decidedAt: NOW, approvedLineIds: [ID(11), ID(13)], rejectedLineIds: [ID(12)], totals: detail.totals, replayed: false })
    renderScreen(FleetManagerApprovals, { role: 'fleet_manager', route: `/fleet-manager/approvals?id=${ID(10)}` })

    const panel = await screen.findByTestId('fleet-approval-detail')
    /* The recommended line starts unticked; the other two are ticked. */
    expect(within(panel).getByRole('checkbox', { name: /Front brake pads/ })).toBeChecked()
    expect(within(panel).getByRole('checkbox', { name: /Rear shock absorbers/ })).not.toBeChecked()
    expect(within(panel).getByRole('checkbox', { name: /Wiper blades/ })).toBeChecked()
    /* Ticked 500.00 + 200.00 = 700.00, VAT 105.00, total 805.00. */
    const approve = within(panel).getByRole('region', { name: 'You approve' })
    expect(approve).toHaveTextContent(/700\.00/)
    expect(approve).toHaveTextContent(/105\.00/)
    expect(approve).toHaveTextContent(/805\.00/)
    /* The only free text is the note: no adjusted amount can be typed. */
    expect(within(panel).getAllByRole('textbox')).toHaveLength(1)

    fireEvent.click(within(panel).getByRole('button', { name: /Approve selected lines/ }))
    await waitFor(() => expect(api.decideApproval).toHaveBeenCalledWith(ID(10), { action: 'approve_selected', lineIds: [ID(11), ID(13)] }))
  })

  it('asks for a revision only with a note, in the contract’s wording', async () => {
    api.approvals.mockResolvedValue([item])
    api.approval.mockResolvedValue(detail)
    renderScreen(FleetManagerApprovals, { role: 'fleet_manager', route: `/fleet-manager/approvals?id=${ID(10)}` })
    const panel = await screen.findByTestId('fleet-approval-detail')
    fireEvent.click(within(panel).getByRole('button', { name: /Ask for a revision/ }))
    expect(await within(panel).findByRole('alert')).toHaveTextContent(FLEET_FLOW_MESSAGES.revisionNeedsNote.en)
    expect(api.decideApproval).not.toHaveBeenCalled()
  })
})

/* ═══════════════════════════════════════════════════════════════ F3 */

describe('F3 · Fleet statement and payment', () => {
  const summary = {
    id: ID(70), code: 'ST-2026-10', fleetId: ID(1), month: '2026-10', periodStart: '2026-10-01', periodEnd: '2026-10-31', issuedAt: NOW, dueDate: '2026-11-30',
    openingHalalas: 0, invoiced: { count: 1, totalHalalas: 115_000 }, creditNotes: { count: 0, totalHalalas: 0 }, paymentsHalalas: 0,
    balanceDueHalalas: 115_000, overdueHalalas: 0, overdueDays: null,
  }
  const view = {
    ...summary,
    invoices: [
      { invoiceId: ID(71), code: 'INV-2026-0412', issueDate: '2026-10-20', dueDate: '2026-11-30', plate: 'ABC 1234', garageName: 'Riyadh North', jobCode: 'JC-2026-04500', totalHalalas: 115_000, balanceHalalas: 115_000, zatcaStatus: 'cleared', paymentStatus: 'unpaid', creditNoteCode: null, dispute: null },
    ],
  }

  it('sends the payment with the server-computed amount mode and shows the failure when SADAD or mada is not connected', async () => {
    api.statements.mockResolvedValue([summary])
    api.statement.mockResolvedValue(view)
    api.pay.mockRejectedValue(new RepositoryError('external_dependency_unavailable', 'gateway', { status: 503, messages: { en: 'The payment service is not configured yet.', ar: 'خدمة الدفع غير مهيأة بعد.' } }))
    renderScreen(FleetManagerStatement, { role: 'fleet_manager', route: '/fleet-manager/statement' })

    const panel = await screen.findByTestId('fleet-payment')
    const confirm = within(panel).getByRole('button', { name: /Confirm payment/ })
    expect(confirm).toBeDisabled()
    fireEvent.change(within(panel).getByLabelText(/^Transfer reference/), { target: { value: 'TR-88231' } })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    await waitFor(() => expect(api.pay).toHaveBeenCalledWith({ statementId: ID(70), amountMode: 'full', method: 'bank_transfer', reference: 'TR-88231' }))
    expect(await within(panel).findByRole('alert')).toBeInTheDocument()
  })

  it('lets the fleet dispute a cleared invoice without editing it', async () => {
    api.statements.mockResolvedValue([summary])
    api.statement.mockResolvedValue(view)
    api.dispute.mockResolvedValue({ id: ID(80), invoiceId: ID(71), reasonCode: 'billed_twice', note: 'Billed on two statements', amountHalalas: null, status: 'open', outcome: null, resolutionNote: null, creditNoteId: null })
    renderScreen(FleetManagerStatement, { role: 'fleet_manager', route: '/fleet-manager/statement' })

    fireEvent.click(await screen.findByRole('button', { name: /^Dispute/ }))
    fireEvent.click(await screen.findByRole('radio', { name: /Billed twice/ }))
    fireEvent.change(screen.getByLabelText(/^What is wrong/), { target: { value: 'Billed on two statements' } })
    fireEvent.click(screen.getByRole('button', { name: /Send dispute/ }))
    await waitFor(() => expect(api.dispute).toHaveBeenCalledWith(ID(71), { invoiceLineId: null, reasonCode: 'billed_twice', note: 'Billed on two statements' }))
  })
})

/* ═══════════════════════════════════════════════════════════════ X1 */

describe('X1 · Finance fleet billing', () => {
  it('lets finance allow a release override once, and records nothing else', async () => {
    api.billing.mockResolvedValue({
      kpis: { owedHalalas: 230_000, overdueHalalas: 0, overdueFleetCount: 0, awaitingZatcaCount: 0, rejectedCount: 0 },
      invoices: [],
      aging: [],
      overrides: [
        { id: ID(90), code: 'OV-2026-0007', jobCardId: ID(5), jobCode: 'JC-2026-04500', fleetId: ID(1), fleetName: 'Najd Logistics', invoiceTotalHalalas: 115_000, overLimitHalalas: 15_000, overdueDays: null, onHold: false, reason: 'Payment is due Thursday', status: 'pending', requestedBy: 'Lama Al-Shehri', requestedAt: NOW, decidedBy: null, decidedAt: null, decisionNote: null },
      ],
      disputes: [],
      paymentNotices: [],
    })
    api.decideOverride.mockResolvedValue({})
    renderScreen(FleetFinanceBilling, { role: 'accountant', route: '/fleet-billing' })

    expect(await screen.findByText('JC-2026-04500')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Allow once/ }))
    await waitFor(() => expect(api.decideOverride).toHaveBeenCalledWith(ID(90), { decision: 'allow_once' }))
  })

  it('shows the error state when billing cannot be read', async () => {
    api.billing.mockRejectedValue(new RepositoryError('unavailable', 'down', { status: 503 }))
    renderScreen(FleetFinanceBilling, { role: 'accountant', route: '/fleet-billing' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})

/* ═══════════════════════════════════════════════════ live defects */

describe('Fleet live fixes', () => {
  it('G4 without a job offers a way to the job cards instead of a dead end', () => {
    renderScreen(FleetRelease, { role: 'frontdesk', route: '/fleet-release' })
    const link = screen.getByTestId('fleet-release-job-list')
    expect(link).toHaveAttribute('href', '/job-cards')
    expect(link.className).toContain('min-h-11')
  })

  it('the fleet portal chrome lifts every header, tab and rail control to 44px', () => {
    renderScreen(() => <FleetManagerShell><p>body</p></FleetManagerShell>, { role: 'fleet_manager', route: '/fleet-manager' })
    const frame = document.querySelector('[data-shell="portal"]')!.parentElement!
    for (const rule of ['[&_header_a]:min-h-11', '[&_header_button]:min-h-11', '[&_header_button]:min-w-11', '[&_nav_a]:min-h-11', '[&_nav_a]:min-w-11']) {
      expect(frame.className).toContain(rule)
    }
  })

  it('F2 shows a localized not-found state with a way back when the estimate is a 404, not a skeleton', async () => {
    api.approvals.mockResolvedValue([])
    api.approval.mockRejectedValue(new RepositoryError('not_found', 'missing', { status: 404 }))
    renderScreen(FleetManagerApprovals, { role: 'fleet_manager', route: `/fleet-manager/approvals?id=${ID(10)}` })
    const state = await screen.findByTestId('fleet-not-found')
    expect(within(state).getByRole('link')).toHaveAttribute('href', '/fleet-manager/approvals')
    expect(api.approval).toHaveBeenCalledTimes(1)
  })

  it('G3 keeps "Ready for release" a disabled button (stage gate) until a round passes, then a focusable link', async () => {
    api.qcRounds.mockResolvedValue({ rows: [] })
    renderScreen(FleetRepairQc, { role: 'qc', route: `/fleet-repair-qc?job=${ID(5)}` })
    expect(await screen.findByRole('button', { name: /Ready for release/ })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Ready for release/ })).toBeNull()
  })

  it('F3 radio rows show a visible focus ring on the row when the native radio is focused, and stay in the tab order', async () => {
    api.statements.mockResolvedValue([view0()])
    api.statement.mockResolvedValue({ ...view0(), invoices: [] })
    renderScreen(FleetManagerStatement, { role: 'fleet_manager', route: '/fleet-manager/statement' })
    const panel = await screen.findByTestId('fleet-payment')
    for (const radio of within(panel).getAllByRole('radio')) {
      expect(radio).not.toBeDisabled()
      expect(radio).not.toHaveAttribute('tabindex', '-1')
      expect(radio.closest('label')!.className).toContain('has-[:focus-visible]:outline-salis-blue')
    }
  })
})

function view0() {
  return {
    id: ID(70), code: 'ST-2026-10', fleetId: ID(1), month: '2026-10', periodStart: '2026-10-01', periodEnd: '2026-10-31', issuedAt: NOW, dueDate: '2026-11-30',
    openingHalalas: 0, invoiced: { count: 1, totalHalalas: 115_000 }, creditNotes: { count: 0, totalHalalas: 0 }, paymentsHalalas: 0,
    balanceDueHalalas: 115_000, overdueHalalas: 0, overdueDays: null,
  }
}
