import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CustomerWorkTracking } from '@/data/repository'
import { CustomerAppServiceTracking } from '@/screens/customer-app/CustomerApp'
import { arabic, renderWithProviders } from '../helpers/render'

/** `CustomerJob` on a live server: the customer follows one of their own jobs.
 *  What is pinned is that every word on the timeline comes from the record the
 *  server released, and that nothing is said where nothing was recorded. */

const h = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  /** Set by a test that needs the jobs read to hang or fail. */
  listJobs: null as null | (() => Promise<never>),
  api: { list: vi.fn(), track: vi.fn(), openApproval: vi.fn() },
  navigate: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: {
      ...actual.repository,
      jobs: {
        list: async () =>
          h.listJobs?.() ?? {
            rows: h.jobs,
            page: { page: 1, pageSize: 200, total: h.jobs.length, totalPages: 1 },
          },
      },
    },
    customerWorkApi: h.api,
  }
})

vi.mock('react-router', async (importOriginal) => {
  const mod = await importOriginal<typeof import('react-router')>()
  return { ...mod, useNavigate: () => h.navigate }
})

const JOB = { _id: 'J1', id: 'JC-26-04181', veh: 'Toyota Camry 2022', st: 'in_progress', stage: 'repair' }

/** 8:55 in the morning in Riyadh, today: the screen writes a time alone only
 *  for the workshop's own day. */
const riyadhDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
const at = (time: string) => new Date(`${riyadhDay}T${time}:00+03:00`).toISOString()

const PHOTOS = Array.from({ length: 6 }, (_, i) => ({ id: `P${i}`, item: `Photo ${i}`, itemAr: `صورة ${i}` }))

const RECORD: CustomerWorkTracking = {
  jobCardId: 'J1',
  code: 'JC-26-04181',
  vehicleLabel: 'Toyota Camry 2022',
  plate: 'RUH 4821',
  stage: 'repair',
  promisedAt: at('16:30'),
  etaAt: null,
  etaPaused: false,
  branch: { name: 'Olaya Branch', nameAr: 'فرع العليا', phone: '+966 11 234 5678' },
  bay: { name: 'Bay 1', nameAr: 'منصة 1' },
  advisor: { name: 'Khalid Al-Omari' },
  technician: { name: 'Saeed Al-Zahrani' },
  stages: [
    { stage: 'checkin', startedAt: at('08:40'), finishedAt: at('08:55') },
    { stage: 'inspection', startedAt: at('08:55'), finishedAt: at('09:40') },
    { stage: 'estimate', startedAt: at('09:40'), finishedAt: at('10:05') },
    { stage: 'repair', startedAt: at('10:05'), finishedAt: null },
  ],
  checkIn: { odometerKm: 48_200, fuelEighths: 4 },
  inspection: { releasedFindings: 2, criticalFindings: 1, photos: PHOTOS },
  approved: {
    totalHalalas: 154_675,
    work: [
      { description: 'Periodic service', descriptionAr: 'صيانة دورية' },
      { description: 'Front brakes', descriptionAr: 'فرامل أمامية' },
      { description: 'Alignment', descriptionAr: null },
    ],
  },
  waiting: {
    estimateCode: 'EST-9',
    totalHalalas: 40_000,
    sentAt: at('13:15'),
    items: [{ description: 'Rear brake pads', descriptionAr: 'فحمات خلفية' }],
  },
}

const APPROVAL_CARD = {
  jobCardId: 'J1',
  code: 'JC-26-04181',
  vehicleLabel: 'Toyota Camry 2022',
  stage: 'repair',
  approval: { estimateId: 'e1', estimateCode: 'EST-9', linkExpiresAt: at('23:00') },
  pickup: { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null },
  invoices: [],
}

beforeEach(() => {
  h.navigate.mockReset()
  h.listJobs = null
  h.jobs = [{ ...JOB }]
  h.api.list = vi.fn().mockResolvedValue({ cards: [APPROVAL_CARD] })
  h.api.track = vi.fn().mockResolvedValue(RECORD)
  h.api.openApproval = vi.fn().mockResolvedValue({ path: '/estimate-approval?token=abc', expiresAt: at('23:00') })
})

const show = (route = '/customer-app/service-tracking', language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<CustomerAppServiceTracking />, { role: 'customer', route, language })

/** The timeline once the server's record is on it, a row per step. */
async function steps(name = 'Progress') {
  const list = await screen.findByRole('list', { name })
  await within(list).findByText(/48,200/)
  return within(list).getAllByRole('listitem').map((row) => row.textContent ?? '')
}

