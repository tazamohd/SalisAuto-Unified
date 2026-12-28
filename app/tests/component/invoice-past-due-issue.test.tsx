import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { Invoices } from '@/screens/finance/Invoices'
import { Payments } from '@/screens/finance/Payments'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { RepositoryError, type EstimateRow, type InvoiceRow } from '@/data/repository'
import { workshopToday } from '@/lib/workshopTimeZone'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** FI14: a due date that has passed is noticed before an invoice is issued.
 *
 *  The server refuses an invoice due before today, when it is saved and again
 *  when it is issued, and never moves the date itself: the reader chooses a new
 *  date or goes back. The mocks below refuse a past date as the server does.
 *  The same dialog stands before every place that issues — the register, the
 *  invoice page and the payments page, the new-invoice form, and the delivery
 *  desk. Dates are counted from the workshop's today. */

const h = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  create: vi.fn(),
  read: vi.fn(),
  update: vi.fn(),
  issue: vi.fn(),
  cancel: vi.fn(),
  fromEstimate: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => {
    const rows = () => (key === 'invoices' ? h.invoices : [])
    return {
      async list() {
        return { rows: rows(), page: { page: 1, pageSize: 25, total: rows().length, totalPages: 1 } }
      },
      async get(id: string) {
        const row = rows().find((r) => r._id === id || r.id === id)
        if (!row) throw new actual.RepositoryError('not_found', 'No record.')
        return row
      },
      async create(input: Record<string, unknown>) {
        return h.create(input)
      },
    }
  }
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: null } }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    invoiceDueDefaultApi: { read: h.read },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  updateInvoice: h.update,
  issueInvoice: h.issue,
  cancelInvoice: h.cancel,
  invoiceFromEstimate: h.fromEstimate,
}))

