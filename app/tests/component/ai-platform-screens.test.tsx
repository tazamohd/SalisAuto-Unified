import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { AIAssistant } from '@/screens/ai/AIAssistant'
import { AIAnalytics } from '@/screens/ai/AIAnalytics'
import { KnowledgeBase } from '@/screens/ai/KnowledgeBase'
import { ModelSettings } from '@/screens/ai/ModelSettings'
import { PromptLibrary } from '@/screens/ai/PromptLibrary'
import { AutomationRules } from '@/screens/admin/AutomationRules'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'

/** The AI platform screens — Model Settings, Prompt Library, Knowledge Base,
 *  AI Assistant, AI Analytics and Automation Rules.
 *
 *  These are the screens where the product makes claims about a model it does
 *  not own, so every assertion here is about what the screen *refuses* to
 *  claim rather than about the pixels:
 *
 *  - a build with no API says so and renders nothing else;
 *  - Model Settings reports the provider as unconfigured rather than letting
 *    the toggles imply a working model;
 *  - turning AI on needs BOTH the PDPL opt-in and the sub-processor
 *    acknowledgement, so a save without them is not sent;
 *  - a role without `aiadmin:e` sees the read-only facts and none of the
 *    controls;
 *  - AI Analytics shows the server's totals, never a sum of the rows it holds.
 */

