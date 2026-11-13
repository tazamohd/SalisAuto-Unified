import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Referral Program (BLK-013 wave 2, pack AG). Graduated from a FeatureDef of
 *  literal zeros ("Converted", "Rewards Paid · 0.00 SAR") onto
 *  `GET /crm/referrals`. The counts are the server's; a conversion rate and a
 *  money value for rewards are named as unmeasured, not shown. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get referralsApi() {
      return live.api
    },
  }
})

const OVERVIEW = {
  summary: { codes: 3, referrals: 57, pending: 11, rewarded: 40, cancelled: 6, rewardPoints: 2000, rewardsReversed: 1, conversionTracked: false },
  limit: 200,
  codes: [{ id: '01ARZ3NDEKTSV4RRFFQ69G5FR1', code: 'K7M2Q9XP', customerId: '01ARZ3NDEKTSV4RRFFQ69G5FC1', customerName: 'Omar Saleh', referrals: 2, createdAt: '2026-09-01T10:00:00.000Z' }],
  referrals: [
    {
      id: '01ARZ3NDEKTSV4RRFFQ69G5FF1',
      status: 'pending',
      code: 'K7M2Q9XP',
      referrerCustomerId: '01ARZ3NDEKTSV4RRFFQ69G5FC1',
      referrerName: 'Omar Saleh',
      referredCustomerId: '01ARZ3NDEKTSV4RRFFQ69G5FC2',
      referredName: 'Hind Qasim',
      rewardEntryId: null,
      rewardPoints: null,
      rewardReversed: false,
      rewardedAt: null,
      createdAt: '2026-09-10T10:00:00.000Z',
    },
  ],
}

beforeEach(() => {
  live.api = null
})

describe('ReferralProgram', () => {
  it('fixture: names the missing API instead of inventing referrals', async () => {
    const { ReferralProgram } = await import('@/screens/marketing/ReferralProgram')
    const { container } = renderWithProviders(<ReferralProgram />, { role: 'advisor' })
    expect(await screen.findByText('The referral program needs the live API')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/(?<![\d,.])0\.00 SAR/)
  })

  it('live: shows the server’s counts and names conversion as unmeasured', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(OVERVIEW) }
    const { ReferralProgram } = await import('@/screens/marketing/ReferralProgram')
    const { container } = renderWithProviders(<ReferralProgram />, { role: 'advisor' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('11')).toBeInTheDocument()
    expect(screen.getByText('2,000')).toBeInTheDocument()
    expect(screen.getByText('K7M2Q9XP', { selector: 'span' })).toBeInTheDocument()
    expect(container.textContent).toMatch(/No conversion rate is shown/)
    expect(container.textContent).not.toContain('Rewards Paid')
    expect(container.textContent).not.toContain('Converted')
  })

  it('live: rewarding a pending referral sends the typed points to the reward endpoint', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(OVERVIEW), reward: vi.fn().mockResolvedValue({}) }
    const user = userEvent.setup()
    const { ReferralProgram } = await import('@/screens/marketing/ReferralProgram')
    renderWithProviders(<ReferralProgram />, { role: 'advisor' })
    await user.type(await screen.findByLabelText('Reward points'), '50')
    await user.click(screen.getByRole('button', { name: 'Reward' }))
    await waitFor(() => expect(live.api!.reward).toHaveBeenCalledWith('01ARZ3NDEKTSV4RRFFQ69G5FF1', 50))
  })

  it('live: no referrals is an empty state', async () => {
    live.api = { overview: vi.fn().mockResolvedValue({ ...OVERVIEW, codes: [], referrals: [] }) }
    const { ReferralProgram } = await import('@/screens/marketing/ReferralProgram')
    renderWithProviders(<ReferralProgram />, { role: 'advisor' })
    expect(await screen.findByText('No referrals yet')).toBeInTheDocument()
  })

  it('live: a failed read is an error state', async () => {
    live.api = { overview: vi.fn().mockRejectedValue(new Error('boom')) }
    const { ReferralProgram } = await import('@/screens/marketing/ReferralProgram')
    renderWithProviders(<ReferralProgram />, { role: 'advisor' })
    expect(await screen.findByText('Could not read referrals')).toBeInTheDocument()
  })
})
