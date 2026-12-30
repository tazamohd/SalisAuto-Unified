import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form). */
import { InsuranceJobClaim } from '@/screens/insurance/InsuranceJobClaim'
import { InsurerReview } from '@/screens/insurance/InsurerReview'
import { InsuranceSettlement } from '@/screens/insurance/InsuranceSettlement'
import { CustomerClaimTracker } from '@/screens/insurance/CustomerClaimTracker'
import { canScreen } from '@/data/rbac'

/** The insurance payer flow screens I1–I4. The server's answers are mocked at
 *  the repository seam, so what is proven is the screens' own behaviour: only
 *  the insurer decides lines, every line is decided before a decision is sent,
 *  Najm is shown unverified, totals come from the server or the contract's
 *  rules and are never typed, a cleared invoice offers no edit, and a deductible
 *  payment that the server refuses is never shown as made. */

const api = vi.hoisted(() => ({
  jobPayer: vi.fn(),
  getJobClaim: vi.fn(),
  saveJobClaim: vi.fn(),
  submitJobClaim: vi.fn(),
  insurerQueue: vi.fn(),
  insurerReview: vi.fn(),
  insurerDecide: vi.fn(),
  settlement: vi.fn(),
  createRemittance: vi.fn(),
  shortPay: vi.fn(),
  customerClaim: vi.fn(),
  payDeductible: vi.fn(),
  collectDeductible: vi.fn(),
}))
const rows = vi.hoisted(() => ({ jobs: [], partners: [] }) as Record<string, Record<string, unknown>[]>)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, insuranceFlowApi: api }
})
const mediaPaths = vi.hoisted(() => [] as (string | undefined)[])
vi.mock('@/data/useAuthenticatedMedia', () => ({
  useAuthenticatedMediaUrl: (path: string | undefined) => {
    mediaPaths.push(path)
    return { src: null, error: false }
  },
}))
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({ data: rows[key] ?? [], isLoading: false, isError: false, error: null, refetch: () => undefined }),
  }
})

const { RepositoryError } = await import('@/data/repository')
const { INSURANCE_FLOW_MESSAGES } = await import('@contract')

const ID = (n: number) => `01HZZZZZZZZZZZZZZZZZZZZ${String(n).padStart(3, '0')}`
const INSURER = ID(900)

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  for (const key of Object.keys(rows)) rows[key] = []
  window.localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function refusal(key: keyof typeof INSURANCE_FLOW_MESSAGES, status = 422, code = 'rule_violated', field?: string) {
  return new RepositoryError(code as 'rule_violated', INSURANCE_FLOW_MESSAGES[key].en, {
    status,
    field,
    messages: INSURANCE_FLOW_MESSAGES[key],
  })
}

/* ═══════════════════════════════════════════════════════════════ I1 */

/** Subtotal 5,500.00 + VAT 825.00 = 6,325.00; deductible 500.00. */
function line(n: number, description: string, unit: number, qty: number, photos: number, extra: Record<string, unknown> = {}) {
  return {
    lineId: ID(10 + n),
    description,
    descriptionAr: null,
    type: 'part',
    qty,
    unitHalalas: unit,
    totalHalalas: unit * qty,
    photoCount: photos,
    photoMediaIds: [],
    decision: 'pending',
    approvedHalalas: null,
    reason: null,
    ...extra,
  }
}

function claimHeader(extra: Record<string, unknown> = {}) {
  return {
    claimId: ID(1),
    code: 'CLM-2026-0412',
    jobCardId: ID(2),
    jobCode: 'JC-2026-01482',
    insurerPartnerId: INSURER,
    insurerName: 'Oasis Insurance',
    policyNumber: 'POL-77-204913',
    najmNumber: 'NJ-1448-583201',
    liabilityPct: 100,
    coverageType: 'comprehensive',
    accidentDate: '2026-11-24',
    deductibleHalalas: 50000,
    authorizationCode: null,
    conditions: null,
    ...extra,
  }
}

function jobClaim(extra: Record<string, unknown> = {}) {
  return {
    claim: claimHeader(),
    stage: 'submit',
    vehicle: { label: 'Toyota Camry 2023', plate: 'ب ح د 4821', vin: 'JTNB11HK5P3000000', odometerKm: 48210 },
    customerName: 'Sample customer',
    versionId: ID(3),
    supplementary: false,
    lines: [
      line(1, 'Front bumper', 185000, 1, 3),
      line(2, 'Front grille', 38000, 1, 0),
    ],
    totals: {
      requested: { subtotalHalalas: 550000, vatHalalas: 82500, totalHalalas: 632500 },
      approved: { subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 },
    },
    coverage: { totalHalalas: 632500, deductibleHalalas: 50000, insurerShareHalalas: 582500 },
    sla: { submittedAt: null, dueAt: null, hoursLeft: null, breached: false },
    suggestion: {
      label: 'اقتراح فقط · Suggestion only',
      lineIds: [ID(12)],
      message: { en: 'Some lines have no photo; insurers often reject unevidenced lines.', ar: 'بعض البنود بدون صورة.' },
    },
    photoCount: 3,
    activity: [],
    noteToAssessor: null,
    repairChecks: [],
    canSubmit: true,
    ...extra,
  }
}

