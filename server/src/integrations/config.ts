/** Configuration for the external integration adapters.
 *
 *  Kept beside the adapters it configures, the same way `auth/config.ts` sits
 *  beside the auth module. The rule is the same too: **no secret has a default
 *  literal**, and an integration with no credentials in this deployment reports
 *  itself unconfigured rather than pretending to work.
 *
 *  Every provider follows one three-state idiom:
 *
 *   - `unconfigured` (the default) — the route refuses with 503 and names the
 *     keys that are missing;
 *   - `mock` — the development/test transport, deterministic, and it flags
 *     every response `mock: true`;
 *   - live (`moyasar`, `unifonic`, `smtp`, `s3`) — reached only when every
 *     credential the adapter needs is present in the environment. Selecting a
 *     live value with a credential missing does **not** fall back to the mock:
 *     it stays unconfigured, and the status surface names what is missing.
 *
 *  Every key here is documented in `server/.env.example` with no value beside it
 *  and in `docs/17_API_INTEGRATION/PROVIDERS.md` with its go-live steps.
 */
import { z } from 'zod'
import { publicBaseUrlProblem, publicHostProblem } from '../security/public-base-url'

/** Positive integer with a default — for limits and TTLs, which are not
 *  secrets and deserve a sane figure when a deployment forgets them. */
const count = (fallback: number, max = 1_000_000) => z.coerce.number().int().min(1).max(max).default(fallback)

/** A Twilio content template SID, or blank. */
const contentSid = (key: string) =>
  z
    .string()
    .trim()
    .regex(/^(HX[0-9a-fA-F]{32})?$/, `${key} must be a content template SID: HX followed by 32 hex characters.`)
    .default('')

