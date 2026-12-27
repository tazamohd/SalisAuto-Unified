/** One-time codes on each delivery channel the app's picker offers — SMS,
 *  WhatsApp and email — through the live transport, with the providers faked
 *  at their client boundary so no database or network is needed.
 *
 *  What is pinned, per channel:
 *
 *   - a configured channel sends through its own provider, and only that one;
 *   - picking a channel is honoured even when the deployment's default
 *     (`OTP_SMS_CHANNEL`) is the other phone channel;
 *   - an unconfigured channel refuses with `TransportUnavailable` naming the
 *     keys it needs, never falling back to a channel the person did not pick;
 *   - `deliverableChannels` — what `GET /auth/providers` reports — matches
 *     exactly what `send` would accept.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, assertCanDeliver, deliverableChannels } from '../src/auth/otp'
import { loadIntegrationConfig } from '../src/integrations/config'
import type { EmailMessage, EmailSender } from '../src/integrations/email'
import {
  MessagingUnavailable,
  createSmsSender,
  type MessageLedger,
  type UnifonicClient,
} from '../src/integrations/messaging'
import { liveOtpTransport } from '../src/integrations/otp-delivery'

const SMS_ENV = {
  MESSAGING_TRANSPORT: 'unifonic',
  MESSAGING_PROVIDER_URL: 'https://unifonic.invalid',
  MESSAGING_PROVIDER_TOKEN: 'app-sid',
  MESSAGING_SENDER_ID: 'SALISAUTO',
  MESSAGING_WEBHOOK_SECRET: 'webhook-secret',
}
const WHATSAPP_ENV = {
  WHATSAPP_PROVIDER_URL: 'https://unifonic.invalid',
  WHATSAPP_PUBLIC_ID: 'wa-public',
  WHATSAPP_SECRET: 'wa-secret',
}
const EMAIL_ENV = {
  EMAIL_TRANSPORT: 'smtp',
  SMTP_HOST: 'smtp.invalid',
  EMAIL_FROM: '"SALIS AUTO" <no-reply@salisauto.test>',
  APP_PUBLIC_URL: 'https://app.salisauto.test',
}

function fakeUnifonic(whatsapp: boolean) {
  const sms: { to: string; body: string }[] = []
  const templates: { to: string; template: string; params: string[] }[] = []
  const client: UnifonicClient = {
    whatsapp,
    async sendSms(to, body) {
      sms.push({ to, body })
      return { messageId: `sms-${sms.length}` }
    },
    async sendWhatsAppTemplate(to, template, _locale, params) {
      templates.push({ to, template, params })
      return { messageId: `wa-${templates.length}` }
    },
  }
  return { client, sms, templates }
}

function fakeLedger() {
  const reserved: { channel: string; recipient: string }[] = []
  const ledger: MessageLedger = {
    async reserve(input) {
      reserved.push({ channel: input.channel, recipient: input.recipient })
      return `row-${reserved.length}`
    },
    async markSent() {},
    async markFailed() {},
    async applyReport() {
      return false
    },
  }
  return { ledger, reserved }
}

function fakeEmail(configured: boolean) {
  const sent: EmailMessage[] = []
  const email: EmailSender = {
    name: configured ? 'smtp' : 'unconfigured',
    configured,
    async send(message) {
      sent.push(message)
      return { messageId: `mail-${sent.length}`, mock: false }
    },
  }
  return { email, sent }
}

function build(env: Record<string, string>, opts: { emailConfigured?: boolean } = {}) {
  const integration = loadIntegrationConfig(env)
  const auth = loadAuthConfig({})
  const unifonic = fakeUnifonic(integration.whatsappConfigured)
  const { ledger, reserved } = fakeLedger()
  const { email, sent: mail } = fakeEmail(opts.emailConfigured ?? integration.emailConfigured)
  const transport = liveOtpTransport({
    sms: integration.messagingConfigured ? createSmsSender(integration, unifonic.client, ledger) : null,
    email,
    integration,
    auth,
  })
  return { transport, unifonic, reserved, mail }
}

const PHONE = '+966551234567'

describe('SMS channel', () => {
  it('sends the code as a text message through Unifonic SMS', async () => {
    const { transport, unifonic, reserved } = build({ ...SMS_ENV })
    await transport.send({ channel: 'sms', destination: PHONE, code: '123456', purpose: 'login', via: 'sms', locale: 'en' })
    expect(unifonic.sms).toHaveLength(1)
    expect(unifonic.sms[0]).toMatchObject({ to: '966551234567' })
    expect(unifonic.sms[0]?.body).toContain('123456')
    expect(unifonic.templates).toHaveLength(0)
    expect(reserved).toEqual([{ channel: 'sms', recipient: '966551234567' }])
  })

  it('honours a pick of SMS even when the deployment defaults phone codes to WhatsApp', async () => {
    const { transport, unifonic } = build({ ...SMS_ENV, ...WHATSAPP_ENV, OTP_SMS_CHANNEL: 'whatsapp' })
    await transport.send({ channel: 'sms', destination: PHONE, code: '654321', via: 'sms' })
    expect(unifonic.sms).toHaveLength(1)
    expect(unifonic.templates).toHaveLength(0)
  })

  it('refuses, naming the Unifonic keys, when SMS is not configured', async () => {
    const { transport } = build({ ...EMAIL_ENV })
    expect(transport.canSend?.('sms', 'sms')).toBe(false)
    await expect(transport.send({ channel: 'sms', destination: PHONE, code: '111111', via: 'sms' })).rejects.toThrow(
      TransportUnavailable,
    )
    await expect(
      transport.send({ channel: 'sms', destination: PHONE, code: '111111', via: 'sms' }),
    ).rejects.toMatchObject({ detail: expect.stringContaining('MESSAGING_PROVIDER_TOKEN') })
  })
})

describe('WhatsApp channel', () => {
  it('sends the code as the approved WhatsApp OTP template', async () => {
    const { transport, unifonic, reserved } = build({ ...SMS_ENV, ...WHATSAPP_ENV, WHATSAPP_OTP_TEMPLATE: 'salis_login_code' })
    await transport.send({ channel: 'sms', destination: PHONE, code: '424242', purpose: 'login', via: 'whatsapp' })
    expect(unifonic.templates).toEqual([{ to: '966551234567', template: 'salis_login_code', params: ['424242'] }])
    expect(unifonic.sms).toHaveLength(0)
    expect(reserved).toEqual([{ channel: 'whatsapp', recipient: '966551234567' }])
  })

  it('refuses a WhatsApp pick with no WhatsApp credentials instead of sending an SMS', async () => {
    const { transport, unifonic } = build({ ...SMS_ENV })
    expect(transport.canSend?.('sms', 'whatsapp')).toBe(false)
    let refusal: unknown
    try {
      assertCanDeliver(transport, 'sms', PHONE, 'whatsapp')
    } catch (error) {
      refusal = error
    }
    expect(refusal).toBeInstanceOf(TransportUnavailable)
    expect((refusal as TransportUnavailable).detail).toContain('whatsapp codes')
    const refused = transport.send({ channel: 'sms', destination: PHONE, code: '424242', via: 'whatsapp' })
    await expect(refused).rejects.toThrow(TransportUnavailable)
    await expect(
      transport.send({ channel: 'sms', destination: PHONE, code: '424242', via: 'whatsapp' }),
    ).rejects.toMatchObject({ detail: expect.stringContaining('WHATSAPP_PUBLIC_ID') })
    expect(unifonic.sms).toHaveLength(0)
    expect(unifonic.templates).toHaveLength(0)
  })

  it('makes the SMS sender itself refuse WhatsApp without credentials', async () => {
    const integration = loadIntegrationConfig({ ...SMS_ENV })
    const unifonic = fakeUnifonic(false)
    const sender = createSmsSender(integration, unifonic.client, fakeLedger().ledger)
    expect(sender.whatsapp).toBe(false)
    await expect(
      sender.sendOtp({ to: PHONE, code: '1', purpose: 'login', locale: 'ar', ttlMinutes: 10, via: 'whatsapp' }),
    ).rejects.toThrow(MessagingUnavailable)
    expect(unifonic.sms).toHaveLength(0)
  })
})

describe('email channel', () => {
  it('sends the code in the OTP email template over SMTP', async () => {
    const { transport, mail, unifonic } = build({ ...SMS_ENV, ...EMAIL_ENV })
    await transport.send({ channel: 'email', destination: 'owner@example.sa', code: '777777', locale: 'ar' })
    expect(mail).toHaveLength(1)
    expect(mail[0]).toMatchObject({ to: 'owner@example.sa', locale: 'ar', template: { kind: 'otp', code: '777777' } })
    expect(unifonic.sms).toHaveLength(0)
  })

  it('refuses, naming the SMTP keys, when email is not configured', async () => {
    const { transport } = build({ ...SMS_ENV }, { emailConfigured: false })
    expect(transport.canSend?.('email')).toBe(false)
    await expect(
      transport.send({ channel: 'email', destination: 'owner@example.sa', code: '777777' }),
    ).rejects.toMatchObject({ name: 'TransportUnavailable', detail: expect.stringContaining('SMTP_HOST') })
  })
})

describe('what the picker is told (deliverableChannels)', () => {
  it('reports each channel exactly as configured', () => {
    expect(deliverableChannels(build({}).transport)).toEqual({ sms: false, whatsapp: false, email: false })
    expect(deliverableChannels(build({ ...SMS_ENV }).transport)).toEqual({ sms: true, whatsapp: false, email: false })
    expect(deliverableChannels(build({ ...SMS_ENV, ...WHATSAPP_ENV }).transport)).toEqual({
      sms: true,
      whatsapp: true,
      email: false,
    })
    expect(deliverableChannels(build({ ...EMAIL_ENV }).transport)).toEqual({ sms: false, whatsapp: false, email: true })
  })
})
