import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'

/** BOARD-010 — which estimate the board shows, what it offers on it, and what
 *  it says when a read fails. */

const h = vi.hoisted(() => ({
  replaced: [] as [string, Record<string, unknown>[]][],
  dated: [] as unknown[][],
  created: [] as Record<string, unknown>[],
  serverLines: [] as Record<string, unknown>[],
  linesFail: false,
  failing: new Set<string>(),
  rows: {} as Record<string, Record<string, unknown>[]>,
  captions: [] as (string | undefined)[],
}))

vi.mock('@/components/shell/MobileAppBar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/shell/MobileAppBar')>()),
  useMobileAppBar: (bar: { caption?: string }) => {
    h.captions.push(bar.caption)
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => h.rows[key] ?? []
  const collection = (key: string) => ({
    async list() {
      if (h.failing.has(key)) throw new actual.RepositoryError('forbidden', 'English from the server.')
      return { rows: rows(key), page: { page: 1, pageSize: 200, total: rows(key).length, totalPages: 1 } }
    },
    async get(id: string) {
      if (h.failing.has(key)) throw new actual.RepositoryError('forbidden', 'English from the server.')
      const row = rows(key).find((r: { _id?: string; id?: string }) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      h.created.push(input)
      const row = { ...input, _id: 'E9', id: 'EST-9009', status: 'draft' }
      h.rows[key] = [...rows(key), row]
      return row
    },
    async update() {
      return {}
    },
  })
  return {
    ...actual,
    isLive: true,
    approvalLinks: { issue: vi.fn(), revoke: vi.fn() },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchEstimateLines: async () => {
      if (h.linesFail) throw new actual.RepositoryError('network', 'offline')
      return { rows: h.serverLines }
    },
    replaceEstimateLines: async (ref: string, lines: Record<string, unknown>[]) => {
      h.replaced.push([ref, lines])
      return {}
    },
    setEstimateValidity: async (...args: unknown[]) => {
      h.dated.push(args)
      return {}
    },
  }
})

vi.mock('@/screens/workshop/canned-job-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/canned-job-api')>()),
  fetchCannedJobLines: async () => ({
    rows: [{ id: 'C1', description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 9_000 }],
  }),
}))

const estimate = (over: Record<string, unknown>) => ({
  _id: 'E1',
  id: 'EST-9001',
  cust: 'Noura Al-Qahtani',
  veh: 'Toyota Camry 2022',
  amount: '115 SAR',
  status: 'draft',
  jobCardId: 'J1',
  subtotalHalalas: 10_000,
  taxHalalas: 1_500,
  totalHalalas: 11_500,
  validUntil: null,
  ...over,
})

beforeEach(() => {
  h.replaced = []
  h.captions = []
  h.dated = []
  h.created = []
  h.linesFail = false
  h.failing = new Set()
  h.serverLines = [
    { id: 'L1', description: 'Front pads', descriptionAr: 'فحمات أمامية', kind: 'part', qty: 1, unitPriceHalalas: 10_000 },
  ]
  h.rows = {
    jobs: [
      { _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', customerId: 'CU1', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium', stage: 'estimate' },
    ],
    customers: [{ _id: 'CU1', id: 'C-1', name: 'Noura Al-Qahtani', phone: '+966 55 482 1190' }],
    estimates: [estimate({})],
    inspectionFindings: [
      { _id: 'F1', jobCardId: 'J1', category: 'brakes', item: 'Brake pads worn', itemAr: 'تآكل فحمات الفرامل', severity: 'attention', estimateLineId: null },
    ],
    cannedJobs: [{ _id: 'CJ1', name: 'Oil package', priceHalalas: 9_000, active: true }],
    parts: [],
  }
})

const render = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<WorkshopEstimate />, { role: 'manager', language, route: '/workshop-estimate?id=A1B2C3D4' })