describe('I1 · Garage claim on the job card', () => {
  it('shows the server totals and coverage split, the missing photo and the suggestion only', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim())
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })

    expect(await screen.findByTestId('insurance-job-claim')).toBeInTheDocument()
    /* Subtotal / VAT / total are the server's, not recomputed. */
    expect(screen.getAllByText('5,500.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('825.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('6,325.00 SAR').length).toBeGreaterThan(0)
    const coverage = screen.getByTestId('coverage-split')
    expect(within(coverage).getByText('500.00 SAR')).toBeInTheDocument()
    expect(within(coverage).getByText('5,825.00 SAR')).toBeInTheDocument()

    /* The line without a photo is flagged in words, not by colour alone. */
    expect(screen.getAllByText(/required/).length).toBeGreaterThan(0)
    const card = screen.getByRole('region', { name: 'Suggestion only' })
    expect(within(card).getByText(/insurers often reject unevidenced lines/)).toBeInTheDocument()
    /* Dismissing the suggestion changes nothing on the server. */
    fireEvent.click(within(card).getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('region', { name: 'Suggestion only' })).not.toBeInTheDocument()
    expect(api.saveJobClaim).not.toHaveBeenCalled()
    expect(api.submitJobClaim).not.toHaveBeenCalled()

    /* Rework is never billed. */
    expect(screen.getByTestId('rework-never-billed')).toHaveTextContent(/never billed/)
  })

  it('draws the Najm number as unverified and never as verified', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim())
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    const note = await screen.findByTestId('najm-unverified')
    expect(note).toHaveTextContent(INSURANCE_FLOW_MESSAGES.najmNotConfigured.en)
    expect(screen.queryByText(/verified$/i, { selector: '[data-testid="najm-verified"]' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Najm (report )?matched/)).not.toBeInTheDocument()
  })

  it('saves the claim details with the deductible in integer halalas', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim({ claim: null, canSubmit: false, lines: [], stage: 'estimate' }))
    api.jobPayer.mockResolvedValue({ jobCardId: ID(2), payerType: 'insurance', payerPartnerId: INSURER, awaitingFleetConfirmation: false })
    api.saveJobClaim.mockResolvedValue(jobClaim())
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })

    const policy = await screen.findByLabelText(/Policy number/)
    fireEvent.change(policy, { target: { value: 'POL-77-204913' } })
    fireEvent.change(screen.getByLabelText(/Najm number/), { target: { value: 'NJ-1448-583201' } })
    fireEvent.change(screen.getByLabelText(/Accident date/), { target: { value: '2026-11-24' } })
    fireEvent.change(screen.getByLabelText(/Deductible \(SAR, incl\. VAT\)/), { target: { value: '500.00' } })
    fireEvent.click(screen.getAllByRole('button', { name: /Save draft/ })[0]!)

    await waitFor(() => expect(api.saveJobClaim).toHaveBeenCalledTimes(1))
    expect(api.saveJobClaim).toHaveBeenCalledWith(ID(2), {
      insurerPartnerId: INSURER,
      policyNumber: 'POL-77-204913',
      najmNumber: 'NJ-1448-583201',
      liabilityPct: 100,
      coverageType: 'comprehensive',
      accidentDate: '2026-11-24',
      deductibleHalalas: 50000,
    })
  })

  it('refuses an unreachable deductible before it is sent, in the contract’s words', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim({ claim: null, canSubmit: false, lines: [], stage: 'estimate' }))
    api.jobPayer.mockResolvedValue({ jobCardId: ID(2), payerType: 'insurance', payerPartnerId: INSURER, awaitingFleetConfirmation: false })
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })

    fireEvent.change(await screen.findByLabelText(/Policy number/), { target: { value: 'POL-1' } })
    fireEvent.change(screen.getByLabelText(/Najm number/), { target: { value: 'NJ-1' } })
    fireEvent.change(screen.getByLabelText(/Accident date/), { target: { value: '2026-11-24' } })
    fireEvent.change(screen.getByLabelText(/Deductible \(SAR, incl\. VAT\)/), { target: { value: '3115.00' } })
    expect(await screen.findByText(INSURANCE_FLOW_MESSAGES.deductibleNotInvoiceable.en)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /Save draft/ })[0]!)
    expect(api.saveJobClaim).not.toHaveBeenCalled()
  })

  it('says the job card is not insurer-paid and offers no save', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim({ claim: null, canSubmit: false, lines: [], stage: 'intake' }))
    api.jobPayer.mockResolvedValue({ jobCardId: ID(2), payerType: 'retail', payerPartnerId: null, awaitingFleetConfirmation: false })
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    expect(await screen.findByTestId('insurance-no-insurer')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Save draft/ })[0]!).toBeDisabled()
  })

  it('shows the server’s refusal to submit in both languages and keeps the claim a draft', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim())
    api.submitJobClaim.mockRejectedValue(refusal('claimMissing'))
    renderScreen(InsuranceJobClaim, { role: 'owner', language: 'ar', route: `/insurance-claim?job=${ID(2)}` })

    fireEvent.click(await screen.findByRole('button', { name: /إرسال للاعتماد/ }))
    const error = await screen.findByTestId('insurance-claim-error')
    expect(error).toHaveTextContent(INSURANCE_FLOW_MESSAGES.claimMissing.ar)
    expect(error).not.toHaveTextContent('The request failed')
  })

  it('submits the claim, and once sent shows the insurer’s decisions read-only with the repair gates', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim())
    api.submitJobClaim.mockResolvedValue(jobClaim())
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    fireEvent.click(await screen.findByRole('button', { name: /Submit for approval/ }))
    await waitFor(() => expect(api.submitJobClaim).toHaveBeenCalledWith(ID(2), {}))
    cleanup()

    api.getJobClaim.mockResolvedValue(
      jobClaim({
        stage: 'authorization',
        claim: claimHeader({ authorizationCode: 'AUTH-2026-0001', conditions: 'Photo of the replaced part before closing.' }),
        sla: { submittedAt: '2026-11-29T06:20:00.000Z', dueAt: '2026-11-30T06:20:00.000Z', hoursLeft: 18, breached: false },
        lines: [
          line(1, 'Front bumper', 185000, 1, 3, { decision: 'approved' }),
          line(2, 'Front grille', 38000, 1, 0, { decision: 'rejected', reason: 'Pre-existing, no photo' }),
        ],
        repairChecks: [
          { key: 'insurer_authorization', ok: true, blockingReason: null, blockingReasonAr: null },
          { key: 'deductible_paid', ok: false, blockingReason: INSURANCE_FLOW_MESSAGES.deductibleUnpaid.en, blockingReasonAr: INSURANCE_FLOW_MESSAGES.deductibleUnpaid.ar },
        ],
      }),
    )
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    expect(await screen.findByTestId('claim-authorization')).toHaveTextContent('AUTH-2026-0001')
    /* Decisions are chips, not controls: garage staff never decide a line. */
    expect(screen.queryByRole('combobox', { name: /Decision/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Approved').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rejected').length).toBeGreaterThan(0)
    expect(screen.getByTestId('claim-approved-totals')).toBeInTheDocument()
    /* Stage gates stay on: the unpaid deductible blocks the repair in words. */
    expect(screen.getByText(INSURANCE_FLOW_MESSAGES.deductibleUnpaid.en)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Submit for approval/ })).not.toBeInTheDocument()
  })

  it('lets a desk role with payments create collect the deductible at the server amount, and shows the refusal', async () => {
    const authorized = jobClaim({
      stage: 'authorization',
      claim: claimHeader({ authorizationCode: 'AUTH-2026-0001' }),
      sla: { submittedAt: '2026-11-29T06:20:00.000Z', dueAt: '2026-11-30T06:20:00.000Z', hoursLeft: 18, breached: false },
      repairChecks: [
        { key: 'insurer_authorization', ok: true, blockingReason: null, blockingReasonAr: null },
        { key: 'deductible_paid', ok: false, blockingReason: INSURANCE_FLOW_MESSAGES.deductibleUnpaid.en, blockingReasonAr: INSURANCE_FLOW_MESSAGES.deductibleUnpaid.ar },
      ],
    })
    api.getJobClaim.mockResolvedValue(authorized)
    api.collectDeductible.mockRejectedValueOnce(refusal('deductibleAlreadyPaid', 409, 'conflict'))
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    const desk = await screen.findByTestId('deductible-desk')
    /* The amount is the claim's, shown and not typed. */
    expect(within(desk).getByText('500.00 SAR')).toBeInTheDocument()
    expect(within(desk).queryByLabelText(/amount/i)).not.toBeInTheDocument()
    fireEvent.click(within(desk).getByRole('button', { name: /Collect deductible/ }))
    expect(await screen.findByTestId('deductible-desk-error')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.deductibleAlreadyPaid.en)
    expect(api.collectDeductible).toHaveBeenCalledWith(ID(2), { method: 'Cash' })

    api.collectDeductible.mockResolvedValueOnce(
      jobClaim({
        ...authorized,
        repairChecks: [
          { key: 'insurer_authorization', ok: true, blockingReason: null, blockingReasonAr: null },
          { key: 'deductible_paid', ok: true, blockingReason: null, blockingReasonAr: null },
        ],
      }),
    )
    fireEvent.click(within(screen.getByTestId('deductible-desk')).getByRole('button', { name: /Collect deductible/ }))
    await waitFor(() => expect(screen.queryByTestId('deductible-desk')).not.toBeInTheDocument())
  })

  it('does not offer the desk collection to a role without payments create', async () => {
    api.getJobClaim.mockResolvedValue(
      jobClaim({
        stage: 'authorization',
        claim: claimHeader({ authorizationCode: 'AUTH-2026-0001' }),
        sla: { submittedAt: '2026-11-29T06:20:00.000Z', dueAt: '2026-11-30T06:20:00.000Z', hoursLeft: 18, breached: false },
        repairChecks: [{ key: 'deductible_paid', ok: false, blockingReason: 'x', blockingReasonAr: 'x' }],
      }),
    )
    renderScreen(InsuranceJobClaim, { role: 'technician', route: `/insurance-claim?job=${ID(2)}` })
    await screen.findByTestId('claim-authorization')
    expect(screen.queryByTestId('deductible-desk')).not.toBeInTheDocument()
  })

  it('shows the photo evidence from the lines, and an empty state without any', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim())
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    expect(await within(await screen.findByTestId('claim-photos')).findByText(/No photos attached/)).toBeInTheDocument()
    cleanup()
    api.getJobClaim.mockResolvedValue(jobClaim({ lines: [line(1, 'Front bumper', 185000, 1, 2, { photoMediaIds: [ID(70), ID(71)] })] }))
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    const gallery = await screen.findByTestId('claim-photos')
    expect(within(gallery).getAllByText(/Photo (unavailable|Loading)|Loading|unavailable/).length).toBeGreaterThan(0)
    expect(within(gallery).getAllByRole('listitem')).toHaveLength(2)
  })

  it('shows the error state, not an endless skeleton, when the claim cannot be read', async () => {
    api.getJobClaim.mockRejectedValue(new RepositoryError('forbidden', 'no', { status: 403 }))
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    expect(await screen.findByText(/Couldn't load the insurance claim/)).toBeInTheDocument()
    expect(screen.getByText(/Your role does not have access to this/)).toBeInTheDocument()
  })

  it('reaches every field, the note and the suggestion’s Dismiss with the Tab key', async () => {
    api.getJobClaim.mockResolvedValue(jobClaim({ claim: null, canSubmit: false, stage: 'estimate' }))
    api.jobPayer.mockResolvedValue({ jobCardId: ID(2), payerType: 'insurance', payerPartnerId: INSURER, awaitingFleetConfirmation: false })
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    const user = userEvent.setup()
    await screen.findByLabelText(/Policy number/)
    const form = screen.getByLabelText(/Policy number/).closest('form')!
    const targets = [
      ...Array.from(form.querySelectorAll<HTMLElement>('input, select, textarea')),
      within(screen.getByRole('region', { name: 'Suggestion only' })).getByRole('button', { name: 'Dismiss' }),
    ]
    /* Nothing takes a control out of the tab order. */
    for (const target of targets) {
      expect(target.tabIndex, target.outerHTML.slice(0, 60)).toBeGreaterThanOrEqual(0)
      expect(target).toBeEnabled()
      expect(target.closest('[inert], [hidden], [aria-hidden="true"]')).toBeNull()
    }
    /* And the keyboard walk lands on each of them in turn. */
    const seen = new Set<Element>()
    for (let step = 0; step < 150 && !targets.every((target) => seen.has(target)); step += 1) {
      await user.tab()
      if (document.activeElement) seen.add(document.activeElement)
    }
    for (const target of targets) expect(seen.has(target), target.outerHTML.slice(0, 400)).toBe(true)
  })

  it('floors the insurer portal chrome at 44px for header controls and nav links, for this portal only', async () => {
    const { InsurerShell } = await import('@/screens/partner/insurance/shell')
    const { container } = renderScreen(() => <InsurerShell><p>x</p></InsurerShell>, { role: 'owner', route: '/insurer-portal/review' })
    const floor = container.querySelector('div.contents')
    expect(floor?.className).toMatch(/\[&_header_a\]:min-h-11/)
    expect(floor?.className).toMatch(/\[&_header_button\]:min-w-11/)
    expect(floor?.className).toMatch(/\[&_nav_a\]:min-h-11/)
  })

  it('lists the job cards to choose from when none is open', async () => {
    rows.jobs = [{ _id: ID(2), id: 'JC-2026-01482', veh: 'Toyota Camry 2023' }]
    renderScreen(InsuranceJobClaim, { role: 'owner', route: '/insurance-claim' })
    expect(await screen.findByRole('link', { name: /JC-2026-01482/ })).toHaveAttribute('href', `/insurance-claim?job=${ID(2)}`)
  })
})

