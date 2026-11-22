import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { Subscription } from '@/screens/admin/Subscription'

/** Subscription (BLK-013). Previously an honest GAP state naming
 *  `subscription_requests` as its missing source — a real table with zero
 *  routes. `GET /subscription` / `POST /subscription/requests`
 *  (`server/src/routes/subscription.ts`) now serve it: the org's real plan
 *  (`organizations.plan`) and its own filed change requests. There is still
 *  no plan catalogue anywhere in the schema, so no billing figure or usage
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

  it("live: names the plan from the catalogue in the reader's language, not by its code", async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue({ plan: 'enterprise', planName: 'Enterprise', planNameAr: 'المؤسسات', requests: [] }),
      requestChange: vi.fn(),
    }
    const { Subscription } = await import('@/screens/admin/Subscription')
    const first = renderWithProviders(<Subscription />, { role: 'owner' })
    expect(await screen.findByText('Enterprise')).toBeInTheDocument()
    expect(screen.queryByText('enterprise')).not.toBeInTheDocument()
    first.unmount()

    renderWithProviders(<Subscription />, { role: 'owner', language: 'ar' })
    expect(await screen.findByText('المؤسسات')).toBeInTheDocument()
    expect(screen.queryByText('Enterprise')).not.toBeInTheDocument()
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