const schema = z.object({
  /** The OBD bridge — the on-prem service that actually talks to a scan tool in
   *  a bay. `unconfigured` (default) refuses: a command that returned a
   *  plausible scan result without a bridge behind it would be diagnosing a
   *  car that was never read. `mock` is the development/test transport and
   *  says so on every response. `live` is the HTTP adapter in
   *  `integrations/obd.ts` (MVP-16 §5.1) and needs both `OBD_BRIDGE_URL` and
   *  `OBD_BRIDGE_TOKEN`; selected without them it stays unconfigured rather
   *  than falling back to anything. */
  OBD_TRANSPORT: z.enum(['unconfigured', 'mock', 'live']).default('unconfigured'),
  OBD_BRIDGE_URL: z.string().default(''),
  OBD_BRIDGE_TOKEN: z.string().default(''),

  /* ---------------------------------------------------------- V: payments */

  /** The deployment's card-payment switch. With `moyasar`, each workshop
   *  connects its own account in the Integration Center: no Moyasar key is read
   *  from the environment. */
  PAYMENT_GATEWAY: z.enum(['unconfigured', 'mock', 'moyasar']).default('unconfigured'),
  /** Where the customer's browser lands after a hosted checkout or a 3-D Secure
   *  challenge. The return screen asks the API to confirm; nothing is captured
   *  on the redirect alone. */
  PAYMENT_CALLBACK_URL: z.string().default(''),
  /** The one currency this deployment charges in. */
  PAYMENT_CURRENCY: z.string().length(3).default('SAR'),
  /** Moyasar's API root. Not a secret; overridable so the contract tests can
   *  point the live adapter at a local HTTP mock. */
  MOYASAR_API_BASE: z.string().default('https://api.moyasar.com/v1'),

  /* --------------------------------------------------------- W: messaging */

  /** The SMS/WhatsApp provider for campaign dispatch and — through
   *  `OTP_TRANSPORT=live` in `auth/config.ts` — for one-time codes.
   *  `unifonic`, `twilio` and `msegat` are the live providers; `smsgate` is a
   *  self-hosted test gateway that texts from an Android phone's SIM while no
   *  provider account is approved (docs/17_API_INTEGRATION/PROVIDERS.md §4.4). */
  MESSAGING_TRANSPORT: z.enum(['unconfigured', 'mock', 'unifonic', 'twilio', 'msegat', 'smsgate']).default('unconfigured'),
  /** Unifonic's REST root for SMS (e.g. `https://el.cloud.unifonic.com`). */
  MESSAGING_PROVIDER_URL: z.string().default(''),
  /** Unifonic `AppSid`. */
  MESSAGING_PROVIDER_TOKEN: z.string().default(''),
  /** Push notifications (MB2). Unlike the two above there *is* a `live`
   *  value, because this repo ships the adapters: FCM HTTP v1 for Android and
   *  APNs (token-based, HTTP/2) for iOS, in `src/notifications/push.ts`. `live` with a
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
  /** The approved alphanumeric sender name registered with the CST. */
  MESSAGING_SENDER_ID: z.string().default(''),
  /** Shared secret the delivery-report webhook is HMAC-signed with. */
  MESSAGING_WEBHOOK_SECRET: z.string().default(''),
  /** Twilio Programmable Messaging (`MESSAGING_TRANSPORT=twilio`), SMS only:
   *  the account SID, a credential, and the sending number in E.164 (on a
   *  trial account, the trial number; trial sends reach verified numbers only). */
  TWILIO_ACCOUNT_SID: z.string().default(''),
  TWILIO_AUTH_TOKEN: z.string().default(''),
  TWILIO_FROM: z.string().default(''),
  /** An API key pair, preferred over the auth token. Twilio accepts a key as
   *  the HTTP Basic user (`SK…` : secret) against the same account path, so a
   *  deployment can hold a credential scoped to Messaging and revocable on its
   *  own instead of the account's root token — which can do anything, exists
   *  once, and breaks every integration when rotated.
   *
   *  Set BOTH halves. One alone is ignored and the auth token used instead,
   *  which `missing.messaging` reports: a half-filled pair must not silently
   *  fall back to a credential the operator meant to stop using. */
  TWILIO_API_KEY: z.string().default(''),
  TWILIO_API_SECRET: z.string().default(''),
  /** Twilio's API root. Fixed in practice; overridable so tests can point the
   *  client at a local fake, like every provider base URL. */
  TWILIO_API_BASE: z.string().default('https://api.twilio.com'),
  /** A Twilio Verify service (`VA…`) to carry one-time codes. Set, a phone
   *  code goes out through Verify as a *custom code* — the server still
   *  generates, hashes, limits and checks it — on routes Twilio has already
   *  registered with each country's carriers (Saudi carriers refuse a plain
   *  long-code SMS, error 21612). Every other text (approval links,
   *  reminders) stays on the Messages API from `TWILIO_FROM`. The service
   *  needs "Enable Custom Verification Code" ticked in the Twilio console.
   *  Empty, codes go by the Messages API like any other SMS. */
  TWILIO_VERIFY_SERVICE_SID: z
    .string()
    .trim()
    .regex(/^(VA[0-9a-fA-F]{32})?$/, 'TWILIO_VERIFY_SERVICE_SID must be a Verify service SID: VA followed by 32 hex characters.')
    .default(''),
  /** Twilio Verify's API root. Overridable for tests, like TWILIO_API_BASE.
   *  A blank value (`TWILIO_VERIFY_API_BASE=`, as `.env.example` lists it)
   *  means Twilio's own root, never a relative URL. */
  TWILIO_VERIFY_API_BASE: z
    .string()
    .trim()
    .default('')
    .transform((value) => value || 'https://verify.twilio.com'),
  /** Msegat (`MESSAGING_TRANSPORT=msegat`), a Saudi SMS provider, SMS only:
   *  the account's user name, its API key (Msegat portal, account settings)
   *  and the sender name active on the account, at most 11 characters. */
  MSEGAT_USERNAME: z.string().default(''),
  MSEGAT_API_KEY: z.string().default(''),
  MSEGAT_SENDER: z.string().default(''),
  /** Msegat's API root. Fixed in practice; overridable for tests, like
   *  TWILIO_API_BASE. Blank means Msegat's own root. The API key travels in
   *  the request body, so anything but https is refused at boot. */
  MSEGAT_API_BASE: z
    .string()
    .trim()
    .default('')
    .transform((value) => value || 'https://www.msegat.com/gw')
    .refine((value) => /^https:\/\/[^/\s]+/i.test(value), 'MSEGAT_API_BASE must be an https URL: the API key is sent to it.'),
  /** The SMSGate test gateway (`MESSAGING_TRANSPORT=smsgate`): the
   *  self-hosted server's origin (no path), and the Basic login the SMSGate
   *  Android app generates when the phone registers. Testing only: no approved
   *  sender name stands behind it, and it carries SMS, never WhatsApp. */
  SMSGATE_API_BASE: z.string().default(''),
  SMSGATE_USERNAME: z.string().default(''),
  SMSGATE_PASSWORD: z.string().default(''),
  /** Unifonic's WhatsApp Business API root and its credentials. WhatsApp is
   *  optional on top of SMS: with these empty, a WhatsApp send refuses and SMS
   *  keeps working. */
  WHATSAPP_PROVIDER_URL: z.string().default(''),
  WHATSAPP_PUBLIC_ID: z.string().default(''),
  WHATSAPP_SECRET: z.string().default(''),
  /** The pre-approved WhatsApp template names. WhatsApp refuses free text to a
   *  number that has not messaged first, so an OTP there is always a template. */
  WHATSAPP_OTP_TEMPLATE: z.string().default('salis_otp'),
  WHATSAPP_CAMPAIGN_TEMPLATE: z.string().default('salis_campaign'),
  /** Which provider carries a one-time code over WhatsApp, chosen apart from
   *  the SMS provider so the two can differ (Msegat for texts, Twilio for
   *  WhatsApp). `unifonic` (default) is the `WHATSAPP_*` credentials above and
   *  needs `MESSAGING_TRANSPORT=unifonic`. `twilio` sends Meta's fixed
   *  authentication template from `TWILIO_WHATSAPP_FROM`, on the account and
   *  credential of the `TWILIO_*` keys, beside whichever SMS provider is
   *  configured. It carries sign-in codes only: estimate approvals stay on SMS
   *  and campaigns stay with `MESSAGING_TRANSPORT`. Blank means `unifonic`. */
  WHATSAPP_CODES_TRANSPORT: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.enum(['unifonic', 'twilio']).default('unifonic'),
  ),
  /** The WhatsApp sender registered on the Twilio account, in E.164. */
  TWILIO_WHATSAPP_FROM: z
    .string()
    .trim()
    .regex(/^(\+[1-9]\d{7,14})?$/, 'TWILIO_WHATSAPP_FROM must be the WhatsApp sender in E.164, for example +9665XXXXXXXX.')
    .default(''),
  /** The approved `whatsapp/authentication` content templates, one per
   *  language: Twilio gives each language its own content SID. */
  TWILIO_WHATSAPP_OTP_CONTENT_SID_AR: contentSid('TWILIO_WHATSAPP_OTP_CONTENT_SID_AR'),
  TWILIO_WHATSAPP_OTP_CONTENT_SID_EN: contentSid('TWILIO_WHATSAPP_OTP_CONTENT_SID_EN'),
  /** Which channel a one-time code to a phone goes out on. `whatsapp` needs
   *  the WhatsApp credentials; without them codes fall back to SMS. */
  OTP_SMS_CHANNEL: z.enum(['sms', 'whatsapp']).default('sms'),
  /** Messages any one number may be sent per rolling hour, across OTP and
   *  campaigns. The OTP resend throttle is per destination per minute; this is
   *  the ceiling above it that stops a number being used to run up a bill. */
  MESSAGING_PER_NUMBER_PER_HOUR: count(5, 1000),
  /** Outside `APP_ENV=production`, the only phone numbers a live SMS or WhatsApp
   *  client may reach, comma-separated. Empty means none, so a provider
   *  connected on stage cannot text a customer. Must stay empty in production,
   *  which refuses to boot with it set (`integrations/test-recipients.ts`). */
  MESSAGING_TEST_RECIPIENTS: z.string().default(''),
  /** The language a message goes out in when the caller does not say. */
  MESSAGING_DEFAULT_LOCALE: z.enum(['ar', 'en']).default('ar'),

  /* ------------------------------------------------------ X: email, files */

  /** Transactional email — invites, password resets, receipts. */
  EMAIL_TRANSPORT: z.enum(['unconfigured', 'mock', 'smtp']).default('unconfigured'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  /** `true` for implicit TLS (465); `false` upgrades with STARTTLS. */
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  /** Refuse to send over a connection that did not upgrade to TLS. On by
   *  default; the contract tests' local SMTP mock is the only thing that turns
   *  it off. */
  SMTP_REQUIRE_TLS: z.enum(['true', 'false']).default('true'),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  /** `"SALIS AUTO" <no-reply@example.sa>` — must be a domain the SMTP relay is
   *  authorised (SPF/DKIM) to send for. */
  EMAIL_FROM: z.string().default(''),
  /** The web app's public origin plus base path, for the links in
   *  invite/reset emails. `https://app.example.sa` or
   *  `https://app.example.sa/portal`. A query string or fragment is refused:
   *  both links append `?token=…`, and a base with its own query swallows it
   *  (`server/src/security/public-base-url.ts`). Production additionally
   *  requires https and a public host. */
  APP_PUBLIC_URL: z
    .string()
    .default('')
    .superRefine((value, context) => {
      if (value.trim().length === 0) return
      const problem = publicBaseUrlProblem(value)
      if (problem) context.addIssue({ code: z.ZodIssueCode.custom, message: problem })
    }),

  /** Where uploaded evidence (`storage/media.ts`) is kept. `local` is the
   *  existing on-disk store under `MEDIA_STORAGE_DIR`; `s3` is any
   *  S3-compatible object store. */
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.string().default(''),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  /** Path-style addressing (`endpoint/bucket/key`) — what MinIO and most
   *  S3-compatible stores need. AWS itself works either way. */
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('true'),
  /** Namespaces this deployment's objects in a shared bucket; the org id is
   *  the per-tenant prefix beneath it. */
  S3_KEY_PREFIX: z.string().default('media/'),
  /** `AES256` or `aws:kms` to request server-side encryption on every put;
   *  empty leaves it to the bucket's default policy. */
  S3_SERVER_SIDE_ENCRYPTION: z.enum(['', 'AES256', 'aws:kms']).default(''),
  /** Lifetime of a signed download URL, in seconds. Short: the URL is a
   *  bearer credential for one object. */
  S3_SIGNED_URL_TTL_SECONDS: count(300, 3600),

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
  /** The TecDoc parts catalogue (`integrations/tecdoc.ts`). Same idiom as
   *  `OBD_TRANSPORT`: `unconfigured` (default) refuses every lookup with 503,
   *  `mock` is the development/test transport, flags every answer `mock: true`
   *  and lists no article. No `live` value — no TecAlliance adapter ships in
   *  this repo. The workshop's own credentials are not environment keys: they
   *  are sealed per organization by the Integration Center (key `tecdoc`).
   *  The adapter that does not exist yet adds the keys it needs; none are
   *  declared for it in advance. */
  TECDOC_TRANSPORT: z.enum(['unconfigured', 'mock']).default('unconfigured'),
  /** The external VIN service (`integrations/vin-service.ts`) that adds
   *  model, body and engine to the offline decode. `unconfigured` (default)
   *  sends no VIN anywhere; `mock` looks nothing up and flags itself;
   *  `nhtsa` is the live NHTSA vPIC adapter, which needs no credential. */
  VIN_SERVICE_TRANSPORT: z.enum(['unconfigured', 'mock', 'nhtsa']).default('unconfigured'),
  /** vPIC's API root. Not a secret, and it has no default: like
   *  `ZATCA_API_BASE`, a government endpoint is named by the deployment that
   *  decided to call it, never assumed. `nhtsa` with this empty stays
   *  unconfigured. The value is in docs/17_API_INTEGRATION/PROVIDERS.md §9. */
  NHTSA_VPIC_API_BASE: z.string().default(''),
})