/* ═══════════════════════════════════════════════════════════════ I2 */

const SLA = { submittedAt: '2026-11-29T06:20:00.000Z', dueAt: '2026-11-30T06:20:00.000Z', hoursLeft: 18, breached: false }

function queueItem(n: number, extra: Record<string, unknown> = {}) {
  return {
    claimId: ID(n),
    code: `CLM-2026-04${n}`,
    versionId: ID(50 + n),
    garageName: 'Elite Workshop',
    vehicleLabel: 'Toyota Camry 2023',
    supplementary: false,
    state: 'awaiting_review',
    amountHalalas: 582500,
    sla: SLA,
    ...extra,
  }
}

/** Requested 1,000.00 + 500.00 + 300.00. Deductible 500.00. */
function review(extra: Record<string, unknown> = {}, itemExtra: Record<string, unknown> = {}) {
  return {
    item: queueItem(1, itemExtra),
    claim: claimHeader(),
    plate: 'ب ح د 4821',
    sentAt: '2026-11-29T06:20:00.000Z',
    validation: {
      policyActive: 'ok',
      najmMatched: 'unverified',
      photoCount: 9,
      liabilityPct: 100,
      coverageType: 'comprehensive',
      linesWithoutPhoto: [ID(13)],
    },
    lines: [
      line(1, 'Front bumper', 100000, 1, 3),
      line(2, 'Headlamp', 50000, 1, 2),
      line(3, 'Grille', 30000, 1, 0),
    ],
    totals: {
      requestedTotalHalalas: 207000,
      approvedSubtotalHalalas: 0,
      approvedVatHalalas: 0,
      approvedTotalHalalas: 0,
      deductibleHalalas: 0,
      insurerPaysHalalas: 0,
    },
    noteToAssessor: null,
    activity: [],
    ...extra,
  }
}