describe('which estimate the board shows', () => {
  it('shows the estimate raised after a rejection, and links the rejected one', async () => {
    h.rows.estimates = [
      estimate({ status: 'rejected' }),
      estimate({ _id: 'E2', id: 'EST-9002' }),
    ]
    render()
    expect(await screen.findByText('EST-9002')).toBeInTheDocument()
    expect(await screen.findByText('Edit draft lines')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /EST-9001/ })).toHaveAttribute('href', '/estimate-detail?id=EST-9001')
    expect(screen.queryByText('Create the estimate')).toBeNull()
  })

  it('offers a new estimate when the only one was rejected', async () => {
    h.rows.estimates = [estimate({ status: 'rejected' })]
    render()
    expect(await screen.findByText('This estimate was rejected and cannot be changed. A changed quote is a new estimate.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create estimate/ })).toBeInTheDocument()
    expect(screen.queryByText('Edit draft lines')).toBeNull()
  })

  it('keeps a signed estimate as it is, and quotes extra work on a new one', async () => {
    const user = userEvent.setup()
    h.rows.estimates = [estimate({ customerSignedAt: '2026-10-30T08:00:00Z' })]
    render()
    await user.click(await screen.findByRole('button', { name: /New estimate for extra work/ }))
    expect(screen.getByRole('button', { name: /Create estimate/ })).toBeInTheDocument()
    expect(screen.queryByText('Edit draft lines')).toBeNull()
    expect(screen.queryByText('Apply a Canned Job')).toBeNull()
    expect(screen.queryByLabelText('Price holds until')).toBeNull()
  })

  it('creates one with the day its price holds until, at the end of that day in Riyadh', async () => {
    const user = userEvent.setup()
    h.rows.estimates = []
    render()
    await user.type(await screen.findByLabelText('Description'), 'Brake pads')
    await user.type(screen.getByLabelText('Unit price (SAR, before VAT)'), '400')
    await user.type(screen.getByLabelText('Price holds until (optional)'), '2099-10-31')
    await user.click(screen.getByRole('button', { name: /Create estimate/ }))
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ validUntil: '2099-10-31T20:59:59.000Z' })
  })
})

describe('what a failed read says', () => {
  it('never offers to create an estimate when the estimates could not be read', async () => {
    h.failing.add('estimates')
    render()
    expect(await screen.findByRole('button', { name: /Try again|Retry/ })).toBeInTheDocument()
    expect(screen.getAllByText('The estimate could not be loaded.').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Create estimate/ })).toBeNull()
    expect(screen.queryByText('English from the server.')).toBeNull()
  })

  it('does not call unread findings "No findings"', async () => {
    h.failing.add('inspectionFindings')
    render()
    expect(await screen.findByText('The findings could not be loaded.')).toBeInTheDocument()
    expect(screen.queryByText('No findings')).toBeNull()
  })

  it('keeps the editor and the packages away while the stored lines are unread', async () => {
    h.linesFail = true
    render()
    expect(await screen.findAllByText(/They could not be read just now/)).not.toHaveLength(0)
    expect(screen.queryByText('Edit draft lines')).toBeNull()
    expect(screen.queryByText('Apply a Canned Job')).toBeNull()
  })
})

describe('writing the lines', () => {
  it('names the stored line it keeps and the finding a new line is for', async () => {
    const user = userEvent.setup()
    render()
    await user.click(await screen.findByRole('button', { name: 'Add to estimate' }))
    /* Unsaved lines are neither sent, approved nor joined by a package. */
    expect(screen.getAllByText('Save the lines first.')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /Send approval link/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Approve Estimate/ })).toBeDisabled()

    await user.type(screen.getAllByLabelText('Unit Price')[1]!, '95')
    await user.click(screen.getByRole('button', { name: 'Save lines' }))
    await waitFor(() => expect(h.replaced).toHaveLength(1))
    const [, lines] = h.replaced[0]!
    expect(lines[0]).toMatchObject({ id: 'L1', description: 'Front pads', descriptionAr: 'فحمات أمامية' })
    expect(lines[0]).not.toHaveProperty('findingId')
    expect(lines[1]).toMatchObject({ findingId: 'F1', description: 'Brake pads worn', descriptionAr: 'تآكل فحمات الفرامل', unitPriceHalalas: 9_500 })
    expect(lines[1]).not.toHaveProperty('id')
  })

  it('applies a package beside the stored lines', async () => {
    const user = userEvent.setup()
    render()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Canned job' }), 'CJ1')
    await user.click(screen.getByRole('button', { name: 'Apply to Estimate' }))
    await waitFor(() => expect(h.replaced).toHaveLength(1))
    expect(h.replaced[0]![1]).toMatchObject([{ id: 'L1' }, { description: 'Oil service', kind: 'labour' }])
  })
})