describe('CustomerJob, live', () => {
  it('says when each stage was finished and what was recorded in it', async () => {
    show()
    const rows = await steps()
    expect(h.api.track).toHaveBeenCalledWith('J1')
    expect(rows).toHaveLength(7)
    expect(rows[0]).toMatch(/Checked in.*8:55 AM.*48,200 km · Fuel 4\/8/)
    expect(rows[1]).toMatch(/Multi-point check.*9:40 AM.*Photos: 6 · Findings: 2 · Urgent: 1/)
    expect(rows[2]).toMatch(/Estimate approval.*10:05 AM.*1,546\.75 SAR VAT included/)
    expect(rows[3]).toMatch(/Added item needs your approval.*1:15 PM.*Rear brake pads.*400\.00 SAR/)
    expect(rows[4]).toMatch(/Repair in progress.*Now.*Technician .?Saeed Al-Zahrani.? · Periodic service \+ Front brakes and 1 more/)
    expect(rows[5]).toMatch(/Quality Check.*—/)
    expect(rows[6]).toMatch(/Ready for pickup.*~4:30 PM/)
  })

  it('puts the current step on the stage under way, not on the item waiting beside it', async () => {
    show()
    await steps()
    const current = document.querySelectorAll('[aria-current="step"]')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveTextContent('Repair in progress')
  })

  it('names the car, its plate, branch and bay, and the time it should be ready', async () => {
    show()
    const car = (await screen.findByRole('heading', { level: 2, name: 'Toyota Camry 2022' })).closest('section')!
    await within(car).findByText('RUH 4821')
    expect(car).toHaveTextContent('RUH 4821 · Olaya Branch · Bay 1')
    expect(car).toHaveTextContent('4:30 PM')
  })

  it('prefers the live estimate to the promise, and gives neither while the work is paused', async () => {
    h.api.track.mockResolvedValue({ ...RECORD, etaAt: at('17:10') })
    const { unmount } = show()
    expect(await screen.findByText('5:10 PM')).toBeInTheDocument()
    unmount()
    h.api.track.mockResolvedValue({ ...RECORD, etaAt: at('17:10'), etaPaused: true })
    show()
    expect(await screen.findByText('Paused')).toBeInTheDocument()
    expect(screen.queryByText(/5:10 PM|4:30 PM/)).not.toBeInTheDocument()
  })

  it('shows four photos and how many more there are, opening the inspection report', async () => {
    show()
    const link = await screen.findByRole('link', { name: /Open the inspection report/ })
    expect(link).toHaveAttribute('href', '/customer-portal/health-check-report?id=JC-26-04181')
    expect(within(link).getAllByRole('img').map((img) => img.getAttribute('aria-label') ?? img.getAttribute('alt'))).toEqual([
      'Photo 0',
      'Photo 1',
      'Photo 2',
      'Photo 3',
    ])
    expect(link).toHaveTextContent('+2')
  })

  it('calls the branch and writes to the workshop about this job', async () => {
    show()
    expect(await screen.findByText('Khalid Al-Omari')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Call the workshop' })).toHaveAttribute('href', 'tel:+966112345678')
    expect(screen.getByRole('link', { name: 'Message the workshop' })).toHaveAttribute('href', '/portal-communications?job=J1')
  })

  it('opens the added item from its one pinned action', async () => {
    show()
    let answer = (_link: { path: string; expiresAt: string }) => {}
    h.api.openApproval.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const action = await screen.findByRole('button', { name: 'Review the added item' })
    await userEvent.click(action)
    // Busy, not disabled: a disabled button loses the orange fill and its focus.
    await waitFor(() => expect(action).toHaveAttribute('aria-busy', 'true'))
    expect(action).toBeEnabled()
    await userEvent.click(action)
    expect(h.api.openApproval).toHaveBeenCalledTimes(1)
    answer({ path: '/estimate-approval?token=abc', expiresAt: at('23:00') })
    await waitFor(() => expect(h.navigate).toHaveBeenCalledWith('/estimate-approval?token=abc'))
    expect(h.api.openApproval).toHaveBeenCalledWith('J1')
  })

  it('says nothing where nothing was recorded', async () => {
    h.api.list.mockResolvedValue({ cards: [] })
    h.api.track.mockResolvedValue({
      ...RECORD,
      plate: null,
      promisedAt: null,
      branch: null,
      bay: null,
      advisor: null,
      technician: null,
      stages: [{ stage: 'repair', startedAt: null, finishedAt: null }],
      checkIn: { odometerKm: null, fuelEighths: null },
      inspection: { releasedFindings: 0, criticalFindings: 0, photos: [] },
      approved: null,
      waiting: null,
    })
    show()
    expect(await screen.findByText('Your workshop')).toBeInTheDocument()
    const rows = within(screen.getByRole('list', { name: 'Progress' })).getAllByRole('listitem')
    expect(rows).toHaveLength(6)
    expect(rows[0]).toHaveTextContent(/^Checked in — Done$/)
    expect(rows[1]).toHaveTextContent(/^Multi-point check — Done$/)
    // Not "approved": the job moved on, and no agreed estimate is recorded.
    expect(rows[2]).toHaveTextContent(/^Estimate — Done$/)
    expect(screen.queryByRole('link', { name: 'Call the workshop' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Review/ })).not.toBeInTheDocument()
  })

  it('names the technician only once the repair has begun', async () => {
    h.api.list.mockResolvedValue({ cards: [] })
    h.jobs = [{ ...JOB, stage: 'estimate' }]
    h.api.track.mockResolvedValue({ ...RECORD, stage: 'estimate', approved: null, waiting: null })
    show()
    await steps()
    expect(screen.queryByText(/Saeed Al-Zahrani/)).not.toBeInTheDocument()
  })

  it('keeps following a car that is ready but not collected, and leads to its pickup code', async () => {
    h.api.list.mockResolvedValue({ cards: [] })
    h.jobs = [{ ...JOB, st: 'completed', stage: 'delivery' }]
    h.api.track.mockResolvedValue({
      ...RECORD,
      stage: 'delivery',
      waiting: null,
      stages: [...RECORD.stages, { stage: 'delivery', startedAt: at('16:20'), finishedAt: null }],
    })
    show()
    expect(await screen.findByRole('link', { name: 'See the pickup code and invoice' })).toHaveAttribute('href', '/customer-app/orders')
    expect(await screen.findByText('4:20 PM')).toBeInTheDocument()
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent('Ready for pickup')
  })

  it('follows the job named in the address and lists the customer’s other cars', async () => {
    h.api.list.mockResolvedValue({ cards: [] })
    h.jobs = [{ ...JOB }, { ...JOB, _id: 'J2', id: 'JC-26-04190', veh: 'Hyundai Tucson 2021' }]
    show('/customer-app/service-tracking?job=JC-26-04190')
    expect(await screen.findByRole('heading', { level: 2, name: 'Hyundai Tucson 2021' })).toBeInTheDocument()
    expect(h.api.track).toHaveBeenCalledWith('J2')
    await userEvent.click(screen.getByRole('button', { name: /Toyota Camry 2022/ }))
    expect(h.navigate).toHaveBeenCalledWith('/customer-app/service-tracking?job=JC-26-04181')
  })

  it('calls the first estimate "Needs your approval", not an added item', async () => {
    h.jobs = [{ ...JOB, stage: 'estimate' }]
    h.api.track.mockResolvedValue({ ...RECORD, stage: 'estimate', approved: null, stages: RECORD.stages.slice(0, 3) })
    show()
    const rows = await steps()
    expect(rows).toHaveLength(6)
    expect(rows[2]).toMatch(/^!Needs your approval.*Rear brake pads/)
    expect(screen.getByRole('button', { name: 'Review and approve' })).toBeInTheDocument()
  })

  it('keeps its title and way back while loading and when the jobs cannot be read', async () => {
    let fail = (_error: Error) => {}
    h.listJobs = () => new Promise((_resolve, reject) => (fail = reject))
    show()
    expect(screen.getByRole('heading', { level: 1, name: 'Service Tracking' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/customer-app/home')
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    fail(new Error('jobs down'))
    expect(await screen.findByText('jobs down')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back' })).toBeInTheDocument()
  })

  it('holds the advisor card’s place while the record is read', async () => {
    h.api.track.mockReturnValue(new Promise(() => {}))
    show()
    await screen.findByRole('list', { name: 'Progress' })
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    expect(screen.queryByRole('link', { name: 'Message the workshop' })).not.toBeInTheDocument()
  })

  it('keeps the stages when the record cannot be read, says so, and tries again', async () => {
    h.api.track.mockRejectedValueOnce(new Error('record down'))
    show()
    expect(await screen.findByRole('alert')).toHaveTextContent('record down')
    expect(screen.getByRole('list', { name: 'Progress' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Khalid Al-Omari')).toBeInTheDocument()
  })

  it('reads in Arabic, with the Arabic names the workshop recorded', async () => {
    show(undefined, 'ar')
    const rows = await steps(arabic('Progress'))
    expect(rows[0]).toContain('تم الاستلام')
    expect(rows[1]).toContain('الفحص متعدد النقاط')
    expect(rows[2]).toContain('الموافقة على التقدير')
    expect(rows[3]).toContain('بند إضافي بانتظارك')
    expect(rows[3]).toContain('فحمات خلفية')
    expect(rows[4]).toContain('صيانة دورية + فرامل أمامية و1 أخرى')
    expect(rows[5]).toContain('فحص الجودة')
    expect(screen.getByText('جاهزة تقريباً')).toBeInTheDocument()
    expect(screen.getByText(/فرع العليا/)).toHaveTextContent('منصة 1')
    expect(rows.join(' ')).not.toMatch(/Checked in|Photos|Findings|Fuel|VAT|more/)
  })
})