const ROUTE_I2 = `/insurer-portal/review?claim=${ID(1)}`

describe('I2 · Insurer assessor review', () => {
  beforeEach(() => {
    api.insurerQueue.mockResolvedValue([queueItem(1), queueItem(2, { supplementary: true, amountHalalas: 114000 })])
  })

  it('opens a claim from the queue and shows Najm as unverified, never matched', async () => {
    api.insurerReview.mockResolvedValue(review())
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: '/insurer-portal/review' })
    const queue = await screen.findByTestId('insurer-queue')
    fireEvent.click(await within(queue).findByRole('button', { name: /CLM-2026-041/ }))

    const chips = await screen.findByTestId('validation-chips')
    expect(within(chips).getByText(/Najm report not verified/)).toBeInTheDocument()
    expect(within(chips).queryByText(/Najm report matched/)).not.toBeInTheDocument()
    expect(screen.getByTestId('najm-unverified')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.najmNotConfigured.en)
    expect(within(chips).getByText(/lines without a photo/)).toBeInTheDocument()
    /* The 24 h clock reads in whole hours. */
    expect(within(queue).getAllByText(/h left/).length).toBeGreaterThan(0)
  })

  it('keeps the queue filter and the decision buttons at 44px and lets the labels wrap at 390px', async () => {
    api.insurerReview.mockResolvedValue(review())
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    const queue = await screen.findByTestId('insurer-queue')
    for (const chip of within(queue).getAllByRole('radio')) expect(chip.className).toMatch(/\bh-11\b/)
    await screen.findByTestId('insurer-review-body')
    for (const name of [/Request a surveyor/, /Reject the claim/, /Approve and issue the authorization/]) {
      const button = screen.getByRole('button', { name })
      expect(button.className).toMatch(/\bmin-h-11\b/)
      expect(button.className).toMatch(/\bwhitespace-normal\b/)
      expect(button.className).toMatch(/\bw-full\b/)
    }
  })

  it('scrolls a focused decision control into its card with room for the focus ring, in both directions', async () => {
    api.insurerReview.mockResolvedValue(review())
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    const select = await screen.findByLabelText(/Decision · Front bumper/)
    const box = select.closest('.overflow-x-auto') as HTMLElement
    const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 44, width: right - left, height: 44, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(rect(100, 600))
    /* Past the right edge: scrolled so the control ends 8px inside it. */
    const spy = vi.spyOn(select, 'getBoundingClientRect').mockReturnValue(rect(520, 640))
    box.scrollLeft = 0
    fireEvent.focus(select)
    expect(box.scrollLeft).toBe(640 + 8 - 600)
    /* Past the left edge (right-to-left layouts scroll negative). */
    spy.mockReturnValue(rect(90, 210))
    box.scrollLeft = 0
    fireEvent.focus(select)
    expect(box.scrollLeft).toBe(90 - 8 - 100)
    /* Already inside with room: untouched. */
    spy.mockReturnValue(rect(200, 320))
    box.scrollLeft = 5
    fireEvent.focus(select)
    expect(box.scrollLeft).toBe(5)
  })

  it('asks the server for the supplementary queue', async () => {
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: '/insurer-portal/review' })
    await screen.findByTestId('insurer-queue')
    fireEvent.click(await screen.findByText('Supplementary', { selector: 'button, label, span' }))
    await waitFor(() => expect(api.insurerQueue).toHaveBeenCalledWith('supplementary'))
  })

  it('will not send a decision until every line is decided', async () => {
    api.insurerReview.mockResolvedValue(review())
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    fireEvent.click(await screen.findByRole('button', { name: /Approve and issue the authorization/ }))
    const problems = await screen.findByTestId('decision-problems')
    expect(problems).toHaveTextContent(INSURANCE_FLOW_MESSAGES.decideEveryLine.en)
    expect(api.insurerDecide).not.toHaveBeenCalled()
  })

  it('refuses an adjustment without a reason or at the requested amount, then sends a partial approval with computed totals', async () => {
    api.insurerReview.mockResolvedValue(review())
    api.insurerDecide.mockResolvedValue({
      claimId: ID(1),
      action: 'approve',
      state: 'authorized',
      authorizationCode: 'AUTH-2026-0007',
      totals: { requestedTotalHalalas: 207000, approvedSubtotalHalalas: 140000, approvedVatHalalas: 21000, approvedTotalHalalas: 161000, deductibleHalalas: 50000, insurerPaysHalalas: 111000 },
      decidedAt: '2026-11-29T08:00:00.000Z',
      replayed: false,
    })
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    await screen.findByTestId('insurer-review-body')

    fireEvent.change(screen.getByLabelText(/Decision · Front bumper/), { target: { value: 'approved' } })
    fireEvent.change(screen.getByLabelText(/Decision · Headlamp/), { target: { value: 'adjusted' } })
    fireEvent.change(screen.getByLabelText(/Decision · Grille/), { target: { value: 'rejected' } })

    /* Adjusted with no amount below the request and no reason: refused. */
    fireEvent.click(screen.getByRole('button', { name: /Approve partially and issue the authorization/ }))
    expect(await screen.findByTestId('decision-problems')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.reasonRequired.en)
    expect(api.insurerDecide).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Approved amount \(SAR\) · Headlamp/), { target: { value: '400.00' } })
    fireEvent.change(screen.getByLabelText(/Reason · Headlamp/), { target: { value: 'Network agreed price' } })
    fireEvent.change(screen.getByLabelText(/Reason · Grille/), { target: { value: 'Pre-existing, no photo' } })

    /* Totals follow the decisions and are computed by the contract's rule:
     * 1,000.00 + 400.00 + 0 = 1,400.00; VAT 210.00; deductible 500.00. */
    const totals = screen.getByTestId('insurer-totals')
    expect(within(totals).getAllByText('1,400.00 SAR').length).toBeGreaterThan(0)
    expect(within(totals).getAllByText('210.00 SAR').length).toBeGreaterThan(0)
    expect(within(totals).getAllByText('1,110.00 SAR').length).toBeGreaterThan(0)
    /* The two invoices: B2B for the insurer, B2C for the deductible. */
    expect(within(screen.getByTestId('invoice-b2c')).getByText('500.00 SAR')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Conditions for the garage/), { target: { value: 'Photo of the replaced part.' } })
    fireEvent.click(screen.getByRole('button', { name: /Approve partially and issue the authorization/ }))
    await waitFor(() => expect(api.insurerDecide).toHaveBeenCalledTimes(1))
    expect(api.insurerDecide).toHaveBeenCalledWith(ID(1), {
      action: 'approve',
      decisions: [
        { lineId: ID(11), decision: 'approved' },
        { lineId: ID(12), decision: 'adjusted', approvedHalalas: 40000, reason: 'Network agreed price' },
        { lineId: ID(13), decision: 'rejected', reason: 'Pre-existing, no photo' },
      ],
      conditions: 'Photo of the replaced part.',
    })
    expect(await screen.findByTestId('decision-recorded')).toHaveTextContent('AUTH-2026-0007')
  })

  it('needs a reason to reject the claim or ask for a surveyor', async () => {
    api.insurerReview.mockResolvedValue(review())
    api.insurerDecide.mockResolvedValue({
      claimId: ID(1), action: 'reject', state: 'rejected', authorizationCode: null,
      totals: review().totals, decidedAt: '2026-11-29T08:00:00.000Z', replayed: false,
    })
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    fireEvent.click(await screen.findByRole('button', { name: /Reject the claim/ }))
    expect(await screen.findByText(/Say why|Reason is required|reason/i, { selector: '#insurer-reason-error, #insurer-reason-error *' })).toBeInTheDocument()
    expect(api.insurerDecide).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Reason \(to reject the claim/), { target: { value: 'Not covered by the policy' } })
    fireEvent.click(screen.getByRole('button', { name: /Reject the claim/ }))
    await waitFor(() =>
      expect(api.insurerDecide).toHaveBeenCalledWith(ID(1), { action: 'reject', decisions: [], reason: 'Not covered by the policy' }),
    )
  })

  it('shows the server’s refusal in the reader’s language when the claim is no longer waiting', async () => {
    api.insurerReview.mockResolvedValue(review())
    api.insurerDecide.mockRejectedValue(refusal('notAwaitingReview', 409, 'conflict'))
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, language: 'ar', route: ROUTE_I2 })
    fireEvent.change(await screen.findByLabelText(/Reason \(to reject the claim|سبب|السبب/), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: /رفض المطالبة/ }))
    expect(await screen.findByTestId('decision-error')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.notAwaitingReview.ar)
  })

  it('shows a decided claim read-only with its authorization and the server totals', async () => {
    api.insurerReview.mockResolvedValue(
      review(
        {
          claim: claimHeader({ authorizationCode: 'AUTH-2026-0001', conditions: 'Photo before closing.' }),
          lines: [line(1, 'Front bumper', 100000, 1, 3, { decision: 'approved' })],
          totals: { requestedTotalHalalas: 207000, approvedSubtotalHalalas: 100000, approvedVatHalalas: 15000, approvedTotalHalalas: 115000, deductibleHalalas: 50000, insurerPaysHalalas: 65000 },
        },
        { state: 'authorized' },
      ),
    )
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    expect(await screen.findByTestId('review-authorization')).toHaveTextContent('AUTH-2026-0001')
    expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /Decision/ })).not.toBeInTheDocument()
    expect(within(screen.getByTestId('insurer-totals')).getAllByText('650.00 SAR').length).toBeGreaterThan(0)
  })

  it('fetches the claim photos through the insurer-scoped route, and the garage through the inspection route', async () => {
    mediaPaths.length = 0
    api.insurerReview.mockResolvedValue(review({ lines: [line(1, 'Front bumper', 100000, 1, 1, { photoMediaIds: [ID(70)] })] }))
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: ROUTE_I2 })
    await screen.findByTestId('claim-photos')
    expect(mediaPaths).toContain(`portal/insurer/claims/${ID(1)}/photos/${ID(70)}`)
    expect(mediaPaths.some((p) => p?.startsWith('inspection-media/'))).toBe(false)
    cleanup()
    mediaPaths.length = 0
    api.getJobClaim.mockResolvedValue(jobClaim({ lines: [line(1, 'Front bumper', 185000, 1, 1, { photoMediaIds: [ID(70)] })] }))
    renderScreen(InsuranceJobClaim, { role: 'owner', route: `/insurance-claim?job=${ID(2)}` })
    await screen.findByTestId('claim-photos')
    expect(mediaPaths).toContain(`inspection-media/${ID(70)}/file`)
  })

  it('shows the error state, not an endless skeleton, when the queue cannot be read', async () => {
    api.insurerQueue.mockRejectedValue(new RepositoryError('internal', 'x', { status: 500 }))
    renderScreen(InsurerReview, { role: 'insurer_assessor' as never, route: '/insurer-portal/review' })
    expect(await screen.findByText(/Couldn't load the approval queue/)).toBeInTheDocument()
  })

  it('is closed to every workshop role and to the customer', () => {
    for (const role of ['owner', 'manager', 'accountant', 'advisor', 'customer', 'technician']) {
      expect(canScreen('Insurer-Review', role)).toBe(false)
    }
  })
})