describe('the validity date', () => {
  it('reopens an expired quote with a new date, which then is not sendable until saved', async () => {
    const user = userEvent.setup()
    h.rows.estimates = [estimate({ status: 'expired', validUntil: '2020-01-31T20:59:59.000Z' })]
    render()
    expect(await screen.findByText('Set a new validity date before sending it.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send approval link/ })).toBeDisabled()
    const field = screen.getByLabelText('Price holds until')
    expect(screen.getByRole('button', { name: 'Save date' })).toBeDisabled()
    await user.clear(field)
    await user.type(field, '2099-10-31')
    await user.click(screen.getByRole('button', { name: 'Save date' }))
    await waitFor(() => expect(h.dated).toEqual([['E1', '2099-10-31T20:59:59.000Z', true]]))
  })

  it('refuses a day that has gone', async () => {
    const user = userEvent.setup()
    render()
    await user.type(await screen.findByLabelText('Price holds until'), '2020-01-31')
    expect(screen.getByText('Choose today or a later day.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save date' })).toBeDisabled()
  })
})

describe('the board’s details', () => {
  it('sends by a channel choice, shows the number’s last digits, and opens the printable quote', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render()
    const channels = await screen.findByRole('radiogroup', { name: 'Send by' })
    expect(within(channels).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['SMS', 'WhatsApp'])
    expect(await screen.findByText('Goes by SMS to the number ending in 1190.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Preview PDF' }))
    expect(open).toHaveBeenCalledWith('/estimate-print?id=EST-9001', '_blank')
    open.mockRestore()
  })

  it('names a line in Arabic first for an Arabic reader, with the English under it', async () => {
    render('ar')
    const cell = await screen.findByRole('cell', { name: /فحمات أمامية/ })
    expect(cell.textContent).toBe('فحمات أماميةFront pads')
    expect(screen.getByRole('button', { name: arabic('Preview PDF') })).toBeInTheDocument()
  })

  it('says an unread total and unread lines are unread, with a retry, not zero or none', async () => {
    h.failing.add('estimates')
    render()
    await screen.findByText('The estimate could not be loaded.', { selector: '[role=alert] *' })
    expect(screen.queryByText(/0\.00/)).toBeNull()
  })

  it('claims no total, no findings and no estimate for a job card it could not read', async () => {
    h.failing.add('jobs')
    render()
    expect(await screen.findByText('The findings could not be loaded.')).toBeInTheDocument()
    expect(screen.queryByText(/0\.00/)).toBeNull()
    expect(screen.queryByText('No findings')).toBeNull()
    expect(screen.queryByText('No estimate is linked to this job card yet.')).toBeNull()
    expect(h.captions.every((caption) => caption === undefined)).toBe(true)
    expect(document.querySelector('[aria-current=step]')).toHaveTextContent('Estimate')
  })

  it('names the quote and the step in the phone header', async () => {
    render()
    await screen.findByRole('cell', { name: /Front pads/ })
    expect(h.captions.at(-1)).toBe('\u2066EST-9001\u2069 · 3 of 6')
  })

  it('offers to read the lines again after a failure', async () => {
    h.linesFail = true
    render()
    const retry = (await screen.findAllByRole('button', { name: 'Retry' }))[0]!
    h.linesFail = false
    await userEvent.setup().click(retry)
    expect(await screen.findByRole('cell', { name: /Front pads/ })).toBeInTheDocument()
    expect(screen.getByText('No labour on this estimate.')).toBeInTheDocument()
  })

  it('does not offer work the supervisor declined', async () => {
    h.rows.inspectionFindings!.push({
      _id: 'F2', jobCardId: 'J1', category: 'brakes', item: 'Wiper blades', severity: 'monitor', estimateLineId: null, reviewStatus: 'supervisor_declined',
    })
    render()
    expect((await screen.findAllByText('Brake pads worn')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Wiper blades')).toBeNull()
  })
})
