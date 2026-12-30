import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** Saving something new must not break the list behind the form.
 *
 *  `useCreate` used to put the form's input in every cached list while the
 *  save was in flight. The input carries no status, which only the server
 *  sets, so the bookings list and the payroll runs both crashed the moment
 *  somebody pressed save: the record was made, and the screen was gone.
 *
 *  The server's answer is held open here, because the crash lived in the time
 *  before it. The rows are faked at the repository seam, so the screens, the
 *  forms and the hook under test are the real ones. */
const h = vi.hoisted(() => ({
  apptList: vi.fn(),
  apptCreate: vi.fn(),
  runList: vi.fn(),
  runCreate: vi.fn(),
  bayList: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.apptList, create: h.apptCreate },
      payrollRuns: { ...actual.repository.payrollRuns, list: h.runList, create: h.runCreate },
      serviceBays: { ...actual.repository.serviceBays, list: h.bayList },
    },
  }
})

const { useCollection, useCreate, usePagedCollection } = await import('@/data/useCollection')
const { Appointments } = await import('@/screens/registry/Appointments')
const { PayrollManagement } = await import('@/screens/hr/PayrollManagement')

const BOOKED = {
  _id: '01APPTAAAAAAAAAAAAAAAAAAAA',
  time: '9:00 AM',
  cust: 'Customer One',
  veh: 'Toyota Camry 2024',
  plate: 'RUH 4821',
  svc: 'Oil Change',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: '',
  mins: 60,
  scheduledDate: '2032-03-01',
}

const NEW_BOOKING = {
  ...BOOKED,
  _id: '01APPTBBBBBBBBBBBBBBBBBBBB',
  cust: 'Customer Two',
  plate: 'RSA 1234',
  status: 'awaiting',
  scheduledDate: '2032-03-02',
}

const RUN = { _id: '01RUNAAAAAAAAAAAAAAAAAAAAA', period: '2026-01', status: 'draft', netPayHalalas: null, postedAt: null }
const NEW_RUN = { ...RUN, _id: '01RUNBBBBBBBBBBBBBBBBBBBBB', period: '2026-02' }

const BAY = {
  _id: '01BAYAAAAAAAAAAAAAAAAAAAAA',
  id: 'BAY-01',
  code: 'BAY-01',
  name: 'Bay 1',
  nameAr: null,
  kind: 'lift',
  status: 'active',
}

const page = (rows: unknown[]) => ({
  rows: [...rows],
  page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
})

/** What the fake server holds. A create adds to it only when it is answered. */
let bookings: unknown[] = []
let runs: unknown[] = []

/** A save the test answers when it is ready to. */
function heldAnswer<T>() {
  let accept!: (row: T) => void
  let refuse!: (cause: Error) => void
  const promise = new Promise<T>((resolve, reject) => {
    accept = resolve
    refuse = reject
  })
  return { promise, accept, refuse }
}

beforeEach(() => {
  bookings = [BOOKED]
  runs = [RUN]
  h.apptList.mockReset().mockImplementation(async () => page(bookings))
  h.runList.mockReset().mockImplementation(async () => page(runs))
  h.bayList.mockReset().mockImplementation(async () => page([BAY]))
  h.apptCreate.mockReset()
  h.runCreate.mockReset()
})

describe('the bookings list while a new booking is being saved', () => {
  /** Sets a form control by its field name, the name the schema uses. */
  function setField(name: string, value: string) {
    const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
    if (!control) throw new Error(`no control named ${name}`)
    fireEvent.change(control, { target: { value } })
  }

  async function bookFromTheList() {
    const user = userEvent.setup()
    renderScreen(Appointments, { role: 'owner' })
    await screen.findByText('Customer One')
    await user.click(screen.getByRole('button', { name: /New Appointment/ }))
    await screen.findByRole('group', { name: 'Services' })
    await screen.findByRole('option', { name: /BAY-01/ })
    setField('customerName', 'Customer Two')
    setField('plate', 'RSA 1234')
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2024')
    fireEvent.click(screen.getByRole('checkbox', { name: /^Oil Change/ }))
    setField('scheduledDate', '2032-03-02')
    setField('timeLabel', '9:00 AM')
    setField('durationMins', '60')
    setField('bay', BAY._id)
    /* The footer's button, not the form's screen-reader-only twin. */
    const buttons = screen.getAllByRole('button', { name: /Book Appointment/ })
    await user.click(buttons[buttons.length - 1]!)
    await waitFor(() => expect(h.apptCreate).toHaveBeenCalledTimes(1))
  }

  it('stays on screen, and lists the booking once the server returns it', async () => {
    const answer = heldAnswer<typeof NEW_BOOKING>()
    h.apptCreate.mockReturnValue(answer.promise)
    await bookFromTheList()

    /* Still saving: the list stands as it was, with no half-made row. */
    expect(screen.getByText('Customer One')).toBeInTheDocument()
    expect(screen.getByText('All 1')).toBeInTheDocument()

    await act(async () => {
      bookings = [BOOKED, NEW_BOOKING]
      answer.accept(NEW_BOOKING)
    })
    expect(await screen.findByText('All 2')).toBeInTheDocument()
    expect(screen.getByText('RSA 1234')).toBeInTheDocument()
    expect(screen.getByText('Awaiting 1')).toBeInTheDocument()
  })

  it('stays on screen when the server refuses the booking', async () => {
    const answer = heldAnswer<typeof NEW_BOOKING>()
    h.apptCreate.mockReturnValue(answer.promise)
    await bookFromTheList()

    await act(async () => {
      answer.refuse(new Error('Bay 1 is already booked for that time.'))
    })
    expect((await screen.findAllByText(/Bay 1 is already booked for that time\./)).length).toBeGreaterThan(0)
    expect(screen.getByText('Customer One')).toBeInTheDocument()
    expect(screen.getByText('All 1')).toBeInTheDocument()
  })
})