/* ═══════════════════════════════════════════════════════════════ I3 */

function invoiceRow(n: number, extra: Record<string, unknown> = {}) {
  const base = { totalHalalas: 522700, receivedHalalas: 522700, shortPaidHalalas: 0, ...extra } as { totalHalalas: number; receivedHalalas: number; shortPaidHalalas: number }
  return {
    outstandingHalalas: Math.max(0, base.totalHalalas - base.receivedHalalas - base.shortPaidHalalas),
    claimId: ID(n),
    claimCode: `CLM-2026-03${n}`,
    invoiceId: ID(60 + n),
    invoiceCode: `INV-26-00${n}`,
    zatcaStatus: 'cleared',
    totalHalalas: 522700,
    receivedHalalas: 522700,
    shortPaidHalalas: 0,
    paymentStatus: 'paid',
    days: 0,
    shortPayId: null,
    ...extra,
  }
}

function settlement(extra: Record<string, unknown> = {}) {
  return {
    insurerPartnerId: null,
    /* Deliberately not the sum of the rows: the screen shows the server's. */
    kpis: { invoicedHalalas: 2976250, invoiceCount: 4, receivedHalalas: 1386750, paymentCount: 2, shortPaidHalalas: 30000, outstandingHalalas: 1559500, oldestOutstandingDays: 34 },
    invoices: [
      invoiceRow(1),
      invoiceRow(2, { totalHalalas: 894050, receivedHalalas: 864050, shortPaidHalalas: 30000, paymentStatus: 'short_paid', shortPayId: ID(80) }),
      invoiceRow(3, { totalHalalas: 311500, receivedHalalas: 0, paymentStatus: 'overdue', days: 34 }),
    ],
    latestRemittance: null,
    ...extra,
  }
}

