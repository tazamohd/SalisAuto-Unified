/** The AI provider seam — adapter interface, an honest mock, and nothing that
 *  fakes a model (BLK-013 wave 2, pack AI).
 *
 *  The assistant, the two chatbots, the service-advisor recommendation and the
 *  damage assessment each need a language or vision model. No model provider
 *  is integrated in any environment this code has run in, and no provider SDK
 *  or API key ships in this repository. So, exactly as `obd.ts` does for the
 *  scan-tool bridge:
 *
 *   - the adapter interface is fixed here, so a route never changes when a
 *     real adapter arrives;
 *   - the unconfigured default *refuses* with a 503 naming what is missing,
 *     and the route records nothing (no half a conversation, no stored guess);
 *   - the mock is for tests only, is deterministic, and labels every response
 *     `mock: true` *and* in its text, so a mock answer can never be mistaken
 *     for a model's.
 *
 *  `aiStatus()` is what `GET /ai/status` and the screens read, so "is there a
 *  model behind this" has an answer on the screen instead of being discovered
 *  by typing into a box that will never reply.
 */
import type { IntegrationConfig } from './config'
import type { IntegrationStatus } from './obd'

export type AiPurpose = 'assistant' | 'chatbot_assistant' | 'chatbot_preview' | 'service_advisor' | 'damage_assessment'

export interface AiMessageIn {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiCompletionRequest {
  purpose: AiPurpose
  messages: readonly AiMessageIn[]
  /** The organization's recorded model settings, for an adapter to honour. */
  settings: {
    modelName: string | null
    temperatureHundredths: number | null
    maxOutputTokens: number | null
  }
}

export interface AiCompletion {
  content: string
  /** The adapter that answered (`mock` today, a real one's name later). */
  provider: string
  model: string | null
  /** True when the mock answered. A consumer showing the text must be able to
   *  say it did not come from a model. */
  mock: boolean
}

/** Recorded inspection evidence, handed to a vision model. The mock only
 *  counts it; it never describes a photo it cannot see. */
export interface AiDamageRequest {
  jobCode: string
  findings: readonly { category: string; item: string; severity: string; note: string | null }[]
  mediaCount: number
}

export interface AiProvider {
  readonly name: string
  readonly configured: boolean
  complete(request: AiCompletionRequest): Promise<AiCompletion>
  assessDamage(request: AiDamageRequest): Promise<AiCompletion>
}

export class AiProviderUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[], capability: string) {
    super(`No AI provider is configured in this deployment, so ${capability} is unavailable.`)
    this.name = 'AiProviderUnavailable'
    this.requires = requires
    this.detail =
      `Deploy a provider adapter and set ${requires.join(', ')}. ` +
      'Until then nothing is sent to a model and no answer is recorded.'
  }
}

const REQUIRES = ['AI_TRANSPORT', 'an AI provider adapter'] as const

/** The default. Refuses rather than pretending a model answered. */
export const unconfiguredAiProvider: AiProvider = {
  name: 'unconfigured',
  configured: false,
  async complete() {
    throw new AiProviderUnavailable(REQUIRES, 'the assistant')
  },
  async assessDamage() {
    throw new AiProviderUnavailable(REQUIRES, 'automatic damage assessment (it needs a vision model)')
  },
}

/** The mock's label, at the start of every text it returns. */
export const MOCK_LABEL = '[MOCK — no AI provider]'

/** Test transport. Deterministic: the reply is a function of the request and
 *  nothing else, and says it is a mock in its first words. */
export const mockAiProvider: AiProvider = {
  name: 'mock',
  configured: false,
  async complete(request) {
    const last = [...request.messages].reverse().find((m) => m.role === 'user')
    const text = last?.content ?? ''
    const preview = text.length > 60 ? `${text.slice(0, 60)}…` : text
    return {
      content: `${MOCK_LABEL} ${request.purpose}: received ${text.length} characters ("${preview}"). No model produced this text.`,
      provider: 'mock',
      model: request.settings.modelName,
      mock: true,
    }
  },
  async assessDamage(request) {
    return {
      content:
        `${MOCK_LABEL} damage assessment for ${request.jobCode}: ${request.findings.length} recorded finding(s), ` +
        `${request.mediaCount} photo/video file(s). No model looked at them.`,
      provider: 'mock',
      model: null,
      mock: true,
    }
  },
}

export function aiProviderFor(config: IntegrationConfig): AiProvider {
  switch (config.AI_TRANSPORT) {
    case 'mock':
      return mockAiProvider
    default:
      return unconfiguredAiProvider
  }
}

export function aiStatus(config: IntegrationConfig, provider: AiProvider): IntegrationStatus & { transport: string } {
  return {
    id: 'ai',
    configured: config.aiConfigured,
    transport: provider.name,
    requires: REQUIRES,
    state:
      provider.name === 'mock'
        ? 'mock transport: deterministic responses labelled mock, no model is called'
        : 'unconfigured: assistant, chatbot, recommendation and assessment requests refuse with 503',
    dependency: 'a language/vision model provider',
  }
}
