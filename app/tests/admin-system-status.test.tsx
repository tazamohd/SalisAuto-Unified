import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { SystemStatus } from '@/screens/admin/SystemStatus'

/** `SystemStatus` (admin/SystemStatus.tsx), over `GET /system/status` and the
 *  Integration Center list.
 *
 *  Every tile is something the server read. A source that never recorded
 *  anything (no health sample, no retention run, no restore drill) is said to
 *  be empty rather than drawn healthy, and the jobs section names the jobs that
 *  have no status source.
 */
const { get, integrations } = vi.hoisted(() => ({ get: vi.fn(), integrations: vi.fn() }))

vi.mock('@/data/repository/apis-system-status', () => ({ systemStatusApi: { get } }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, integrationCenterApi: { list: integrations } }
})

const { SystemStatus } = await import('@/screens/admin/SystemStatus')

const EMPTY = {
  checkedAt: '2026-11-07T08:00:00.000Z',
  database: { ready: true },
  health: null,
  retention: null,
  backupDrill: null,
  integrations: { total: 2, healthy: 0, failing: 0, unchecked: 2 },
}

beforeEach(() => {
  get.mockReset().mockResolvedValue(EMPTY)
  integrations.mockReset().mockResolvedValue({
    integrations: [
      { providerKey: 'zatca', nameEn: 'ZATCA e-invoicing', nameAr: 'الفوترة الإلكترونية', status: 'not_connected' },
      { providerKey: 'unifonic', nameEn: 'Unifonic SMS', nameAr: 'يونيفونك', status: 'sandbox' },
    ],
    byStatus: { not_connected: 1, needs_credentials: 0, sandbox: 1, live: 0 },
    withAdapter: 2,
  })
})

describe('SystemStatus', () => {
  it('names every empty source instead of drawing it healthy', async () => {
    renderScreen(SystemStatus, { role: 'owner' })

    expect(await screen.findByText('No sample')).toBeInTheDocument()
    expect(screen.getByText('Never run')).toBeInTheDocument()
    expect(screen.getByText('None recorded')).toBeInTheDocument()
    expect(screen.getByText(/Nothing has recorded a health sample yet/)).toBeInTheDocument()
    expect(screen.getByText('Ready')).toBeInTheDocument()
  })

  it('shows the recorded retention run, drill and sample as the server sent them', async () => {
    get.mockResolvedValue({
      ...EMPTY,
      health: { sampledAt: '2026-11-07T07:00:00.000Z', uptimePct: 99.9, queueDepth: 3, errorRatePct: 0.2, activeSessions: 4, notes: null },
      retention: { startedAt: '2026-11-06T01:00:00.000Z', finishedAt: null, trigger: 'schedule', status: 'completed', classesFailed: 2 },
      backupDrill: { drilledAt: '2026-10-30T09:00:00.000Z', outcome: 'fail' },
      integrations: { total: 2, healthy: 1, failing: 1, unchecked: 0 },
    })
    renderScreen(SystemStatus, { role: 'owner' })

    expect(await screen.findByText('99.9%')).toBeInTheDocument()
    expect(screen.getByText('Partly failed')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('2026-10-30 09:00')).toBeInTheDocument()
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
  })

  it('says which background jobs have no status source', async () => {
    renderScreen(SystemStatus, { role: 'owner' })

    const jobs = (await screen.findByRole('heading', { name: /Background jobs/ })).closest('div')!.parentElement!
    expect(within(jobs).getAllByText('No status source')).toHaveLength(2)
    expect(within(jobs).getByText('Status in the retention tile')).toBeInTheDocument()
  })

  it('lists each integration with its status word', async () => {
    renderScreen(SystemStatus, { role: 'owner' })

    const zatca = (await screen.findByText('ZATCA e-invoicing')).closest('li')!
    expect(within(zatca).getByText('Not connected')).toBeInTheDocument()
    const sms = screen.getByText('Unifonic SMS').closest('li')!
    expect(within(sms).getByText('Sandbox')).toBeInTheDocument()
  })

  it('shows a retryable error when the status cannot be read', async () => {
    get.mockRejectedValue(new Error('down'))
    renderScreen(SystemStatus, { role: 'owner' })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
