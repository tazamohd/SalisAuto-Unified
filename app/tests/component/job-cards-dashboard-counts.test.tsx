import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** D2 · the job-card pipeline strip and the dashboard's six pipeline tiles
 *  read the same six workshop-floor stages.
 *
 *  The dashboard reads `GET /reports/workshop` `jobs.byStage` — every live
 *  job card grouped by its recorded `stage`, with `invoiced` and `closed`
 *  outside the floor and on no tile. The strip on Job Cards is computed from
 *  the rows, so it mirrors that rule: a recorded stage lands on its own tile,
 *  a card past the floor lands on none, and a card whose status says cancelled
 *  while its stage is still recorded stays where the server counts it. */
const { whole, collection } = vi.hoisted(() => ({ whole: vi.fn(), collection: vi.fn() }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useWholeCollection: whole, useCollection: collection }
})

const { JobCards } = await import('@/screens/workshop/JobCards')
const { RAIL_STAGES } = await import('@/screens/workshop/stages')

type Row = { id: string; _id: string; cust: string; veh: string; svc: string; pr: string; st: string; stage: string }

const row = (id: string, stage: string, st: string): Row => ({
  id,
  _id: `01${id.replace(/\W/g, '').padEnd(24, '0')}`,
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  pr: 'medium',
  st,
  stage,
})

/* What the API serves for one garage: one or more cards on every floor stage,
 * two past the floor, and one cancelled on the books whose stage was never
 * moved off check-in. */
const ROWS: Row[] = [
  row('J1', 'checkin', 'pending'),
  row('J2', 'inspection', 'in_progress'),
  row('J3', 'estimate', 'in_progress'),
  row('J4', 'repair', 'in_progress'),
  row('J5', 'qc', 'in_progress'),
  row('J6', 'delivery', 'completed'),
  row('J7', 'delivery', 'completed'),
  row('J8', 'invoiced', 'completed'),
  row('J9', 'closed', 'delivered'),
  row('J10', 'checkin', 'cancelled'),
  row('J11', 'qc', 'in_progress'),
]

/* The server's own rule (workshop-reports.repository jobsByStage): live rows
 * grouped by recorded stage, then the dashboard sums the six floor stages. */
const FLOOR = RAIL_STAGES.map((stage) => stage.id)
function serverReport(rows: readonly Row[]) {
  const byStage = new Map<string, number>()
  for (const job of rows) byStage.set(job.stage, (byStage.get(job.stage) ?? 0) + 1)
  const tile = (stage: string) => byStage.get(stage) ?? 0
  return {
    byStage,
    tile,
    open: FLOOR.reduce((sum, stage) => sum + tile(stage), 0),
  }
}

describe('dashboard counts agree with the job-card pipeline', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    whole.mockReturnValue({ isLoading: false, isError: false, error: null, refetch: vi.fn(), data: ROWS })
    collection.mockReturnValue({ isLoading: false, isError: false, error: null, refetch: vi.fn(), data: [] })
  })

  it('gives each floor tile the count the server report gives, and leaves past-floor cards out', async () => {
    const report = serverReport(ROWS)
    expect(report.byStage.get('invoiced')).toBe(1)
    expect(report.byStage.get('closed')).toBe(1)

    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await screen.findByText('J1')
    const strip = screen.getByRole('list', { name: 'Job pipeline' })
    for (const stage of RAIL_STAGES) {
      const tile = within(strip).getByRole('button', { name: new RegExp(stage.label) })
      expect(tile).toHaveTextContent(String(report.tile(stage.id)))
    }
    const counted = within(strip)
      .getAllByRole('button')
      .reduce((sum, step) => sum + Number(step.textContent?.match(/\d+/)?.[0] ?? 0), 0)
    expect(counted).toBe(report.open)
    // Delivery is the two cards actually at delivery — not the invoiced or
    // closed one, and not a delivered fixture row.
    expect(within(strip).getByRole('button', { name: /Delivery/ })).toHaveTextContent('2')
    expect(report.open).toBe(9)
  })

  it('keeps a cancelled card in the stage the server still records for it', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards?stage=checkin' })
    await screen.findByText('J1')
    // J10 is cancelled yet recorded at check-in: jobs.byStage counts it there.
    expect(screen.getByText('J10')).toBeInTheDocument()
    expect(screen.queryByText('J4')).toBeNull()
  })
})
