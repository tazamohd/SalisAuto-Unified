/** Configuration for the external integration adapters.
 *
 *  Kept beside the adapters it configures, the same way `auth/config.ts` sits
 *  beside the auth module. The rule is the same too: **no secret has a default
 *  literal**, and an integration with no credentials in this deployment reports
 *  itself unconfigured rather than pretending to work.
 *
 *  Every key here is documented in `server/.env.example` with no value beside it.
 */
import { z } from 'zod'

const schema = z.object({
  /** The OBD bridge — the on-prem service that actually talks to a scan tool in
   *  a bay. `unconfigured` (default) refuses: there is no bridge in any
   *  environment this code has run in, and a command that returned a plausible
   *  scan result would be diagnosing a car that was never read. `mock` is the
   *  development/test transport and says so on every response. There is
   *  deliberately no `live` value: a live bridge needs an adapter this repo does
   *  not ship, so even a populated URL stays unconfigured rather than faked. */
  OBD_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  /** What a live bridge would need. Empty means unconfigured; the status
   *  endpoint names these as the missing keys. */
  OBD_BRIDGE_URL: z.string().default(''),
  OBD_BRIDGE_TOKEN: z.string().default(''),
  /** The campaign-dispatch transport — the SMS/WhatsApp provider a "Send"
   *  action on a marketing campaign would call. Same idiom as `OBD_TRANSPORT`:
   *  `unconfigured` (default) refuses, `mock` is the development/test
   *  transport and flags every response `mock: true`. There is no `live`
   *  value because a live provider needs an adapter this repo does not ship. */
  MESSAGING_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  MESSAGING_PROVIDER_URL: z.string().default(''),
  MESSAGING_PROVIDER_TOKEN: z.string().default(''),
  /** The AI provider — a language/vision model behind the assistant, the
   *  chatbots, the service-advisor recommendation and the damage assessment
   *  (BLK-013 wave 2, pack AI). Same idiom again: `unconfigured` (default)
   *  refuses with a 503, `mock` is the test transport and labels every
   *  response a mock. No `live` value: no provider adapter or SDK ships. */
  AI_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  /** The key the model-settings API key is encrypted under (AES-256-GCM): 32
   *  bytes, base64. Empty means secret storage is unconfigured, and setting an
   *  API key refuses with a 503 rather than storing it in plain text. */
  AI_SECRETS_KEY: z.string().default(''),
  // ── BLK-013 wave 2 · pack AH1 ──
  /** The card tokeniser behind the customer app wallet. Same idiom again:
   *  `unconfigured` (default) refuses with a 503 naming the keys below, `mock`
   *  is the development/test transport and flags every response `mock: true`,
   *  and there is no `live` value because no provider adapter ships here. No
   *  card data ever passes through this server either way — only the
   *  provider's opaque token reference is stored. */
  PAYMENT_TOKENISER_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  PAYMENT_TOKENISER_URL: z.string().default(''),
  PAYMENT_TOKENISER_KEY: z.string().default(''),
  // ── BLK-013 wave 2 · pack AC ──
  /** Automated QC vision scoring (`integrations/vision.ts`). Same idiom as
   *  `OBD_TRANSPORT`: `unconfigured` (default) refuses with 503, `mock` is the
   *  development/test transport, flags every response `mock: true` and scores
   *  nothing. No `live` value — no model adapter ships in this repo. */
  VISION_QC_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  VISION_QC_MODEL_URL: z.string().default(''),
  VISION_QC_MODEL_TOKEN: z.string().default(''),
})

export interface IntegrationConfig extends z.infer<typeof schema> {
  /** True only when a real bridge is wired — never true today, because no live
   *  adapter exists. Recorded so the status surface has one honest answer. */
  obdConfigured: boolean
  /** Same honest-false as `obdConfigured`, for the messaging transport. */
  messagingConfigured: boolean
  /** Same honest-false for the AI provider: no live adapter exists. */
  aiConfigured: boolean
  // ── BLK-013 wave 2 · pack AH1 ──
  /** Same honest-false, for the payment tokeniser. */
  paymentTokeniserConfigured: boolean
  // ── BLK-013 wave 2 · pack AC ──
  /** Same honest-false as `obdConfigured`, for vision scoring. */
  visionConfigured: boolean
}

export function loadIntegrationConfig(source: NodeJS.ProcessEnv = process.env): IntegrationConfig {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid integration environment: ${detail}`)
  }
  const value = parsed.data
  return {
    ...value,
    /* A live bridge would need the URL and token *and* a live adapter. The
     * adapter does not exist, so this is false regardless — the honest state. */
    obdConfigured: false,
    messagingConfigured: false,
    aiConfigured: false,
    // ── BLK-013 wave 2 · pack AH1 ──
    paymentTokeniserConfigured: false,
    // ── BLK-013 wave 2 · pack AC ──
    visionConfigured: false,
  }
}
