/** Who a text or WhatsApp message may reach outside production.
 *
 *  Stage and delivery run the same live SMS clients production does, against
 *  records that may carry real people's numbers. So everywhere but
 *  `APP_ENV=production`, a live client sends only to the numbers named in
 *  `MESSAGING_TEST_RECIPIENTS` and refuses every other one, before the provider
 *  is called. An empty list refuses them all: connecting a provider never opens
 *  the environment to customers by itself.
 *
 *  The check wraps the provider client (`smsClientFor`, and
 *  `whatsappCodeClientFor` for WhatsApp codes through Twilio), below every sender —
 *  one-time codes, approval links, reminders, campaigns, automation — so a new
 *  sender cannot forget it. A refused message is thrown, never reported as
 *  sent, and its ledger row is marked failed with the reason. A route that
 *  issues a one-time code asks first (`assertCanDeliver` in `auth/otp.ts`), so
 *  a refused number leaves neither a code nor a ledger row.
 *
 *  Production has no list. `recipientPolicyFor` refuses to boot when one is
 *  set there, because a customer's message silently held back would be the
 *  worse fault.
 *
 *  Not covered: email, which goes by SMTP, and the separate Twilio Verify
 *  service under `python/`, which has its own credentials. */
import type { AppEnv } from '../env'
import { ApiError } from '../http/errors'
import type { IntegrationConfig } from './config'
import type { FetchLike } from './http'
import {
  msegatClient,
  normalizeMsisdn,
  smsgateClient,
  twilioClient,
  twilioWhatsAppCodes,
  unifonicClient,
  type UnifonicClient,
  type WhatsAppCodeClient,
} from './messaging'

/** `null` means unrestricted, which only production is. */
export type RecipientPolicy = ReadonlySet<string> | null

export class RecipientNotAllowed extends ApiError {
  constructor() {
    const messages = {
      en: 'This is a test environment, and this number is not on its list of approved test numbers. Nothing was sent.',
      ar: 'هذه بيئة اختبار، وهذا الرقم ليس ضمن أرقام الاختبار المعتمدة. لم تُرسَل أي رسالة.',
    }
    super('external_dependency_unavailable', messages.en, {
      messages,
      detail: { reason: 'recipient_not_on_test_list', setting: 'MESSAGING_TEST_RECIPIENTS' },
    })
    this.name = 'RecipientNotAllowed'
  }
}

export function recipientPolicyFor(
  config: Pick<IntegrationConfig, 'MESSAGING_TEST_RECIPIENTS'>,
  appEnv: AppEnv,
): RecipientPolicy {
  const entries = config.MESSAGING_TEST_RECIPIENTS.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  if (appEnv === 'production') {
    if (entries.length > 0) {
      throw new Error(
        'MESSAGING_TEST_RECIPIENTS must be empty with APP_ENV=production: production messages every customer, and a test list would hold their messages back.',
      )
    }
    return null
  }
  return new Set(
    entries.map((entry, index) => {
      const number = normalizeMsisdn(entry)
      /* By position: a phone number does not belong in a boot log. */
      if (!number) throw new Error(`MESSAGING_TEST_RECIPIENTS: entry ${index + 1} is not a phone number.`)
      return number
    }),
  )
}

const refuseUnlisted = (policy: ReadonlySet<string>) => (to: string) => {
  const number = normalizeMsisdn(to)
  if (!number || !policy.has(number)) throw new RecipientNotAllowed()
}

/** The same client, refusing any number the policy does not name. */
export function restrictRecipients(client: UnifonicClient, policy: RecipientPolicy): UnifonicClient {
  if (policy === null) return client
  const assertAllowed = refuseUnlisted(policy)
  const { verify } = client
  return {
    provider: client.provider,
    whatsapp: client.whatsapp,
    testRecipients: policy.size,
    assertRecipient: assertAllowed,
    async sendSms(to, body) {
      assertAllowed(to)
      return client.sendSms(to, body)
    },
    async sendWhatsAppTemplate(to, template, locale, params) {
      assertAllowed(to)
      return client.sendWhatsAppTemplate(to, template, locale, params)
    },
    ...(verify
      ? {
          verify: {
            async send(to, code, locale) {
              assertAllowed(to)
              return verify.send(to, code, locale)
            },
            approve: (messageId) => verify.approve(messageId),
            cancel: (messageId) => verify.cancel(messageId),
          },
        }
      : {}),
  }
}

/** The live client behind `MESSAGING_TRANSPORT`, held to the environment's
 *  recipient policy, or null when no provider is fully configured. The one
 *  place the app builds an SMS client. */
export function smsClientFor(
  config: IntegrationConfig,
  policy: RecipientPolicy,
  fetchImpl: FetchLike = fetch,
): UnifonicClient | null {
  if (!config.messagingConfigured) return null
  const build = {
    unifonic: unifonicClient,
    twilio: twilioClient,
    msegat: msegatClient,
    smsgate: smsgateClient,
  }[config.MESSAGING_TRANSPORT as 'unifonic' | 'twilio' | 'msegat' | 'smsgate']
  return restrictRecipients(build(config, fetchImpl), policy)
}

/** The client behind `WHATSAPP_CODES_TRANSPORT=twilio`, held to the same
 *  policy, or null when it is not selected or not fully configured. The one
 *  place the app builds a WhatsApp code client. */
export function whatsappCodeClientFor(
  config: IntegrationConfig,
  policy: RecipientPolicy,
  fetchImpl: FetchLike = fetch,
): WhatsAppCodeClient | null {
  if (!config.twilioWhatsappConfigured) return null
  const client = twilioWhatsAppCodes(config, fetchImpl)
  if (policy === null) return client
  const assertAllowed = refuseUnlisted(policy)
  return {
    provider: client.provider,
    async sendCode(to, code, locale) {
      assertAllowed(to)
      return client.sendCode(to, code, locale)
    },
  }
}
