import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { expectEndpointKept } from '../helpers/server-gap'

/** Loyalty Program (BLK-013 wave 2, pack AG). Was an honest `GapCard`; now the
 *  program's rate and tiers and whole-ledger totals from
 *  `server/src/routes/loyalty.ts`. `loyaltyApi` is null on the fixture build,
 *  so the fixture case proves no figure is invented there; the live cases mock
 *  the accessor to prove the server's numbers are the ones shown. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get loyaltyApi() {
      return live.api
    },
  }
})

const SETTINGS = {
  configured: true,
  earnHalalasPerPoint: 250,
  tiers: [
    { id: '01ARZ3NDEKTSV4RRFFQ69G5FA1', name: 'Silver', minLifetimePoints: 0 },
    { id: '01ARZ3NDEKTSV4RRFFQ69G5FA2', name: 'Gold', minLifetimePoints: 1000 },
  ],
  updatedAt: '2026-09-20T10:00:00.000Z',
}

const SUMMARY = {
  members: 4321,
  entries: 9000,
  outstandingPoints: 77_700,
  earnedPoints: 90_000,
  redeemedPoints: 12_300,
  reversals: 4,
  adjustedPoints: 0,
  expiryTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('LoyaltyProgram', () => {
  it('fixture: names the missing API instead of inventing a program', async () => {
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    const { container } = renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    expect(await screen.findByText('The loyalty program needs the live API')).toBeInTheDocument()
    expect(expectEndpointKept('crm/loyalty/settings')).toHaveTextContent("Shown once this build is connected to the workshop's server.")
    expect(container.textContent).not.toContain('Points Outstanding')
  })

  it('live: shows a loading state, then the server’s totals — not a count of anything local', async () => {
    live.api = { settings: vi.fn().mockResolvedValue(SETTINGS), summary: vi.fn().mockResolvedValue(SUMMARY), saveSettings: vi.fn() }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    expect(screen.getByText('Reading the loyalty program…')).toBeInTheDocument()
    expect(await screen.findByText('4,321')).toBeInTheDocument()
    expect(screen.getByText('77,700')).toBeInTheDocument()
    expect(screen.getByText('12,300')).toBeInTheDocument()
    /* 2.50 SAR per point, rendered from the stored 250 halalas. */
    expect(screen.getByText('2.50 SAR')).toBeInTheDocument()
  })

  it('live: names expiry as untracked rather than showing an "expiring soon" zero', async () => {
    live.api = { settings: vi.fn().mockResolvedValue(SETTINGS), summary: vi.fn().mockResolvedValue(SUMMARY), saveSettings: vi.fn() }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    const { container } = renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    await screen.findByText('4,321')
    expect(container.textContent).toMatch(/Point expiry is not tracked/)
    expect(container.textContent).not.toContain('Expiring Soon')
  })

  it('live: saves the rate as integer halalas through the real endpoint', async () => {
    live.api = {
      settings: vi.fn().mockResolvedValue(SETTINGS),
      summary: vi.fn().mockResolvedValue(SUMMARY),
      saveSettings: vi.fn().mockResolvedValue(SETTINGS),
    }
    const user = userEvent.setup()
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    const rate = await screen.findByLabelText('Paid spend per point (SAR)')
    await user.clear(rate)
    await user.type(rate, '1,25')
    expect(screen.getByRole('button', { name: 'Save Program' })).toBeDisabled()
    expect(rate).toHaveAccessibleDescription('Enter the amount in riyals, with at most two decimals.')
    await user.clear(rate)
    await user.type(rate, '1.25')
    await user.click(screen.getByRole('button', { name: 'Save Program' }))
    await waitFor(() => {
      expect(live.api!.saveSettings).toHaveBeenCalledWith({
        earnHalalasPerPoint: 125,
        tiers: [
          { name: 'Silver', minLifetimePoints: 0 },
          { name: 'Gold', minLifetimePoints: 1000 },
        ],
      })
    })
  })

  it('live: an advisor sees the program but cannot change it (settings:e)', async () => {
    live.api = { settings: vi.fn().mockResolvedValue(SETTINGS), summary: vi.fn().mockResolvedValue(SUMMARY), saveSettings: vi.fn() }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'advisor' })
    await screen.findByText('4,321')
    expect(screen.queryByRole('button', { name: 'Save Program' })).not.toBeInTheDocument()
    expect(screen.getByText('Changing the program needs the settings edit permission.')).toBeInTheDocument()
  })

  it('live: an unconfigured program says so', async () => {
    live.api = {
      settings: vi.fn().mockResolvedValue({ configured: false, earnHalalasPerPoint: null, tiers: [], updatedAt: null }),
      summary: vi.fn().mockResolvedValue({ ...SUMMARY, members: 0, outstandingPoints: 0 }),
      saveSettings: vi.fn(),
    }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    expect(await screen.findByText('No earn rate is set yet, so no invoice can earn points until one is.')).toBeInTheDocument()
  })

  it('live: a failed read is an error state', async () => {
    live.api = { settings: vi.fn().mockRejectedValue(new Error('boom')), summary: vi.fn().mockResolvedValue(SUMMARY), saveSettings: vi.fn() }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'owner' })
    expect(await screen.findByText('Could not read the loyalty program')).toBeInTheDocument()
  })
})