const day = (days: number): string => {
  const date = new Date(`${workshopToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
const PAST = day(-2)
const TERM = day(14)

const draft = (dueDate: string) => ({
  _id: 'ROW-1',
  id: 'INV-DRAFT',
  cust: 'Noura Al-Qahtani',
  customerId: 'C1',
  due: dueDate,
  dueDate,
  amount: '1,840 SAR',
  status: 'draft',
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 0,
  balanceHalalas: 184_000,
})

/** `checkInvoiceDueDate`, as the API answers with it. */
const PAST_DATE = { en: 'The due date is before the invoice date.', ar: 'تاريخ الاستحقاق يسبق تاريخ الفاتورة.' }
const pastDate = () =>
  new RepositoryError('rule_violated', PAST_DATE.en, { status: 422, field: 'dueDate', messages: PAST_DATE })
const refusePast = <T,>(dueDate: string, answer: T): T => {
  if (dueDate < workshopToday()) throw pastDate()
  return answer
}

const REFUSAL = new RepositoryError('approval_required', 'Above your approval ceiling.', { status: 403 })

beforeEach(() => {
  h.invoices = [draft(PAST)]
  h.read.mockReset().mockResolvedValue({ invoiceDate: day(0), dueDate: TERM })
  h.update.mockReset().mockResolvedValue({})
  h.issue.mockReset().mockResolvedValue({ _id: 'ROW-1', id: 'INV-DRAFT', status: 'unpaid' })
  h.cancel.mockReset().mockResolvedValue({})
  h.create.mockReset().mockImplementation(async (input: { dueDate: string }) =>
    refusePast(input.dueDate, { ...input, _id: 'NEW-1', id: 'INV-NEW', status: 'draft' }))
  h.fromEstimate.mockReset().mockImplementation(async (_ref: string, input: { dueDate: string }) =>
    refusePast(input.dueDate, { _id: 'ROW-2', id: 'INV-DESK', status: 'draft' }))
})

const TITLE = /The due date has passed/
const warning = () => screen.findByRole('dialog', { name: TITLE })
const press = (dialog: HTMLElement, name: string) => fireEvent.click(within(dialog).getByRole('button', { name }))

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

describe('from the register, the invoice page and the payments page', () => {
  const SCREENS = [
    ['the register', Invoices, '/invoices', 'Issue'],
    ['the invoice page', InvoiceDetail, '/invoice-detail?id=ROW-1', /Issue/],
    ['the payments page', Payments, '/payments', 'Issue'],
  ] as const

  it.each(SCREENS)('%s warns, names the date, and offers the customer’s own next date', async (_name, Screen, route, name) => {
    renderWithProviders(<Screen />, { role: 'accountant', route })
    fireEvent.click(await screen.findByRole('button', { name }))
    const dialog = await warning()
    expect(dialog).toHaveTextContent('INV-DRAFT')
    expect(dialog).toHaveTextContent('Issuing commits the amount to the customer')
    await waitFor(() => expect(within(dialog).getByLabelText('New due date')).toHaveValue(TERM))
    expect(h.read).toHaveBeenCalledWith('C1')
    expect(h.issue).not.toHaveBeenCalled()
  })

  it('issues with the new date: saves it on the draft first', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: TERM })
    expect(h.update.mock.invocationCallOrder[0]!).toBeLessThan(h.issue.mock.invocationCallOrder[0]!)
    expect(await screen.findByText('Invoice issued')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('offers no way to issue on the date that has passed', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    expect(dialog).toHaveTextContent('Choose a new due date to issue it.')
    expect(within(dialog).getAllByRole('button', { name: /Issue|Go back/ }).map((button) => button.textContent)).toEqual([
      'Go back',
      'Issue with the new date',
    ])
  })

  it.each(['en', 'ar'] as const)('gives the server’s refusal in %s when the date passed only there', async (language) => {
    h.invoices = [draft(day(0))]
    h.issue.mockRejectedValue(pastDate())
    const say = (source: string) => (language === 'ar' ? arabic(source) : source)
    renderWithProviders(<Invoices />, { role: 'accountant', language })
    fireEvent.click(await screen.findByRole('button', { name: say('Issue') }))
    press(await screen.findByRole('dialog'), say('Issue invoice'))
    expect(await screen.findByText(PAST_DATE[language])).toBeInTheDocument()
    expect(screen.getByText(say('Not issued'))).toBeInTheDocument()
    expect(h.update).not.toHaveBeenCalled()
  })

  it('goes back without saving, issuing, or opening the row behind the dialog', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/payments" element={<Payments />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      { role: 'accountant', route: '/payments' },
    )
    const button = await screen.findByRole('button', { name: 'Issue' })
    fireEvent.click(button)
    const dialog = await warning()
    fireEvent.click(within(dialog).getByLabelText('New due date'))
    press(dialog, 'Go back')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(h.update).not.toHaveBeenCalled()
    expect(h.issue).not.toHaveBeenCalled()
    expect(screen.queryByTestId('where')).toBeNull()
    expect(button).toBeEnabled()
  })

  it.each([['today', 0], ['later', 5]])('does not warn about a date of %s', async (_name, days) => {
    h.invoices = [draft(day(days))]
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Issue this invoice?')
    expect(dialog).not.toHaveTextContent(TITLE)
    press(dialog, 'Issue invoice')
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).not.toHaveBeenCalled()
  })

  it('says the draft was saved but not issued when the issue is refused after the save', async () => {
    h.issue.mockRejectedValue(REFUSAL)
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    expect(await screen.findByText('Saved, not issued')).toBeInTheDocument()
    expect(screen.getByText(/The new due date is saved on the draft\..*Above your approval ceiling\./)).toBeInTheDocument()
  })

  it('gives the refusal in the reader’s language, after saying what was saved', async () => {
    const messages = { en: 'The period is closed.', ar: 'الفترة مقفلة.' }
    h.issue.mockRejectedValue(new RepositoryError('rule_violated', messages.en, { status: 422, messages }))
    renderWithProviders(<Invoices />, { role: 'accountant', language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: arabic('Issue') }))
    const dialog = await screen.findByRole('dialog', { name: /انقضى تاريخ الاستحقاق/ })
    const confirm = within(dialog).getByRole('button', { name: arabic('Issue with the new date') })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    expect(
      await screen.findByText(`${arabic('The new due date is saved on the draft.')} ${messages.ar}`),
    ).toBeInTheDocument()
  })

  it('issues nothing when the new date could not be saved', async () => {
    h.update.mockRejectedValue(new RepositoryError('internal', 'Unavailable.', { status: 500 }))
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    expect(await screen.findByText('Not issued')).toBeInTheDocument()
    expect(h.issue).not.toHaveBeenCalled()
  })

  it('still takes a typed date when the default could not be read, and not one that has passed', async () => {
    h.read.mockRejectedValue(new RepositoryError('internal', 'Unavailable.', { status: 500 }))
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    expect(await within(dialog).findByText('The default due date could not be read. Enter the due date.')).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Issue with the new date' })
    expect(confirm).toBeDisabled()

    const field = within(dialog).getByLabelText('New due date')
    fireEvent.change(field, { target: { value: day(-1) } })
    expect(within(dialog).getByText('Choose today or a later date.')).toBeInTheDocument()
    expect(confirm).toBeDisabled()

    fireEvent.change(field, { target: { value: day(7) } })
    fireEvent.click(confirm)
    await waitFor(() => expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: day(7) }))
  })

  it('offers 30 days from today when no term is set', async () => {
    h.read.mockResolvedValue({ invoiceDate: day(0), dueDate: null })
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByLabelText('New due date')).toHaveValue(day(30)))
  })

  it('asks in Arabic on a phone, with the two choices', async () => {
    setViewportWidth(390)
    renderWithProviders(<Payments />, { role: 'accountant', language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: arabic('Issue') }))
    const dialog = await screen.findByRole('dialog', { name: /انقضى تاريخ الاستحقاق/ })
    for (const choice of ['Go back', 'Issue with the new date']) {
      expect(arabic(choice)).not.toBe(choice)
      expect(within(dialog).getByRole('button', { name: arabic(choice) })).toHaveClass('min-h-11')
    }
    expect(dialog).toHaveTextContent('اختر تاريخ استحقاق جديدًا لإصدارها.')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: arabic('Issue with the new date') })).toBeEnabled())
    press(dialog, arabic('Issue with the new date'))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: TERM })
  })
})

/** English at desktop width and Arabic on a phone, for each promise below. */
const READERS = [
  ['English on a desktop', 'en', 1280],
  ['Arabic on a phone', 'ar', 390],
] as const
const sayIn = (language: 'en' | 'ar') => (source: string) => (language === 'ar' ? arabic(source) : source)

describe('what the reader chose and what is pending', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(READERS)('names the stored due day to a reader west of UTC: %s', async (_name, language, width) => {
    /* A worker cannot change its own zone reliably, so a formatter that names
     * no zone gets a western one here, as it would in that reader's browser. */
    const Real = Intl.DateTimeFormat
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locale, options) {
      return new Real(locale, { ...options, timeZone: options?.timeZone ?? 'America/Los_Angeles' })
    } as typeof Intl.DateTimeFormat)
    const shown = (date: string) =>
      new Real(language === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
      }).format(new Date(`${date}T00:00:00Z`))
    setViewportWidth(width)
    renderWithProviders(<Invoices />, { role: 'accountant', language })
    fireEvent.click(await screen.findByRole('button', { name: sayIn(language)('Issue') }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(shown(PAST))).toBeInTheDocument()
    expect(within(dialog).queryByText(shown(day(-3)))).toBeNull()
  })

  it.each([
    ['the register, desktop to phone in English', Invoices, 'en', 1280, 390],
    ['the register, phone to desktop in Arabic', Invoices, 'ar', 390, 1280],
    ['the payments page, desktop to phone in Arabic', Payments, 'ar', 1280, 390],
    ['the payments page, phone to desktop in English', Payments, 'en', 390, 1280],
  ] as const)('keeps the chosen date when the layout changes: %s', async (_name, Screen, language, from, to) => {
    const say = sayIn(language)
    setViewportWidth(from)
    renderWithProviders(<Screen />, { role: 'accountant', language })
    fireEvent.click(await screen.findByRole('button', { name: say('Issue') }))
    const field = await screen.findByLabelText(say('New due date'))
    await waitFor(() => expect(field).toHaveValue(TERM))
    fireEvent.change(field, { target: { value: day(7) } })

    act(() => setViewportWidth(to))
    /* The other layout drew a dialog of its own. */
    expect(field).not.toBeInTheDocument()
    await waitFor(() => expect(h.read).toHaveBeenCalledTimes(2))
    expect(screen.getByLabelText(say('New due date'))).toHaveValue(day(7))
    press(screen.getByRole('dialog'), say('Issue with the new date'))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: day(7) })
  })

  it('forgets the chosen date once the reader goes back', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    const button = await screen.findByRole('button', { name: 'Issue' })
    fireEvent.click(button)
    let dialog = await warning()
    fireEvent.change(within(dialog).getByLabelText('New due date'), { target: { value: day(7) } })
    press(dialog, 'Go back')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(button)
    dialog = await warning()
    await waitFor(() => expect(within(dialog).getByLabelText('New due date')).toHaveValue(TERM))
  })

  const DESK = () => <DeliveryBilling invoices={[draft(PAST) as unknown as InvoiceRow]} estimates={[]} />
  it.each([
    ['the register in English on a desktop', Invoices, 'accountant', 'Issue', 'en', 1280],
    ['the register in Arabic on a phone', Invoices, 'accountant', 'Issue', 'ar', 390],
    ['the delivery desk in English on a desktop', DESK, 'owner', 'Issue invoice', 'en', 1280],
    ['the delivery desk in Arabic on a phone', DESK, 'owner', 'Issue invoice', 'ar', 390],
  ] as const)('%s does not say nothing was saved once the new date is saved', async (_name, Screen, role, name, language, width) => {
    h.issue.mockRejectedValue(new RepositoryError('network', 'Failed to fetch'))
    const say = sayIn(language)
    setViewportWidth(width)
    renderWithProviders(<Screen />, { role, language })
    fireEvent.click(await screen.findByRole('button', { name: say(name) }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: say('Issue with the new date') })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    expect(await screen.findByText(say('Saved, not issued'))).toBeInTheDocument()
    expect(
      screen.getByText(`${say('The new due date is saved on the draft.')} ${say('The server could not be reached.')}`),
    ).toBeInTheDocument()
  })

  it('still says nothing was saved when the new date did not reach the server', async () => {
    h.update.mockRejectedValue(new RepositoryError('network', 'Failed to fetch'))
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    expect(await screen.findByText('The server could not be reached. Nothing was saved.')).toBeInTheDocument()
  })

  describe.each(READERS)('two drafts, %s', (_name, language, width) => {
    const say = sayIn(language)
    const buttons = (name: string) => screen.getAllByRole('button', { name: say(name) })

    /** Draft A's issue request is sent and left unanswered. */
    async function issueFirst() {
      let answer!: () => void
      h.issue.mockImplementationOnce(
        () => new Promise((resolve) => { answer = () => resolve({ _id: 'ROW-1', id: 'INV-DRAFT', status: 'unpaid' }) }),
      )
      h.invoices = [draft(day(5)), { ...draft(day(5)), _id: 'ROW-2', id: 'INV-OTHER' }]
      setViewportWidth(width)
      renderWithProviders(<Invoices />, { role: 'accountant', language })
      await waitFor(() => expect(buttons('Issue')).toHaveLength(2))
      fireEvent.click(buttons('Issue')[0]!)
      press(await screen.findByRole('dialog'), say('Issue invoice'))
      await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(buttons('Issue')[0]).toBeDisabled()
      expect(buttons('Issue')[1]).toBeEnabled()
      return () => answer()
    }

    it('keeps the first pending when the second is backed out of, until its own answer', async () => {
      const answer = await issueFirst()
      fireEvent.click(buttons('Issue')[1]!)
      press(await screen.findByRole('dialog'), say('Cancel'))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await act(async () => {})
      expect(buttons('Issue')[0]).toBeDisabled()
      expect(buttons('Cancel invoice')[0]).toBeDisabled()
      await act(async () => answer())
      await waitFor(() => expect(buttons('Issue')[0]).toBeEnabled())
    })

    it('keeps the first pending when the second is cancelled', async () => {
      await issueFirst()
      fireEvent.click(buttons('Cancel invoice')[1]!)
      press(await screen.findByRole('dialog'), say('Cancel invoice'))
      expect(await screen.findByText(say('Invoice cancelled'))).toBeInTheDocument()
      await waitFor(() => expect(buttons('Cancel invoice')[1]).toBeEnabled())
      expect(h.cancel).toHaveBeenCalledWith('ROW-2')
      expect(buttons('Issue')[0]).toBeDisabled()
    })
  })
})

describe('from the new-invoice form', () => {
  const HINT = 'This due date has passed. Choose today or a later date.'
  afterEach(() => {
    vi.useRealTimers()
  })

  async function fill(dueDate: string) {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'accountant' })
    fireEvent.change(await screen.findByLabelText(/Customer/), { target: { value: 'Walk-in' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Front brake pads' } })
    fireEvent.change(screen.getByLabelText('Unit Price'), { target: { value: '310' } })
    fireEvent.change(screen.getByLabelText(/Due date/), { target: { value: dueDate } })
    return user
  }

  it.each([['Save Draft', 'Draft saved'], ['Send Invoice', 'Invoice issued']])('says the typed date has passed, and %s shows the server’s refusal until it is changed', async (button, done) => {
    const user = await fill(PAST)
    expect(screen.getByText(HINT)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: button }))
    expect((await screen.findAllByText(PAST_DATE.en)).length).toBeGreaterThan(0)
    expect(screen.queryByText('Draft saved')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(h.issue).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Due date/), { target: { value: day(0) } })
    await user.click(screen.getByRole('button', { name: button }))
    expect(await screen.findByText(done)).toBeInTheDocument()
  })

  it('says nothing of today', async () => {
    await fill(day(0))
    expect(screen.queryByText(HINT)).toBeNull()
  })

  it('warns when the saved draft’s date has gone by since; going back leaves it, and a new date issues it', async () => {
    const user = await fill(day(0))
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    const saved = await screen.findByRole('button', { name: 'Issue Invoice' })
    /* The form is left open past midnight. */
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 86_400_000 })
    await user.click(saved)
    press(await warning(), 'Go back')
    const again = await screen.findByRole('button', { name: 'Issue Invoice' })
    expect(h.issue).not.toHaveBeenCalled()

    await user.click(again)
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    h.issue.mockRejectedValueOnce(REFUSAL)
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.update).toHaveBeenCalledWith('NEW-1', { dueDate: TERM }))
    expect(await screen.findByText('Saved, not issued')).toBeInTheDocument()
    /* The field shows the date the draft now carries, and it is no longer late. */
    expect(screen.getByLabelText(/Due date/)).toHaveValue(TERM)
    await user.click(await screen.findByRole('button', { name: 'Issue Invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sends at once when the date is ahead', async () => {
    const user = await fill(day(10))
    await user.click(screen.getByRole('button', { name: 'Send Invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('NEW-1'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the warning under the field in Arabic on a phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<InvoiceCreate />, { role: 'accountant', language: 'ar' })
    fireEvent.change(await screen.findByLabelText(new RegExp(arabic('Due date'))), { target: { value: PAST } })
    expect(
      await screen.findByText(`${arabic('This due date has passed.')} ${arabic('Choose today or a later date.')}`),
    ).toBeInTheDocument()
  })
})

describe('from the delivery desk', () => {
  const ESTIMATE = { _id: 'E1', id: 'EST-1', cust: 'Noura', customerId: 'C1', status: 'approved' } as unknown as EstimateRow

  it('warns about a draft already on the card, and each choice does what it says', async () => {
    renderWithProviders(<DeliveryBilling invoices={[draft(PAST) as unknown as InvoiceRow]} estimates={[]} />, { role: 'owner' })
    const button = screen.getByRole('button', { name: 'Issue invoice' })
    fireEvent.click(button)
    press(await warning(), 'Go back')
    await waitFor(() => expect(button).toBeEnabled())
    expect(h.issue).not.toHaveBeenCalled()

    fireEvent.click(button)
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledTimes(1))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: TERM })
  })

  it('raises and issues on today’s date, and shows the server’s refusal of a past one', async () => {
    h.read.mockResolvedValue({ invoiceDate: day(0), dueDate: null })
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[ESTIMATE]} />, { role: 'owner' })
    const field = await screen.findByLabelText('Due date')
    await waitFor(() => expect(field).toHaveValue(day(0)))
    fireEvent.click(screen.getByRole('button', { name: 'Raise invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-2'))
    expect(screen.queryByRole('dialog')).toBeNull()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Raise invoice' })).toBeEnabled())
    fireEvent.change(field, { target: { value: PAST } })
    fireEvent.click(screen.getByRole('button', { name: 'Raise invoice' }))
    expect(await screen.findByText('Could not raise the invoice')).toBeInTheDocument()
    expect(screen.getByText(PAST_DATE.en)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(h.issue).toHaveBeenCalledTimes(1)
  })
})