/** How one integration answers "is it live, and what does it need to be".
 *
 *  Every adapter's `status()` returns this shape — the OBD bridge, email,
 *  messaging, payments, vision and push alike — so the diagnostics screen and
 *  the readiness check read one list instead of six bespoke answers.
 *
 *  It lives here, beside `IntegrationConfig`, because it is the *other half* of
 *  the same question: what the deployment is configured with, and what it can
 *  actually do. The adapters import it from here rather than from each other,
 *  so no adapter's status shape is the one every other adapter has to agree
 *  with.
 *
 *  This is the **deployment-wide** view. The Integration Center
 *  (`integrations/center/`) reports the same facts per organization, in its
 *  own four-word vocabulary, and reads these adapters rather than replacing
 *  them. */
export interface IntegrationStatus {
  /** Which integration this is: `obd`, `email`, `messaging`, `payments`,
   *  `vision_qc`, `push`. */
  id: string
  /** True only when a real adapter is wired and its credentials are set. */
  configured: boolean
  /** The environment variables that would have to be present for it to be
   *  live. Empty for an integration that needs nothing. */
  requires: readonly string[]
  /** A sentence saying what the integration is doing right now — including
   *  that it is a mock, when it is one. */
  state: string
  /** What this integration depends on outside this codebase. */
  dependency: string
}

