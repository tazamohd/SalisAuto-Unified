import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { WorkshopInspection } from '@/screens/workshop/WorkshopInspection'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** What the inspection has found, as the Workshop Flow canvas's board reports
 *  it.
 *
 *  The screen used to say only how much of the checklist had been ticked —
 *  `7/22` — and computed a failure count it never showed. The board reports
 *  three numbers, and the difference matters to the screen after it: a brake
 *  pad worth watching and a brake pad worth replacing are both "fail" to the
 *  verdict buttons, but only one of them is a line on the estimate. */
/** Findings are arranged through the test-only `seedFixtureRows` side door —
 *  the fixture collections refuse every write. */
function seedFinding(patch: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).inspectionFindings,
    [
      {
        categoryAr: null,
        itemAr: null,
        internalNote: null,
        customerNote: null,
        estimateLineId: null,
        recordedBy: null,
        reviewStatus: 'recorded',
        ...patch,
      },
    ],
  )
}

/** One system's header row — its title, its chip and its fraction. `Panel`
 *  puts the title in an `h2` beside the icon, and the action in the row above
 *  both, which is the row these assertions are about. */
function headerOf(system: string): HTMLElement {
  const heading = screen.getByText(new RegExp(system))
  const row = heading.closest('div')?.parentElement
  if (!row) throw new Error(`no header row for ${system}`)
  return row
}

describe('the inspection result counts', () => {
  it('counts a monitor apart from a repair, rather than calling both a failure', async () => {
    seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Brakes & Suspension',
      item: 'Brake Pads',
      severity: 'attention',
    })
    seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Brakes & Suspension',
      item: 'Brake Discs',
      severity: 'monitor',
    })
    seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Engine & Transmission',
      item: 'Oil Level',
      severity: 'ok',
    })

    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    const result = await screen.findByRole('group', { name: /Result/ })
    const counts = () => [...result.querySelectorAll('span.font-mono')].map((n) => n.textContent)

    // The strip is drawn before the saved findings arrive, and reads 0/0/0
    // until they do — these are the counts once the read has answered. One of
    // each, in the board's order: sound, worth watching, needs work.
    await waitFor(() => expect(counts()).toEqual(['1', '1', '1']))
  })

  it('reports each system by what it found, worst first, and not before it has found anything', async () => {
    seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Brakes & Suspension',
      item: 'Brake Pads',
      severity: 'urgent',
    })
    seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Brakes & Suspension',
      item: 'Brake Discs',
      severity: 'monitor',
    })

    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Vehicle Inspection/ })

    // Scoped to that one system's header, because all three words also appear
    // in the result strip above and `Monitor` again in the severity ladder
    // below. One pad to replace and one disc to watch reads as the repair: the
    // chip answers "what did I find" rather than "how much is left", and the
    // repair outranks the monitor.
    const header = headerOf('Brakes & Suspension')
    await waitFor(() => expect(within(header).getByText('Needs repair')).toBeInTheDocument())
    expect(within(header).queryByText('Monitor')).toBeNull()

    // A system nobody has looked at carries no chip at all, only its fraction.
    const untouched = headerOf('Body & Interior')
    expect(within(untouched).getByText('0/4')).toBeInTheDocument()
    for (const word of ['OK', 'Monitor', 'Needs repair']) {
      expect(within(untouched).queryByText(word)).toBeNull()
    }
  })
})
