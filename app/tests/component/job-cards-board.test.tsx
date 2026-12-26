import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** BOARD-006 · Job Cards against its board: the plate and phone under the
 *  vehicle and customer, search by plate, the row's destination, and an order
 *  and an export that cover the whole list rather than the page on screen. */
const { whole, collection, download } = vi.hoisted(() => ({
  whole: vi.fn(),
  collection: vi.fn(),
  download: vi.fn<(name: string, csv: string) => boolean>(),
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useWholeCollection: whole, useCollection: collection }
})
vi.mock('@/lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/csv')>()),
  downloadCsv: download,
}))

const { JobCards } = await import('@/screens/workshop/JobCards')

const job = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `JC-${String(n).padStart(2, '0')}`,
  _id: `01${String(n).padStart(24, '0')}`,
  _createdAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
  cust: `Customer ${String(n).padStart(2, '0')}`,
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  pr: 'low',
  stage: 'repair',
  ...extra,
})
/* As the API sends them: oldest first, and more than one page. */
const ROWS = Array.from({ length: 30 }, (_, i) => job(i + 1))
ROWS[0] = job(1, { pr: 'urgent', cust: 'Aaliyah', customerId: 'CUST-1', plate: 'RUH 4821' })
ROWS[29] = job(30, { customerId: 'CUST-30', plate: 'JED 5512' })

const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }
const Where = () => <output data-testid="where">{useLocation().pathname + useLocation().search}</output>
const render = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<><JobCards /><Where /></>, { role: 'owner', route: '/job-cards', ...options })
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)
const customerReads = () => collection.mock.calls.filter(([key]) => key === 'customers')

beforeEach(() => {
  setViewportWidth(1280)
  vi.clearAllMocks()
  download.mockReturnValue(true)
  whole.mockReturnValue({ ...idle, data: ROWS })
  collection.mockImplementation((key: string) => ({
    ...idle,
    data: key === 'customers' ? [{ _id: 'CUST-30', phone: '+966 55 482 1190' }] : [],
  }))
})

describe('the job card list against its board', () => {
  it('opens newest first', () => {
    render()
    expect(bodyRows()[0]).toHaveTextContent('JC-30')
    expect(bodyRows()).toHaveLength(25)
  })

  it('sorts every card by a column, not only the page on screen', async () => {
    render()
    /* Both are on page 2 in the opening order. */
    await userEvent.click(screen.getByRole('button', { name: 'Customer' }))
    expect(bodyRows()[0]).toHaveTextContent('Aaliyah')
    const priority = screen.getByRole('button', { name: 'Priority' })
    await userEvent.click(priority)
    await userEvent.click(priority)
    expect(bodyRows()[0]).toHaveTextContent('Aaliyah')
  })

  it('shows the plate and the phone of the linked records, for the page on screen', () => {
    render()
    expect(bodyRows()[0]).toHaveTextContent('JED 5512')
    expect(bodyRows()[0]).toHaveTextContent('+966 55 482 1190')
    expect(customerReads().at(-1)?.[1]).toMatchObject({ filter: { id: 'CUST-30' } })
    expect(customerReads().at(-1)?.[2]).toEqual({ enabled: true })
  })

  it.each(['technician', 'parts'] as const)('neither asks for nor shows a phone to %s', (role) => {
    render({ role })
    expect(customerReads().every(([, , options]) => options.enabled === false)).toBe(true)
    expect(screen.queryByText('+966 55 482 1190')).toBeNull()
  })

  it.each(['ruh 4821', 'RUH4821', 'RUH-٤٨٢١'])('finds a card by its plate typed as %s', async (typed) => {
    render()
    await userEvent.type(screen.getByRole('searchbox'), typed)
    expect(bodyRows()).toHaveLength(1)
    expect(bodyRows()[0]).toHaveTextContent('JC-01')
  })

  it('does not match every plate on a lone dash', async () => {
    whole.mockReturnValue({ ...idle, data: [job(1, { id: 'A1', plate: 'RUH 4821' })] })
    render()
    await userEvent.type(screen.getByRole('searchbox'), '-')
    expect(screen.getByText('No matching job cards')).toBeInTheDocument()
  })

  it('opens the Job Card screen from the number and from the row', async () => {
    render()
    expect(screen.getByRole('link', { name: 'JC-30' })).toHaveAttribute('href', '/job-card-detail?id=JC-30')
    await userEvent.click(within(bodyRows()[0]).getByText('Toyota Camry 2022'))
    expect(screen.getByTestId('where')).toHaveTextContent('/job-card-detail?id=JC-30')
  })

  it('shows a customer by the name on record on a phone, never a translation of it', () => {
    setViewportWidth(390)
    whole.mockReturnValue({ ...idle, data: [job(1, { cust: 'Service', plate: 'RUH 4821' })] })
    render({ language: 'ar' })
    expect(screen.getByText('Service')).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
  })

  it('says where the work is under an in-progress status', () => {
    render()
    expect(within(bodyRows()[0]).getByText('In Progress')).toBeInTheDocument()
    expect(within(bodyRows()[0]).getByText('Repair')).toBeInTheDocument()
  })

  it('exports every filtered card with its plate, and a formula in a name as text', async () => {
    ROWS[4] = job(5, { cust: '=HYPERLINK("http://x")' })
    render()
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    const csv = download.mock.calls[0]![1]
    expect(csv.split('\r\n')).toHaveLength(31)
    expect(csv).toContain('RUH 4821')
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`)
  })

  it('says so when the export could not be saved', async () => {
    download.mockReturnValue(false)
    render()
    await userEvent.click(screen.getByRole('button', { name: 'Export' }))
    expect(await screen.findByText('Export failed')).toBeInTheDocument()
  })

  it('names a service filter in words, not by its stored code', async () => {
    whole.mockReturnValue({ ...idle, data: [job(1, { svc: 'tire_service' }), job(2)] })
    render()
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await userEvent.click(within(screen.getByRole('group', { name: 'Service Type' })).getByRole('button', { name: 'tire service' }))
    expect(bodyRows()).toHaveLength(1)
    expect(screen.queryByText('tire_service')).toBeNull()
  })

  it.each([['body_paint', 'دهان الهيكل'], ['ac_service', 'خدمة التكييف'], ['oil_change', 'تغيير الزيت']])(
    'names the %s service in Arabic',
    (svc, arabic) => {
      whole.mockReturnValue({ ...idle, data: [job(1, { svc })] })
      render({ language: 'ar' })
      expect(within(bodyRows()[0]).getByText(arabic)).toBeInTheDocument()
    },
  )

  it('clears every filter from the toolbar while rows still match', async () => {
    render({ route: '/job-cards?stage=repair' })
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByTestId('where').textContent).toBe('/job-cards')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })
})
