import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The ways to sign an estimate beside the texted code, and the staff action
 *  that signs for the customer. The one-time code path is covered in
 *  workshop-live-wiring.test.tsx; this file pins what is new: the method
 *  choice for a signed-in customer, the PIN form's validation, shop approval
 *  and customer signature as two separate states, the channel the signature
 *  was given by, and the on-behalf dialog with its permission gate. */
const wire = vi.hoisted(() => ({
  estimate: null as null | Record<string, unknown>,
  signWithPin: vi.fn(),
  signWithPasskey: vi.fn(),
  signOnBehalf: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    estimateOtp: {
      request: () => Promise.resolve({ challengeId: 'c1', expiresAt: '2026-12-06', destination: '••• 4471' }),
      verify: () => Promise.resolve({ verified: true }),
    },
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        get: () => Promise.resolve(wire.estimate),
      },
    },
  }
})

/* The line items are not what this file tests. Left unserved, their read
 * fails on this live build and the page rightly shows that failure as an alert
 * of its own, which would sit beside the signing alerts asserted below. */
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchEstimateLines: () => Promise.resolve({ rows: [] }) }
})

vi.mock('@/lib/customerSigning', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/customerSigning')>()
  return {
    ...mod,
    passkeyAssertionSupported: () => true,
    signingApi: {
      signWithPin: (...args: unknown[]) => wire.signWithPin(...args),
      signWithPasskey: (...args: unknown[]) => wire.signWithPasskey(...args),
      signOnBehalf: (...args: unknown[]) => wire.signOnBehalf(...args),
    },
  }
})

const estimate = (over: Record<string, unknown> = {}) => ({
  _id: 'id-EST-7001',
  _version: 2,
  id: 'EST-7001',
  cust: 'Noura Al-Qahtani',
  veh: 'Toyota Camry 2022',
  amount: '1,437.50 SAR',
  status: 'sent',
  subtotalHalalas: 125_000,
  taxHalalas: 18_750,
  discountHalalas: 0,
  totalHalalas: 143_750,
  validUntil: null,
  customerSignedAt: null,
  customerSignatureChannel: null,
  customerSignedByUserId: null,
  customerSignatureNote: null,
  customerSignatureMethod: null,
  ...over,
})

const mount = (role: 'customer' | 'advisor' | 'technician' = 'customer') =>
  renderWithProviders(<CustomerApproval />, { role, route: '/customer-approval?estimate=EST-7001' })

afterEach(() => {
  wire.estimate = null
  vi.clearAllMocks()
})

