import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'

/** The stage timeline reads the audit trail through `history.job` — a live-only
 *  accessor that is null on the fixture build. The mock supplies the trail so
 *  the rendering is exercised end-to-end; everything else, including the query
 *  wiring, is the real code. */
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    history: {
      job: async (id: string) => ({
        entityId: id,
        entries: [
          {
            id: 'h1',
            actorId: '01JADVISOR',
            actorRole: 'advisor',
            action: 'create',
            at: '2026-09-23T05:00:00.000Z',
            reason: null,
            before: null,
            after: { stage: 'checkin', status: 'pending' },
            activities: [],
          },
          {
            id: 'h2',
            actorId: '01JTECHNICIAN',
            actorRole: 'technician',
            action: 'record',
            at: '2026-09-23T06:00:00.000Z',
            reason: null,
            before: null,
            after: {},
            activities: [],
          },
          {
            id: 'h3',
            actorId: '01JTECHNICIAN',
            actorRole: 'technician',
            action: 'transition',
            at: '2026-09-23T06:05:00.000Z',
            reason: 'inspection 21/21, 3 fail',
            before: { stage: 'inspection', status: 'in_progress' },
            after: { stage: 'estimate', status: 'in_progress' },
            activities: [],
          },
        ],
        sodConflicts: [],
      }),
    },
  }
})

const { JobStageTimeline } = await import('@/screens/workshop/JobStageTimeline')
import { renderWithProviders } from '../helpers/render'

describe('JobStageTimeline', () => {
  it('renders each audit entry with its actor, timestamp and resulting status', async () => {
    renderWithProviders(<JobStageTimeline jobRef="A3F8B2C1" />)

    // The action labels, including the stage a transition landed on.
    expect(await screen.findByText('Job card created')).toBeInTheDocument()
    expect(screen.getByText('Findings recorded')).toBeInTheDocument()
    expect(screen.getByText('Moved to Estimate')).toBeInTheDocument()

    // The actor and the recorded reason travel with the row.
    expect(screen.getAllByText(/^technician/).length).toBeGreaterThan(0)
    expect(screen.getByText('inspection 21/21, 3 fail')).toBeInTheDocument()

    // The status the record carried afterwards (S2-T03).
    expect(screen.getAllByText(/in progress/).length).toBeGreaterThan(0)
  })

  it('lists the newest move first — the timeline answers where the card is', async () => {
    renderWithProviders(<JobStageTimeline jobRef="A3F8B2C1" />)
    await screen.findByText('Moved to Estimate')
    const rows = screen.getAllByRole('listitem')
    expect(rows.length).toBe(3)
    expect(rows[0]).toHaveTextContent('Moved to Estimate')
    expect(rows[2]).toHaveTextContent('Job card created')
  })
})
