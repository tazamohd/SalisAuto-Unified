/** MVP-16 — the contract behind the SystemIntegrations screen.
 *
 *  The screen shows one row per adapter `GET /diagnostics/integrations`
 *  reports, and every row carries two things the screen trusts: a `configured`
 *  flag, which becomes its "Live" badge, and a `state` string it prints
 *  verbatim. Two ways that pair can lie, and both are invisible until a
 *  deployment actually uses the row:
 *
 *  1. **An adapter reports itself configured while no implementation exists
 *     behind it.** The screen badges that "Live" and the operator believes a
 *     third-party connection that refuses at runtime. This is the regression
 *     the whole MVP-16 seam exists to stop. Its strongest form — the
 *     environment refusing the value outright — belongs to an adapter that
 *     does not ship, and the card tokeniser and vision QC still test it that
 *     way. The OBD bridge shipped a live adapter (MVP-16 §5.1), so its
 *     guarantee moved to the computed flag: `OBD_TRANSPORT=live` is accepted,
 *     but `obdConfigured` is true only with the bridge URL *and* token
 *     present, and a live selection without them keeps the row unconfigured
 *     and the bridge refusing like the default.
 *
 *  2. **The state string and the flag disagree** — a row that says "live" while
 *     its `configured` is false. The screen derives its badge from the flag
 *     and prints the string, so a contradiction shows up as a "Live" badge
 *     above a line that says otherwise.
 *
 *  These assertions are about the status builders themselves, so they hold
 *  whatever the environment holds. The id vocabulary is pinned here too: the
 *  screen names adapters from its own map, and an id the endpoint reports that
 *  the screen does not know renders as a raw id (see
 *  `app/tests/system-integrations.test.tsx`, which pins the screen's side of
 *  the same list).
 */
import { describe, expect, it } from 'vitest'
import { loadIntegrationConfig } from '../src/integrations/config'
import { liveObdBridge, mockObdBridge, obdBridgeFor, obdStatus, unconfiguredObdBridge } from '../src/integrations/obd'
import { messagingStatus, type MessagingTransport } from '../src/integrations/messaging'
import { paymentsStatus, type PaymentGateway } from '../src/integrations/payments'
import { emailStatus, type EmailSender } from '../src/integrations/email'
import { storageStatus, type MediaStore } from '../src/storage/media'
import { pushStatus, type PushTransport } from '../src/notifications/push'

/** A deployment with every credential each adapter could want. The point is
 *  not that it works — it is that having the keys is NOT what makes an
 *  adapter real, so the assertions below still hold with it set. */
const EVERYTHING_SET = {
  /* The OBD bridge's live transport ships (`integrations/obd.ts`), so a fully
   * wired deployment selects it with both of its credentials. */
  OBD_TRANSPORT: 'live',
  OBD_BRIDGE_URL: 'https://obd.example.internal',
  OBD_BRIDGE_TOKEN: 'bridge-token',
  MESSAGING_TRANSPORT: 'unifonic',
  MESSAGING_PROVIDER_URL: 'https://sms.example.internal',
  MESSAGING_PROVIDER_TOKEN: 'token',
  MESSAGING_SENDER_ID: 'salis',
  MESSAGING_WEBHOOK_SECRET: 'secret',
  WHATSAPP_PROVIDER_URL: 'https://wa.example.internal',
  WHATSAPP_PUBLIC_ID: 'id',
  WHATSAPP_SECRET: 'secret',
  PAYMENT_GATEWAY: 'moyasar',
  MOYASAR_SECRET_KEY: 'key',
  MOYASAR_PUBLISHABLE_KEY: 'key',
  MOYASAR_WEBHOOK_SECRET: 'secret',
  PAYMENT_CALLBACK_URL: 'https://example.internal/callback',
  EMAIL_TRANSPORT: 'smtp',
  SMTP_HOST: 'smtp.example.internal',
  EMAIL_FROM: 'no-reply@example.internal',
  APP_PUBLIC_URL: 'https://example.internal',
  STORAGE_DRIVER: 's3',
  S3_BUCKET: 'media',
  S3_ACCESS_KEY_ID: 'id',
  S3_SECRET_ACCESS_KEY: 'secret',
  PUSH_TRANSPORT: 'live',
  FCM_PROJECT_ID: 'project',
  FCM_CLIENT_EMAIL: 'fcm@example.internal',
  FCM_PRIVATE_KEY: 'key',
  APNS_KEY_ID: 'key',
  APNS_TEAM_ID: 'team',
  APNS_PRIVATE_KEY: 'key',
  APNS_BUNDLE_ID: 'id',
  APNS_ENVIRONMENT: 'sandbox',
} as NodeJS.ProcessEnv

