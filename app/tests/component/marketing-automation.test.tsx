import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Marketing Automation (BLK-013 wave 2, pack AG). Was an honest `GapCard`;
 *  now rules and their append-only run log from
 *  `server/src/routes/marketing-automation.ts`. The messaging transport's state
 *  is stated before anyone presses Run, and nothing ever reads "delivered". */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get automationApi() {
      return live.api
    },
  }
})

const UNCONFIGURED = { transport: 'unconfigured', configured: false, mock: false, requires: ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN'] }

const RULE = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FM1',
  name: 'Win back lapsed customers',
  trigger: 'inactive_days',
  triggerDays: 180,
  channel: 'sms',
  template: 'Hi {name}',
  enabled: true,
  version: 1,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-01T10:00:00.000Z',
  runs: 1,
  lastRunStatus: 'refused_unconfigured',
  lastRunAt: '2026-09-02T10:00:00.000Z',
}

const RUN = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FN1',
  ruleId: RULE.id,
  status: 'refused_unconfigured',
  matched: 38,
  dispatched: 0,
  mock: false,
  detail: 'The messaging provider is not configured.',
  createdAt: '2026-09-02T10:00:00.000Z',
  createdBy: null,
}

beforeEach(() => {
  live.api = null
})

describe('MarketingAutomation', () => {
  it('fixture: names the missing API instead of inventing runs', async () => {
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    expect(await screen.findByText('Marketing automation needs the live API')).toBeInTheDocument()
  })

  it('live: states that messaging is unconfigured, naming the settings, and shows the logged refusal', async () => {
    live.api = {
      rules: vi.fn().mockResolvedValue({ messaging: UNCONFIGURED, scheduler: false, rules: [RULE] }),
      runs: vi.fn().mockResolvedValue({ rows: [RUN] }),
    }
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    const { container } = renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    expect((await screen.findAllByText('Win back lapsed customers')).length).toBeGreaterThan(0)
    expect(screen.getByText('SMS and WhatsApp are not configured')).toBeInTheDocument()
    expect(screen.getByText('MESSAGING_PROVIDER_URL, MESSAGING_PROVIDER_TOKEN')).toBeInTheDocument()
    expect(await screen.findByText('38')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/delivered/i)
    expect(container.textContent).toMatch(/No scheduler runs in this deployment/)
  })

  it('live: the mock transport is named as mock', async () => {
    live.api = {
      rules: vi.fn().mockResolvedValue({ messaging: { ...UNCONFIGURED, transport: 'mock', mock: true }, scheduler: false, rules: [] }),
      runs: vi.fn().mockResolvedValue({ rows: [] }),
    }
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    expect(await screen.findByText('Mock messaging transport')).toBeInTheDocument()
    expect(screen.getByText('No automation rules yet')).toBeInTheDocument()
    expect(screen.getByText('No rule has been run yet.')).toBeInTheDocument()
  })

  it('live: Run Now calls the run endpoint for that rule', async () => {
    live.api = {
      rules: vi.fn().mockResolvedValue({ messaging: UNCONFIGURED, scheduler: false, rules: [RULE] }),
      runs: vi.fn().mockResolvedValue({ rows: [] }),
      run: vi.fn().mockResolvedValue(RUN),
    }
    const user = userEvent.setup()
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    await user.click((await screen.findAllByRole('button', { name: /Run Now/ }))[0]!)
    await waitFor(() => expect(live.api!.run).toHaveBeenCalledWith(RULE.id))
  })

  it('live: a failed read is an error state', async () => {
    live.api = { rules: vi.fn().mockRejectedValue(new Error('boom')), runs: vi.fn().mockResolvedValue({ rows: [] }) }
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    expect(await screen.findByText('Could not read automation rules')).toBeInTheDocument()
  })
})
