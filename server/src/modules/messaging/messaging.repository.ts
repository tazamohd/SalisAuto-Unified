/** Messaging (H.5 W, X): the queries behind delivery reports, a campaign's
 *  delivery counts and an emailed payment receipt.
 *
 *  Tenant reads take the caller's `tx` (opened by `withTenant()`), so RLS
 *  confines them to the caller's organization. Two take the bare `db`
 *  instead, as the route always ran them: `webhook_events` is written by a
 *  public webhook with no tenant behind it, and `message_deliveries` is not
 *  tenant-owned (a sign-in code has no tenant). Each returns rows, or
 *  `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../../db/client'
import { campaigns, customers, invoices, messageDeliveries, organizations, receipts, webhookEvents } from '../../db/schema'
import type { Tx } from '../../db/tenant'

type ReceiptRecord = typeof receipts.$inferSelect
type InvoiceRecord = typeof invoices.$inferSelect

/** Records one delivery report; returns the rows inserted, none for a
 *  redelivery (the unique index on provider + event id). */
export function insertDeliveryWebhookEvent(
  db: Database,
  event: { provider: string; eventId: string; eventType: string; outcome: 'processed' | 'ignored' },
) {
  return db
    .insert(webhookEvents)
    .values({ id: ulid(), ...event })
    .onConflictDoNothing()
    .returning({ id: webhookEvents.id })
}

export async function findLiveCampaign(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: campaigns.id })
    .from(campaigns)
    .where(and(eq(campaigns.id, id), isNull(campaigns.deletedAt)))
    .limit(1)
  return row
}

/** Deliveries of one campaign, counted by state. */
export function deliveryCountsByStatus(db: Database, campaignId: string) {
  return db
    .select({ status: messageDeliveries.status, count: sql<number>`count(*)::int` })
    .from(messageDeliveries)
    .where(eq(messageDeliveries.campaignId, campaignId))
    .groupBy(messageDeliveries.status)
}

/** By the ULID or the human code. */
export async function findReceiptByRef(tx: Tx, ref: string): Promise<ReceiptRecord | undefined> {
  const [receipt] = await tx
    .select()
    .from(receipts)
    .where(and(isNull(receipts.deletedAt), sql`(${receipts.id} = ${ref} or ${receipts.code} = ${ref})`))
    .limit(1)
  return receipt
}

export async function findInvoiceByCode(tx: Tx, code: string): Promise<InvoiceRecord | undefined> {
  const [invoice] = await tx.select().from(invoices).where(eq(invoices.code, code)).limit(1)
  return invoice
}

export async function findCustomerEmail(tx: Tx, customerId: string) {
  const [customer] = await tx.select({ email: customers.email }).from(customers).where(eq(customers.id, customerId)).limit(1)
  return customer
}

export async function findOrgNames(tx: Tx, orgId: string) {
  const [org] = await tx
    .select({ name: organizations.name, nameAr: organizations.nameAr })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return org
}