/** The transports the builders read. Each mirrors the real transport the
 *  factory produces: `name` is the transport in force, `configured` whether it
 *  can actually reach a provider. They are paired with the environment that
 *  would select them, because that pairing is what production does. */
const MOCK_MESSAGING = { name: 'mock', configured: false } as unknown as MessagingTransport
const UNIFONIC_MESSAGING = { name: 'unifonic', configured: true } as unknown as MessagingTransport
const MOCK_GATEWAY = { name: 'mock', configured: false } as unknown as PaymentGateway
const MOYASAR_GATEWAY = { name: 'moyasar', configured: true } as unknown as PaymentGateway
const MOCK_SENDER = { name: 'mock', configured: false } as unknown as EmailSender
const SMTP_SENDER = { name: 'smtp', configured: true } as unknown as EmailSender
const LOCAL_STORE = { driver: 'local' } as unknown as MediaStore
const S3_STORE = { driver: 's3' } as unknown as MediaStore
const MOCK_PUSH = { name: 'mock', configured: false } as unknown as PushTransport
const LIVE_PUSH = { name: 'live', configured: true } as unknown as PushTransport

/** The live OBD bridge the fully-wired environment selects. Its `fetch` is
 * never used here — only `name` and `configured` reach a status row. */
const LIVE_OBD = liveObdBridge(loadIntegrationConfig({ OBD_TRANSPORT: 'live', OBD_BRIDGE_URL: 'https://obd.example.internal', OBD_BRIDGE_TOKEN: 'bridge-token' }))

type Row = { id: string; configured: boolean; state: string }

/** Every row the endpoint can produce for a default deployment. */
function defaultRows(): Row[] {
  const config = loadIntegrationConfig({})
  return [
    obdStatus(config, unconfiguredObdBridge),
    obdStatus(config, mockObdBridge),
    messagingStatus(config, MOCK_MESSAGING),
    paymentsStatus(config, MOCK_GATEWAY),
    emailStatus(config, MOCK_SENDER),
    storageStatus(config, LOCAL_STORE),
    pushStatus(config, MOCK_PUSH),
  ]
}

/** Every row the endpoint can produce for a fully-wired deployment, with each
 *  transport paired with the environment that selects it. */
function wiredRows(): Row[] {
  const config = loadIntegrationConfig(EVERYTHING_SET)
  return [
    obdStatus(config, LIVE_OBD),
    messagingStatus(config, UNIFONIC_MESSAGING),
    paymentsStatus(config, MOYASAR_GATEWAY),
    emailStatus(config, SMTP_SENDER),
    storageStatus(config, S3_STORE),
    pushStatus(config, LIVE_PUSH),
  ]
}

