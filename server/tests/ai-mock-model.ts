/** A scripted stand-in for the model provider.
 *
 *  The AI suites never reach a network or need a key: each test hands this
 *  client the responses the "model" should give, in order, and afterwards
 *  reads back every request it was sent — which is how the safety evals prove
 *  what the model was, and was not, shown.
 */
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages'
import type { ModelClient, ModelRequest } from '../src/ai/model-client'

type Step = BetaMessage | ((request: ModelRequest) => BetaMessage)

let counter = 0

function message(
  content: BetaMessage['content'],
  stopReason: BetaMessage['stop_reason'],
  usage = { input: 100, output: 50 },
): BetaMessage {
  counter += 1
  return {
    id: `msg_mock_${counter}`,
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5',
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: usage.input,
      output_tokens: usage.output,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  } as unknown as BetaMessage
}

export const reply = (text: string, usage?: { input: number; output: number }) =>
  message([{ type: 'text', text, citations: null }] as unknown as BetaMessage['content'], 'end_turn', usage)

export const callTool = (name: string, input: Record<string, unknown>, id = `toolu_${name}_${counter + 1}`) =>
  message([{ type: 'tool_use', id, name, input }] as unknown as BetaMessage['content'], 'tool_use')

export const refusal = () =>
  message([{ type: 'text', text: '', citations: null }] as unknown as BetaMessage['content'], 'refusal')

export class MockModel implements ModelClient {
  readonly configured = true
  readonly requests: ModelRequest[] = []
  private script: Step[] = []

  /** Queue the responses for the next turn. */
  queue(...steps: Step[]): void {
    this.script.push(...steps)
  }

  reset(): void {
    this.script = []
    this.requests.length = 0
  }

  async send(request: ModelRequest): Promise<BetaMessage> {
    /* Deep-copied: the loop keeps appending to the same array. */
    this.requests.push(JSON.parse(JSON.stringify(request)) as ModelRequest)
    const step = this.script.shift()
    if (!step) return reply('(mock: script exhausted)')
    return typeof step === 'function' ? step(request) : step
  }

  /** Every tool_result the model was shown, across all requests of a turn. */
  toolResults(): { tool_use_id: string; content: string; is_error?: boolean }[] {
    const last = this.requests[this.requests.length - 1]
    if (!last) return []
    return last.messages.flatMap((m) =>
      Array.isArray(m.content)
        ? (m.content as { type: string }[]).filter((b) => b.type === 'tool_result') as never
        : [],
    )
  }
}

export const testAiConfig = {
  apiKey: 'test-key-not-used',
  model: 'claude-opus-5',
  subProcessor: 'Anthropic, PBC',
  subProcessorRegion: 'United States',
  rateLimitPerMinute: 600,
  providerConfigured: true,
}
