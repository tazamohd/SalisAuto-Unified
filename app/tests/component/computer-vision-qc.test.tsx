import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Computer Vision QC (BLK-013 wave 2 · pack AC). Was BLOCKED on a model this
 *  deployment does not have. It now shows the real QC gate decisions from the
 *  audit trail (`GET /workshop/qc/results`) and the QC photos — and states,
 *  always, that automated scoring is not configured. The last case pins the
 *  point of the screen: no defect score appears anywhere, live or not. */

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

const RESULTS = {
  decisions: 31,
  passes: 26,
  returns: 5,
  jobsDecided: 27,
  passedFirstTime: 22,
  awaitingQc: 4,
  qcPhotos: 12,
  recent: [
    {
      id: 'a1',
      jobId: 'j1',
      jobCode: 'QC7788AA',
      vehicle: 'Nissan Patrol · JED 9012',
      outcome: 'returned',
      reason: 'torque recheck',
      actorId: 'u1',
      actorName: 'Hassan Al-Qahtani',
      actorRole: 'qc',
      at: '2026-09-25T10:00:00.000Z',
      photos: 2,
    },
  ],
  vision: { configured: false, transport: 'unconfigured', requires: ['VISION_QC_MODEL_URL', 'VISION_QC_MODEL_TOKEN'], state: 'unconfigured' },
  defectScoreTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('ComputerVisionQC', () => {
  it('fixture build: says vision scoring is not configured and the totals need the server', async () => {
    const { ComputerVisionQC } = await import('@/screens/workshop-ops/ComputerVisionQC')
    const { container } = renderWithProviders(<ComputerVisionQC />, { role: 'qc' })
    expect(await screen.findByText('Automated vision scoring is not configured')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="workshop/qc/results"]')).not.toBeNull()
    expect(screen.queryByText('workshop/qc/results')).toBeNull()
    expect(screen.getByText('No QC photos yet')).toBeInTheDocument()
    /* The KPI tile, exactly — the section title "Recent QC Decisions" is not a figure. */
    expect(screen.queryByText('QC Decisions')).not.toBeInTheDocument()
    expect(container.textContent).not.toContain('Passed First Time')
  })

  it('live build: shows the recorded decisions and the server totals', async () => {
    live.api = { qcResults: async () => RESULTS }
    const { ComputerVisionQC } = await import('@/screens/workshop-ops/ComputerVisionQC')
    renderWithProviders(<ComputerVisionQC />, { role: 'qc' })
    expect(await screen.findByText('31')).toBeInTheDocument()
    expect(screen.getAllByText('QC7788AA').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Hassan Al-Qahtani').length).toBeGreaterThan(0)
    /* 22 of 27 jobs passed at their first decision — a rate of recorded
     * outcomes, not a model's score. */
    expect(screen.getByText('81%')).toBeInTheDocument()
    expect(screen.getByText('VISION_QC_MODEL_URL, VISION_QC_MODEL_TOKEN')).toBeInTheDocument()
  })

  it('never shows a defect score', async () => {
    live.api = { qcResults: async () => RESULTS }
    const { ComputerVisionQC } = await import('@/screens/workshop-ops/ComputerVisionQC')
    const { container } = renderWithProviders(<ComputerVisionQC />, { role: 'qc' })
    await screen.findByText('31')
    for (const fabricated of ['Defect Score', 'AI Confidence', 'Defects Found', 'Accuracy']) {
      expect(container.textContent).not.toContain(fabricated)
    }
  })

  it('shows the loading and error states of the results read', async () => {
    live.api = { qcResults: () => new Promise(() => {}) }
    const { ComputerVisionQC } = await import('@/screens/workshop-ops/ComputerVisionQC')
    const first = renderWithProviders(<ComputerVisionQC />, { role: 'qc' })
    /* The decisions table shows its skeleton rows — not the empty state, which
     * would claim there are no decisions before the read has answered. */
    await screen.findByText('Recent QC Decisions')
    expect(first.container.querySelector('tbody .animate-skeleton')).not.toBeNull()
    expect(screen.queryByText('No QC decisions yet')).not.toBeInTheDocument()
    first.unmount()

    live.api = { qcResults: async () => Promise.reject(new RepositoryError('internal', 'Trail unavailable')) }
    renderWithProviders(<ComputerVisionQC />, { role: 'qc' })
    expect(await screen.findByText('Trail unavailable')).toBeInTheDocument()
  })
})
