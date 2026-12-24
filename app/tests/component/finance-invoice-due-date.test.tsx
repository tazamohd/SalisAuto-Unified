import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { computeDueDate } from '@contract/payment-term'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import type { EstimateRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Where a new invoice's due date starts (audit 1.5.2, decision D-002).
 *
 *  The organization's default payment term was saved and previewed on Financial
 *  Settings while every new invoice still opened thirty days out, counted from
 *  UTC's day. The date now comes from `GET /invoices/default-due-date`, on
 *  both screens that raise an invoice, and a date the user typed always wins.
 *
 *  Every date is counted from today, so nothing here expires.
 */
interface Answer {
  source: 'customer' | 'organization' | 'none'
  today: string
  dueDate: string | null
}

const h = vi.hoisted(() => ({
  answer: (async () => {
    throw new Error('not set')
  }) as (customerId: string | undefined) => Promise<unknown>,
  asked: [] as (string | undefined)[],
  created: [] as Record<string, unknown>[],
  raised: [] as Record<string, unknown>[],
  rows: {} as Record<string, Record<string, unknown>[]>,
  timezone: null as string | null,
}))

vi.mock('@/data/api-call', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/api-call')>()
  return {
    ...actual,
    apiCall: async (
      method: string,
      path: string,
      options: { query?: { customerId?: string }; body?: Record<string, unknown> } = {},
    ) => {
      if (method === 'GET' && path === 'invoices/default-due-date') {
        h.asked.push(options.query?.customerId)
        return h.answer(options.query?.customerId)
      }
      if (method === 'POST' && /^estimates\/.+\/invoice$/.test(path)) {
        h.raised.push(options.body!)
        return { _id: 'INV1', id: 'INV-1', status: 'draft' }
      }
      return {}
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      return (h.rows[key] ?? []).find((r) => r._id === id)
    },
    async create(input: Record<string, unknown>) {
      h.created.push(input)
      return { ...input, _id: 'INV1', id: 'INV-1', status: 'draft', totalHalalas: 11_500 }
    },
    async update() {
      return {}
    },
    async delete() {},
  })
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: h.timezone } }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const plus = (day: string, days: number) =>
  computeDueDate(day, { lines: [{ valueType: 'balance', days, endOfMonth: false }] })
const dayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
const today = () => dayIn(h.timezone ?? 'Asia/Riyadh')
const term = (days: number, source: Answer['source'] = 'organization'): Answer => ({
  source,
  today: today(),
  dueDate: plus(today(), days),
})
const none = (): Answer => ({ source: 'none', today: today(), dueDate: null })

