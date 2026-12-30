import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { RepositoryError } from '@/data/repository/types'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'

/** FIX-012 — the customer's per-line acceptance on the approval link.
 *
 *  The server side (the selection validated, the rest declined and retired,
 *  the evidence row keeping the selection) is proven in
 *  `server/tests/approval-link-review.test.ts`. This file proves the page
 *  sends exactly the lines left ticked, words the partial total in both
 *  languages, says what happened afterwards without promising anything the
 *  server does not do, and names a used or expired link.
 */
const api = vi.hoisted(() => ({
  load: vi.fn(),
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
  sign: vi.fn(),
  quote: vi.fn(),
}))

const BRAKES = '01LINE00000000000000000001'
const WIPERS = '01LINE00000000000000000002'

const estimate = {
  estimate: {
    id: '01EST0000000000000000000A1',
    code: 'EST-0042',
    version: 3,
    status: 'sent',
    subtotalHalalas: 60000,
    taxHalalas: 9000,
    discountHalalas: 0,
    totalHalalas: 69000,
    notes: null,
    validUntil: null,
  },
  customer: { name: 'Abdullah Al-Shammari' },
  vehicle: { label: 'Toyota Camry 2022', plate: null },
  advisor: { name: 'Reem' },
  lines: [
    { id: BRAKES, description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 42000, lineTotalHalalas: 42000, sort: 0 },
    { id: WIPERS, description: 'Wiper blades', kind: 'part', qty: 1, unitPriceHalalas: 18000, lineTotalHalalas: 18000, sort: 1 },
  ],
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, publicEstimateApi: api }
})

const { EstimateApproval } = await import('@/screens/public/EstimateApproval')

const ROUTE = '/estimate-approval?token=tok'

beforeEach(() => {
  vi.clearAllMocks()
  api.load.mockResolvedValue(estimate)
  api.quote.mockResolvedValue({ subtotalHalalas: 42000, taxHalalas: 6300, totalHalalas: 48300 })
  api.requestOtp.mockResolvedValue({ challengeId: '01CHAL000000000000000000C1', destination: '•••• 123' })
  api.verifyOtp.mockResolvedValue({ verified: true, challengeId: '01CHAL000000000000000000C1' })
})

