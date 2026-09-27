/** Configuration for the model provider.
 *
 *  Same rule as `integrations/config.ts`: **no secret has a default literal**,
 *  and a deployment with no key reports itself unconfigured. Every model call
 *  then answers `external_dependency_unavailable` (503) — the honest-
 *  unavailability rule of `docs/AI_GOVERNANCE.md` §3.5 — instead of a
 *  plausible fabricated answer.
 *
 *  The sub-processor and region are configuration, not code, because they are
 *  a legal record: they are what an admin acknowledges when turning AI on, and
 *  they are copied onto the org's settings row at that moment so a later
 *  change of provider cannot silently re-point an existing consent.
 */
import { z } from 'zod'

/** The model id the claude-api reference names as the current default. A
 *  deployment overrides it with `AI_MODEL`; nothing else in the code names a
 *  model. */
export const DEFAULT_AI_MODEL = 'claude-opus-5'

/** A key left empty in a copied `.env` (`AI_MODEL=`) means "use the default",
 *  not "fail at boot". */
const blankAsUnset = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value)

const schema = z.object({
  ANTHROPIC_API_KEY: z.string().default(''),
  AI_MODEL: z.preprocess(blankAsUnset, z.string().min(1).max(64).default(DEFAULT_AI_MODEL)),
  AI_SUB_PROCESSOR: z.preprocess(blankAsUnset, z.string().min(1).max(120).default('Anthropic, PBC')),
  AI_SUB_PROCESSOR_REGION: z.preprocess(blankAsUnset, z.string().min(1).max(64).default('United States')),
  /** Per-minute ceiling on the endpoints that call a model, separate from and
   *  tighter than `RATE_LIMIT_MAX`: a model call costs money per request
   *  (`AI_GOVERNANCE.md` §3.6). */
  AI_RATE_LIMIT_PER_MINUTE: z.preprocess(blankAsUnset, z.coerce.number().int().min(1).max(600).default(20)),
})

export interface AiConfig {
  apiKey: string
  model: string
  subProcessor: string
  subProcessorRegion: string
  rateLimitPerMinute: number
  /** True only when a key is present. */
  providerConfigured: boolean
}

export function loadAiConfig(source: NodeJS.ProcessEnv = process.env): AiConfig {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid AI environment: ${detail}`)
  }
  const value = parsed.data
  return {
    apiKey: value.ANTHROPIC_API_KEY,
    model: value.AI_MODEL,
    subProcessor: value.AI_SUB_PROCESSOR,
    subProcessorRegion: value.AI_SUB_PROCESSOR_REGION,
    rateLimitPerMinute: value.AI_RATE_LIMIT_PER_MINUTE,
    providerConfigured: value.ANTHROPIC_API_KEY.trim().length > 0,
  }
}