describe('I3 · Insurer settlement and remittances', () => {
  beforeEach(() => {
    rows.partners = [{ _id: INSURER, name: 'Oasis Insurance', customerKind: 'insurer' }, { _id: ID(901), name: 'A retail customer', customerKind: 'individual' }]
  })

  it('shows the server’s four totals as given, cleared invoices with no edit, and the B2C note', async () => {
    api.settlement.mockResolvedValue(settlement())
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    const kpis = await screen.findByTestId('settlement-kpis')
    expect(within(kpis).getByText('29,762.50 SAR')).toBeInTheDocument()
    expect(within(kpis).getByText('13,867.50 SAR')).toBeInTheDocument()
    expect(within(kpis).getByText('300.00 SAR')).toBeInTheDocument()
    expect(within(kpis).getByText('15,595.00 SAR')).toBeInTheDocument()
    expect(within(kpis).getByText(/Oldest outstanding/)).toBeInTheDocument()

    expect(screen.getAllByText('ZATCA cleared').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Overdue/).length).toBeGreaterThan(0)
    expect(screen.getByTestId('b2c-footnote')).toBeInTheDocument()
    /* A cleared invoice is never edited: no edit control anywhere. */
    expect(screen.queryByRole('button', { name: /^(Edit|Change|Amend)/i })).not.toBeInTheDocument()
    /* Only insurers are offered as a filter. */
    const options = within(screen.getByLabelText(/^Insurer/)).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['All insurers', 'Oasis Insurance'])
  })

  it('needs a reason, then accepts a short-pay as a credit note through billing', async () => {
    api.settlement.mockResolvedValue(settlement())
    api.shortPay.mockResolvedValue({ id: ID(80), invoiceId: ID(62), receivedHalalas: 864050, shortfallHalalas: 30000, resolution: 'accept', reason: 'x', creditNoteId: ID(81), disputeId: null })
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    const card = await screen.findByTestId('short-pay-CLM-2026-032')
    fireEvent.click(within(card).getByRole('button', { name: /Accept · credit note/ }))
    expect(within(card).getByRole('alert')).toHaveTextContent('Say why.')
    expect(api.shortPay).not.toHaveBeenCalled()

    fireEvent.change(within(card).getByLabelText(/Reason for your decision/), { target: { value: 'Labour hours above the agreed schedule' } })
    fireEvent.click(within(card).getByRole('button', { name: /Accept · credit note/ }))
    await waitFor(() =>
      expect(api.shortPay).toHaveBeenCalledWith(ID(62), {
        receivedHalalas: 864050,
        reason: 'Labour hours above the agreed schedule',
        resolution: 'accept',
      }),
    )
    expect(await within(card).findByText('Credit note issued')).toBeInTheDocument()
  })

  it('disputes a short-pay with the short-pay reason code', async () => {
    api.settlement.mockResolvedValue(settlement())
    api.shortPay.mockResolvedValue({ id: ID(80), invoiceId: ID(62), receivedHalalas: 864050, shortfallHalalas: 30000, resolution: 'dispute', reason: 'x', creditNoteId: null, disputeId: ID(82) })
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    const card = await screen.findByTestId('short-pay-CLM-2026-032')
    fireEvent.change(within(card).getByLabelText(/Reason for your decision/), { target: { value: 'Hours were approved' } })
    fireEvent.click(within(card).getByRole('button', { name: /Dispute/ }))
    await waitFor(() =>
      expect(api.shortPay).toHaveBeenCalledWith(ID(62), {
        receivedHalalas: 864050,
        reason: 'Hours were approved',
        resolution: 'dispute',
        reasonCode: 'short_pay',
      }),
    )
  })

  it('records a remittance and shows the matched invoices', async () => {
    api.settlement.mockResolvedValue(settlement())
    api.createRemittance.mockResolvedValue({
      id: ID(90), code: 'RMT-2026-1129', insurerPartnerId: INSURER, receivedOn: '2026-11-29', amountHalalas: 311500,
      paymentId: ID(91), matchedInvoiceIds: [ID(63)], unallocatedHalalas: 0,
    })
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    await screen.findByTestId('settlement-kpis')
    fireEvent.click(screen.getAllByRole('button', { name: /Record a remittance/ })[0]!)
    const form = await screen.findByTestId('remittance-form')

    fireEvent.click(within(form).getByRole('button', { name: /Record the remittance/ }))
    expect(api.createRemittance).not.toHaveBeenCalled()

    fireEvent.change(within(form).getByLabelText(/^Insurer/), { target: { value: INSURER } })
    fireEvent.change(within(form).getByLabelText(/Amount received/), { target: { value: '3115.00' } })
    fireEvent.change(within(form).getByLabelText(/Remittance reference/), { target: { value: 'BANK-REF-77' } })
    fireEvent.click(within(form).getByRole('button', { name: /Record the remittance/ }))
    await waitFor(() => expect(api.createRemittance).toHaveBeenCalledTimes(1))
    const body = api.createRemittance.mock.calls[0]![0] as Record<string, unknown>
    expect(body).toMatchObject({ insurerPartnerId: INSURER, amountHalalas: 311500, reference: 'BANK-REF-77' })
    expect(body).not.toHaveProperty('allocations')
    expect(await screen.findByTestId('latest-remittance')).toHaveTextContent('RMT-2026-1129')
  })

  it('refuses allocations above the remittance in the contract’s words, and shows the server’s refusal too', async () => {
    api.settlement.mockResolvedValue(settlement())
    api.createRemittance.mockRejectedValue(refusal('remittanceNotInsurerInvoice'))
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    await screen.findByTestId('settlement-kpis')
    fireEvent.click(screen.getAllByRole('button', { name: /Record a remittance/ })[0]!)
    const form = await screen.findByTestId('remittance-form')
    fireEvent.change(within(form).getByLabelText(/^Insurer/), { target: { value: INSURER } })
    fireEvent.change(within(form).getByLabelText(/Amount received/), { target: { value: '100.00' } })
    fireEvent.change(within(form).getByLabelText(/Remittance reference/), { target: { value: 'R1' } })
    fireEvent.change(within(form).getByLabelText(/INV-26-003/), { target: { value: '150.00' } })
    expect(await within(form).findByTestId('remittance-over')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.remittanceOverAmount.en)
    fireEvent.click(within(form).getByRole('button', { name: /Record the remittance/ }))
    expect(api.createRemittance).not.toHaveBeenCalled()

    fireEvent.change(within(form).getByLabelText(/INV-26-003/), { target: { value: '100.00' } })
    fireEvent.click(within(form).getByRole('button', { name: /Record the remittance/ }))
    expect(await within(form).findByTestId('remittance-error')).toHaveTextContent(INSURANCE_FLOW_MESSAGES.remittanceNotInsurerInvoice.en)
  })

  it('shows the error state, not an endless skeleton, when the settlement cannot be read', async () => {
    api.settlement.mockRejectedValue(new RepositoryError('internal', 'x', { status: 500 }))
    renderScreen(InsuranceSettlement, { role: 'accountant', route: '/insurance-settlement' })
    expect(await screen.findByText(/Couldn't load the insurer settlement/)).toBeInTheDocument()
  })

  it('is open to finance roles and not to a policyholder', () => {
    expect(canScreen('Insurance-Settlement', 'accountant')).toBe(true)
    expect(canScreen('Insurance-Settlement', 'owner')).toBe(true)
    expect(canScreen('Insurance-Settlement', 'customer')).toBe(false)
    expect(canScreen('Insurance-Job-Claim', 'owner')).toBe(true)
    expect(canScreen('Insurance-Job-Claim', 'technician')).toBe(false)
  })
})

