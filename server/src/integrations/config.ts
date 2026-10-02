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
  /** Push notifications (MB2). Unlike the two above there *is* a `live`
   *  value, because this repo ships the adapters: FCM HTTP v1 for Android and
   *  APNs (token-based, HTTP/2) for iOS, in `src/notify/push.ts`. `live` with a
   *  platform's credentials missing leaves that platform unconfigured — it
   *  never falls back to the mock. `unconfigured` (default) writes the inbox
   *  row and reports every push as skipped; `mock` records what it would have
   *  sent and flags `mock: true`. */
  PUSH_TRANSPORT: z.enum(['unconfigured', 'mock', 'live']).default('unconfigured'),
  /** FCM HTTP v1 — a Firebase service account: the project id, the account's
   *  client email and its PEM private key (`\n` escapes are accepted, which is
   *  how most secret stores hold a multi-line key). */
  FCM_PROJECT_ID: z.string().default(''),
  FCM_CLIENT_EMAIL: z.string().default(''),
  FCM_PRIVATE_KEY: z.string().default(''),
  /** APNs token-based auth — the .p8 key's id, the team id and the key PEM.
   *  The bundle id is the APNs topic and is not a secret, so it has the
   *  shipped app id as its default. */
  APNS_KEY_ID: z.string().default(''),
  APNS_TEAM_ID: z.string().default(''),
  APNS_PRIVATE_KEY: z.string().default(''),
  APNS_BUNDLE_ID: z.string().default('com.salisauto.app'),
  APNS_ENVIRONMENT: z.enum(['production', 'sandbox']).default('production'),
  /** ZATCA Phase 2 (`src/zatca`). `off` (default) refuses every onboarding
   *  and signing action, and invoices issue exactly as before — Phase-1 QR,
   *  no clearance. `mock` talks to the local Fatoora mock (`npm run
   *  zatca:mock`, and the test suite); `sandbox`, `simulation` and
   *  `production` are ZATCA's three Fatoora environments. An org still signs
   *  nothing until an admin has onboarded its EGS unit in that environment. */
  ZATCA_MODE: z.enum(['off', 'mock', 'sandbox', 'simulation', 'production']).default('off'),
  /** Overrides the Fatoora base URL for the mode — required for `mock`
   *  (where the mock listens), optional otherwise. */
  ZATCA_API_BASE: z.string().default(''),
  /** 32 bytes, base64: seals each org's EGS private key and CSID secrets at
   *  rest (`src/zatca/keys.ts`). The only ZATCA secret the process reads,
   *  and it is never logged. Empty means ZATCA is unconfigured. */
  ZATCA_KEY_ENCRYPTION_KEY: z.string().default(''),
  /** Per-call timeout for Fatoora requests. */
  ZATCA_HTTP_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(15_000),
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
  /** True when `PUSH_TRANSPORT=live` *and* that platform's credentials are
   *  all present. A live adapter exists, so unlike the two above this can be
   *  true. */
  fcmConfigured: boolean
  apnsConfigured: boolean
  /** True when ZATCA Phase 2 can sign and submit: a mode other than `off`,
   *  a valid key-encryption key, and a base URL. */
  zatcaConfigured: boolean
  /** The keys a ZATCA deployment is missing, by name, never by value. */
  zatcaMissing: string[]
  // ── BLK-013 wave 2 · pack AH1 ──
  /** Same honest-false, for the payment tokeniser. */
  paymentTokeniserConfigured: boolean
  // ── BLK-013 wave 2 · pack AC ──
  /** Same honest-false as `obdConfigured`, for vision scoring. */
  visionConfigured: boolean
}

/** Fatoora's published base URLs. */
export const FATOORA_BASE = {
  sandbox: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal',
  simulation: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation',
  production: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/core',
} as const

/** The Fatoora base URL in force, or '' when there is none. */
export function zatcaBaseUrl(config: Pick<IntegrationConfig, 'ZATCA_MODE' | 'ZATCA_API_BASE'>): string {
  if (config.ZATCA_API_BASE) return config.ZATCA_API_BASE.replace(/\/+$/, '')
  if (config.ZATCA_MODE === 'off' || config.ZATCA_MODE === 'mock') return ''
  return FATOORA_BASE[config.ZATCA_MODE]
}

export function loadIntegrationConfig(source: NodeJS.ProcessEnv = process.env): IntegrationConfig {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid integration environment: ${detail}`)
  }
  const value = parsed.data
  const zatcaMissing: string[] = []
  if (value.ZATCA_MODE !== 'off') {
    if (!/^[A-Za-z0-9+/]{43}=$/.test(value.ZATCA_KEY_ENCRYPTION_KEY.trim())) zatcaMissing.push('ZATCA_KEY_ENCRYPTION_KEY')
    if (!zatcaBaseUrl(value)) zatcaMissing.push('ZATCA_API_BASE')
  }
  return {
    ...value,
    zatcaConfigured: value.ZATCA_MODE !== 'off' && zatcaMissing.length === 0,
    zatcaMissing,
    /* A live bridge would need the URL and token *and* a live adapter. The
     * adapter does not exist, so this is false regardless — the honest state. */
    obdConfigured: false,
    messagingConfigured: false,
    fcmConfigured:
      value.PUSH_TRANSPORT === 'live' &&
      Boolean(value.FCM_PROJECT_ID && value.FCM_CLIENT_EMAIL && value.FCM_PRIVATE_KEY),
    apnsConfigured:
      value.PUSH_TRANSPORT === 'live' &&
      Boolean(value.APNS_KEY_ID && value.APNS_TEAM_ID && value.APNS_PRIVATE_KEY && value.APNS_BUNDLE_ID),
    // ── BLK-013 wave 2 · pack AH1 ──
    paymentTokeniserConfigured: false,
    // ── BLK-013 wave 2 · pack AC ──
    visionConfigured: false,
  }
}
