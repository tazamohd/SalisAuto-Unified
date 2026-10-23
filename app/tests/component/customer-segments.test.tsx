import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer Segments (V5-SEG). Segments are structured criteria the server
 *  evaluates; the screen shows the server's snapshot and live counts and
 *  never computes membership itself. `segmentsApi` is null on the fixture
 *  build, which keeps the read-only fixture list; the live cases mock the
 *  accessor to prove what is sent and what is shown. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get segmentsApi() {
      return live.api
    },
  }
})

const COMPUTED = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FA1',
  name: 'Lapsed brake customers',
  criteria: { noVisitForDays: 180, servicedKeyword: { text: 'brake' } },
  legacyRules: null,
  memberCount: 41,
  countedAt: '2026-10-01T08:00:00.000Z',
  version: 3,
  summary: { en: 'no visit in over 180 days + invoiced for “brake”', ar: 'لم يزر منذ أكثر من 180 يومًا + فُوتر بند يتضمن «brake»' },
}
const LEGACY = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FA2',
  name: 'VIP customers',
  criteria: null,
  legacyRules: 'spent over 10,000',
  memberCount: 120,
  countedAt: null,
  version: 1,
  summary: null,
}
const LIVE = {
  count: 44,
  reachable: { email: 0, sms: 12, whatsapp: 5 },
  sample: [],
}
const MEMBERS = {
  total: 2,
  page: 1,
  pageSize: 25,
  rows: [
    { customerId: '01ARZ3NDEKTSV4RRFFQ69G5FB1', name: 'Ahmed Al-Rashid', type: 'individual', vehicleCount: 2, totalSpentHalalas: 1_250_000, lastVisitAt: '2026-01-02T00:00:00.000Z', marketingChannels: ['sms'] },
    { customerId: '01ARZ3NDEKTSV4RRFFQ69G5FB2', name: 'Fleet Co', type: 'fleet', vehicleCount: 9, totalSpentHalalas: 0, lastVisitAt: null, marketingChannels: [] },
  ],
}

function api(over: Record<string, unknown> = {}) {
  return {
    list: vi.fn().mockResolvedValue({ rows: [COMPUTED, LEGACY] }),
    get: vi.fn().mockResolvedValue({ segment: COMPUTED, live: LIVE }),
    create: vi.fn().mockResolvedValue(COMPUTED),
    replace: vi.fn().mockResolvedValue(COMPUTED),
    remove: vi.fn().mockResolvedValue(undefined),
    preview: vi.fn().mockResolvedValue(LIVE),
    members: vi.fn().mockResolvedValue(MEMBERS),
    refresh: vi.fn().mockResolvedValue(COMPUTED),
    audience: vi.fn(),
    ...over,
  }
}

beforeEach(() => {
  live.api = null
})