/** An answer the test releases when it wants to. */
function held() {
  let release!: (value: Answer) => void
  const promise = new Promise<Answer>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

const due = () => screen.getByLabelText(/Due date/i) as HTMLInputElement
async function fillLine(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Description'), 'Front brake pads')
  await user.type(screen.getByLabelText('Unit Price'), '100')
}

beforeEach(() => {
  h.answer = async () => none()
  h.asked = []
  h.created = []
  h.raised = []
  h.timezone = null
  h.rows = {
    accountTaxes: [],
    chartOfAccounts: [],
    customers: [{ _id: 'C1', name: 'Noura Al-Qahtani', phone: '+966500000001' }],
  }
})

describe('Create invoice: the due date it starts from', () => {
  it.each(['advisor', 'frontdesk', 'accountant'] as const)(
    "starts from the organization's default term for %s",
    async (role) => {
      h.answer = async () => term(45)
      renderWithProviders(<InvoiceCreate />, { role })
      await waitFor(() => expect(due()).toHaveValue(plus(today(), 45)))
    },
  )

  it('keeps thirty days when the organization has set no default', async () => {
    renderWithProviders(<InvoiceCreate />, { role: 'advisor' })
    await waitFor(() => expect(h.asked).toHaveLength(1))
    expect(due()).toHaveValue(plus(today(), 30))
  })

  it('never overwrites a typed date when the setting answers late', async () => {
    const late = held()
    h.answer = () => late.promise
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    const typed = plus(today(), 3)
    fireEvent.change(due(), { target: { value: typed } })

    late.release(term(45))
    await user.type(screen.getByLabelText(/Customer/), 'Walk-in')
    await fillLine(user)
    expect(due()).toHaveValue(typed)
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ dueDate: typed })
  })

  it('saves on the term when the draft is saved before the setting answers', async () => {
    const late = held()
    h.answer = () => late.promise
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    await user.type(screen.getByLabelText(/Customer/), 'Walk-in')
    await fillLine(user)
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    late.release(term(45))
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ dueDate: plus(today(), 45) })
    await screen.findByText('Draft saved')
    await waitFor(() => expect(due()).toHaveValue(plus(today(), 45)))
  })

  it("moves to the chosen customer's own term, and leaves a typed date alone", async () => {
    h.answer = async (customerId) => (customerId === 'C1' ? term(7, 'customer') : term(45))
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'advisor' })
    await waitFor(() => expect(due()).toHaveValue(plus(today(), 45)))
    await user.type(screen.getByLabelText(/Customer/), 'Noura Al-Qahtani')
    await waitFor(() => expect(due()).toHaveValue(plus(today(), 7)))

    const typed = plus(today(), 21)
    fireEvent.change(due(), { target: { value: typed } })
    await user.clear(screen.getByLabelText(/Customer/))
    await user.type(screen.getByLabelText(/Customer/), 'Walk-in')
    await waitFor(() => expect(due()).toHaveValue(typed))
  })

  it('is not an unsaved edit: leaving an untouched form asks nothing', async () => {
    h.answer = async () => term(45)
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    await waitFor(() => expect(due()).toHaveValue(plus(today(), 45)))
    await user.click(screen.getByRole('button', { name: 'Invoices' }))
    expect(screen.queryByText('Discard your changes?')).not.toBeInTheDocument()
  })

  it.each([
    ['en', 'The default payment terms could not be read. Check the due date before saving.'],
    ['ar', 'تعذّرت قراءة شروط الدفع الافتراضية. تحقّق من تاريخ الاستحقاق قبل الحفظ.'],
  ] as const)('says so in %s when the setting cannot be read, and stays usable', async (language, message) => {
    h.answer = async () => {
      throw new Error('offline')
    }
    renderWithProviders(<InvoiceCreate />, { role: 'advisor', language })
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByDisplayValue(plus(today(), 30))).toBeInTheDocument()
  })
})

describe("the workshop's own day", () => {
  /* One instant, two calendar days: 22:00 UTC is already the next day in
   * Riyadh and still the same day in London, summer or winter. */
  const utcDay = new Date().toISOString().slice(0, 10)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
    /* The read fails, so the form counts the day itself. */
    h.answer = async () => {
      throw new Error('offline')
    }
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("counts thirty days from Riyadh's day when no zone is set, not from UTC's", async () => {
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    await waitFor(() => expect(due()).toHaveValue(plus(utcDay, 31)))
  })

  it("counts from the workshop's day in another zone", async () => {
    h.timezone = 'Europe/London'
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    await waitFor(() => expect(due()).toHaveValue(plus(utcDay, 30)))
  })
})

describe('Delivery desk: the due date of an invoice raised from an estimate', () => {
  const APPROVED = { _id: 'E1', id: 'EST-1', status: 'approved', jobCardId: 'J1' } as unknown as EstimateRow
  const desk = (customerId?: string) =>
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[APPROVED]} customerId={customerId} />, {
      role: 'owner',
    })

  it("starts from the term the job card's customer is on", async () => {
    h.answer = async (customerId) => (customerId === 'C1' ? term(7, 'customer') : term(45))
    desk('C1')
    await waitFor(() => expect(due()).toHaveValue(plus(today(), 7)))
    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    await waitFor(() => expect(h.raised).toEqual([{ dueDate: plus(today(), 7) }]))
  })

  it('stays due today when no term is set, as it was', async () => {
    desk()
    await waitFor(() => expect(h.asked).toHaveLength(1))
    expect(due()).toHaveValue(today())
  })

  it('never overwrites a typed date, and raises on the term when it answers late', async () => {
    const late = held()
    h.answer = () => late.promise
    const first = desk()
    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    expect(h.raised).toHaveLength(0)
    late.release(term(45))
    await waitFor(() => expect(h.raised).toEqual([{ dueDate: plus(today(), 45) }]))
    first.unmount()

    const later = held()
    h.answer = () => later.promise
    h.raised = []
    desk()
    const typed = plus(today(), 3)
    fireEvent.change(due(), { target: { value: typed } })
    later.release(term(45))
    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    await waitFor(() => expect(h.raised).toEqual([{ dueDate: typed }]))
  })
})