export interface IntegrationConfig extends z.infer<typeof schema> {
  /** True only when `OBD_TRANSPORT=live` **and** both bridge credentials are
   *  present — the live adapter (`integrations/obd.ts`) ships, so this is
   *  computed rather than honestly false. A `live` selection with a
   *  credential missing keeps it false: no environment variable combination
   *  makes a half-configured bridge command a device. */
  obdConfigured: boolean
  /** True when `MESSAGING_TRANSPORT` is a sending provider and every SMS
   *  credential that provider needs is set. */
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
  /** Same honest-false again, for the TecDoc parts catalogue: no live
   *  adapter ships, so no transport value can make this true. */
  tecdocConfigured: boolean
  /** True when `VIN_SERVICE_TRANSPORT=nhtsa` and the vPIC base URL is set.
   *  The adapter ships and needs no credential, so this is computed. */
  vinServiceConfigured: boolean
  /** True when Unifonic's WhatsApp credentials are also present. */
  whatsappConfigured: boolean
  /** True when `WHATSAPP_CODES_TRANSPORT=twilio`, every key it needs is set,
   *  and an SMS provider is configured for everything WhatsApp does not carry. */
  twilioWhatsappConfigured: boolean
  /** True when `PAYMENT_GATEWAY=moyasar` and the return address is set. */
  paymentsConfigured: boolean
  /** True when `EMAIL_TRANSPORT=smtp` and host + sender are present. */
  emailConfigured: boolean
  /** True when `STORAGE_DRIVER=s3` and bucket + credentials are present. */
  s3Configured: boolean
  /** Keys a selected live provider is still missing, per provider. Empty when
   *  configured or when the provider is not selected as live. `whatsapp` is
   *  Unifonic's WhatsApp (campaigns and automation); `whatsappCodes` is
   *  whichever provider `WHATSAPP_CODES_TRANSPORT` names. */
  missing: { payments: string[]; messaging: string[]; whatsapp: string[]; whatsappCodes: string[]; email: string[]; s3: string[] }
}

