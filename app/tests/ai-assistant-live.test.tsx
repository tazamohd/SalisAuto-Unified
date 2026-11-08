/** The assistant surface on a live build (batch 8, AI1).
 *
 *  `aiApi` is mocked to return one conversation holding an AI reply and a
 *  drafted change, so what the user can rely on is pinned without a server:
 *  every reply carries the AI-generated label with its model and template, a
 *  draft is shown as a draft with Confirm and Reject, and only pressing
 *  Confirm calls the endpoint that writes. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from './helpers/render'

const api = vi.hoisted(() => ({
  threads: vi.fn(),
  thread: vi.fn(),
  settings: vi.fn(),
  createThread: vi.fn(),
  send: vi.fn(),
  confirm: vi.fn(),
  reject: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, aiApi: api }
})

const { AIAssistant } = await import('@/screens/ai/AIAssistant')

const THREAD = {
  id: '01THREAD000000000000000001',
  title: 'Brake job',
  locale: 'en',
  createdAt: '2026-09-26T08:00:00.000Z',
  updatedAt: '2026-09-26T08:00:00.000Z',
}

const ACTION = {
  id: '01ACTION000000000000000001',
  threadId: THREAD.id,
  tool: 'draft_estimate',
  method: 'POST',
  path: '/api/v1/estimates',
  body: {},
  summary: 'Draft estimate for Ahmed Al-Rashid (Toyota Camry 2022): 2 line(s), 750.00 SAR before VAT.',
  status: 'pending',
  resultStatus: null,
  resultRef: null,
  decidedAt: null,
  createdAt: '2026-09-26T08:00:01.000Z',
}

function settings(over: Record<string, unknown> = {}) {
  return {
    enabled: true,
    pdplOptIn: true,
    consentAt: '2026-09-26T07:00:00.000Z',
    consentBy: '01USER',
    subProcessor: 'Anthropic, PBC',
    subProcessorRegion: 'United States',
    model: 'claude-opus-5',
    monthlyTokenBudget: 200000,
    tokensUsedThisMonth: 150,
    automationEnabled: false,
    providerConfigured: true,
    ...over,
  }
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  api.threads.mockResolvedValue({ data: [THREAD] })
  api.settings.mockResolvedValue(settings())
  api.thread.mockResolvedValue({
    ...THREAD,
    messages: [
      { id: 'm1', role: 'user', content: 'Draft a brake estimate', outputId: null, aiGenerated: false, templateId: null, model: null, createdAt: THREAD.createdAt },
      {
        id: 'm2',
        role: 'assistant',
        content: 'I drafted it — please confirm.',
        outputId: 'o1',
        aiGenerated: true,
        templateId: 'builtin/assistant.system/en/v1',
        model: 'claude-opus-5',
        createdAt: THREAD.createdAt,
      },
    ],
    actions: [ACTION],
  })
  api.confirm.mockResolvedValue({ action: { ...ACTION, status: 'confirmed', resultStatus: 201 }, result: {} })
  api.reject.mockResolvedValue({ ...ACTION, status: 'rejected' })
})

describe('AIAssistant (live)', () => {
  it('labels the reply as AI-generated with its model and template', async () => {
    renderScreen(AIAssistant, { role: 'owner' })
    expect(await screen.findByText('I drafted it — please confirm.')).toBeInTheDocument()
    expect(screen.getByText('AI-generated')).toBeInTheDocument()
    expect(screen.getByText(/claude-opus-5 · builtin\/assistant\.system\/en\/v1/)).toBeInTheDocument()
  })

  it('shows a draft as awaiting confirmation and writes only on Confirm', async () => {
    renderScreen(AIAssistant, { role: 'owner' })
    expect(await screen.findByText(ACTION.summary)).toBeInTheDocument()
    expect(screen.getByText('Awaiting your confirmation')).toBeInTheDocument()
    expect(api.confirm).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /Confirm and save/ }))
    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith(ACTION.id))
    expect(api.reject).not.toHaveBeenCalled()
  })

  it('rejects without writing', async () => {
    renderScreen(AIAssistant, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: /Reject/ }))
    await waitFor(() => expect(api.reject).toHaveBeenCalledWith(ACTION.id))
    expect(api.confirm).not.toHaveBeenCalled()
  })

  it('says when the organization has AI turned off', async () => {
    api.settings.mockResolvedValue(settings({ enabled: false }))
    renderScreen(AIAssistant, { role: 'owner' })
    expect(
      await screen.findByText('AI features are turned off for your organization. An administrator can turn them on in Model Settings.'),
    ).toBeInTheDocument()
  })

  it('says when the deployment has no AI provider', async () => {
    api.settings.mockResolvedValue(settings({ providerConfigured: false }))
    renderScreen(AIAssistant, { role: 'owner' })
    expect(
      await screen.findByText('The AI provider is not configured on this deployment, so no AI answer is available.'),
    ).toBeInTheDocument()
  })
})