/* ═══════════════════════════════════════════════════════════════ I4 */

const steps = (doneCount: number) =>
  (['checked_in', 'sent', 'approved', 'deductible', 'repair_qc', 'collect_rate'] as const).map((step, index) => ({
    step,
    done: index < doneCount,
    at: index < doneCount ? '2026-11-29T07:00:00.000Z' : null,
  }))

function tracker(extra: Record<string, unknown> = {}) {
  return {
    claimId: ID(1),
    code: 'CLM-2026-0412',
    vehicleLabel: 'Toyota Camry 2023',
    garageName: 'Elite Workshop',
    state: 'authorized',
    currentStep: 'deductible',
    steps: steps(3),
    deductibleHalalas: 50000,
    deductiblePaid: false,
    deductibleInvoiceId: ID(5),
    deductibleTotals: { subtotalHalalas: 43478, vatHalalas: 6522, totalHalalas: 50000 },
    ...extra,
  }
}

describe('I4 · Customer claim tracker', () => {
  it('shows the deductible and the six steps, with the current one marked, and not the insurer’s amount', async () => {
    api.customerClaim.mockResolvedValue(tracker())
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    const card = await screen.findByTestId('deductible-card')
    expect(within(card).getAllByText('500.00 SAR').length).toBeGreaterThan(0)
    /* Net and VAT 15% are the server's deductibleTotals. */
    expect(within(card).getByText('434.78 SAR')).toBeInTheDocument()
    expect(within(card).getByText('65.22 SAR')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem').filter((li) => li.hasAttribute('aria-current'))
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Pay your deductible')
    expect(screen.queryByText(/5,825|5,227/)).not.toBeInTheDocument()
  })

  it('shows the server’s not-configured message and the pay-at-workshop way, and never a payment made', async () => {
    api.customerClaim.mockResolvedValue(tracker())
    api.payDeductible.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable' as never, 'x', {
        status: 503,
        messages: INSURANCE_FLOW_MESSAGES.deductiblePaymentNotConfigured,
      }),
    )
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    fireEvent.click(await screen.findByRole('button', { name: /Pay now/ }))
    const notice = await screen.findByTestId('deductible-not-configured')
    expect(notice).toHaveTextContent(INSURANCE_FLOW_MESSAGES.deductiblePaymentNotConfigured.en)
    expect(notice).toHaveTextContent('You can pay your deductible at the workshop.')
    expect(api.payDeductible).toHaveBeenCalledWith(ID(1), { rail: 'mada' })
    expect(screen.queryByTestId('deductible-paid')).not.toBeInTheDocument()
  })

  it('shows the same refusal in Arabic in an Arabic session, and sends the rail the customer chose', async () => {
    api.customerClaim.mockResolvedValue(tracker())
    api.payDeductible.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable' as never, 'x', {
        status: 503,
        messages: INSURANCE_FLOW_MESSAGES.deductiblePaymentNotConfigured,
      }),
    )
    renderScreen(CustomerClaimTracker, { role: 'customer', language: 'ar', route: `/customer-app/claim?id=${ID(1)}` })
    fireEvent.click(await screen.findByRole('radio', { name: /Apple Pay/ }))
    fireEvent.click(screen.getByRole('button', { name: /ادفع الآن/ }))
    expect(await screen.findByTestId('deductible-not-configured')).toHaveTextContent(
      INSURANCE_FLOW_MESSAGES.deductiblePaymentNotConfigured.ar,
    )
    expect(api.payDeductible).toHaveBeenCalledWith(ID(1), { rail: 'apple_pay' })
  })

  it('offers no payment once the server says the deductible is paid', async () => {
    api.customerClaim.mockResolvedValue(tracker({ deductiblePaid: true, currentStep: 'repair_qc', steps: steps(4) }))
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    expect(await screen.findByTestId('deductible-paid')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pay now/ })).not.toBeInTheDocument()
  })

  it('has nothing to pay when there is no deductible', async () => {
    api.customerClaim.mockResolvedValue(tracker({ deductibleHalalas: 0, currentStep: 'repair_qc', steps: steps(4) }))
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    expect(await screen.findByText(/no deductible to pay/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pay now/ })).not.toBeInTheDocument()
  })

  it('asks which claim when none is open and shows the error state when it cannot be read', async () => {
    renderScreen(CustomerClaimTracker, { role: 'customer', route: '/customer-app/claim' })
    expect(await screen.findByText('No claim chosen')).toBeInTheDocument()
    cleanup()
    api.customerClaim.mockRejectedValue(new RepositoryError('internal', 'x', { status: 500 }))
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    expect(await screen.findByText(/Couldn't load your claim/)).toBeInTheDocument()
  })

  it('shows a not-found state with a way back when the claim does not exist, in English and Arabic, and does not retry it', async () => {
    api.customerClaim.mockReset()
    api.customerClaim.mockRejectedValue(new RepositoryError('not_found', 'x', { status: 404 }))
    renderScreen(CustomerClaimTracker, { role: 'customer', route: `/customer-app/claim?id=${ID(1)}` })
    const state = await screen.findByTestId('claim-not-found')
    expect(within(state).getByText("We couldn't find this claim")).toBeInTheDocument()
    expect(within(state).getByRole('link', { name: 'Back to my home' })).toHaveAttribute('href', '/customer-app/home')
    expect(api.customerClaim).toHaveBeenCalledTimes(1)
    cleanup()
    renderScreen(CustomerClaimTracker, { role: 'customer', language: 'ar', route: `/customer-app/claim?id=${ID(1)}` })
    const arabic = await screen.findByTestId('claim-not-found')
    expect(within(arabic).getByText('لم نعثر على هذه المطالبة')).toBeInTheDocument()
    expect(within(arabic).getByRole('link', { name: 'العودة إلى الرئيسية' })).toBeInTheDocument()
  })

  it('retries only a read the server never answered', async () => {
    const { retryUnlessAnswered } = await import('@/screens/insurance/insuranceFlowBits')
    expect(retryUnlessAnswered(0, new RepositoryError('not_found', 'x', { status: 404 }))).toBe(false)
    expect(retryUnlessAnswered(0, new RepositoryError('forbidden', 'x', { status: 403 }))).toBe(false)
    expect(retryUnlessAnswered(0, new RepositoryError('internal', 'x', { status: 500 }))).toBe(true)
    expect(retryUnlessAnswered(1, new RepositoryError('internal', 'x', { status: 500 }))).toBe(false)
  })

  it('is open to the customer role only', () => {
    expect(canScreen('Customer-Claim-Tracker', 'customer')).toBe(true)
    for (const role of ['owner', 'manager', 'accountant', 'advisor', 'insurer_assessor']) {
      expect(canScreen('Customer-Claim-Tracker', role)).toBe(false)
    }
  })
})