/** What the deployment itself needs for card payment; the keys are each
 *  workshop's own. */
export const PAYMENT_KEYS = ['PAYMENT_CALLBACK_URL'] as const
export const MESSAGING_KEYS = [
  'MESSAGING_PROVIDER_URL',
  'MESSAGING_PROVIDER_TOKEN',
  'MESSAGING_SENDER_ID',
  'MESSAGING_WEBHOOK_SECRET',
] as const
/** What `MESSAGING_TRANSPORT=twilio` needs to send one SMS, on the auth token. */
export const TWILIO_KEYS = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM'] as const
/** The same, on an API key pair. The account SID still identifies the account:
 *  it is in the request path, and the key only authenticates. */
export const TWILIO_API_KEY_KEYS = [
  'TWILIO_ACCOUNT_SID',
  'TWILIO_API_KEY',
  'TWILIO_API_SECRET',
  'TWILIO_FROM',
] as const

/** True when the deployment means to authenticate with a key rather than the
 *  auth token. Either half counts, so a pair with one half missing is reported
 *  as incomplete instead of quietly falling back to the token. */
export function twilioUsesApiKey(value: Pick<IntegrationConfig, 'TWILIO_API_KEY' | 'TWILIO_API_SECRET'>): boolean {
  return Boolean(value.TWILIO_API_KEY.trim() || value.TWILIO_API_SECRET.trim())
}

