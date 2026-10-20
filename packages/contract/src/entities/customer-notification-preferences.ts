/** Customer notification preferences, per channel and per event (MM-08),
 *  and the marketing-consent record that is the PDPL evidence for them.
 *
 *  **An event is what a notification is about; a channel is how it reaches
 *  them.** The event list is the customer inbox's own categories plus
 *  `marketing`, taken from that enum rather than restated so the two cannot
 *  drift apart. The channel list is the three the customer portal profile
 *  already exposes (`portalProfileUpdate`: `notifySms` / `notifyEmail` /
 *  `notifyWhatsapp`) and nothing more — a channel with no transport in this
 *  deployment is not offered as a switch that silently does nothing.
 *
 *  **Two different defaults, and the difference is the whole point.**
 *
 *    - A *transactional* event (their service, their estimate, their invoice,
 *      an appointment they booked, a message the workshop sends them) has no
 *      row and is delivered. A row with `enabled: false` is the opt-out.
 *    - `marketing` has no row and is **not** delivered. Marketing is the one
 *      purpose PDPL requires consent for, so the opt-in is affirmative: it
 *      exists only when a `marketing_consent_records` row says the customer
 *      gave it, and the two rows are written in one transaction. A preference
 *      API that can turn marketing on by itself would be a consent record this
 *      system could forge.
 *
 *  So `defaultEnabled` is answered per row rather than assumed by the client,
 *  and a caller asking to enable marketing without consent is refused rather
 *  than silently upgraded.
 */
import { z } from 'zod'
import { customerNotificationCategory } from './customer-app'

/** The channels the workshop may use to reach a customer. */
export const customerNotificationChannel = z.enum(['email', 'sms', 'whatsapp'])
export type CustomerNotificationChannel = z.infer<typeof customerNotificationChannel>

/** What a notification is about. The inbox's own categories, plus marketing. */
export const customerNotificationEvent = z.enum([...customerNotificationCategory.options, 'marketing'])
export type CustomerNotificationEvent = z.infer<typeof customerNotificationEvent>

/** The one event whose default is off and whose opt-in is a legal record. */
export const CONSENT_EVENT = 'marketing' as const

/** Whether this event is delivered when the customer has expressed no
 *  preference. Transactional: yes. Marketing: no — it needs consent first. */
export function defaultEnabledForEvent(event: CustomerNotificationEvent): boolean {
  return event !== CONSENT_EVENT
}

/** The consent notice the marketing opt-in was given against. Recorded on
 *  every grant so the evidence says *which* wording was accepted, and bumped
 *  when the wording changes rather than left as a bare date. */
export const MARKETING_CONSENT_POLICY_VERSION = '2026-01'

/** `PUT /customer-notification-preferences/:channel/:event` — one switch.
 *  `enabled` only; the server decides whether this particular switch is
 *  something the customer may set, and for marketing whether consent exists. */
export const customerNotificationPreferenceUpsert = z.object({ enabled: z.boolean() }).strict()
export type CustomerNotificationPreferenceUpsert = z.infer<typeof customerNotificationPreferenceUpsert>

export interface CustomerNotificationPreferenceView {
  channel: CustomerNotificationChannel
  event: CustomerNotificationEvent
  enabled: boolean
  /** What this row would be with no preference recorded. Sent so the client
   *  never has to know that marketing defaults off. */
  defaultEnabled: boolean
  /** Null until the customer has actually touched this switch. */
  updatedAt: string | null
}

/** One recorded decision about marketing contact on one channel. */
export interface MarketingConsentView {
  channel: CustomerNotificationChannel
  granted: boolean
  /** When this decision was made — the last one, when they have changed it. */
  decidedAt: string | null
  policyVersion: string | null
  /** Where the decision was taken. Only the portal records one today. */
  source: string | null
}

/** `GET /customer-app/notification-preferences` — the whole grid, every
 *  channel × event, with defaults filled in, so the screen renders a complete
 *  matrix without duplicating the default rule in TypeScript. */
export interface CustomerNotificationPreferencesView {
  rows: CustomerNotificationPreferenceView[]
  /** The latest consent decision per marketing channel. */
  consent: MarketingConsentView[]
  policyVersion: string
  /** What the customer may do about marketing, and why, in words the screen
   *  shows rather than a rule it re-implements. */
  marketingRequiresConsent: boolean
  /** The channels with no preference recorded at all yet. */
  unconfigured: CustomerNotificationChannel[]
  /** False when the signed-in account is not linked to a customer record, so
   *  there is nobody for a preference to belong to. The grid still comes back
   *  at its defaults — fail-closed — and the screen says this rather than
   *  offering switches that would save nowhere. */
  linked: boolean
}

/** `POST /customer-app/notification-preferences/marketing-consent` — granting
 *  or withdrawing consent on one channel. `.strict()`: a consent record is
 *  evidence, so nothing but the channel, the decision and the locale of the
 *  notice is accepted, and none of it is client-chosen except `granted`. */
export const marketingConsentDecision = z
  .object({
    channel: customerNotificationChannel,
    granted: z.boolean(),
    /** The language the notice was read in, recorded with the decision. */
    locale: z.enum(['ar', 'en']).default('ar'),
  })
  .strict()
export type MarketingConsentDecision = z.infer<typeof marketingConsentDecision>