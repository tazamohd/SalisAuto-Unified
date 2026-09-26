import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Backup and Data Backup (BLK-013, pack AH1). Both read restore-drill results
 *  (`GET /backup/drills`). With none recorded, each must say so as a release
 *  blocker — never show an empty history as if nothing were wrong — and neither
 *  may show a backup schedule, size or destination, which this system cannot
 *  read. */

const live = vi.hoisted(() => ({
  api: null as { list: ReturnType<typeof vi.fn>; record: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get backupDrillsApi() {
      return live.api
    },
  }
})

const PASS = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
  drilledAt: '2026-09-20T06:30:00.000Z',
  performedBy: '01JDRILLOWNER0000000000001',
  performedByName: 'Abdullah Al-Salis',
  backupLabel: 'pg-full-2026-09-19',
  restoreTarget: 'staging-restore-01',
  durationSeconds: 1260,
  rowsVerified: 184220,
  outcome: 'pass',
  notes: null,
  createdAt: '2026-09-20T07:00:00.000Z',
}

const EMPTY = { drills: [], latest: null, lastPass: null, releaseBlocker: true, scheduleTracked: false, sizeTracked: false }

beforeEach(() => {
  live.api = null
})

const SCREENS = [
  ['Backup', () => import('@/screens/admin/Backup').then((m) => m.Backup)],
  ['DataBackup', () => import('@/screens/admin/DataBackup').then((m) => m.DataBackup)],
] as const

describe.each(SCREENS)('%s', (_name, load) => {
  async function mount() {
    const Screen = await load()
    return renderWithProviders(<Screen />, { role: 'owner' })
  }

  it('fixture build: names the endpoint and states that schedules and sizes are not shown', async () => {
    const { container } = await mount()
    expect(screen.getByText('backup/drills')).toBeInTheDocument()
    expect(screen.getByText(/Backup schedules, sizes and storage destinations are not shown/)).toBeInTheDocument()
    for (const fake of ['GB', 'MB', 'AWS', 'S3', 'Next backup']) expect(container.textContent).not.toContain(fake)
  })

  it('no drill recorded: shows the release blocker', async () => {
    live.api = { list: vi.fn().mockResolvedValue(EMPTY), record: vi.fn() }
    await mount()
    expect(await screen.findByText('No drill recorded — release blocker')).toBeInTheDocument()
    expect(screen.getByText('No restore drill recorded')).toBeInTheDocument()
  })

  it('a passing drill clears the blocker and lists what was recorded', async () => {
    live.api = {
      list: vi.fn().mockResolvedValue({ ...EMPTY, drills: [PASS], latest: PASS, lastPass: PASS, releaseBlocker: false }),
      record: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('A passing restore drill is on record.')).toBeInTheDocument()
    expect(screen.getByText('pg-full-2026-09-19')).toBeInTheDocument()
    expect(screen.getByText('184,220')).toBeInTheDocument()
    expect(screen.getByText('21m 0s')).toBeInTheDocument()
    expect(screen.queryByText(/release blocker/)).not.toBeInTheDocument()
  })

  it('records a drill without a performer field — the server stamps the caller', async () => {
    const record = vi.fn().mockResolvedValue(PASS)
    live.api = { list: vi.fn().mockResolvedValue(EMPTY), record }
    await mount()
    await screen.findByText('No drill recorded — release blocker')
    fireEvent.change(screen.getByLabelText('When the drill ran'), { target: { value: '2026-09-20T09:30' } })
    await userEvent.type(screen.getByLabelText('Backup identifier'), 'pg-full-2026-09-19')
    await userEvent.type(screen.getByLabelText('Restore target'), 'staging')
    await userEvent.type(screen.getByLabelText('Duration in minutes'), '21')
    await userEvent.type(screen.getByLabelText('Rows verified'), '184220')
    await userEvent.click(screen.getByRole('button', { name: /Record drill/ }))
    await waitFor(() => expect(record).toHaveBeenCalledTimes(1))
    const input = record.mock.calls[0]![0] as Record<string, unknown>
    expect(input).toMatchObject({ backupLabel: 'pg-full-2026-09-19', durationSeconds: 1260, rowsVerified: 184220, outcome: 'pass' })
    expect(input).not.toHaveProperty('performedBy')
  })

  it('a non-owner is told the results are the owner\'s', async () => {
    live.api = {
      list: vi.fn().mockRejectedValue(new RepositoryError('forbidden', 'nope', { status: 403 })),
      record: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('Restore-drill results are visible to the owner only.')).toBeInTheDocument()
  })
})