/** The key list a Twilio deployment is held to, by the credential it picked. */
export function twilioKeysFor(
  value: Pick<IntegrationConfig, 'TWILIO_API_KEY' | 'TWILIO_API_SECRET'>,
): readonly string[] {
  return twilioUsesApiKey(value) ? TWILIO_API_KEY_KEYS : TWILIO_KEYS
}
/** What `MESSAGING_TRANSPORT=msegat` needs to send one SMS. */
export const MSEGAT_KEYS = ['MSEGAT_USERNAME', 'MSEGAT_API_KEY', 'MSEGAT_SENDER'] as const
/** What `MESSAGING_TRANSPORT=smsgate` needs to send one SMS. */
export const SMSGATE_KEYS = ['SMSGATE_API_BASE', 'SMSGATE_USERNAME', 'SMSGATE_PASSWORD'] as const

/** The SMS key list the selected transport is held to. Unifonic's list is the
 *  answer for anything that is not Twilio, Msegat or SMSGate, so a deployment that
 *  selected nothing is told what the default live provider needs. */
export function smsKeysFor(
  value: Pick<IntegrationConfig, 'MESSAGING_TRANSPORT' | 'TWILIO_API_KEY' | 'TWILIO_API_SECRET'>,
): readonly string[] {
  if (value.MESSAGING_TRANSPORT === 'twilio') return twilioKeysFor(value)
  if (value.MESSAGING_TRANSPORT === 'msegat') return MSEGAT_KEYS
  if (value.MESSAGING_TRANSPORT === 'smsgate') return SMSGATE_KEYS
  return MESSAGING_KEYS
}
export const WHATSAPP_KEYS = ['WHATSAPP_PROVIDER_URL', 'WHATSAPP_PUBLIC_ID', 'WHATSAPP_SECRET'] as const
/** What `WHATSAPP_CODES_TRANSPORT=twilio` needs, on the credential the
 *  deployment picked. `TWILIO_FROM` is the SMS number, so it is not here. */
export function twilioWhatsappKeysFor(
  value: Pick<IntegrationConfig, 'TWILIO_API_KEY' | 'TWILIO_API_SECRET'>,
): readonly string[] {
  return [
    ...twilioKeysFor(value).filter((key) => key !== 'TWILIO_FROM'),
    'TWILIO_WHATSAPP_FROM',
    'TWILIO_WHATSAPP_OTP_CONTENT_SID_AR',
    'TWILIO_WHATSAPP_OTP_CONTENT_SID_EN',
  ]
}

/** The WhatsApp key list a deployment is held to for one-time codes. */
export function whatsappCodeKeysFor(
  value: Pick<IntegrationConfig, 'WHATSAPP_CODES_TRANSPORT' | 'TWILIO_API_KEY' | 'TWILIO_API_SECRET'>,
): readonly string[] {
  return value.WHATSAPP_CODES_TRANSPORT === 'twilio' ? twilioWhatsappKeysFor(value) : WHATSAPP_KEYS
}
export const EMAIL_KEYS = ['SMTP_HOST', 'EMAIL_FROM', 'APP_PUBLIC_URL'] as const
export const S3_KEYS = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const

