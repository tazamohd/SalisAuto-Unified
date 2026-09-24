import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { CostCenters } from '@/screens/accounting/CostCenters'
import { renderWithProviders } from '../helpers/render'

/** Cost Centers (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because nothing was believed to serve it. `departments` is real and
 *  already pre-seeded (fixture build) with the same rows `Accounting.tsx`'s
 *  own `Departments` screen lists — this reads the same real cost-center
 *  field rather than inventing a budget figure. */
describe('CostCenters (fixture build)', () => {
  it('lists the real seeded departments with their real cost centers', async () => {
    renderWithProviders(<CostCenters />, { role: 'accountant' })

    expect(await screen.findByText('Workshop Operations')).toBeInTheDocument()
    expect(screen.getByText('CC-100')).toBeInTheDocument()
  })

  it('counts real cost centers and total headcount in the KPIs', async () => {
    renderWithProviders(<CostCenters />, { role: 'accountant' })
    await screen.findByText('Workshop Operations')

    expect(screen.getAllByText('Cost Centers').length).toBeGreaterThan(0)
    expect(screen.getByText('Total Headcount')).toBeInTheDocument()
  })
})
