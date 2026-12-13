import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { RepositoryError, repository, type QualityControlRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { QualityControl } from '@/screens/quality-control/QualityControl'

/** Quality Control (F-045, MVP-15). The four tiles used to be fixed at 0, 0%,
 *  0 and 0h; they now come from `GET /workshop/qc/summary`. The cases pin that
 *  nothing is invented: no API means no tiles, and a month with nothing
 *  decided shows a dash, never a 0% that would read as every job failing. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return {
    ...mod,
    get opsApi() {
      return live.api
    },
  }
})

const SUMMARY = {
  period: { month: '2026-10', from: '2026-09-30T21:00:00.000Z', to: '2026-10-31T21:00:00.000Z', timeZone: 'Asia/Riyadh' },
  checks: 17,
  passed: 13,
  returned: 4,
  firstDecisions: 12,
  passedFirstTime: 9,
  firstTimePassPercent: 75,
  avgTurnaroundMinutes: 80,
  turnaroundSampled: 15,
  awaitingQc: 3,
  recent: [
    {
      id: 'a1',
      jobId: 'j1',
      jobCode: 'QC7788AA',
      vehicle: 'Nissan Patrol · JED 9012',
      result: 'returned',
      firstDecision: true,
      reason: 'torque recheck',
      inspector: { id: 'u1', name: 'Hassan Al-Qahtani', role: 'qc' },
      technician: { id: 'u2', name: 'Omar Bakr' },
      handedOverBy: { id: 'u2', name: 'Omar Bakr' },
      handedOverAt: '2026-10-05T08:00:00.000Z',
      decidedAt: '2026-10-05T09:25:00.000Z',
      turnaroundMinutes: 85,
    },
  ],
}

const EMPTY = {
  ...SUMMARY,
  checks: 0,
  passed: 0,
  returned: 0,
  firstDecisions: 0,
  passedFirstTime: 0,
  firstTimePassPercent: null,
  avgTurnaroundMinutes: null,
  turnaroundSampled: 0,
  awaitingQc: 0,
  recent: [],
}

beforeEach(() => {
  live.api = null
  /* The fixture collection is module state shared by every test in the file;
   *  each starts from the honest empty register a demo build has. */
  removeFixtureRows(repository.qualityControl, () => true)
})

describe('QualityControl', () => {
  it('fixture build: shows no tile and says the figures need the server', async () => {
    const { QualityControl } = await import('@/screens/workshop-ops/QualityControl')
    const { container } = renderWithProviders(<QualityControl />, { role: 'qc' })
    await waitFor(() => expect(document.querySelector('[data-endpoint="workshop/qc/summary"]')).not.toBeNull())
    expect(screen.queryByText('workshop/qc/summary')).toBeNull()
    expect(screen.getByText('Recent Checks')).toBeInTheDocument()
    expect(screen.getByText('Quality checks are read from the server')).toBeInTheDocument()
    for (const tile of ['Checks This Month', 'Passed First Time', 'Returned to Repair', 'Avg Turnaround']) {
      expect(container.textContent).not.toContain(tile)
    }
  })

  it('live build: shows the server aggregates and the recorded checks', async () => {
    live.api = { qcSummary: async () => SUMMARY }
    const { QualityControl } = await import('@/screens/workshop-ops/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'qc' })
    expect(await screen.findByText('17')).toBeInTheDocument()
    expect(screen.getByText('75%')).toBeInTheDocument()
    expect(screen.getByText('Right first time: 9/12')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('1h 20m')).toBeInTheDocument()
    expect(screen.getByText('Hand-over to decision')).toBeInTheDocument()
    expect(screen.queryByText('Repair to sign-off')).not.toBeInTheDocument()
    expect(screen.getAllByText('QC7788AA').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Hassan Al-Qahtani').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Omar Bakr').length).toBeGreaterThan(0)
    expect(screen.getAllByText('1h 25m').length).toBeGreaterThan(0)
  })

  it('live build, nothing decided: dashes and an empty table, never 0% or 0h', async () => {
    live.api = { qcSummary: async () => EMPTY }
    const { QualityControl } = await import('@/screens/workshop-ops/QualityControl')
    const { container } = renderWithProviders(<QualityControl />, { role: 'qc' })
    expect(await screen.findByText('No job has had a first decision yet')).toBeInTheDocument()
    expect(screen.getByText('No hand-over recorded yet')).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.getByText('No quality checks recorded yet')).toBeInTheDocument()
    expect(container.textContent).not.toContain('0%')
    expect(container.textContent).not.toContain('0h')
  })

  it('shows the loading and error states of the read', async () => {
    live.api = { qcSummary: () => new Promise(() => {}) }
    const { QualityControl } = await import('@/screens/workshop-ops/QualityControl')
    const first = renderWithProviders(<QualityControl />, { role: 'qc' })
    await screen.findByText('Recent Checks')
    expect(first.container.querySelector('tbody .animate-skeleton')).not.toBeNull()
    expect(screen.queryByText('No quality checks recorded yet')).not.toBeInTheDocument()
    first.unmount()

    live.api = { qcSummary: async () => Promise.reject(new RepositoryError('internal', 'Trail unavailable')) }
    renderWithProviders(<QualityControl />, { role: 'qc' })
    expect(await screen.findByText('Trail unavailable')).toBeInTheDocument()
  })

  it('routed live screen keeps the summary and reads the quality register', async () => {
    live.api = { qcSummary: async () => SUMMARY }
    seedFixtureRows(repository.qualityControl, [
      {
        jobCardId: '01JQC000000000000000000004',
        status: 'passed',
        passed: true,
        notes: 'Register-backed inspection',
      } as unknown as QualityControlRow,
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'qc' })

    expect(await screen.findByText('17')).toBeInTheDocument()
    expect(screen.getByText('Inspection Register')).toBeInTheDocument()
    expect(await screen.findByText('Register-backed inspection')).toBeInTheDocument()
  })

  it('routed live screen surfaces summary errors alongside the register', async () => {
    live.api = { qcSummary: async () => { throw new RepositoryError('internal', 'Summary unavailable') } }
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'qc' })

    expect(await screen.findByText('Summary unavailable')).toBeInTheDocument()
    expect(screen.getByText('Inspection Register')).toBeInTheDocument()
  })
})