function missingOf(value: Record<string, unknown>, keys: readonly string[]): string[] {
  return keys.filter((key) => !String(value[key] ?? '').trim())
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
  /* The public origin is the base an emailed link is built from, so it must be
   * an absolute URL with no query or fragment of its own. The structural rules
   * hold everywhere; https and a reachable host are production's. */
  const publicUrl = value.APP_PUBLIC_URL
  if (publicUrl) {
    const baseProblem = publicBaseUrlProblem(publicUrl)
    if (baseProblem) {
      throw new Error(`APP_PUBLIC_URL ${baseProblem}. It is the base a customer link is built from.`)
    }
    if (source.NODE_ENV === 'production') {
      const hostProblem = publicHostProblem(publicUrl)
      if (hostProblem) {
        throw new Error(`APP_PUBLIC_URL ${hostProblem}. A production link must reach a customer, not this machine.`)
      }
      const schemeProblem = publicBaseUrlProblem(publicUrl, { requireHttps: true })
      if (schemeProblem) {
        throw new Error(`APP_PUBLIC_URL ${schemeProblem}.`)
      }
    }
  }
  const zatcaMissing: string[] = []
  if (value.ZATCA_MODE !== 'off') {
    if (!/^[A-Za-z0-9+/]{43}=$/.test(value.ZATCA_KEY_ENCRYPTION_KEY.trim())) zatcaMissing.push('ZATCA_KEY_ENCRYPTION_KEY')
    if (!zatcaBaseUrl(value)) zatcaMissing.push('ZATCA_API_BASE')
  }
  const payments = missingOf(value, PAYMENT_KEYS)
  /* The SMS key list follows the selected provider. WhatsApp campaigns stay
   * Unifonic-only: the Twilio, Msegat and SMSGate clients send plain SMS.
   * WhatsApp *codes* have their own selector, `WHATSAPP_CODES_TRANSPORT`. */
  const smsTransport =
    value.MESSAGING_TRANSPORT === 'unifonic' ||
    value.MESSAGING_TRANSPORT === 'twilio' ||
    value.MESSAGING_TRANSPORT === 'msegat' ||
    value.MESSAGING_TRANSPORT === 'smsgate'
  const messaging = missingOf(value, smsKeysFor(value))
  const whatsapp = missingOf(value, WHATSAPP_KEYS)
  const twilioCodes = value.WHATSAPP_CODES_TRANSPORT === 'twilio'
  const twilioWhatsapp = missingOf(value, twilioWhatsappKeysFor(value))
  const email = missingOf(value, EMAIL_KEYS)
  const s3 = missingOf(value, S3_KEYS)
  return {
    ...value,
    zatcaConfigured: value.ZATCA_MODE !== 'off' && zatcaMissing.length === 0,
    zatcaMissing,
    /* Computed: the live adapter ships (`integrations/obd.ts`), so the
     * transport and both credentials together decide. Anything less keeps the
     * bridge unconfigured and device commands refusing with 503. */
    obdConfigured:
      value.OBD_TRANSPORT === 'live' && Boolean(value.OBD_BRIDGE_URL.trim() && value.OBD_BRIDGE_TOKEN.trim()),
    messagingConfigured: smsTransport && messaging.length === 0,
    whatsappConfigured:
      value.MESSAGING_TRANSPORT === 'unifonic' && messaging.length === 0 && whatsapp.length === 0,
    twilioWhatsappConfigured: twilioCodes && smsTransport && messaging.length === 0 && twilioWhatsapp.length === 0,
    paymentsConfigured: value.PAYMENT_GATEWAY === 'moyasar' && payments.length === 0,
    emailConfigured: value.EMAIL_TRANSPORT === 'smtp' && email.length === 0,
    s3Configured: value.STORAGE_DRIVER === 's3' && s3.length === 0,
    missing: {
      payments: value.PAYMENT_GATEWAY === 'moyasar' ? payments : [],
      messaging: smsTransport ? messaging : [],
      whatsapp: value.MESSAGING_TRANSPORT === 'unifonic' ? whatsapp : [],
      whatsappCodes: twilioCodes ? twilioWhatsapp : value.MESSAGING_TRANSPORT === 'unifonic' ? whatsapp : [],
      email: value.EMAIL_TRANSPORT === 'smtp' ? email : [],
      s3: value.STORAGE_DRIVER === 's3' ? s3 : [],
    },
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
    /* No live TecDoc adapter exists, so this is false whatever the transport. */
    tecdocConfigured: false,
    vinServiceConfigured: value.VIN_SERVICE_TRANSPORT === 'nhtsa' && Boolean(value.NHTSA_VPIC_API_BASE.trim()),
  }
}