const live = vi.hoisted(() => ({
  api: null as Record<string, unknown> | null,
  reports: null as { usageSummary: () => Promise<unknown> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiApi() {
      return live.api as never
    },
    get aiReports() {
      return live.reports as never
    },
  }
})

const SETTINGS = {
  enabled: false,
  pdplOptIn: false,
  consentAt: null,
  consentBy: null,
  subProcessor: 'Anthropic, PBC',
  subProcessorRegion: 'United States',
  model: 'claude-opus-5',
  monthlyTokenBudget: 100_000,
  tokensUsedThisMonth: 12_500,
  automationEnabled: false,
  providerConfigured: true,
}

beforeEach(() => {
  live.api = null
  live.reports = null
})

describe('AI screens on a build with no live API', () => {
  it('Model Settings names the gap and shows no settings', async () => {
    renderWithProviders(<ModelSettings />, { role: 'owner' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
    /* No model name, no budget and no toggle: nothing is claimed that the
     * server did not say. */
    expect(screen.queryByText('claude-opus-5')).not.toBeInTheDocument()
    expect(screen.queryByText('Monthly token budget')).not.toBeInTheDocument()
  })

  it('Prompt Library names the gap and lists no templates', async () => {
    renderWithProviders(<PromptLibrary />, { role: 'owner' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('assistant.system')).not.toBeInTheDocument()
  })

  it('AI Assistant names the gap and offers no conversation', async () => {
    renderWithProviders(<AIAssistant />, { role: 'owner' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
  })

  it('Automation Rules names the gap and lists no rule', async () => {
    renderWithProviders(<AutomationRules />, { role: 'owner' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
  })
})

describe('Model Settings on a live build', () => {
  it('reports an unconfigured provider instead of implying a working model', async () => {
    live.api = {
      settings: async () => ({ ...SETTINGS, providerConfigured: false }),
      outputs: async () => ({ data: [] }),
    }
    renderWithProviders(<ModelSettings />, { role: 'owner' })

    expect(
      await screen.findByText('No AI provider is configured on this deployment'),
    ).toBeInTheDocument()
    /* The recommendation surface still works, so the screen says that too
     * rather than implying the whole platform is dead. */
    expect(
      screen.getByText(
        'Every AI answer will be refused until an administrator of the deployment sets the provider key. The recommenders and automation still work.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the deployment model, the sub-processor and the token use', async () => {
    live.api = {
      settings: async () => SETTINGS,
      outputs: async () => ({ data: [] }),
    }
    renderWithProviders(<ModelSettings />, { role: 'owner' })

    expect(await screen.findByText('claude-opus-5')).toBeInTheDocument()
    expect(screen.getByText('Anthropic, PBC')).toBeInTheDocument()
    expect(screen.getByText(/12,500 \/ 100,000/)).toBeInTheDocument()
    /* The model is deployment configuration, so it is shown read-only. */
    expect(screen.getByText('Set by the deployment, not per organization.')).toBeInTheDocument()
  })

  it('refuses to turn AI on until BOTH the PDPL opt-in and the acknowledgement are ticked', async () => {
    const saved: unknown[] = []
    live.api = {
      settings: async () => SETTINGS,
      outputs: async () => ({ data: [] }),
      updateSettings: async (input: unknown) => {
        saved.push(input)
        return { ...SETTINGS, ...(input as object) }
      },
    }
    renderWithProviders(<ModelSettings />, { role: 'owner' })

    const toggle = await screen.findByLabelText('AI features for this organization')
    /* The toggle is disabled while consent is incomplete. */
    expect(toggle).toBeDisabled()

    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    /* Only the PDPL opt-in is ticked. */
    fireEvent.click(boxes[0]!)
    expect(toggle).toBeDisabled()

    /* Now the acknowledgement as well. */
    fireEvent.click(boxes[1]!)
    await waitFor(() => expect(toggle).toBeEnabled())

    fireEvent.click(toggle)
    await waitFor(() => expect(saved).toHaveLength(1))
    /* The save carries both consents — the screen does not send a bare
     * `enabled: true`. */
    expect(saved[0]).toMatchObject({
      enabled: true,
      pdplOptIn: true,
      subProcessorAcknowledged: true,
    })
  })

  it('hides every write control from a role without aiadmin:e, and keeps the read-only facts', async () => {
    live.api = {
      settings: async () => SETTINGS,
      outputs: async () => ({ data: [] }),
      updateSettings: async () => SETTINGS,
    }
    renderWithProviders(<ModelSettings />, { role: 'advisor' })

    expect(await screen.findByText('claude-opus-5')).toBeInTheDocument()
    expect(screen.queryByLabelText('AI features for this organization')).not.toBeInTheDocument()
    expect(screen.queryByText('Monthly token budget')).not.toBeInTheDocument()
  })
})

describe('Prompt Library on a live build', () => {
  it('lists the templates the server returned', async () => {
    live.api = {
      templates: async () => ({
        data: [
          {
            id: 'T-1',
            templateKey: 'assistant.system',
            locale: 'en',
            version: 2,
            title: 'Workshop assistant',
            body: 'You are the workshop assistant.',
            builtin: true,
            active: true,
            createdAt: '2026-09-01T00:00:00.000Z',
          },
        ],
      }),
    }
    renderWithProviders(<PromptLibrary />, { role: 'owner' })

    expect(await screen.findByText('Workshop assistant')).toBeInTheDocument()
    expect(screen.getByText('You are the workshop assistant.')).toBeInTheDocument()
  })

  it('says so when the server returns no template', async () => {
    live.api = { templates: async () => ({ data: [] }) }
    renderWithProviders(<PromptLibrary />, { role: 'owner' })

    expect(await screen.findByText('No templates yet')).toBeInTheDocument()
  })
})

describe('AI Analytics on a live build', () => {
  it('shows the server totals rather than a sum of the rows it holds', async () => {
    live.reports = {
      usageSummary: async () => ({
        conversations: { total: 640, messages: 8120, dated: 600, undated: 40, firstDate: '2026-04-02', lastDate: '2026-09-18' },
        byMonth: [{ month: '2026-09', conversations: 480, messages: 6200 }],
        agents: { total: 7, tasks: 913, byStatus: [] },
        responseTimeTracked: false,
        satisfactionTracked: false,
        tokensAggregated: false,
      }),
    }
    renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(await screen.findByText('8120')).toBeInTheDocument()
    expect(screen.getByText('640')).toBeInTheDocument()
  })

  it('names response time, satisfaction and tokens as unmeasured rather than zero', async () => {
    live.reports = {
      usageSummary: async () => ({
        conversations: { total: 0, messages: 0, dated: 0, undated: 0, firstDate: null, lastDate: null },
        byMonth: [],
        agents: { total: 0, tasks: 0, byStatus: [] },
        responseTimeTracked: false,
        satisfactionTracked: false,
        tokensAggregated: false,
      }),
    }
    const { container } = renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(
      await screen.findByText(/Response time and satisfaction are not measured anywhere yet/),
    ).toBeInTheDocument()
    /* A zero here would read as a measurement of zero. */
    expect(container.textContent).not.toContain('0 ms')
  })
})

describe('Knowledge Base', () => {
  const procedure = (title: string, cat: string) => ({ title, ar: '', cat, make: '', views: 12, tsb: false })

  it('lists the recorded procedures and counts its categories from them', async () => {
    arrange('kbProcedures', [procedure('Bleed the brakes', 'Brakes'), procedure('Swap the pads', 'Brakes')])
    renderWithProviders(<KnowledgeBase />, { role: 'owner' })

    expect(await screen.findByText('Bleed the brakes')).toBeInTheDocument()
    expect(screen.getByText('Swap the pads')).toBeInTheDocument()
    expect(screen.getByText('2 procedures')).toBeInTheDocument()
    /* A category with no procedure behind it is not drawn. */
    expect(screen.queryByRole('heading', { name: 'Engine' })).not.toBeInTheDocument()
  })

  it('narrows the list to the search, and says so when nothing matches', async () => {
    arrange('kbProcedures', [procedure('Bleed the brakes', 'Brakes'), procedure('Change the oil', 'Engine')])
    renderWithProviders(<KnowledgeBase />, { role: 'owner' })
    await screen.findByText('Bleed the brakes')

    const search = screen.getByPlaceholderText('Search articles...')
    fireEvent.change(search, { target: { value: 'oil' } })
    await waitFor(() => expect(screen.queryByText('Bleed the brakes')).not.toBeInTheDocument())
    expect(screen.getByText('Change the oil')).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'no such procedure' } })
    expect(await screen.findByText('Nothing matches')).toBeInTheDocument()
  })
})

describe('Automation Rules on a live build', () => {
  it('lists the rules the server returned', async () => {
    live.api = {
      automationRules: async () => ({
        data: [
          {
            id: 'AR-1',
            name: 'Chase overdue invoices',
            event: 'invoice.overdue',
            conditions: [],
            action: 'notify',
            actionParams: {},
            enabled: true,
            createdAt: '2026-09-01T00:00:00.000Z',
            updatedAt: '2026-09-01T00:00:00.000Z',
          },
        ],
      }),
      automationRuns: async () => ({ data: [] }),
      settings: async () => SETTINGS,
    }
    renderWithProviders(<AutomationRules />, { role: 'owner' })

    expect(await screen.findByText('Chase overdue invoices')).toBeInTheDocument()
  })
})
