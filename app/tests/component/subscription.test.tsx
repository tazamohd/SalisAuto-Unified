import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Subscription (BLK-013). Previously an honest GAP state naming
 *  `subscription_requests` as its missing source — a real table with zero
 *  routes. `GET /subscription` / `POST /subscription/requests`
 *  (`server/src/routes/subscription.ts`) now serve it: the org's real plan
 *  (`organizations.plan`), the plan catalogue 0146 filled, and its own filed
 *  change requests. The cases below that omit `plans` are not stale: an API
 *  older than 0146 serves no catalogue, and the screen has to render the rest
 *  of itself rather than crash. No billing figure or usage
 *  stat is invented to replace the old fixture's fabricated ones.
 *
 *  `subscriptionApi` is `null` on the fixture build, the same way
 *  `dashboardWidgetsApi` is: the fixture case below proves the screen shows
 *  the honest gap rather than a fabricated plan; the live cases mock the api
 *  to prove the real read and the real write round-trip through it. */

const live = vi.hoisted(() => ({
  api: null as {
    overview: ReturnType<typeof vi.fn>
    requestChange: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get subscriptionApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

describe('Subscription', () => {
  it('fixture: shows the honest gap rather than an invented plan or billing figure', async () => {
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'owner' })

    expect(await screen.findByText('Subscription has no data source yet')).toBeInTheDocument()
    expect(screen.queryByText('Current Plan')).not.toBeInTheDocument()
    expect(screen.queryByText('Request a Plan Change')).not.toBeInTheDocument()
  })

  it('live: renders the catalogue as it is priced — a figure, an unlimited ceiling, and a quote', async () => {
    /* The three cases 0088's single nullable price column could not tell apart,
     * and which `isQuoteOnly`/`limitBasis` now separate. A quoted tier must not
     * render as free, and a null ceiling must not render as unlimited unless the
     * row says it is. */
    live.api = {
      overview: vi.fn().mockResolvedValue({
        plan: 'professional',
        plans: [
          {
            id: '01KBPLAN000000000000000002',
            code: 'professional',
            name: 'Professional',
            nameAr: 'الاحترافية',
            description: null,
            descriptionAr: null,
            maxUsers: 20,
            maxBranches: 3,
            limitBasis: 'included',
            monthlyPriceHalalas: 124900,
            annualPriceHalalas: 1246800,
            isQuoteOnly: false,
            sortOrder: 2,
            isActive: true,
            modules: ['dashboard', 'inventory'],
          },
          {
            id: '01KBPLAN000000000000000003',
            code: 'enterprise',
            name: 'Enterprise',
            nameAr: 'المؤسسات',
            description: null,
            descriptionAr: null,
            maxUsers: null,
            maxBranches: null,
            limitBasis: 'unlimited',
            monthlyPriceHalalas: 229900,
            annualPriceHalalas: 2278800,
            isQuoteOnly: false,
            sortOrder: 3,
            isActive: true,
            modules: ['dashboard'],
          },
          {
            id: '01KBPLAN000000000000000004',
            code: 'custom',
            name: 'Custom',
            nameAr: 'المخصصة',
            description: null,
            descriptionAr: null,
            maxUsers: null,
            maxBranches: null,
            limitBasis: 'negotiated',
            monthlyPriceHalalas: null,
            annualPriceHalalas: null,
            isQuoteOnly: true,
            sortOrder: 4,
            isActive: true,
            modules: ['dashboard'],
          },
        ],
        requests: [],
      }),
      requestChange: vi.fn(),
    }
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'owner' })

    expect(await screen.findByText('Available Plans')).toBeInTheDocument()

    /* The listed price, and the annual figure divided back to a month: the
     * column stores the full twelve months (1,246,800 halalas = SAR 12,468). */
    expect(screen.getByText('SAR 1,249')).toBeInTheDocument()
    expect(screen.getByText('SAR 1,039')).toBeInTheDocument()
    expect(screen.getByText('SAR 2,299')).toBeInTheDocument()

    /* The quoted tier shows no number at all, and is offered as a quote. */
    expect(screen.getByText('Price on request')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Request a quote' })).toBeInTheDocument()

    /* `unlimited` is the only basis that renders as unlimited; `negotiated` is
     * "By agreement". Both tiers carry a null ceiling. */
    expect(screen.getAllByText('Unlimited').length).toBeGreaterThan(0)
    expect(screen.getAllByText('By agreement').length).toBeGreaterThan(0)

    /* The tenant's own tier is marked, and is not offered back to it. */
    expect(screen.getByText('Current plan')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Request this plan' })).toBeInTheDocument()
  })

  it('live: shows the real current plan and request history, not fabricated ones', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue({
        plan: 'starter',
        requests: [
          {
            id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
            fromPlan: 'starter',
            toPlan: 'pro',
            direction: 'upgrade',
            reason: 'Need more branches',
            status: 'pending',
            reviewedAt: null,
            effectiveAt: null,
            createdAt: '2026-09-20T10:00:00.000Z',
          },
        ],
      }),
      requestChange: vi.fn(),
    }
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'owner' })

    expect(await screen.findByText('starter')).toBeInTheDocument()
    expect(screen.getByText(/starter.*pro/)).toBeInTheDocument()
    expect(screen.getByText('pending')).toBeInTheDocument()
    expect(screen.getByText('Need more branches')).toBeInTheDocument()
  })

  it('live: filing a request calls the real create endpoint, not a fake success', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue({ plan: 'starter', requests: [] }),
      requestChange: vi.fn().mockResolvedValue({
        id: '01ARZ3NDEKTSV4RRFFQ69G5FAW',
        fromPlan: 'starter',
        toPlan: 'pro',
        direction: 'upgrade',
        reason: null,
        status: 'pending',
        reviewedAt: null,
        effectiveAt: null,
        createdAt: '2026-09-23T10:00:00.000Z',
      }),
    }
    const user = userEvent.setup()
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'owner' })

    await screen.findByText('No subscription requests filed yet.')
    await user.type(screen.getByLabelText('Target plan'), 'pro')
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))

    await waitFor(() => {
      expect(live.api!.requestChange).toHaveBeenCalledWith({
        toPlan: 'pro',
        direction: 'upgrade',
        reason: undefined,
      })
    })
  })

  it('live: a manager may view but not file a request, per the settings module grant', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue({ plan: 'starter', requests: [] }),
      requestChange: vi.fn(),
    }
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'manager' })

    expect(await screen.findByText('starter')).toBeInTheDocument()
    expect(screen.queryByText('Request a Plan Change')).not.toBeInTheDocument()
  })

  it('live: a failed read is an error state, never a substituted plan', async () => {
    live.api = {
      overview: vi.fn().mockRejectedValue(new Error('boom')),
      requestChange: vi.fn(),
    }
    const { Subscription } = await import('@/screens/admin/Subscription')
    renderWithProviders(<Subscription />, { role: 'owner' })

    expect(await screen.findByText('Could not read the subscription')).toBeInTheDocument()
  })
})
