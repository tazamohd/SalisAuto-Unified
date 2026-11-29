/** CRAudit — the Control Room's platform audit log (board 9).
 *
 *  `platformApi` is `null` on the fixture build, so the first case proves the
 *  screen shows the not-served state and no invented event. The live cases
 *  mock the accessor through a hoisted getter, as super-admin.test.tsx does,
 *  so what renders is what the mocked `GET /platform/audit` returned. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { CRAudit, diffLines } from '@/screens/control-room/CRAudit'

const live = vi.hoisted(() => ({
  api: null as {
    listOrganizations: ReturnType<typeof vi.fn>
    listAudit: ReturnType<typeof vi.fn>
  } | null,
}))

const csv = vi.hoisted(() => ({ download: vi.fn((_name: string, _body: string) => true) }))

vi.mock('@/screens/accounting/reporting', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/accounting/reporting')>()
  return { ...mod, downloadCsv: csv.download }
})

vi.mock('@/data/repository/apis-blk013', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/apis-blk013')>()
  return {
    ...mod,
    get platformApi() {
      return live.api
    },
  }
})

const ORG = { id: '01JBBBBBBBBBBBBBBBBBBBBBB2', name: 'Gulf Motors Garage', nameAr: 'مرآب موتورز الخليج' }

const SUSPEND = {
  id: '01JAUDIT00000000000000000A',
  actorId: '01JUSER0000000000000000001',
  actorName: 'Platform Admin',
  actorRole: 'superadmin',
  action: 'transition',
  entity: 'organization',
  entityId: ORG.id,
  orgName: ORG.name,
  reason: 'Unpaid invoice',
  ip: '203.0.113.7',
  requestId: 'req-7f3a',
  impersonatorId: null,
  before: { status: 'active', version: 2 },
  after: { status: 'suspended', version: 3, revokedSessions: 4 },
  at: '2026-09-20T08:00:00.000Z',
}

const READ = {
  id: '01JAUDIT00000000000000000B',
  actorId: '01JUSER0000000000000000002',
  actorName: 'Support Lead',
  actorRole: 'superadmin',
  action: 'read',
  entity: 'organizations',
  entityId: null,
  orgName: null,
  reason: null,
  ip: '198.51.100.4',
  requestId: 'req-11c0',
  impersonatorId: '01JUSER0000000000000000009',
  before: null,
  after: null,
  at: '2026-09-19T08:00:00.000Z',
}

function mockApi(rows: unknown[] = [SUSPEND, READ]) {
  live.api = {
    listOrganizations: vi.fn().mockResolvedValue({
      rows: [ORG],
      page: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
      summary: { organizations: 1, active: 1, suspended: 0, users: 0, activeUsers: 0 },
    }),
    listAudit: vi.fn().mockResolvedValue({ rows }),
  }
  return live.api
}

beforeEach(() => {
  live.api = null
})

describe('CRAudit', () => {
  it('says the log is read from the server when this build has no platform API', () => {
    renderWithProviders(<CRAudit />)
    expect(screen.getByRole('heading', { level: 1, name: 'Audit log' })).toBeInTheDocument()
    expect(screen.getByText('This build has no platform API')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export (CSV)' })).not.toBeInTheDocument()
  })

  it('renders the served rows and the first event in detail', async () => {
    const api = mockApi()
    renderWithProviders(<CRAudit />)
    const table = await screen.findByRole('table')
    expect(api.listAudit).toHaveBeenCalledWith({ orgId: undefined, limit: 50, before: undefined })
    expect(within(table).getByText('Platform Admin')).toBeInTheDocument()
    expect(within(table).getByText('Gulf Motors Garage')).toBeInTheDocument()
    expect(within(table).getByText('organizations')).toBeInTheDocument()
    expect(within(table).getByText('203.0.113.7')).toHaveAttribute('dir', 'ltr')
    expect(within(table).getByText('Status change')).toBeInTheDocument()

    const detail = screen.getByRole('heading', { name: 'Event detail' }).closest('section')!
    expect(within(detail).getByText(SUSPEND.id)).toBeInTheDocument()
    expect(within(detail).getByText('Unpaid invoice')).toBeInTheDocument()
    expect(within(detail).getByText('req-7f3a')).toBeInTheDocument()
    expect(within(detail).getByText('Records are append-only.')).toBeInTheDocument()
    const diff = within(detail).getByLabelText('Before / after')
    expect(diff).toHaveAttribute('dir', 'ltr')
    expect(diff.textContent).toContain('- status: "active"')
    expect(diff.textContent).toContain('+ status: "suspended"')
    expect(diff.textContent).toContain('+ revokedSessions: 4')
    expect(within(detail).queryByText('Impersonated by')).not.toBeInTheDocument()
  })

  it('fills the detail from the row selected, with the impersonator', async () => {
    mockApi()
    renderWithProviders(<CRAudit />)
    await screen.findByRole('table')
    const buttons = screen.getAllByRole('button', { pressed: false })
    fireEvent.click(buttons[0]!)
    const detail = screen.getByRole('heading', { name: 'Event detail' }).closest('section')!
    await waitFor(() => expect(within(detail).getByText(READ.id)).toBeInTheDocument())
    expect(within(detail).getByText('Impersonated by')).toBeInTheDocument()
    expect(within(detail).getByText(READ.impersonatorId)).toBeInTheDocument()
    expect(within(detail).getByText('No reason recorded')).toBeInTheDocument()
    expect(within(detail).getByText('No state was recorded for this event.')).toBeInTheDocument()
  })

  it('narrows the loaded rows by action, and asks the server for one tenant', async () => {
    const api = mockApi()
    renderWithProviders(<CRAudit />)
    const table = await screen.findByRole('table')
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'read' } })
    expect(within(table).queryByText('Platform Admin')).not.toBeInTheDocument()
    expect(within(table).getByText('Support Lead')).toBeInTheDocument()

    await screen.findByRole('option', { name: 'Gulf Motors Garage' })
    fireEvent.change(screen.getByLabelText('Tenant'), { target: { value: ORG.id } })
    await waitFor(() => expect(api.listAudit).toHaveBeenCalledWith({ orgId: ORG.id, limit: 50, before: undefined }))
  })

  it('pages back from the oldest event loaded', async () => {
    const page = Array.from({ length: 50 }, (_, i) => ({
      ...READ,
      id: `01JAUDIT0000000000000${String(i).padStart(5, '0')}`,
      at: new Date(Date.UTC(2026, 8, 30) - i * 60_000).toISOString(),
    }))
    const api = mockApi(page)
    renderWithProviders(<CRAudit />)
    fireEvent.click(await screen.findByRole('button', { name: 'Load older' }))
    await waitFor(() =>
      expect(api.listAudit).toHaveBeenLastCalledWith({
        orgId: undefined,
        limit: 50,
        before: page.at(-1)!.at,
        beforeId: page.at(-1)!.id,
      }),
    )
  })
  it('exports a tenant-typed value that a spreadsheet would run as a formula as text', async () => {
    mockApi([{ ...READ, orgName: '=HYPERLINK("http://example.invalid")', reason: '+1 call back' }])
    renderWithProviders(<CRAudit />)
    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('button', { name: 'Export (CSV)' }))
    expect(csv.download).toHaveBeenCalledTimes(1)
    const body = csv.download.mock.calls[0]![1]
    expect(body).toContain(`'=HYPERLINK`)
    expect(body).toContain(`'+1 call back`)
    expect(body).not.toMatch(/(^|,)"?=HYPERLINK/m)
  })
})

describe('diffLines', () => {
  it('marks changed keys and keeps unchanged ones', () => {
    expect(diffLines({ a: 1, b: 2 }, { a: 1, b: 3, c: true })).toEqual(['  a: 1', '- b: 2', '+ b: 3', '+ c: true'])
  })

  it('has nothing to show when neither side was recorded', () => {
    expect(diffLines(null, null)).toEqual([])
    expect(diffLines(null, { enabled: false })).toEqual(['+ {"enabled":false}'])
  })
})
