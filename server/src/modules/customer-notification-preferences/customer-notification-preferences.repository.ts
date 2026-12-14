/** Customer notification preferences: every query behind the customer's own
 *  preference grid and the append-only marketing-consent evidence (MM-08).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Reads are narrowed to
 *  one customer; the self scope and RLS do the rest, as the route always did.
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { customerNotificationPreferences, marketingConsentRecords } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PreferenceRow = typeof customerNotificationPreferences.$inferSelect
export type ConsentRow = typeof marketingConsentRecords.$inferSelect

/** Every live preference row the customer has stored. */
export function listPreferences(tx: Tx, customerId: string) {
  return tx
    .select({
      channel: customerNotificationPreferences.channel,
      event: customerNotificationPreferences.event,
      enabled: customerNotificationPreferences.enabled,
      updatedAt: customerNotificationPreferences.updatedAt,
    })
    .from(customerNotificationPreferences)
    .where(
      and(
        eq(customerNotificationPreferences.customerId, customerId),
        isNull(customerNotificationPreferences.deletedAt),
      ),
    )
}

/** Every consent decision the customer has made, newest first. */
export function listConsentDecisions(tx: Tx, customerId: string) {
  return tx
    .select({
      channel: marketingConsentRecords.channel,
      decision: marketingConsentRecords.decision,
      policyVersion: marketingConsentRecords.policyVersion,
      source: marketingConsentRecords.source,
      createdAt: marketingConsentRecords.createdAt,
    })
    .from(marketingConsentRecords)
    .where(eq(marketingConsentRecords.customerId, customerId))
    .orderBy(desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))
}

/** The live preference row for one channel and event, if the customer has one. */
export async function findPreference(
  tx: Tx,
  customerId: string,
  channel: string,
  event: string,
): Promise<PreferenceRow | undefined> {
  const existing = await tx
    .select()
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
  return existing[0]
}

export async function updatePreferenceEnabled(
  tx: Tx,
  id: string,
  enabled: boolean,
  userId: string,
): Promise<PreferenceRow | undefined> {
  const [updated] = await tx
    .update(customerNotificationPreferences)
    .set({ enabled, updatedBy: userId })
    .where(eq(customerNotificationPreferences.id, id))
    .returning()
  return updated
}

/** The same update, without reading the row back. */
export async function setPreferenceEnabled(tx: Tx, id: string, enabled: boolean, userId: string): Promise<void> {
  await tx
    .update(customerNotificationPreferences)
    .set({ enabled, updatedBy: userId })
    .where(eq(customerNotificationPreferences.id, id))
}

export async function insertPreference(
  tx: Tx,
  values: typeof customerNotificationPreferences.$inferInsert,
): Promise<PreferenceRow | undefined> {
  const [created] = await tx
    .insert(customerNotificationPreferences)
    .values(values as never)
    .returning()
  return created
}

/** The same insert, without reading the row back. */
export async function addPreference(tx: Tx, values: typeof customerNotificationPreferences.$inferInsert): Promise<void> {
  await tx.insert(customerNotificationPreferences).values(values as never)
}

export async function insertConsentRecord(
  tx: Tx,
  values: typeof marketingConsentRecords.$inferInsert,
): Promise<ConsentRow | undefined> {
  const [record] = await tx
    .insert(marketingConsentRecords)
    .values(values as never)
    .returning()
  return record
}
