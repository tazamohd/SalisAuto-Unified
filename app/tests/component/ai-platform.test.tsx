import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The AI platform screens (BLK-013 wave 2, pack AI).
 *
 *  There is no AI provider integrated anywhere, so what is pinned is honesty:
 *    - with no API, every screen that needs the server says so instead of
 *      inventing a figure, a reply or a setting;
 *    - live, the provider state is on screen before anyone types, and a send
 *      the server refuses (503) shows the "not configured" state where the
 *      reply would have been — never a reply;
 *    - a mock reply is labelled as a mock;
 *    - the API key is write-only: nothing on screen ever shows it;
 *    - the fraud review is labelled rule-based, not ML, and an unset threshold
 *      names its decision;
 *    - the prompt library and the automation rules are real writes through the
 *      repository, moved only by their transition tables. */

const live = vi.hoisted(() => ({ api: null as Record<string, (...args: never[]) => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiPlatform() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const UNCONFIGURED = {
  provider: {
    id: 'ai',
    configured: false,
    transport: 'unconfigured',
    requires: ['AI_TRANSPORT', 'an AI provider adapter'],
    state: 'unconfigured',
    dependency: 'a language/vision model provider',
  },
  secretStorage: { configured: false, requires: ['AI_SECRETS_KEY'] },
}

async function refusal(message: string) {
  const { RepositoryError } = await import('@/data/repository')
  return new RepositoryError('external_dependency_unavailable', message, { status: 503 })
}

describe('AIAssistant', () => {
  it('with no API, says the provider state needs the API', async () => {
    const { AIAssistant } = await import('@/screens/ai/AIAssistant')
    renderWithProviders(<AIAssistant />, { role: 'manager' })
    expect(await screen.findByText('This needs the API')).toBeInTheDocument()
    /* The six invented suggestions are gone. */
    expect(screen.queryByText('Revenue Analysis')).toBeNull()
  })

  it('live and unconfigured: shows the state first, and a refused send shows no reply', async () => {
    const user = userEvent.setup()
    const send = vi.fn(async () => {
      throw await refusal('No AI provider is configured in this deployment, so the assistant is unavailable.')
    })
    live.api = { status: async () => UNCONFIGURED, send }
    const { AIAssistant } = await import('@/screens/ai/AIAssistant')
    renderWithProviders(<AIAssistant />, { role: 'manager' })

    expect(await screen.findByText('No AI provider is configured')).toBeInTheDocument()
    expect(screen.getByText('AI_TRANSPORT')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Message'), 'Which parts need reordering?')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    const notice = await screen.findByTestId('ai-not-configured')
    expect(notice).toHaveTextContent('Not sent: no AI provider is configured')
    expect(send).toHaveBeenCalledWith({ channel: 'assistant', content: 'Which parts need reordering?' })
    expect(screen.queryByText('Assistant')).toBeNull()
  })

  it('labels a mock reply as a mock', async () => {
    const user = userEvent.setup()
    const transcript = {
      conversation: { _id: 'C1', title: 'Summarise today', user: '', msgs: 2, date: '', tokens: '', channel: 'assistant' },
      messages: [
        { _id: 'M1', role: 'user', content: 'Summarise today', mock: false, provider: null, model: null, promptId: null, createdAt: '' },
        { _id: 'M2', role: 'assistant', content: '[MOCK — no AI provider] assistant: received 15 characters', mock: true, provider: 'mock', model: null, promptId: null, createdAt: '' },
      ],
      transcriptRecorded: true,
    }
    live.api = {
      status: async () => ({ ...UNCONFIGURED, provider: { ...UNCONFIGURED.provider, transport: 'mock' } }),
      send: async () => ({ conversation: transcript.conversation, messages: transcript.messages, mock: true }),
      transcript: async () => transcript,
    }
    const { AIAssistant } = await import('@/screens/ai/AIAssistant')
    renderWithProviders(<AIAssistant />, { role: 'owner' })
    expect(await screen.findByText('Mock AI transport (testing only)')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Message'), 'Summarise today')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/received 15 characters/)).toBeInTheDocument()
    expect(screen.getByText('Mock — no model produced this')).toBeInTheDocument()
  })

  it('an advisor may read but gets no composer', async () => {
    live.api = { status: async () => UNCONFIGURED }
    const { AIAssistant } = await import('@/screens/ai/AIAssistant')
    renderWithProviders(<AIAssistant />, { role: 'advisor' })
    expect(await screen.findByText('Your role can read these conversations but not start one.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })
})

describe('ModelSettings', () => {
  it('never renders the API key, and names the missing secret storage when saving one is refused', async () => {
    const user = userEvent.setup()
    const saved = {
      configured: true,
      providerName: 'Provider A',
      modelName: 'model-large',
      endpointUrl: null,
      temperatureHundredths: 70,
      maxOutputTokens: 1024,
      systemPrompt: null,
      apiKeySet: false,
      apiKeyUpdatedAt: null,
      updatedAt: null,
      _version: 1,
    }
    const saveModelSettings = vi.fn(async (body: { apiKey?: string }) => {
      if (body.apiKey) throw await refusal('Secret storage is not configured: set AI_SECRETS_KEY. Nothing was stored.')
      return saved
    })
    live.api = { status: async () => UNCONFIGURED, modelSettings: async () => saved, saveModelSettings }
    const { ModelSettings } = await import('@/screens/ai/ModelSettings')
    const { container } = renderWithProviders(<ModelSettings />, { role: 'owner' })

    expect(await screen.findByDisplayValue('model-large')).toBeInTheDocument()
    expect(screen.getByDisplayValue('0.70')).toBeInTheDocument()
    expect(screen.getByText('No key stored')).toBeInTheDocument()

    await user.type(screen.getByLabelText('API key'), 'sk-secret-123456')
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    expect(await screen.findByText('Not saved: secret storage is not configured')).toBeInTheDocument()
    expect(saveModelSettings).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'sk-secret-123456', temperatureHundredths: 70 }))
    expect(container.textContent).not.toContain('sk-secret-123456')
    /* No invented usage or cost figure. */
    expect(container.textContent).not.toContain('2.4M')
    expect(container.textContent).not.toContain('1,840')
  })

  it('with no API, invents no configuration', async () => {
    const { ModelSettings } = await import('@/screens/ai/ModelSettings')
    renderWithProviders(<ModelSettings />, { role: 'owner' })
    expect(await screen.findByText('This needs the API')).toBeInTheDocument()
    expect(screen.queryByDisplayValue(/./)).toBeNull()
  })
})

describe('MLFraudDetection', () => {
  it('is labelled rule-based, lists what it flags, and names an unset threshold', async () => {
    live.api = {
      fraudReview: async () => ({
        method: 'rule_based',
        machineLearning: false,
        checks: [
          {
            id: 'duplicate_payment_reference',
            rule: 'x',
            configured: true,
            flags: [{ reference: 'DUP-REF-9', payments: 2, amountHalalas: 90000, invoiceCodes: ['INV-AI-0001'] }],
          },
          { id: 'payments_exceed_invoice', rule: 'x', configured: true, flags: [] },
          { id: 'payment_on_cancelled_invoice', rule: 'x', configured: true, flags: [] },
          { id: 'discount_above_threshold', rule: 'x', configured: false, decision: 'D-180', thresholdBps: null, flags: [] },
          { id: 'cash_payment_above_threshold', rule: 'x', configured: false, decision: 'D-181', thresholdHalalas: null, flags: [] },
        ],
        notCheckable: [{ id: 'refund_above_invoice', reason: 'x' }],
      }),
    }
    const { MLFraudDetection } = await import('@/screens/ai/MLFraudDetection')
    const { container } = renderWithProviders(<MLFraudDetection />, { role: 'accountant' })

    expect(await screen.findByText('Rule-based, not machine learning')).toBeInTheDocument()
    const dup = await screen.findByTestId('fraud-check-duplicate_payment_reference')
    expect(within(dup).getByText('DUP-REF-9')).toBeInTheDocument()
    expect(within(dup).getByText('SAR 900')).toBeInTheDocument()
    expect(within(screen.getByTestId('fraud-check-discount_above_threshold')).getByText('D-180')).toBeInTheDocument()
    expect(screen.getByText('Refunds above the invoice')).toBeInTheDocument()
    /* No score, no percentage "risk". */
    expect(container.textContent).not.toMatch(/risk score|confidence/i)
    /* An accountant cannot set the thresholds (aiadmin). */
    expect(screen.queryByText('Review threshold (halalas)')).toBeNull()
  })
})

describe('PromptLibrary', () => {
  it('writes a draft and publishes it through the transition table', async () => {
    const user = userEvent.setup()
    const { PromptLibrary } = await import('@/screens/ai/PromptLibrary')
    renderWithProviders(<PromptLibrary />, { role: 'manager' })

    await user.click(await screen.findByRole('button', { name: /New Prompt/ }))
    await user.type(screen.getByLabelText('Title'), 'Low stock check')
    await user.type(screen.getByLabelText('Prompt text'), 'List parts at or below reorder level.')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    expect(await screen.findByText('Low stock check')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Publish: Low stock check/ })).toBeInTheDocument()
  })

  it('offers no write controls to an advisor', async () => {
    const { PromptLibrary } = await import('@/screens/ai/PromptLibrary')
    renderWithProviders(<PromptLibrary />, { role: 'advisor' })
    /* The fixture repository keeps the draft the previous case wrote. */
    expect(await screen.findByText('Low stock check')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Prompt/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Publish/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull()
  })
})

describe('AutomationRules and WorkflowBuilder', () => {
  it('writes a rule as a draft and offers exactly the draft’s moves', async () => {
    const user = userEvent.setup()
    const { AutomationRules } = await import('@/screens/admin/AutomationRules')
    renderWithProviders(<AutomationRules />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Rule/ }))
    await user.type(screen.getByLabelText('Rule name'), 'Urgent job follow-up')
    await user.type(screen.getByLabelText('Title 1'), 'Urgent job {{code}}')
    await user.type(screen.getByLabelText('Message 1'), 'Check {{vehicleLabel}}')
    await user.click(screen.getByRole('button', { name: 'Save Rule' }))

    const row = (await screen.findByText('Urgent job follow-up')).closest('tr')!
    expect(within(row).getByRole('button', { name: /Enable: Urgent job follow-up/ })).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: /Archive: Urgent job follow-up/ })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /Pause/ })).toBeNull()
    expect(screen.getByText('No runs yet')).toBeInTheDocument()
  })

  it('draws a workflow as trigger → conditions → ordered steps', async () => {
    const user = userEvent.setup()
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderWithProviders(<WorkflowBuilder />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Workflow/ }))
    const canvas = screen.getByTestId('workflow-canvas')
    expect(canvas).toHaveTextContent('A job card is opened')
    expect(canvas).toHaveTextContent('Always')
    await user.click(screen.getByRole('button', { name: /Create a CRM task/ }))
    await waitFor(() => expect(canvas).toHaveTextContent('Step 2 · Create a CRM task'))
  })
})

