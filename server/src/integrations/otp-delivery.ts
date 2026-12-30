/** `OTP_TRANSPORT=live` — one-time codes and recovery links delivered by the
 *  real providers, one channel at a time.
 *
 *  | channel  | provider                | message                          |
 *  |----------|-------------------------|----------------------------------|
 *  | `sms`    | Unifonic SMS / WhatsApp, or Twilio / Msegat SMS, | the code, AR/EN template; `via` |
 *  |          | with WhatsApp by Twilio beside any of them |                             |
 *  |          |                         | picks SMS or WhatsApp per send   |
 *  | `email`  | SMTP                    | the code                         |
 *  | `reset`  | SMTP                    | a link to `/reset-password`      |
 *  | `invite` | SMTP                    | a link to `/invite-acceptance`   |
 *
 *  Each channel works only when its own provider is configured. A phone code
 *  with no messaging provider throws `TransportUnavailable` — the 503 every OTP
 *  route already maps — even while email works, rather than falling back to a
 *  channel the recipient did not ask for.
 */
import { TransportUnavailable, type OtpTransport } from '../auth/otp'
import type { AuthConfig } from '../auth/config'
import { ApiError } from '../http/errors'
import { EMAIL_KEYS, WHATSAPP_KEYS, smsKeysFor, twilioWhatsappKeysFor, type IntegrationConfig } from './config'
import type { EmailSender } from './email'
import type { SmsSender } from './messaging'
import { REGISTERED_CODE_MINUTES } from './templates'
import { RecipientNotAllowed } from './test-recipients'

/** Refuses a configuration whose live texts would state the wrong lifetime:
 *  the registered SMS wording says 10 minutes and cannot follow the setting.
 *  Called by `loadConfig`, before the process opens a database connection. */
export function assertRegisteredCodeLifetime(auth: AuthConfig, integration: IntegrationConfig): void {
  const textsAreLive = auth.OTP_TRANSPORT === 'live' && integration.messagingConfigured
  if (!textsAreLive || auth.OTP_TTL_MINUTES === REGISTERED_CODE_MINUTES) return
  throw new Error(
    `OTP_TTL_MINUTES is ${auth.OTP_TTL_MINUTES}, but it must be ${REGISTERED_CODE_MINUTES} while OTP_TRANSPORT=live sends texts: ` +
      `the SMS wording registered with the provider says a code is valid for ${REGISTERED_CODE_MINUTES} minutes. ` +
      `Set OTP_TTL_MINUTES=${REGISTERED_CODE_MINUTES} or remove it.`,
  )
}