/** Signs by typed name and verifies the code: everything the send needs. */
async function signAndVerify() {
  await userEvent.click(screen.getByRole('tab', { name: 'Type your name' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Full name' }), 'Abdullah Al-Shammari')
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Send one-time code' }))
  await userEvent.type(await screen.findByRole('textbox', { name: 'One-time code' }), '123456')
  await userEvent.click(screen.getByRole('button', { name: 'Verify and sign' }))
  await screen.findByText('Verified')
}

describe('per-line acceptance on the approval link', () => {
  it('sends only the lines left ticked, and shows the accepted total afterwards', async () => {
    api.sign.mockResolvedValue({ action: 'approve', estimateStatus: 'sent', totalHalalas: 48300, evidenceId: '01EVID000000000000000000E1' })
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    const [, wipers] = await screen.findAllByRole('button', { name: 'Exclude line' })
    await userEvent.click(wipers!)
    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))
    await signAndVerify()

    const send = await screen.findByRole('button', { name: /^Approve 483\.00 SAR of 690\.00 SAR/ })
    await userEvent.click(send)

    expect(api.sign).toHaveBeenCalledTimes(1)
    const [token, body] = api.sign.mock.calls[0]!
    expect(token).toBe('tok')
    expect(body).toMatchObject({ action: 'approve', acceptedLineIds: [BRAKES], signatureShape: 'typed' })

    expect(await screen.findByRole('heading', { name: 'Estimate accepted' })).toBeInTheDocument()
    expect(screen.getByText(/483\.00/)).toBeInTheDocument()
    expect(screen.getByText('Accepted')).toBeInTheDocument()
    // Nothing on the server emails a signed PDF, so the page must not say so.
    expect(screen.queryByText(/PDF/)).not.toBeInTheDocument()
  })

  it('asks for the code of the ticked lines, and for a new one when the ticks change', async () => {
    renderWithProviders(<EstimateApproval />, { route: ROUTE })
    const [, wipers] = await screen.findAllByRole('button', { name: 'Exclude line' })
    await userEvent.click(wipers!)
    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))
    await signAndVerify()
    /* The text names this total, so the server is told which lines. */
    expect(api.requestOtp).toHaveBeenLastCalledWith('tok', [BRAKES])
    expect(await screen.findByRole('button', { name: /^Approve 483\.00 SAR/ })).toBeEnabled()

    /* Declining approves no amount: the same code still answers for it. */
    await userEvent.click(screen.getByRole('radio', { name: /^Decline/ }))
    expect(screen.getByText('Verified')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Include line' }))
    expect(screen.queryByText('Verified')).toBeNull()
    expect(screen.getByRole('button', { name: /^Approve · 690\.00 SAR/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Send one-time code' }))
    expect(api.requestOtp).toHaveBeenLastCalledWith('tok', undefined)
  })

  it('shows the total the customer accepted when a retry is answered without one', async () => {
    api.sign.mockResolvedValue({ action: 'approve', evidenceId: '01EVID000000000000000000E1' })
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    const [, wipers] = await screen.findAllByRole('button', { name: 'Exclude line' })
    await userEvent.click(wipers!)
    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))
    await signAndVerify()
    await userEvent.click(await screen.findByRole('button', { name: /^Approve 483\.00 SAR of 690\.00 SAR/ }))

    expect(await screen.findByRole('heading', { name: 'Estimate accepted' })).toBeInTheDocument()
    expect(screen.getByText(/483\.00/)).toBeInTheDocument()
    expect(screen.queryByText(/690\.00/)).not.toBeInTheDocument()
    expect(screen.getByText('Accepted')).toBeInTheDocument()
  })

  it('sends every line when none is excluded', async () => {
    api.sign.mockResolvedValue({ action: 'approve', estimateStatus: 'sent', totalHalalas: 69000, evidenceId: '01EVID000000000000000000E2' })
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    await userEvent.click(await screen.findByRole('radio', { name: /^Approve/ }))
    await signAndVerify()
    await userEvent.click(await screen.findByRole('button', { name: /^Approve · 690\.00 SAR/ }))

    expect(api.sign.mock.calls[0]![1]).toMatchObject({ acceptedLineIds: [BRAKES, WIPERS] })
    expect(api.quote).not.toHaveBeenCalled()
  })

  it('refuses to send an approval with every line excluded', async () => {
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    for (const line of await screen.findAllByRole('button', { name: 'Exclude line' })) {
      await userEvent.click(line)
    }
    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))

    expect(screen.getByText('Select at least one line to approve')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Approve/ })).toBeDisabled()
    expect(api.sign).not.toHaveBeenCalled()
  })

  it('keeps the page and shows the server’s reason when the sign is refused', async () => {
    api.sign.mockRejectedValue(
      new RepositoryError('rule_violated', 'This estimate has expired and cannot be approved.', { status: 422 }),
    )
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    await userEvent.click(await screen.findByRole('radio', { name: /^Approve/ }))
    await signAndVerify()
    await userEvent.click(await screen.findByRole('button', { name: /^Approve · 690\.00 SAR/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This estimate has expired and cannot be approved.')
    expect(screen.queryByRole('heading', { name: 'Estimate accepted' })).not.toBeInTheDocument()
  })

  it('words the partial total through t(), keeping both amounts in Arabic', () => {
    // The English "of" used to be glued into the label outside t().
    const ar = AR_SUPPLEMENT['Approve {accepted} of {total}']
    expect(ar).toBeTruthy()
    expect(ar).toContain('{accepted}')
    expect(ar).toContain('{total}')
  })
})

describe('after the decision', () => {
  it('says a decline went to the workshop, without promising a collection booking', async () => {
    api.load.mockResolvedValue({ ...estimate, estimate: { ...estimate.estimate, status: 'rejected' } })
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    expect(await screen.findByRole('heading', { name: 'Estimate declined' })).toBeInTheDocument()
    expect(screen.getByText('Your decision has been sent to the workshop. Nothing has been charged.')).toBeInTheDocument()
    expect(screen.queryByText(/collection/)).not.toBeInTheDocument()
  })
})

describe('a link that can no longer be used', () => {
  it.each([
    ['link_used', 'This approval link has already been used'],
    ['link_expired', 'This approval link has expired'],
  ] as const)('names %s', async (code, title) => {
    api.load.mockRejectedValue(new RepositoryError(code as never, `${title}.`, { status: 410 }))
    renderWithProviders(<EstimateApproval />, { route: ROUTE })

    expect(await screen.findByText(title)).toBeInTheDocument()
    expect(api.sign).not.toHaveBeenCalled()
  })
})

describe('the one-time code on the approval link', () => {
  async function askForCode() {
    renderWithProviders(<EstimateApproval />, { route: ROUTE })
    await userEvent.click(await screen.findByRole('button', { name: 'Send one-time code' }))
  }
  async function typeCode() {
    await userEvent.type(await screen.findByRole('textbox', { name: 'One-time code' }), '000000')
    await userEvent.click(screen.getByRole('button', { name: 'Verify and sign' }))
  }

  it('words a wrong code with the attempts left and keeps the box open', async () => {
    api.verifyOtp.mockResolvedValue({ verified: false, reason: 'wrong_code', attemptsLeft: 2 })
    await askForCode()
    await typeCode()
    expect(await screen.findByRole('alert')).toHaveTextContent('The code did not match. Attempts left: 2')
    expect(screen.getByRole('textbox', { name: 'One-time code' })).toBeInTheDocument()
  })

  it.each([
    ['expired', 'This code has expired. Send a new one.'],
    ['exhausted', 'Too many attempts. Send a new code.'],
    ['no_challenge', 'No code is pending for this estimate. Send a new one.'],
  ])('offers a new code when the code is %s', async (reason, words) => {
    api.verifyOtp.mockResolvedValue({ verified: false, reason })
    await askForCode()
    await typeCode()
    expect(await screen.findByText(words)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'One-time code' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Send one-time code' }))
    expect(api.requestOtp).toHaveBeenCalledTimes(2)
    expect(await screen.findByRole('textbox', { name: 'One-time code' })).toHaveValue('')
  })

  it('tells the customer to call the workshop when codes cannot be sent, not which setting is missing', async () => {
    api.requestOtp.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'Phone codes need MESSAGING_TRANSPORT.', { status: 503 }),
    )
    await askForCode()
    expect(await screen.findByText('SMS not connected')).toBeInTheDocument()
    expect(screen.getByText(/Ask the workshop to take your answer by phone or in person/)).toBeInTheDocument()
    expect(screen.queryByText(/MESSAGING_TRANSPORT/)).toBeNull()
  })

  it('goes back to the code step when the link no longer holds the proven code', async () => {
    api.sign.mockRejectedValue(
      new RepositoryError('bad_request', 'The one-time code has not been verified for this link.', { status: 400, field: 'challengeId' }),
    )
    renderWithProviders(<EstimateApproval />, { route: ROUTE })
    await userEvent.click(await screen.findByRole('radio', { name: /^Approve/ }))
    await signAndVerify()
    await userEvent.click(screen.getByRole('button', { name: /^Approve/ }))
    expect(await screen.findByText(/Your code is no longer valid/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send one-time code' })).toBeInTheDocument()
  })
})
