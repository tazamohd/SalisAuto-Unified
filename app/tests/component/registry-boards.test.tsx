import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Estimates, FleetManagement } from '@/screens/registry/Registries'
import { repository, type EstimateRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The two registry boards that had no suite importing them directly:
 * Estimates (`/estimates`) and Fleet Management (`/fleet-management`).
 *
 *  Both are server-searched and paged through `useRegistryPage` (DEF-008); on
 *  the fixture build that seam serves the seeded rows below, so the assertions
 *  pin the columns the boards draw, the honest empty state, and the permission
 *  gate on each board's create action. */
describe('Estimates board', () => {
  it('renders the seeded estimates with their status badges', async () => {
    renderWithProviders(<Estimates />, { role: 'owner' })
    expect(await screen.findByText('EST-0231')).toBeInTheDocument()
    expect(screen.getByText('EST-0230')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('3,600.00 SAR')).toBeInTheDocument()
  })

  it('offers New Estimate only to a role that may create one', async () => {
    renderWithProviders(<Estimates />, { role: 'owner' })
    expect(await screen.findByRole('button', { name: /New Estimate/ })).toBeInTheDocument()
  })

  it('hides New Estimate from a technician, who may read but not raise estimates', async () => {
    renderWithProviders(<Estimates />, { role: 'technician' })
    expect(await screen.findByText('EST-0231')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Estimate/ })).not.toBeInTheDocument()
  })

  it('titles the board bilingually — the Arabic dictionary carries the word', async () => {
    renderWithProviders(<Estimates />, { role: 'owner', language: 'ar' })
    const h1 = await screen.findByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent(arabic('Estimates'))
    expect(h1).not.toHaveTextContent(/^Estimates$/)
    expect(await screen.findByText('EST-0231')).toBeInTheDocument()
  })
})

describe('Estimates board — a role the server withholds prices from', () => {
  const HIDDEN = {
    id: 'EST-HIDDEN',
    cust: 'Hidden Price Customer',
    veh: 'Kia Cerato 2021',
    status: 'sent',
    amount: null,
    totalHalalas: null,
  } as unknown as EstimateRow

  afterEach(() => removeFixtureRows(repository.estimates, (row) => row.id === HIDDEN.id))

  it.each([1280, 390])('says the amount is hidden, at %i px, and never shows a zero', async (width) => {
    setViewportWidth(width)
    seedFixtureRows(repository.estimates, [HIDDEN])
    renderWithProviders(<Estimates />, { role: 'technician' })
    expect(await screen.findByText('EST-HIDDEN')).toBeInTheDocument()
    expect(screen.getAllByText('Hidden for your role')).toHaveLength(1)
    expect(screen.queryByText('0.00 SAR')).toBeNull()
  })
})

describe('Fleet Management board', () => {
  it('renders the seeded fleet accounts with their vehicle counts', async () => {
    renderWithProviders(<FleetManagement />, { role: 'owner' })
    expect(await screen.findByText('Riyadh Logistics Co.')).toBeInTheDocument()
    expect(screen.getByText('Najd Transport LLC')).toBeInTheDocument()
    expect(screen.getByText('24')).toBeInTheDocument()
  })

  it('opens the fleet-account form only for a role that may create vehicles', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FleetManagement />, { role: 'owner' })
    const add = await screen.findByRole('button', { name: /Add Fleet Account/ })
    await user.click(add)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('hides Add Fleet Account from a technician', async () => {
    renderWithProviders(<FleetManagement />, { role: 'technician' })
    expect(await screen.findByText('Riyadh Logistics Co.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add Fleet Account/ })).not.toBeInTheDocument()
  })
})
