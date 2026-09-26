/** Transactional email over SMTP — invites, password resets, receipts and
 *  email one-time codes, in Arabic or English (`templates.ts`).
 *
 *  Same three states as every other provider: `unconfigured` refuses with a
 *  503 naming the keys, `mock` records what it would have sent and says
 *  `mock: true`, `smtp` sends through the relay named in the environment.
 *
 *  TLS is required by default (`SMTP_REQUIRE_TLS=true`): an invite link or a
 *  reset token is a credential, and a relay that will not upgrade the
 *  connection gets a refusal rather than the credential in clear text.
 *
 *  Every send is recorded in `message_deliveries` through the same ledger the
 *  SMS path uses, so the per-recipient hourly budget covers email too — a
 *  public forgot-password form cannot be used to mail-bomb an address.
 */
import nodemailer, { type Transporter } from 'nodemailer'
import { ApiError } from '../http/errors'
import { EMAIL_KEYS, type IntegrationConfig } from './config'
import type { MessageLedger } from './messaging'
import type { IntegrationStatus } from './obd'
import { renderEmail, type EmailTemplate, type Locale } from './templates'

export type EmailPurpose = 'otp' | 'reset' | 'invite' | 'receipt'

export interface EmailMessage {
  to: string
  template: EmailTemplate
  locale: Locale
  orgId?: string | null
}

export interface EmailResult {
  messageId: string | null
  mock: boolean
}

export interface EmailSender {
  readonly name: string
  readonly configured: boolean
  send(message: EmailMessage): Promise<EmailResult>
}

export class EmailUnavailable extends ApiError {
  readonly requires: readonly string[]
  constructor(requires: readonly string[]) {
    super(
      'external_dependency_unavailable',
      'Transactional email is not configured in this deployment. ' +
        `Set EMAIL_TRANSPORT=smtp and ${requires.join(', ')}, then restart the API. No email was sent.`,
    )
    this.name = 'EmailUnavailable'
    this.requires = requires
  }
}

export function unconfiguredEmail(requires: readonly string[] = EMAIL_KEYS): EmailSender {
  return {
    name: 'unconfigured',
    configured: false,
    async send() {
      throw new EmailUnavailable(requires)
    },
  }
}

/** Development / test sender. Keeps what it would have sent so a suite can
 *  read it, and reaches no mailbox. */
export interface MockEmail extends EmailSender {
  sent: (EmailMessage & { subject: string; text: string })[]
}

export function mockEmail(): MockEmail {
  const sent: MockEmail['sent'] = []
  return {
    name: 'mock',
    configured: false,
    sent,
    async send(message) {
      const rendered = renderEmail(message.template, message.locale)
      sent.push({ ...message, subject: rendered.subject, text: rendered.text })
      return { messageId: null, mock: true }
    },
  }
}

export function smtpEmail(config: IntegrationConfig, ledger: MessageLedger, transporter?: Transporter): EmailSender {
  const transport =
    transporter ??
    nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE === 'true',
      requireTLS: config.SMTP_SECURE !== 'true' && config.SMTP_REQUIRE_TLS === 'true',
      ignoreTLS: config.SMTP_REQUIRE_TLS !== 'true' && config.SMTP_SECURE !== 'true',
      ...(config.SMTP_USER ? { auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  return {
    name: 'smtp',
    configured: true,
    async send(message) {
      const to = message.to.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        throw new ApiError('bad_request', 'That is not an email address a message can be sent to.', { field: 'to' })
      }
      const id = await ledger.reserve({
        channel: 'email',
        purpose: message.template.kind,
        recipient: to,
        provider: 'smtp',
        orgId: message.orgId ?? null,
      })
      const rendered = renderEmail(message.template, message.locale)
      try {
        const info = await transport.sendMail({
          from: config.EMAIL_FROM,
          to,
          subject: rendered.subject,
          text: rendered.text,
          html: rendered.html,
          headers: { 'Content-Language': message.locale },
        })
        await ledger.markSent(id, info.messageId ?? null)
        return { messageId: info.messageId ?? null, mock: false }
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        await ledger.markFailed(id, reason)
        throw new ApiError('external_dependency_unavailable', 'The mail relay refused the message. No email was sent.', {
          detail: { provider: 'smtp', upstream: reason },
        })
      }
    },
  }
}

export function emailSenderFor(config: IntegrationConfig, ledger: MessageLedger): EmailSender {
  switch (config.EMAIL_TRANSPORT) {
    case 'mock':
      return mockEmail()
    case 'smtp':
      return config.emailConfigured ? smtpEmail(config, ledger) : unconfiguredEmail(config.missing.email)
    default:
      return unconfiguredEmail()
  }
}

export function emailStatus(config: IntegrationConfig, sender: EmailSender): IntegrationStatus {
  return {
    id: 'email',
    configured: sender.configured,
    requires: EMAIL_KEYS,
    state:
      sender.name === 'smtp'
        ? `live: SMTP via ${config.SMTP_HOST}:${config.SMTP_PORT}${config.SMTP_REQUIRE_TLS === 'true' || config.SMTP_SECURE === 'true' ? ', TLS required' : ''}`
        : sender.name === 'mock'
          ? 'mock sender: messages are rendered and kept in memory, none is sent'
          : config.EMAIL_TRANSPORT === 'smtp'
            ? `unconfigured: EMAIL_TRANSPORT=smtp but ${config.missing.email.join(', ')} missing`
            : 'unconfigured: invites, resets and receipts refuse with 503 until SMTP is configured',
    dependency: 'SMTP relay',
  }
}
