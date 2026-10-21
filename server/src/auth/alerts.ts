/** Security alerts the account holder is told about — the port, not a provider.
 *
 *  The same shape as `OtpTransport`: the authentication module declares what it
 *  needs said and knows nothing about SMTP, exactly so that `src/auth/**` keeps
 *  depending on no provider. `integrations/security-alerts.ts` builds the
 *  adapter from the email sender `app.ts` already has, and the default refuses
 *  rather than pretending.
 *
 *  **Refusing is the honest answer, and it never costs a sign-in.** An
 *  unconfigured deployment throws `AlertUndeliverable` here; `login` catches it
 *  and records `emailed: false` with the reason on the audit row it writes
 *  anyway. So the log says a new device was seen and that nobody was mailed
 *  about it — which is the truth — instead of a silent success for a message
 *  that was never sent, or a failed login because a mail relay is down.
 */

/** A sign-in from a device this account has not used before. */
export interface NewDeviceAlert {
  /** Where to send it: the account's own email address. */
  email: string
  /** The person's name, for the greeting. */
  name: string
  /** The user-agent family, e.g. `Chrome on Android`. Never the agent string. */
  deviceLabel: string
  /** The source address, when the request had one. */
  ip: string | null
  at: Date
  locale?: 'ar' | 'en'
}

export interface SecurityAlertSink {
  readonly name: string
  readonly configured: boolean
  /** Delivers, or throws `AlertUndeliverable`. Never returns quietly having
   *  done nothing. */
  newDevice(alert: NewDeviceAlert): Promise<void>
}

export class AlertUndeliverable extends Error {
  readonly detail: string
  constructor(detail: string) {
    super('That security alert could not be delivered: this deployment has no email provider.')
    this.name = 'AlertUndeliverable'
    this.detail = detail
  }
}

/** The default. Says which keys would turn it on, and sends nothing. */
export const unconfiguredAlerts: SecurityAlertSink = {
  name: 'unconfigured',
  configured: false,
  async newDevice() {
    throw new AlertUndeliverable(
      'Set EMAIL_TRANSPORT=smtp and the SMTP credentials. Until then no new-device alert ' +
        'can be delivered, and every sign-in from an unknown device is recorded in the audit ' +
        'log without one.',
    )
  },
}

/** Test sink: keeps every alert it was handed, and reaches no mailbox. */
export interface MemoryAlerts extends SecurityAlertSink {
  readonly sent: NewDeviceAlert[]
  clear(): void
}

export function memoryAlerts(): MemoryAlerts {
  const sent: NewDeviceAlert[] = []
  return {
    name: 'memory',
    configured: true,
    sent,
    async newDevice(alert) {
      sent.push(alert)
    },
    clear: () => {
      sent.length = 0
    },
  }
}
