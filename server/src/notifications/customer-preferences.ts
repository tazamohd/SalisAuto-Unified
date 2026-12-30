/** May this message go out on this channel to this customer? (MM-08)
 *
 *  Every path that puts a message in front of a customer on a channel —
 *  a marketing run, a campaign, a reminder — asks this module first. It is the
 *  only place that reads a customer's preference, so an opt-out cannot be
 *  honoured by one sender and missed by the next.
 *
 *  **The rule, in one sentence: no row means the event's default, and the
 *  default is off for marketing and on for everything else.** That is the whole
 *  of it, and it is deliberately a fail-safe default in both directions —
 *  a transactional message the customer never opted out of still arrives, and
 *  marketing nobody ever opted *in* to does not.
 *
 *  **Marketing reads the consent record, not the preference row.** The latest
 *  `marketing_consent_records` decision for the customer and channel is the
 *  truth, because that table is append-only: it cannot have been edited into
 *  agreement with a preference row that says otherwise. Where the two
 *  disagree — a preference row written by a route that predates the evidence —
 *  consent wins, and `disagreements` reports it so the caller can log it rather
 *  than quietly send.
 *
 *  Reads happen in the caller's tenant transaction (`withTenant`), so a
 *  branch-scoped caller is narrowed by RLS exactly as it is everywhere else.
 *  Nothing here sends anything; it only answers.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import {
  CONSENT_EVENT,
  customerNotificationChannel,
  customerNotificationEvent,
  defaultEnabledForEvent,
  type CustomerNotificationChannel,
  type CustomerNotificationEvent,
} from '@salis/contract'
import type { Database } from '../db/client'
import { customerNotificationPreferences, marketingConsentRecords } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'

/** The channels a preference can govern, as the messaging layer spells them.
 *  `sms` and `whatsapp` are both `MessagingChannel`s; `email` is not sent by
 *  the SMS transport, so a caller asking about email gets the preference
 *  answered for `email` and is responsible for having an email sender. */
export type ContactChannel = CustomerNotificationChannel

export interface ContactDecision {
  allowed: boolean
  /** Why, for a log line or a run detail — never shown to a customer.
   *
   *  `preference` and `opted_out` are both "the customer has a stored row for
   *  this channel × event", and they are kept apart deliberately: a row that
   *  says `false` IS the opt-out, whatever the event. Reporting one as
   *  `preference` would let a run log read as though nothing had been refused
   *  on the customer's own instruction, which is the one fact a PDPL log has
   *  to carry. So `preference` is only ever the customer leaving the channel
   *  ON, and every refusal that came from their own row is `opted_out`. */
  reason:
    | 'default'
    | 'preference'
    | 'consent_granted'
    | 'opted_out'
    | 'no_consent_recorded'
    | 'consent_withdrawn'
  /** True when a stored preference row and a consent record disagree. The
   *  decision follows consent; this only says the disagreement exists. */
  disagreement: boolean
}

const ALLOWED: ContactDecision = { allowed: true, reason: 'default', disagreement: false }

function decision(allowed: boolean, reason: ContactDecision['reason'], disagreement = false): ContactDecision {
  return { allowed, reason, disagreement }
}

/** The verdict a stored preference row gives for an event that is not
 *  marketing. One place, because `decide` and `partitionRecipientsInTx` have to
 *  answer the same question identically — the whole promise of this module is
 *  that one sender cannot read an opt-out differently from the next. */
function fromStoredPreference(prefEnabled: boolean | undefined): ContactDecision {
  if (prefEnabled === undefined) return ALLOWED
  return prefEnabled ? decision(true, 'preference') : decision(false, 'opted_out')
}

/** One customer's standing for one channel × event. */
async function decide(
  tx: Tx,
  customerId: string,
  channel: ContactChannel,
  event: CustomerNotificationEvent,
): Promise<ContactDecision> {
  const [pref] = await tx
    .select({ enabled: customerNotificationPreferences.enabled })
    .from(customerNotificationPreferences)
    .where(
      and(
        eq(customerNotificationPreferences.customerId, customerId),
        eq(customerNotificationPreferences.channel, channel),
        eq(customerNotificationPreferences.event, event),
        isNull(customerNotificationPreferences.deletedAt),
      ),
    )
    .limit(1)
  const prefEnabled = pref?.enabled

  if (event !== CONSENT_EVENT) return fromStoredPreference(prefEnabled)

  /* Marketing: the append-only consent record is the authority. `order by …
   * desc` + `limit 1` is the newest decision, so a withdrawal is not shadowed
   * by the grant that came before it. */
  const [latest] = await tx
    .select({ decision: marketingConsentRecords.decision })
    .from(marketingConsentRecords)
    .where(
      and(
        eq(marketingConsentRecords.customerId, customerId),
        eq(marketingConsentRecords.channel, channel),
      ),
    )
    .orderBy(desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))
    .limit(1)
  const consentDecision = latest?.decision

  const consentAllows = consentDecision === 'granted'
  const prefAllows = prefEnabled === undefined ? defaultEnabledForEvent(event) : prefEnabled
  const disagreement = prefEnabled !== undefined && prefAllows !== consentAllows

  if (consentAllows) return decision(true, 'consent_granted', disagreement)
  if (consentDecision === 'withdrawn') return decision(false, 'consent_withdrawn', disagreement)
  if (prefEnabled === false) return decision(false, 'opted_out', disagreement)
  return decision(false, 'no_consent_recorded', disagreement)
}

