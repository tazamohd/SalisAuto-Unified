/** The one door to the model provider.
 *
 *  Everything that talks to a model goes through `ModelClient`, so the test
 *  suite can substitute a scripted client (`tests/ai-mock-model.ts`) and the
 *  safety evals run with no network and no key. Production builds the client
 *  from `ANTHROPIC_API_KEY`; with no key it is `configured: false` and every
 *  call refuses with a 503 before a byte leaves the process.
 *
 *  Request shape, per the claude-api reference for the default model
 *  (`claude-opus-5`):
 *
 *  - adaptive thinking is the model's default, so `thinking` is omitted;
 *  - server-side refusal fallbacks are on (`fallbacks: 'default'` with the
 *    `server-side-fallback-2026-07-01` beta), so a policy decline is retried on
 *    the provider's own fallback model inside the same call — same
 *    sub-processor, so the PDPL record does not change;
 *  - `stop_reason: 'refusal'` is still checked by the caller, because the
 *    fallback can decline too.
 */
import Anthropic from '@anthropic-ai/sdk'
import type {
  BetaMessage,
  BetaMessageParam,
  BetaTool,
} from '@anthropic-ai/sdk/resources/beta/messages'
import { ApiError } from '../http/errors'

export type { BetaMessage, BetaMessageParam, BetaTool }

export interface ModelRequest {
  model: string
  system: string
  messages: BetaMessageParam[]
  tools?: BetaTool[]
  maxTokens: number
}

export interface ModelClient {
  /** False when no provider credential is configured. */
  readonly configured: boolean
  send(request: ModelRequest): Promise<BetaMessage>
}

export function providerUnavailable(message: string): ApiError {
  return new ApiError('external_dependency_unavailable', message)
}

/** Refuses every call. The client a deployment without a key gets. */
export const unconfiguredModelClient: ModelClient = {
  configured: false,
  async send() {
    throw providerUnavailable('The AI provider is not configured on this deployment.')
  },
}

export function anthropicModelClient(apiKey: string): ModelClient {
  if (!apiKey.trim()) return unconfiguredModelClient
  const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 120_000 })

  return {
    configured: true,
    async send(request) {
      try {
        return await client.beta.messages.create({
          model: request.model,
          max_tokens: request.maxTokens,
          system: request.system,
          messages: request.messages,
          ...(request.tools && request.tools.length > 0 ? { tools: request.tools } : {}),
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        })
      } catch (error) {
        /* Most specific first. The caller sees a 503 for anything that is the
         * provider's state rather than our request, and never the provider's
         * own error text, which can echo request content. */
        if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
          throw providerUnavailable('The AI provider rejected this deployment’s credentials.')
        }
        if (error instanceof Anthropic.RateLimitError) {
          throw providerUnavailable('The AI provider is rate-limiting this deployment. Try again shortly.')
        }
        if (error instanceof Anthropic.APIConnectionError) {
          throw providerUnavailable('The AI provider could not be reached.')
        }
        if (error instanceof Anthropic.InternalServerError) {
          throw providerUnavailable('The AI provider is temporarily unavailable.')
        }
        /* A 400/404/422 from the provider is a bug in how we built the
         * request, not an outage: let it surface as a 500 with a request id. */
        throw error
      }
    },
  }
}

/** The text a response carries, joined. Thinking and tool blocks excluded. */
export function textOf(message: BetaMessage): string {
  return message.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('\n')
    .trim()
}