describe('the recorded-context screens', () => {
  it('AI Automation shows the engine’s counts, and says it runs rules, not a model', async () => {
    live.api = {
      automationSummary: async () => ({
        rules: { total: 3, draft: 1, enabled: 2, disabled: 0, archived: 0, enabledByTrigger: [{ trigger: 'job.created', rules: 2 }] },
        runs: { total: 5, succeeded: 4, failed: 1, lastRunAt: '2026-09-26T10:00:00.000Z' },
        recent: [
          { _id: 'R1', ruleCode: 'AUT-1', ruleName: 'Urgent follow-up', trigger: 'job.created', eventRef: 'A3F8B2C1', status: 'failed', actions: [], error: 'boom', ranAt: '2026-09-26T10:00:00.000Z' },
        ],
      }),
    }
    const { AIAutomation } = await import('@/screens/ai/AIAutomation')
    renderWithProviders(<AIAutomation />, { role: 'manager' })
    expect(await screen.findByText(/The engine runs written rules, not a model/)).toBeInTheDocument()
    expect(within(screen.getByTestId('automation-recent-runs')).getByText('boom')).toBeInTheDocument()
    /* A manager may see the overview but not manage rules (aiadmin). */
    expect(screen.queryByText('Manage rules')).toBeNull()
  })

  it('AI Service Advisor keeps the record apart from the refused AI recommendation', async () => {
    const user = userEvent.setup()
    live.api = {
      status: async () => UNCONFIGURED,
      serviceAdvisor: async () => ({
        vehicle: { _id: 'V1', plate: 'ABC 1234', makeModel: 'Toyota Camry', ownerName: 'Ahmed', mileageKm: 1000, lastServiceAt: null },
        jobs: [],
        declined: [],
        serviceDue: { intervalConfigured: false, intervalDays: null, decision: 'D-050', lastServiceRecorded: false, dueDate: null, overdue: false },
      }),
      recommend: async () => {
        throw await refusal('No AI provider is configured in this deployment, so the assistant is unavailable.')
      },
    }
    const { AIServiceAdvisor } = await import('@/screens/ai/AIServiceAdvisor')
    renderWithProviders(<AIServiceAdvisor />, { role: 'owner' })

    await user.click(await screen.findByText('RUH 4821'))
    const recorded = await screen.findByTestId('service-advisor-recorded')
    expect(within(recorded).getByText('D-050')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Ask for a recommendation/ }))
    expect(await screen.findByTestId('ai-not-configured')).toBeInTheDocument()
  })

  it('Smart Damage Assessment shows recorded findings and never an estimated severity', async () => {
    const user = userEvent.setup()
    live.api = {
      status: async () => UNCONFIGURED,
      damage: async () => ({
        job: { _id: 'J1', code: 'A3F8B2C1', vehicleLabel: 'Toyota Camry 2022', customerName: 'Ahmed Al-Rashid', stage: 'inspection' },
        findings: [{ _id: 'F1', category: 'Brakes', item: 'Front pads', severity: 'urgent', customerNote: 'Worn to 2mm', createdAt: '2026-09-26T10:00:00.000Z', photos: 2, videos: 0 }],
        mediaTotal: 2,
      }),
      assessDamage: async () => {
        throw await refusal('No AI provider is configured in this deployment, so automatic damage assessment (it needs a vision model) is unavailable.')
      },
    }
    const { SmartDamageAssessment } = await import('@/screens/ai/SmartDamageAssessment')
    renderWithProviders(<SmartDamageAssessment />, { role: 'owner' })

    await user.click(await screen.findByText('A3F8B2C1'))
    const recorded = await screen.findByTestId('damage-recorded')
    expect(within(recorded).getByText('Front pads')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Assess the recorded evidence/ }))
    expect(await screen.findByTestId('ai-not-configured')).toBeInTheDocument()
  })
})
