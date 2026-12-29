import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, renderWithProviders } from './helpers/render'

/** A refused save must leave every list exactly as it was, say why, and let a
 *  retry succeed once — while an in-flight create shows nothing before the
 *  server answers (the crash fix itself is pinned in
 *  create-waits-for-server.test.tsx, and the status pill no longer trusts an
 *  undefined status). */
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
const { RepositoryError } = await import('@/data/repository')
const { PayrollManagement } = await import('@/screens/hr/PayrollManagement')
const { StatusPill } = await import('@/screens/hr/bits')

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
  plate: 'RSD 1234',
  status: 'awaiting',
  scheduledDate: '2032-03-02',
}

const RUN = { _id: '01RUNAAAAAAAAAAAAAAAAAAAAA', period: '2024-01', status: 'draft', netPayHalalas: null, postedAt: null }
const NEW_RUN = { ...RUN, _id: '01RUNBBBBBBBBBBBBBBBBBBBBB', period: '2024-02' }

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

let bookings: unknown[] = []
let runs: unknown[] = []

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

describe('useCreate when the server refuses', () => {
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

  it('leaves every list unchanged, surfaces the error, and adds the row once on retry', async () => {
    const refusal = heldAnswer<typeof NEW_BOOKING>()
    h.apptCreate.mockReturnValueOnce(refusal.promise)
    const { result } = mount()
    await waitFor(() => expect(result.current.rows.data).toHaveLength(1))
    await waitFor(() => expect(result.current.paged.data?.rows).toHaveLength(1))

    act(() => result.current.create.mutate({ input: { cust: 'Customer Two' } as never }))
    await waitFor(() => expect(h.apptCreate).toHaveBeenCalledTimes(1))
    /* The save is in flight: no half-made row is in either list. */
    expect(result.current.rows.data).toEqual([BOOKED])
    expect(result.current.paged.data?.page.total).toBe(1)

    await act(async () => {
      refusal.refuse(new RepositoryError('rule_violated', 'Bay 1 is already booked for that time.'))
    })
    await waitFor(() => expect(result.current.create.isError).toBe(true))
    expect(result.current.create.error?.message).toBe('Bay 1 is already booked for that time.')
    expect(result.current.rows.data).toEqual([BOOKED])
    expect(result.current.paged.data?.rows).toEqual([BOOKED])
    expect(result.current.paged.data?.page.total).toBe(1)

    /* Retry: the server accepts, and the row lands exactly once. */
    h.apptCreate.mockResolvedValueOnce(NEW_BOOKING)
    bookings = [BOOKED, NEW_BOOKING]
    act(() => result.current.create.mutate({ input: { cust: 'Customer Two' } as never }))
    await waitFor(() => expect(result.current.create.isSuccess).toBe(true))
    await waitFor(() => expect(result.current.rows.data).toEqual([BOOKED, NEW_BOOKING]))
    expect(result.current.paged.data?.rows).toEqual([BOOKED, NEW_BOOKING])
    expect(result.current.paged.data?.page.total).toBe(2)
  })
})

describe('the payroll runs when the server refuses a new draft', () => {
  it('keeps the dialog open and the list unchanged, shows why, and creates the run on retry', async () => {
    h.runCreate.mockRejectedValueOnce(
      new RepositoryError('rule_violated', 'A payroll run for 2024-02 already exists.'),
    )
    const user = userEvent.setup()
    renderScreen(PayrollManagement, { role: 'hr' })
    await screen.findByText('2024-01')

    await user.click(screen.getByRole('button', { name: 'New draft run' }))
    fireEvent.change(screen.getByLabelText('Period (YYYY-MM)'), { target: { value: '2024-02' } })
    await user.click(screen.getByRole('button', { name: 'Create draft' }))

    expect(await screen.findByText('Could not create the run')).toBeInTheDocument()
    expect((await screen.findAllByText(/already exists/)).length).toBeGreaterThan(0)
    expect(screen.getByText('2024-01')).toBeInTheDocument()
    expect(screen.getAllByText('draft')).toHaveLength(1)
    expect(screen.queryByText('2024-02')).toBeNull()
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeInTheDocument()

    /* The same dialog retries: one run is created, listed once. */
    h.runCreate.mockResolvedValueOnce(NEW_RUN)
    runs = [NEW_RUN, RUN]
    await user.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText('Draft run created')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('draft')).toHaveLength(2))
    /* The period shows in the new row (and in the toast description). */
    expect(screen.getAllByText('2024-02').filter((el) => el.closest('li'))).toHaveLength(1)
    expect(screen.getByText('2024-01')).toBeInTheDocument()
  })
})

describe('the bookings list', () => {
  it('shows a booking that has no status with a dash instead of taking the screen down', async () => {
    bookings = [{ ...BOOKED, status: undefined }]
    const { Appointments } = await import('@/screens/registry/Appointments')
    renderScreen(Appointments, { role: 'owner' })
    const row = (await screen.findAllByText('Customer One'))[0]!.closest('tr')!
    expect(within(row).getByText('—')).toBeInTheDocument()
  })
})

describe('StatusPill', () => {
  it('shows a dash for a missing status instead of taking the screen down', () => {
    renderWithProviders(<StatusPill value={undefined} />, { role: 'hr' })
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('still labels a real status', () => {
    renderWithProviders(<StatusPill value="on_leave" />, { role: 'hr' })
    expect(screen.getByText('on leave')).toBeInTheDocument()
  })
})