describe('CustomerApproval — choosing how to sign', () => {
  it('offers a code, a passkey and a PIN to a signed-in customer, and the code stays the default', async () => {
    wire.estimate = estimate()
    mount()
    const group = await screen.findByRole('radiogroup', { name: 'How to sign' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((radio) => radio.textContent)).toEqual(['One-time code', 'Passkey', 'PIN'])
    expect(within(group).getByRole('radio', { name: 'One-time code' })).toBeChecked()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()
  })

  it('offers the code only to staff, who are not the customer', async () => {
    wire.estimate = estimate()
    mount('advisor')
    expect(await screen.findByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'How to sign' })).toBeNull()
  })

  it('shows shop approval and customer signature as separate states and keeps signing open', async () => {
    wire.estimate = estimate({ status: 'approved' })
    mount()
    const shop = (await screen.findByText('Shop approval')).closest('li')!
    const customer = screen.getByText('Customer signature').closest('li')!
    expect(within(shop).getByText('Approved')).toBeInTheDocument()
    expect(within(customer).getByText('Waiting')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'How to sign' })).toBeInTheDocument()
  })

  it('keeps Sign with PIN disabled until the PIN is 4 to 6 digits, then signs against the shown total', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPin.mockResolvedValue({ signed: true, channel: 'pin' })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    const field = screen.getByLabelText('PIN')
    const submit = screen.getByRole('button', { name: 'Sign with PIN' })
    expect(submit).toBeDisabled()

    await user.type(field, '123')
    expect(submit).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('A PIN is 4 to 6 digits.')

    await user.type(field, '4')
    expect(submit).toBeEnabled()
    await user.click(submit)
    await waitFor(() => expect(wire.signWithPin).toHaveBeenCalledWith('id-EST-7001', '1234', 143_750, 2))
  })

  it('keeps only digits and at most six of them in the PIN field', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    await user.type(screen.getByLabelText('PIN'), '12ab3456789')
    expect(screen.getByLabelText('PIN')).toHaveValue('123456')
  })

  it('says the attempts left after a wrong PIN, and clears the field', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPin.mockResolvedValue({ signed: false, reason: 'wrong_pin', attemptsLeft: 3 })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    await user.type(screen.getByLabelText('PIN'), '0000')
    await user.click(screen.getByRole('button', { name: 'Sign with PIN' }))
    expect(await screen.findByText(/That PIN is not correct\. Attempts left: 3/)).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toHaveValue('')
  })

  it('treats a 422 wrong PIN as a refusal, not a sign-out, and sends the estimate version', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate({ _version: 4 })
    wire.signWithPin.mockResolvedValue({ signed: false, reason: 'wrong_pin', attemptsLeft: 2 })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    await user.type(screen.getByLabelText('PIN'), '0000')
    await user.click(screen.getByRole('button', { name: 'Sign with PIN' }))
    await waitFor(() => expect(wire.signWithPin).toHaveBeenCalledWith('id-EST-7001', '0000', 143_750, 4))
    expect(await screen.findByText(/Attempts left: 2/)).toBeInTheDocument()
  })

  it('points to a reset when the PIN has been switched off', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPin.mockResolvedValue({ signed: false, reason: 'reset_required' })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    await user.type(screen.getByLabelText('PIN'), '0000')
    await user.click(screen.getByRole('button', { name: 'Sign with PIN' }))
    expect(await screen.findByText(/switched off after too many wrong tries/)).toBeInTheDocument()
  })

  it('says when the PIN is locked, in minutes', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPin.mockResolvedValue({ signed: false, reason: 'locked', retryAfterSeconds: 840 })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'PIN' }))
    await user.type(screen.getByLabelText('PIN'), '1234')
    await user.click(screen.getByRole('button', { name: 'Sign with PIN' }))
    expect(await screen.findByText(/Too many wrong PINs\. Try again in 14 min\./)).toBeInTheDocument()
  })

  it('signs with a passkey against the version and total the customer is shown', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate({ _version: 5 })
    wire.signWithPasskey.mockResolvedValue({ signed: true, channel: 'passkey' })
    mount()
    await user.click(await screen.findByRole('radio', { name: 'Passkey' }))
    await user.click(screen.getByRole('button', { name: 'Sign with passkey' }))
    await waitFor(() =>
      expect(wire.signWithPasskey).toHaveBeenCalledWith('id-EST-7001', { version: 5, totalHalalas: 143_750 }),
    )
  })

  it('asks for a refresh when the estimate changed before the passkey signed it (409)', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPasskey.mockRejectedValue(
      new RepositoryError('conflict' as never, 'This estimate changed since the customer saw it.', { status: 409 }),
    )
    mount()
    await user.click(await screen.findByRole('radio', { name: 'Passkey' }))
    await user.click(screen.getByRole('button', { name: 'Sign with passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The estimate changed or is already signed. Refresh it and try again.',
    )
  })

  it('shows a refused passkey as a plain sentence and signs nothing', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signWithPasskey.mockRejectedValue(new RepositoryError('bad_request' as never, 'no passkey', { status: 400 }))
    mount()
    await user.click(await screen.findByRole('radio', { name: 'Passkey' }))
    await user.click(screen.getByRole('button', { name: 'Sign with passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No passkey is saved on your account')
  })
})

describe('CustomerApproval — how it was signed', () => {
  it.each([
    ['sms', 'Signed by one-time code'],
    ['passkey', 'Signed with a passkey'],
    ['pin', 'Signed with a PIN'],
    ['staff_on_behalf', "Signed by a staff member on the customer's behalf"],
  ])('names the %s channel', async (channel, sentence) => {
    wire.estimate = estimate({
      status: 'approved',
      customerSignedAt: '2026-12-02T09:30:00.000Z',
      customerSignatureChannel: channel,
    })
    mount()
    expect(await screen.findByText(sentence)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'How to sign' })).toBeNull()
  })

  it('shows the note and the way the customer agreed for a signature a staff member recorded', async () => {
    wire.estimate = estimate({
      customerSignedAt: '2026-12-02T09:30:00.000Z',
      customerSignatureChannel: 'staff_on_behalf',
      customerSignedByUserId: 'u1',
      customerSignedByName: 'Salem Al-Otaibi',
      customerSignatureNote: 'Customer agreed at the counter, ID checked.',
      customerSignatureMethod: 'in_person',
    })
    mount('advisor')
    expect(await screen.findByText('Customer agreed at the counter, ID checked.')).toBeInTheDocument()
    expect(screen.getByText(/Recorded by: Salem Al-Otaibi/)).toBeInTheDocument()
    expect(screen.getByText(/How the customer agreed: In person/)).toBeInTheDocument()
  })
})