export function liveOtpTransport(input: {
  sms: SmsSender | null
  email: EmailSender | null
  integration: IntegrationConfig
  auth: AuthConfig
}): OtpTransport {
  const { sms, email, integration, auth } = input
  const base = integration.APP_PUBLIC_URL.replace(/\/+$/, '')
  /* Refusals name the transport actually selected: `MESSAGING_TRANSPORT=twilio`
   * must not be told to set `unifonic`. */
  const twilio = integration.MESSAGING_TRANSPORT === 'twilio'
  const smsgate = integration.MESSAGING_TRANSPORT === 'smsgate'
  const msegat = integration.MESSAGING_TRANSPORT === 'msegat'
  const smsProvider = twilio ? 'twilio' : msegat ? 'msegat' : smsgate ? 'smsgate' : 'unifonic'
  const smsKeys = (integration.missing.messaging.length ? integration.missing.messaging : smsKeysFor(integration)).join(', ')

  const needEmail = (): EmailSender => {
    if (!email || (!email.configured && email.name !== 'mock')) {
      throw new TransportUnavailable(
        `Email delivery needs EMAIL_TRANSPORT=smtp and ${(integration.missing.email.length ? integration.missing.email : EMAIL_KEYS).join(', ')}.`,
      )
    }
    return email
  }

  /* Provider refusals (timeouts, bad credentials) surface as the transport
   * being unavailable, which is what they are from the caller's side. */
  const asTransportFailure = (error: unknown): never => {
    /* A test environment held it back: the provider is there, and the refusal
     * already says why in both languages. */
    if (error instanceof RecipientNotAllowed) throw error
    if (error instanceof ApiError && error.code === 'external_dependency_unavailable') {
      throw new TransportUnavailable(error.message)
    }
    throw error
  }

  return {
    name: 'live',
    configured: Boolean(sms) || Boolean(email?.configured),
    /* Mirrors the refusals in `send`: phone codes need the SMS sender, every
     * other channel goes by email and needs `needEmail` to pass. */
    canSend: (channel, via) =>
      channel === 'sms'
        ? Boolean(sms) && (via !== 'whatsapp' || Boolean(sms?.whatsapp))
        : Boolean(email && (email.configured || email.name === 'mock')),
    assertRecipient: (channel, destination) => {
      if (channel === 'sms') sms?.assertRecipient?.(destination)
    },
    async codeUsed(destination) {
      await sms?.confirmOtp(destination)
    },
    async send(message) {
      const locale = message.locale ?? integration.MESSAGING_DEFAULT_LOCALE
      if (message.channel === 'sms') {
        if (!sms) {
          throw new TransportUnavailable(
            `Phone codes need MESSAGING_TRANSPORT=${smsProvider} and ${smsKeys}.`,
          )
        }
        if (message.via === 'whatsapp' && !sms.whatsapp) {
          if (integration.WHATSAPP_CODES_TRANSPORT === 'twilio') {
            throw new TransportUnavailable(
              `WhatsApp codes through Twilio need ${(integration.missing.whatsappCodes.length ? integration.missing.whatsappCodes : twilioWhatsappKeysFor(integration)).join(', ')}.`,
            )
          }
          if (twilio || msegat || smsgate) {
            throw new TransportUnavailable(
              `WhatsApp codes are not available through the ${twilio ? 'Twilio SMS adapter' : msegat ? 'Msegat SMS adapter' : 'SMSGate test gateway'}. Pick a text message, ` +
                `set WHATSAPP_CODES_TRANSPORT=twilio with ${twilioWhatsappKeysFor(integration).join(', ')}, ` +
                `or use MESSAGING_TRANSPORT=unifonic with ${WHATSAPP_KEYS.join(', ')} and an approved WHATSAPP_OTP_TEMPLATE.`,
            )
          }
          throw new TransportUnavailable(
            `WhatsApp codes need ${(integration.missing.whatsapp.length ? integration.missing.whatsapp : WHATSAPP_KEYS).join(', ')} ` +
              'and an approved WhatsApp OTP template (WHATSAPP_OTP_TEMPLATE).',
          )
        }
        await sms
          .sendOtp({
            to: message.destination,
            code: message.code,
            purpose: message.purpose ?? 'verification',
            locale,
            ttlMinutes: auth.OTP_TTL_MINUTES,
            ...(message.approval ? { approval: message.approval } : {}),
            ...(message.via ? { via: message.via } : {}),
          })
          .catch(asTransportFailure)
        return
      }
      const sender = needEmail()
      const template =
        message.channel === 'reset'
          ? {
              kind: 'reset' as const,
              link: `${base}/reset-password?token=${encodeURIComponent(message.code)}`,
              minutes: auth.PASSWORD_RESET_TTL_MINUTES,
            }
          : message.channel === 'invite'
            ? {
                kind: 'invite' as const,
                link: `${base}/invite-acceptance?token=${encodeURIComponent(message.code)}`,
                orgName: null,
                days: Math.max(1, Math.round(auth.INVITE_TTL_MINUTES / 1440)),
              }
            : { kind: 'otp' as const, code: message.code, minutes: auth.OTP_TTL_MINUTES }
      await sender.send({ to: message.destination, template, locale }).catch(asTransportFailure)
    },
    /* Informational messages (the approval-link reminder worker). Phone only,
     * over the same Unifonic path and ledger as the codes; without a messaging
     * provider it refuses exactly like `send`, so the worker never counts a
     * reminder no provider carried. `buildApp` starts that worker only when a
     * transport has `notify`, which is why the live transport must carry it. */
    async notify(message) {
      if (message.channel !== 'sms' && message.channel !== 'approval') {
        throw new TransportUnavailable(`Informational messages go by SMS only, not '${message.channel}'.`)
      }
      if (!sms) {
        throw new TransportUnavailable(
          `Reminders need MESSAGING_TRANSPORT=${smsProvider} and ${smsKeys}.`,
        )
      }
      await sms.sendText({ to: message.destination, body: message.body, purpose: 'approval_reminder' }).catch(asTransportFailure)
    },
  }
}