describe('the payroll runs while a new run is being saved', () => {
  it('stay on screen, and list the run once the server returns it', async () => {
    const answer = heldAnswer<typeof NEW_RUN>()
    h.runCreate.mockReturnValue(answer.promise)
    const user = userEvent.setup()
    renderScreen(PayrollManagement, { role: 'hr' })
    await screen.findByText('2026-01')
    await user.click(screen.getByRole('button', { name: 'New draft run' }))
    fireEvent.change(screen.getByLabelText('Period (YYYY-MM)'), { target: { value: '2026-02' } })
    await user.click(screen.getByRole('button', { name: 'Create draft' }))
    await waitFor(() => expect(h.runCreate).toHaveBeenCalledTimes(1))

    /* Still saving: one run, and the page that lists it. */
    expect(screen.getByText('2026-01')).toBeInTheDocument()
    expect(screen.getAllByText('draft')).toHaveLength(1)

    await act(async () => {
      runs = [NEW_RUN, RUN]
      answer.accept(NEW_RUN)
    })
    expect(await screen.findByText('Draft run created')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('draft')).toHaveLength(2))
    expect(screen.getByText('2026-01')).toBeInTheDocument()
  })
})

describe('useCreate', () => {
  function mount() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children)
    return renderHook(
      () => ({
        rows: useCollection('appointments'),
        paged: usePagedCollection('appointments', { page: 1 }),
        create: useCreate('appointments'),
      }),
      { wrapper },
    )
  }

  it('gives the lists nothing the server has not returned', async () => {
    const answer = heldAnswer<typeof NEW_BOOKING>()
    h.apptCreate.mockReturnValue(answer.promise)
    const { result } = mount()
    await waitFor(() => expect(result.current.rows.data).toHaveLength(1))
    await waitFor(() => expect(result.current.paged.data?.rows).toHaveLength(1))

    act(() => result.current.create.mutate({ input: { cust: 'Customer Two' } as never }))
    await waitFor(() => expect(h.apptCreate).toHaveBeenCalledTimes(1))
    expect(result.current.rows.data).toEqual([BOOKED])
    expect(result.current.paged.data?.page.total).toBe(1)

    /* The re-read is held open, so what shows is the row the create returned. */
    h.apptList.mockImplementation(() => new Promise(() => undefined))
    await act(async () => {
      answer.accept(NEW_BOOKING)
    })
    await waitFor(() => expect(result.current.rows.data).toEqual([BOOKED, NEW_BOOKING]))
    expect(result.current.paged.data?.page.total).toBe(2)
  })

  it('does not list a row twice when a re-read brought it before the answer', async () => {
    const answer = heldAnswer<typeof NEW_BOOKING>()
    h.apptCreate.mockReturnValue(answer.promise)
    const { result } = mount()
    await waitFor(() => expect(result.current.rows.data).toHaveLength(1))
    await waitFor(() => expect(result.current.paged.data?.rows).toHaveLength(1))

    act(() => result.current.create.mutate({ input: { cust: 'Customer Two' } as never }))
    await waitFor(() => expect(h.apptCreate).toHaveBeenCalledTimes(1))
    bookings = [BOOKED, NEW_BOOKING]
    /* One of the two lists is read again; the other still waits for the answer. */
    await act(async () => {
      await result.current.rows.refetch()
    })
    await waitFor(() => expect(result.current.rows.data).toHaveLength(2))

    h.apptList.mockImplementation(() => new Promise(() => undefined))
    await act(async () => {
      answer.accept(NEW_BOOKING)
    })
    await waitFor(() => expect(result.current.create.isSuccess).toBe(true))
    expect(result.current.rows.data).toEqual([BOOKED, NEW_BOOKING])
    expect(result.current.paged.data?.rows).toEqual([BOOKED, NEW_BOOKING])
    expect(result.current.paged.data?.page.total).toBe(2)
  })
})
