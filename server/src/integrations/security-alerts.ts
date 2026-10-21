/** The email adapter behind `SecurityAlertSink` — the same split
 *  `otp-delivery.ts` makes for one-time codes.
 *
 *  `src/auth/**` declares the port and never imports a provider; this builds
 *  the adapter from the SMTP sender `app.ts` already constructs, so a new-device
 *  alert travels on the same relay, through the same `message_deliveries`
 *  ledger and the same per-recipient hourly budget as every other transactional
 *  mail. That budget matters here: a password an attacker holds and keeps
 *  signing in with must not be able to mail-bomb its owner.
 *
 *  Without a configured relay it throws `AlertUndeliverable`, whose detail
 *  names the keys. `login` catches that, records `emailed: false` with the
 *  reason, and signs the user in regardless (OC-05/T22 — the alert never
 *  blocks a sign-in).
 */
import { AlertUndeliverable, type SecurityAlertSink } from '../auth/alerts'
import { ApiError } from '../http/errors'
import { EMAIL_KEYS, type IntegrationConfig } from './config'
import type { EmailSender } from './email'

export function emailSecurityAlerts(input: {
  email: EmailSender | null
  integration: IntegrationConfig
}): SecurityAlertSink {
  const { email, integration } = input
  return {
    name: 'email',
    /* `mock` counts as configured: a development or test build must still be
     * able to prove the alert was raised. It reaches no mailbox and says
     * `mock: true`, exactly as the receipt mail does. */
    configured: Boolean(email && (email.configured || email.name === 'mock')),
    async newDevice(alert) {
      if (!email || (!email.configured && email.name !== 'mock')) {
        throw new AlertUndeliverable(
          `New-device alerts need EMAIL_TRANSPORT=smtp and ` +
            `${(integration.missing.email.length ? integration.missing.email : EMAIL_KEYS).join(', ')}.`,
        )
      }
      const locale = alert.locale ?? integration.MESSAGING_DEFAULT_LOCALE
      try {
        await email.send({
          to: alert.email,
          locale,
          template: {
            kind: 'new_device',
            name: alert.name,
            deviceLabel: alert.deviceLabel,
            ip: alert.ip,
            /* ISO-8601 in UTC rather than a locale-formatted local time: the
             * server does not know the recipient's zone, and a time printed in
             * the wrong one would have them checking an hour they were asleep. */
            at: alert.at.toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
          },
        })
      } catch (error) {
        /* A relay refusal (timeout, bad credentials, a budget spent) is the
         * alert being undeliverable, which is what the caller needs to record. */
        if (error instanceof ApiError) throw new AlertUndeliverable(error.message)
        throw error
      }
    },
  }
}