describe('an adapter with no implementation is never reported as configured', () => {
  it('keeps refusing a live transport for the card tokeniser and vision QC', () => {
    /* The strongest form of the guarantee, for the adapters that still ship
     * nothing: there is no environment that can select them as live, because
     * the environment refuses the value outright. */
    expect(() => loadIntegrationConfig({ PAYMENT_TOKENISER_TRANSPORT: 'live' })).toThrow(/PAYMENT_TOKENISER_TRANSPORT/)
    expect(() => loadIntegrationConfig({ VISION_QC_TRANSPORT: 'live' })).toThrow(/VISION_QC_TRANSPORT/)
  })

  it('configures the OBD bridge only when live is selected with both credentials', () => {
    /* The live adapter ships (MVP-16 §5.1), so the schema accepts the value —
     * and the guarantee becomes the computed flag. Having the keys is not what
     * makes it live either: only the transport *and* both keys together. */
    expect(loadIntegrationConfig({ OBD_TRANSPORT: 'live' }).obdConfigured).toBe(false)
    expect(loadIntegrationConfig({ OBD_TRANSPORT: 'live', OBD_BRIDGE_URL: 'https://obd.example.internal' }).obdConfigured).toBe(false)
    const wired = loadIntegrationConfig({ OBD_TRANSPORT: 'live', OBD_BRIDGE_URL: 'https://obd.example.internal', OBD_BRIDGE_TOKEN: 'bridge-token' })
    expect(wired.obdConfigured).toBe(true)
  })

  it('keeps their configured flags false however the environment is set', () => {
    for (const source of [{}, EVERYTHING_SET]) {
      const config = loadIntegrationConfig(source)
      expect(config.paymentTokeniserConfigured).toBe(false)
      expect(config.visionConfigured).toBe(false)
    }
    /* The OBD flag stays false in the default deployment, whatever else is
     * set, because the default transport is not live. */
    expect(loadIntegrationConfig({}).obdConfigured).toBe(false)
  })

  it('keeps the OBD row unconfigured when live is selected without the bridge credentials', () => {
    const config = loadIntegrationConfig({ OBD_TRANSPORT: 'live', OBD_BRIDGE_TOKEN: 'bridge-token' })
    const row = obdStatus(config, obdBridgeFor(config))
    expect(row.configured).toBe(false)
    expect(row.state).not.toMatch(/\blive\b/)
    expect(row.state).toContain('OBD_BRIDGE_URL')
  })

  it('configures nothing in a default deployment', () => {
    const config = loadIntegrationConfig({})
    expect(config.messagingConfigured).toBe(false)
    expect(config.paymentsConfigured).toBe(false)
    expect(config.emailConfigured).toBe(false)
    expect(config.s3Configured).toBe(false)
    expect(config.fcmConfigured).toBe(false)
    expect(config.apnsConfigured).toBe(false)
  })
})

describe('the state string and the configured flag never contradict each other', () => {
  it('never prints a live state on a row that is not configured', () => {
    /* The screen badges from the flag and prints the string side by side. A row
     * that says "live" while its flag is false is a contradiction the operator
     * sees on one card. */
    for (const rows of [defaultRows(), wiredRows()]) {
      for (const row of rows) {
        if (!row.configured) {
          expect(row.state, `${row.id} says live but is not configured`).not.toMatch(/\blive\b/)
        }
      }
    }
  })

  it('leaves a configured row naming the provider it reaches', () => {
    for (const row of wiredRows()) {
      if (row.configured) {
        expect(row.state, `${row.id} is configured but says nothing about it`).toBeTruthy()
        expect(row.id, 'a row has no id').toBeTruthy()
      }
    }
  })
})

describe('the endpoint speaks one id vocabulary', () => {
  it('reports the ids the screen names', () => {
    /* The ids below are the vocabulary `GET /diagnostics/integrations`
     * reports. The screen has a label for each; an id it does not know renders
     * as a raw id. The seventh, `otp_sms`, is built inside the route
     * (`otpStatus` in `server/src/routes/obd.ts`) rather than exported, so it
     * is pinned from the screen's side instead. */
    const ids = new Set([...defaultRows(), ...wiredRows()].map((row) => row.id))
    for (const id of ['obd', 'messaging', 'payments', 'email', 'storage', 'push']) {
      expect(ids.has(id), `${id} is missing from the endpoint`).toBe(true)
    }
  })

  it('gives every row a state a reader can act on', () => {
    for (const row of [...defaultRows(), ...wiredRows()]) {
      expect(row.state, `${row.id} has no state`).toBeTruthy()
    }
  })
})