/** May the workshop message one customer on one channel about one event?
 *  `db` is the caller's own connection; the read runs under the caller's
 *  principal, so RLS narrows a branch-scoped caller the same way it narrows
 *  every other read in the request. */
export async function mayContact(
  db: Database,
  principal: Principal,
  input: { customerId: string; channel: ContactChannel; event: CustomerNotificationEvent },
): Promise<ContactDecision> {
  return withTenant(db, principal, (tx) => decide(tx, input.customerId, input.channel, input.event))
}

/** The same question for a whole audience at once — one query per pair instead
 *  of one per recipient, which is what makes it affordable to check every
 *  customer before every dispatch rather than trusting the audience query.
 *
 *  Returns the customers that MAY be contacted, and the ones that may not with
 *  the reason, so a run can report "3 of 40 matched customers have opted out of
 *  SMS" instead of quietly sending to 37.
 *
 *  Takes a `Tx` rather than a `Database` because a caller dispatching is
 *  already inside its own transaction (the run and its log are written in one),
 *  and opening a second one here would read outside the snapshot the run is
 *  working from. */
export async function partitionRecipientsInTx(
  tx: Tx,
  input: {
    customerIds: readonly string[]
    channel: ContactChannel
    event: CustomerNotificationEvent
  },
): Promise<{ allowed: Map<string, ContactDecision>; refused: Map<string, ContactDecision> }> {
  const ids = [...new Set(input.customerIds)]
  const allowed = new Map<string, ContactDecision>()
  const refused = new Map<string, ContactDecision>()
  if (ids.length === 0) return { allowed, refused }

  {
    /* One pass over the audience's stored preferences, not one query per id. */
    const prefs = await tx
      .select({
        customerId: customerNotificationPreferences.customerId,
        enabled: customerNotificationPreferences.enabled,
      })
      .from(customerNotificationPreferences)
      .where(
        and(
          inArray(customerNotificationPreferences.customerId, ids),
          eq(customerNotificationPreferences.channel, input.channel),
          eq(customerNotificationPreferences.event, input.event),
          isNull(customerNotificationPreferences.deletedAt),
        ),
      )
    const prefByCustomer = new Map(prefs.map((row) => [row.customerId, row.enabled]))

    const consentRows = await tx
      .select({
        customerId: marketingConsentRecords.customerId,
        decision: marketingConsentRecords.decision,
      })
      .from(marketingConsentRecords)
      .where(
        and(
          inArray(marketingConsentRecords.customerId, ids),
          eq(marketingConsentRecords.channel, input.channel),
        ),
      )
      .orderBy(
        desc(marketingConsentRecords.customerId),
        desc(marketingConsentRecords.createdAt),
        desc(marketingConsentRecords.id),
      )
    /* Newest decision per customer. A customer who has toggled three times has
     * three rows and the newest is the one that counts, so the rows are ordered
     * by customer first and the first row seen per customer wins. */
    const consentByCustomer = new Map<string, string>()
    for (const row of consentRows) {
      if (!consentByCustomer.has(row.customerId)) consentByCustomer.set(row.customerId, row.decision)
    }

    for (const customerId of ids) {
      const prefEnabled = prefByCustomer.get(customerId)
      const consent = consentByCustomer.get(customerId)
      let verdict: ContactDecision
      if (input.event !== CONSENT_EVENT) {
        verdict = fromStoredPreference(prefEnabled)
      } else {
        const consentAllows = consent === 'granted'
        const prefAllows = prefEnabled === undefined ? defaultEnabledForEvent(input.event) : prefEnabled
        const disagreement = prefEnabled !== undefined && prefAllows !== consentAllows
        if (consentAllows) verdict = decision(true, 'consent_granted', disagreement)
        else if (consent === 'withdrawn') verdict = decision(false, 'consent_withdrawn', disagreement)
        else if (prefEnabled === false) verdict = decision(false, 'opted_out', disagreement)
        else verdict = decision(false, 'no_consent_recorded', disagreement)
      }
      if (verdict.allowed) allowed.set(customerId, verdict)
      else refused.set(customerId, verdict)
    }
  }
  return { allowed, refused }
}

/** The same partition, opened on its own transaction for a caller that is not
 *  already inside one (a route handler deciding before it starts work). */
export function partitionRecipients(
  db: Database,
  principal: Principal,
  input: { customerIds: readonly string[]; channel: ContactChannel; event: CustomerNotificationEvent },
): Promise<{ allowed: Map<string, ContactDecision>; refused: Map<string, ContactDecision> }> {
  return withTenant(db, principal, (tx) => partitionRecipientsInTx(tx, input))
}

/** Whether the customer turned `event` off on every channel there is. A notice
 *  inside the app has no switch of its own, so a request the customer did not
 *  need (rate your visit) is held back from someone who refused all the rest. */
export async function refusesEveryChannel(
  tx: Tx,
  customerId: string,
  event: CustomerNotificationEvent,
): Promise<boolean> {
  for (const channel of customerNotificationChannel.options) {
    if ((await decide(tx, customerId, channel, event)).allowed) return false
  }
  return true
}

/** Re-exported so a route does not re-import the contract to build a grid. */
export { customerNotificationChannel, customerNotificationEvent }