import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Quotes } from '@/screens/finance/Quotes'
import { removeFixtureRows, repository, seedFixtureRows } from '@/data/repository'
import type { EstimateRow } from '@/data/repository/rows'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** Quotes: the board's «Lost» filter is the `rejected` estimate status, a
 *  quote the customer declined. Before this the list had no way to show one,
 *  although the win rate already counted them. */

const LOST_ID = 'EST-TEST-LOST'

afterEach(() => {
  removeFixtureRows(repository.estimates, (row) => row.id === LOST_ID)
})

describe('Quotes - rejected filter', () => {
  it('lists only declined quotes under the Rejected chip', async () => {
    const lost = {
      id: LOST_ID,
      cust: 'Declined Customer',
      veh: 'Mazda CX-5 2020',
      amount: '2,530 SAR',
      status: 'rejected',
      totalHalalas: 253_000,
      jobCardId: null,
    } as EstimateRow
    seedFixtureRows(repository.estimates, [lost])

    renderWithProviders(<Quotes />, { role: 'owner' })

    const chip = await screen.findByRole('radio', { name: /^Rejected\s*1$/ })
    fireEvent.click(chip)

    await waitFor(() => expect(screen.getAllByText('Declined Customer').length).toBeGreaterThan(0))
    expect(screen.queryByText('Ahmed Al-Rashid')).toBeNull()
  })
})

describe('Quotes - phone composition', () => {
  it('puts the title in the sub-header and New quote in the action bar', async () => {
    setViewportWidth(390)
    try {
      renderWithProviders(<Quotes />, { role: 'owner' })
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/dashboard')
      expect(screen.getAllByRole('button', { name: /New quote/ })).toHaveLength(1)
    } finally {
      setViewportWidth(1280)
    }
  })
})