describe('Sign on the customer’s behalf', () => {
  const action = () => screen.queryByRole('button', { name: "Sign on the customer's behalf" })

  it.each(['owner', 'manager', 'advisor'] as const)('is offered to the %s', async (role) => {
    wire.estimate = estimate()
    mount(role as 'advisor')
    expect(await screen.findByText('Authorise the work')).toBeInTheDocument()
    await waitFor(() => expect(action()).toBeInTheDocument())
  })

  it.each(['technician', 'customer'] as const)('is not offered to the %s', async (role) => {
    wire.estimate = estimate()
    mount(role)
    expect(await screen.findByText('Authorise the work')).toBeInTheDocument()
    expect(action()).toBeNull()
  })

  it.each([
    ['a draft', { status: 'draft' }],
    ['rejected', { status: 'rejected' }],
    ['expired', { status: 'expired' }],
    ['past its date', { validUntil: '2020-01-01T00:00:00.000Z' }],
    ['already signed', { customerSignedAt: '2026-12-02T09:30:00.000Z', customerSignatureChannel: 'sms' }],
  ])('is hidden when the estimate is %s', async (_label, over) => {
    wire.estimate = estimate(over)
    mount('advisor')
    expect(await screen.findByText('Authorise the work')).toBeInTheDocument()
    expect(action()).toBeNull()
  })

  it('needs a note of 10 to 500 characters, counts live, and says it is not shop approval', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signOnBehalf.mockResolvedValue({ signed: true, channel: 'staff_on_behalf' })
    mount('advisor')
    await user.click(await screen.findByRole('button', { name: "Sign on the customer's behalf" }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/it is not the shop's approval/)).toBeInTheDocument()
    expect(within(dialog).getByText(/audited with your name/)).toBeInTheDocument()
    const record = within(dialog).getByRole('button', { name: "Record the customer's signature" })
    const note = within(dialog).getByLabelText('Why you are signing for the customer')
    expect(record).toBeDisabled()
    expect(within(dialog).getByText('0 / 500')).toBeInTheDocument()

    await user.type(note, 'too short')
    expect(within(dialog).getByText('9 / 500')).toBeInTheDocument()
    expect(record).toBeDisabled()

    await user.type(note, '!')
    expect(within(dialog).getByText('10 / 500')).toBeInTheDocument()
    expect(record).toBeEnabled()

    /* Spaces do not count: the server trims before it counts. */
    await user.clear(note)
    await user.type(note, '   ok       ')
    expect(record).toBeDisabled()
  })

  it('refuses a note over 500 characters', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    mount('advisor')
    await user.click(await screen.findByRole('button', { name: "Sign on the customer's behalf" }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByLabelText('Why you are signing for the customer'))
    await user.paste('x'.repeat(501))
    expect(within(dialog).getByText('501 / 500')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: "Record the customer's signature" })).toBeDisabled()
    expect(within(dialog).getByText('The note is longer than 500 characters.')).toBeInTheDocument()
  })

  it('sends the trimmed note and the chosen method, then closes', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signOnBehalf.mockResolvedValue({ signed: true, channel: 'staff_on_behalf' })
    mount('advisor')
    await user.click(await screen.findByRole('button', { name: "Sign on the customer's behalf" }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Why you are signing for the customer'), '  Agreed by phone at 10:15.  ')
    await user.selectOptions(within(dialog).getByLabelText('How the customer agreed (optional)'), 'phone')
    await user.click(within(dialog).getByRole('button', { name: "Record the customer's signature" }))
    await waitFor(() =>
      expect(wire.signOnBehalf).toHaveBeenCalledWith('id-EST-7001', { note: 'Agreed by phone at 10:15.', method: 'phone' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('leaves the method out when none is chosen', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signOnBehalf.mockResolvedValue({ signed: true, channel: 'staff_on_behalf' })
    mount('advisor')
    await user.click(await screen.findByRole('button', { name: "Sign on the customer's behalf" }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Why you are signing for the customer'), 'Customer signed a paper copy.')
    await user.click(within(dialog).getByRole('button', { name: "Record the customer's signature" }))
    await waitFor(() =>
      expect(wire.signOnBehalf).toHaveBeenCalledWith('id-EST-7001', { note: 'Customer signed a paper copy.' }),
    )
  })

  it('keeps the dialog open and shows the server’s refusal', async () => {
    const user = userEvent.setup()
    wire.estimate = estimate()
    wire.signOnBehalf.mockRejectedValue(new RepositoryError('conflict' as never, 'This estimate is already signed.', { status: 409 }))
    mount('advisor')
    await user.click(await screen.findByRole('button', { name: "Sign on the customer's behalf" }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Why you are signing for the customer'), 'Customer agreed in person.')
    await user.click(within(dialog).getByRole('button', { name: "Record the customer's signature" }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This estimate is already signed.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
