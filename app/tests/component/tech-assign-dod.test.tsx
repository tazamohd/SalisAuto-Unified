import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'

/** Definition of Done for "Tech Assign": the Assign technician control on the
 *  job card (`AssignTechnicianControl`), which has no route of its own.
 *
 *  `tests/workshop-assign-technician.test.tsx` already proves the behaviour —
 *  who sees it, what goes to `assignJob`, the server's refusal. This file
 *  proves the states around it: loading while the duration advice is on its
 *  way, the technician list failing, the technician list empty, the phone
 *  layout, and Arabic (RTL) for each. Live mode is faked at the repository seam
 *  and at `api.ts`, the same way. */
const h = vi.hoisted(() => ({
  assignJob: vi.fn(),
  fetchExpectedDuration: vi.fn(),
  techList: vi.fn(),
  jobGet: vi.fn(),
}))

const JOB = {
  id: 'JOB-1',
  _id: '01JOBAAAAAAAAAAAAAAAAAAAAA',
  cust: 'Customer One',
  veh: 'Camry',
  svc: 'repair',
  st: 'in_progress',
  pr: 'medium',
  stage: 'repair',
  assignedTechId: null as string | null,
  expectedMinutes: null,
}
const TECH_A = { _id: '01TECHAAAAAAAAAAAAAAAAAAAA', name: 'Omar Tech', specialty: 'Brakes', jobs: 1, rating: '4.5' }
const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 50, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      jobs: { ...actual.repository.jobs, get: h.jobGet, list: async () => page([JOB]) },
      technicians: { ...actual.repository.technicians, list: h.techList, get: async () => TECH_A },
      invoices: { ...actual.repository.invoices, list: async () => page([]) },
      invoiceLines: { ...actual.repository.invoiceLines, list: async () => page([]) },
      customers: { ...actual.repository.customers, list: async () => page([]) },
      vehicles: { ...actual.repository.vehicles, list: async () => page([]) },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    assignJob: h.assignJob,
    fetchExpectedDuration: h.fetchExpectedDuration,
    fetchJobAssignment: async () => ({ offer: null }),
  }
})

const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')

const advice = {
  service: 'repair',
  standardMinutes: 90,
  suggestedMinutes: null,
  sampleCount: 0,
  minSamples: 5,
  autoFill: false,
  prefill: 90,
  prefillSource: 'standard',
  mayAssign: true,
  allowedRoles: null,
}

function show(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(<JobCardDetail />, {
    route: '/job-card-detail?id=JOB-1',
    role: 'manager',
    language,
  })
}

/** The control's own box: the bordered panel that holds its heading. */
async function panel(heading: string) {
  const title = await screen.findByRole('heading', { name: heading })
  return title.closest('div.rounded-lg') as HTMLElement
}

beforeEach(() => {
  h.assignJob.mockReset()
  h.fetchExpectedDuration.mockReset()
  h.techList.mockReset()
  h.jobGet.mockReset()
  h.jobGet.mockResolvedValue(JOB)
  h.techList.mockResolvedValue(page([TECH_A]))
  h.fetchExpectedDuration.mockResolvedValue(advice)
  h.assignJob.mockResolvedValue({ ...JOB, assignedTechId: TECH_A._id })
})

afterEach(() => {
  cleanup()
  setViewportWidth(1280)
})

describe('Tech Assign — desktop states', () => {
  it('shows a loading line, and no form, while the duration advice is on its way', async () => {
    h.fetchExpectedDuration.mockReturnValue(new Promise(() => {}))
    show()
    expect(await screen.findByText('Loading assignment...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Assign technician' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Assign' })).not.toBeInTheDocument()
  })

  it('says the technicians could not be loaded, in place of the picker, and cannot assign', async () => {
    h.techList.mockRejectedValue(new Error('boom'))
    show()
    const box = await panel('Assign technician')
    expect(await within(box).findByRole('alert')).toHaveTextContent('The technicians could not be loaded.')
    expect(within(box).queryByRole('combobox')).not.toBeInTheDocument()
    expect(within(box).queryByText('No technicians match.')).not.toBeInTheDocument()
    expect(within(box).getByRole('button', { name: 'Assign' })).toBeDisabled()
  })

  it('says no technicians match when the list is empty, and offers only the placeholder', async () => {
    h.techList.mockResolvedValue(page([]))
    show()
    const box = await panel('Assign technician')
    expect(await within(box).findByText('No technicians match.')).toBeInTheDocument()
    const options = within(within(box).getByLabelText('Technician')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Choose a technician'])
    expect(within(box).getByRole('button', { name: 'Assign' })).toBeDisabled()
    expect(within(box).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('reads "Reassign" and names the current technician when the card already has one', async () => {
    h.jobGet.mockResolvedValue({ ...JOB, assignedTechId: TECH_A._id })
    show()
    const box = await panel('Reassign technician')
    expect(await within(box).findByText(/Assigned now: Omar Tech/)).toBeInTheDocument()
  })
})

describe('Tech Assign — phone', () => {
  beforeEach(() => setViewportWidth(390))

  it('renders the control in the phone layout and lists the technicians', async () => {
    show()
    const box = await panel('Assign technician')
    expect(await within(box).findByRole('option', { name: 'Omar Tech · Brakes' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument()
  })

  it('shows the list error on a phone too', async () => {
    h.techList.mockRejectedValue(new Error('boom'))
    show()
    const box = await panel('Assign technician')
    expect(await within(box).findByRole('alert')).toHaveTextContent('The technicians could not be loaded.')
  })

  it('shows the empty list on a phone too', async () => {
    h.techList.mockResolvedValue(page([]))
    show()
    const box = await panel('Assign technician')
    expect(await within(box).findByText('No technicians match.')).toBeInTheDocument()
  })
})

describe('Tech Assign — Arabic (RTL)', () => {
  it('renders right-to-left with Arabic labels, and keeps the minutes field left-to-right', async () => {
    show('ar')
    const box = await panel(arabic('Assign technician'))
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(within(box).getByText(arabic('No technician assigned yet'))).toBeInTheDocument()
    expect(within(box).getByLabelText(arabic('Find a technician'))).toBeInTheDocument()
    expect(await within(box).findByRole('option', { name: arabic('Choose a technician') })).toBeInTheDocument()
    expect(within(box).getByLabelText(arabic('Expected duration (minutes)'))).toHaveAttribute('dir', 'ltr')
    expect(within(box).getByRole('button', { name: arabic('Assign') })).toBeInTheDocument()
  })

  it('shows the loading line in Arabic', async () => {
    h.fetchExpectedDuration.mockReturnValue(new Promise(() => {}))
    show('ar')
    expect(await screen.findByText(arabic('Loading assignment...'))).toBeInTheDocument()
  })

  it('shows the list error and the empty list in Arabic', async () => {
    h.techList.mockRejectedValue(new Error('boom'))
    show('ar')
    let box = await panel(arabic('Assign technician'))
    expect(await within(box).findByRole('alert')).toHaveTextContent(arabic('The technicians could not be loaded.'))
    cleanup()

    h.techList.mockReset()
    h.techList.mockResolvedValue(page([]))
    show('ar')
    box = await panel(arabic('Assign technician'))
    expect(await within(box).findByText(arabic('No technicians match.'))).toBeInTheDocument()
  })
})
