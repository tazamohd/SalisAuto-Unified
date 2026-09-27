/** The campaign-dispatch transport — adapter interface, an honest mock, and
 *  nothing that fakes a delivered message.
 *
 *  A marketing campaign's "Send" action would hand off to an SMS/WhatsApp
 *  provider. There is no provider configured in any environment this code has
 *  run in, and this deployment resolves no per-campaign recipient list either
 *  — `campaigns` carries no audience or segment linkage. So a dispatch here
 *  is a single request to trigger the provider's send, never a claim that N
 *  recipients were reached: `reach`/`opens`/`clicks`/`conversions` stay
 *  whatever they already were, exactly as `ObdBridge`'s mock never invents a
 *  DTC.  The unconfigured default *refuses* with a 503 naming the credentials
 *  that are missing, the same envelope `estimate-otp.ts` and `obd.ts` use.
 *
 *  Three callers share it: the campaign send (`routes/crm.ts`), and — as
 *  single-recipient `kind: 'message'` dispatches — marketing-automation runs
 *  and appointment reminders (`routes/marketing-automation.ts`,
 *  `routes/appointment-reminders.ts`). Every one of them records what the
 *  transport answered and nothing more: a mock acceptance is `sent_mock`, a
 *  refusal is `refused_unconfigured`, and no status anywhere says delivered.
 */
import type { IntegrationStatus } from './obd'
import type { IntegrationConfig } from './config'

export type MessagingChannel = 'sms' | 'whatsapp'

/** A campaign send: one request asking the provider to send a whole campaign.
 *  `kind` is optional so the original campaign call shape is unchanged. */
export interface CampaignDispatch {
  kind?: 'campaign'
  campaignId: string
  campaignName: string
  channel: MessagingChannel
}

// ── BLK-013 wave 2 · pack AG ──
/** One message to one recipient — an automation-rule run or an appointment
 *  reminder. Added beside the campaign shape rather than in place of it, so
 *  the campaign path and its tests are untouched.
 *
 *  `reference` names the record the message is for (`appointment_reminder`,
 *  `automation_run`) so a live adapter can correlate a provider callback with
 *  it. A result is still only an acceptance: nothing in this deployment
 *  observes a delivery, and no caller may record one. */
export interface DirectMessageDispatch {
  kind: 'message'
  channel: MessagingChannel
  /** The recipient's phone number, as stored on the customer. */
  to: string
  body: string
  reference: { entity: string; id: string }
}

export type MessagingDispatch = CampaignDispatch | DirectMessageDispatch

/** One appointment reminder to one customer (BLK-013 wave 2, pack AC). The
 *  recipient is the customer's phone on record, resolved by the route; the
 *  transport is asked to send it and answers only whether it accepted it. */
export interface ReminderDispatch {
  appointmentId: string
  channel: MessagingChannel
  to: string
  /** The booking the reminder is about, as the customer booked it. */
  scheduledDate: string
  timeLabel: string
}

export interface MessagingResult {
  dispatchedAt: string
  /** True when this came from the mock transport, never a real provider. */
  mock: boolean
}

/** The adapter every messaging transport implements. A live implementation
 *  would POST to the provider; the shape is fixed here so the route never
 *  changes when one arrives. */
export interface MessagingTransport {
  readonly name: string
  readonly configured: boolean
  dispatch(message: MessagingDispatch): Promise<MessagingResult>
  /** Sends one appointment reminder. Optional so an existing transport that
   *  predates reminders keeps compiling; a transport without it is treated as
   *  unable to send one, the same as an unconfigured transport. */
  remind?(message: ReminderDispatch): Promise<MessagingResult>
}

export class MessagingUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[]) {
    super('The messaging provider is not configured in this deployment.')
    this.name = 'MessagingUnavailable'
    this.requires = requires
    this.detail =
      `Set ${requires.join(', ')} and deploy a provider adapter, then set MESSAGING_TRANSPORT. ` +
      'Until then nothing can be dispatched — no campaign, automation run or reminder — and this endpoint will keep refusing.'
  }
}

const REQUIRES = ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN'] as const

/** What an unconfigured deployment lacks, for a route that must refuse on a
 *  transport with no reminder support. */
export const MESSAGING_REQUIRES: readonly string[] = REQUIRES

/** The default. Refuses rather than pretending a message went out. */
export const unconfiguredMessagingTransport: MessagingTransport = {
  name: 'unconfigured',
  configured: false,
  async dispatch() {
    throw new MessagingUnavailable(REQUIRES)
  },
  async remind() {
    throw new MessagingUnavailable(REQUIRES)
  },
}

/** Development / test transport. Deterministic, and every response is flagged
 *  `mock: true`. It talks to no provider and says so. */
export const mockMessagingTransport: MessagingTransport = {
  name: 'mock',
  configured: false,
  async dispatch() {
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
  async remind() {
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
}

export function messagingTransportFor(config: IntegrationConfig): MessagingTransport {
  switch (config.MESSAGING_TRANSPORT) {
    case 'mock':
      return mockMessagingTransport
    default:
      return unconfiguredMessagingTransport
  }
}

export function messagingStatus(config: IntegrationConfig, transport: MessagingTransport): IntegrationStatus {
  return {
    id: 'messaging',
    configured: config.messagingConfigured,
    requires: REQUIRES,
    state:
      transport.name === 'mock'
        ? 'mock transport: dispatch accepted deterministically, no provider is called'
        : 'unconfigured: campaign, automation and reminder dispatch refuse with 503 until a provider is deployed',
    dependency: 'SMS/WhatsApp provider (e.g. Unifonic, WhatsApp Business)',
  }
}