describe('CustomerSegments', () => {
  it('fixture build: keeps the read-only list and offers no computed membership', async () => {
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    const { container } = renderWithProviders(<CustomerSegments />, { role: 'owner' })
    await waitFor(() => expect(container.textContent).toContain('Customer Segments'))
    expect(container.textContent).not.toContain('Counted on')
    expect(container.textContent).not.toContain('Recount')
  })

  it('live: lists the criteria in words and the count as a dated snapshot; flags a legacy segment as not computed', async () => {
    live.api = api()
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    renderWithProviders(<CustomerSegments />, { role: 'owner' })
    expect(await screen.findByText('Lapsed brake customers')).toBeInTheDocument()
    expect(screen.getByText('no visit in over 180 days + invoiced for “brake”')).toBeInTheDocument()
    expect(screen.getByText('41')).toBeInTheDocument()
    expect(screen.getAllByText(/Counted on/).length).toBe(1)
    expect(screen.getByText('Typed rules — not computed')).toBeInTheDocument()
    expect(screen.getByText('spent over 10,000')).toBeInTheDocument()
  })

  it('live: sends exactly the criteria typed, money as halalas, and refuses an empty segment before calling the server', async () => {
    live.api = api()
    const user = userEvent.setup()
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    renderWithProviders(<CustomerSegments />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Segment/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Segment name'), 'Big spenders')

    await user.click(within(dialog).getByRole('button', { name: /Create segment/ }))
    expect(await within(dialog).findByText(/at least one criterion/i)).toBeInTheDocument()
    expect(live.api.create).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('Spent at least (SAR)'), '250')
    await user.type(within(dialog).getByLabelText(/^Invoiced for a line containing/), ' brake ')
    await user.click(within(dialog).getByRole('button', { name: /Count who matches/ }))
    expect(await within(dialog).findByText(/customers match today/)).toBeInTheDocument()
    expect(live.api.preview).toHaveBeenCalledWith({ minTotalSpentHalalas: 25_000, servicedKeyword: { text: 'brake' } })

    await user.click(within(dialog).getByRole('button', { name: /Create segment/ }))
    await waitFor(() => expect(live.api!.create).toHaveBeenCalledTimes(1))
    expect(live.api.create).toHaveBeenCalledWith({
      name: 'Big spenders',
      criteria: { minTotalSpentHalalas: 25_000, servicedKeyword: { text: 'brake' } },
    })
  })

  it('live: editing carries the loaded version so a stale save is the server’s 409', async () => {
    live.api = api()
    const user = userEvent.setup()
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    renderWithProviders(<CustomerSegments />, { role: 'owner' })
    await screen.findByText('Lapsed brake customers')
    await user.click(screen.getAllByRole('button', { name: /Edit/ })[0] as HTMLElement)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Save Changes/ }))
    await waitFor(() => expect(live.api!.replace).toHaveBeenCalledTimes(1))
    expect(live.api.replace).toHaveBeenCalledWith(COMPUTED.id, {
      name: 'Lapsed brake customers',
      criteria: { noVisitForDays: 180, servicedKeyword: { text: 'brake' } },
      expectedVersion: 3,
    })
  })

  it('live: shows who matches and who may be marketed to, and exports only the audience, neutralising spreadsheet formulas', async () => {
    const audience = vi.fn().mockResolvedValue({
      channel: 'sms',
      matched: 44,
      consented: 2,
      truncated: false,
      recipients: [
        { customerId: 'a', name: '=HYPERLINK("http://x")', address: '+966500000001' },
        { customerId: 'b', name: 'Plain Name', address: '+966500000002' },
      ],
    })
    live.api = api({ audience })
    let csv = ''
    const create = vi.fn((blob: Blob) => {
      void blob.text().then((t) => (csv = t))
      return 'blob:segments'
    })
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() })
    const user = userEvent.setup()
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    renderWithProviders(<CustomerSegments />, { role: 'owner' })
    await screen.findByText('Lapsed brake customers')
    await user.click(screen.getAllByRole('button', { name: /Members/ })[0] as HTMLElement)
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(within(dialog).getByText('No consent')).toBeInTheDocument()
    /* Email has nobody reachable, so its export is disabled; SMS and WhatsApp are not. */
    expect(within(dialog).getByRole('button', { name: /Email \(0\)/ })).toBeDisabled()
    await user.click(within(dialog).getByRole('button', { name: /SMS \(12\)/ }))
    await waitFor(() => expect(audience).toHaveBeenCalledWith(COMPUTED.id, 'sms'))
    await waitFor(() => expect(csv).not.toBe(''))
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")","+966500000001"`) // formula neutralised, phone untouched
    expect(csv).not.toContain("'+966")
    expect(csv).toContain('"Plain Name","+966500000002"')
  })

  it('live: a role without the export and delete grants sees neither', async () => {
    live.api = api()
    const user = userEvent.setup()
    const { CustomerSegments } = await import('@/screens/crm/campaigns')
    renderWithProviders(<CustomerSegments />, { role: 'advisor' }) // crm: vce
    await screen.findByText('Lapsed brake customers')
    expect(screen.queryByRole('button', { name: /^Delete$/ })).toBeNull()
    await user.click(screen.getAllByRole('button', { name: /Members/ })[0] as HTMLElement)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Ahmed Al-Rashid')
    expect(within(dialog).queryByRole('button', { name: /SMS \(/ })).toBeNull()
  })
})
