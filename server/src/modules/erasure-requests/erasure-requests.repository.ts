/** Erasure requests: every query behind the data-subject erasure queue, a
 *  request's detail and consent snapshot, matching it to a customer, the
 *  identity verification and the refusal.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. The erasure itself runs in
 *  `retention/erasure-request-service.ts`, not here.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import {
  customerNotificationPreferences,
  customers,
  erasureRequestItems,
  erasureRequests,
  marketingConsentRecords,
  users,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface RequestDbRow {
  id: string
  customerId: string | null
  requesterName: string
  requesterContact: string
  channel: string
  receivedAt: Date
  status: string
  requestNote: string | null
  identityVerifiedAt: Date | null
  identityVerifiedBy: string | null
  identityVerificationSource: string | null
  identityVerificationNote: string | null
  completedAt: Date | null
  refusedAt: Date | null
  refusalReason: string | null
  createdAt: Date
  updatedAt: Date
  version: number
  customerName: string | null
  verifiedByName: string | null
}

export type ItemDbRow = typeof erasureRequestItems.$inferSelect

const selection = {
  id: erasureRequests.id,
  customerId: erasureRequests.customerId,
  requesterName: erasureRequests.requesterName,
  requesterContact: erasureRequests.requesterContact,
  channel: erasureRequests.channel,
  receivedAt: erasureRequests.receivedAt,
  status: erasureRequests.status,
  requestNote: erasureRequests.requestNote,
  identityVerifiedAt: erasureRequests.identityVerifiedAt,
  identityVerifiedBy: erasureRequests.identityVerifiedBy,
  identityVerificationSource: erasureRequests.identityVerificationSource,
  identityVerificationNote: erasureRequests.identityVerificationNote,
  completedAt: erasureRequests.completedAt,
  refusedAt: erasureRequests.refusedAt,
  refusalReason: erasureRequests.refusalReason,
  createdAt: erasureRequests.createdAt,
  updatedAt: erasureRequests.updatedAt,
  version: erasureRequests.version,
  customerName: customers.name,
  verifiedByName: users.name,
}

/* ──────────────────────────────────────────────────────────── requests */

/** The queue, newest first. */
export async function listRequests(tx: Tx, limit: number): Promise<RequestDbRow[]> {
  const rows = await tx
    .select(selection)
    .from(erasureRequests)
    .leftJoin(customers, eq(customers.id, erasureRequests.customerId))
    .leftJoin(users, eq(users.id, erasureRequests.identityVerifiedBy))
    .where(isNull(erasureRequests.deletedAt))
    .orderBy(desc(erasureRequests.receivedAt))
    .limit(limit)
  return rows as RequestDbRow[]
}

/** One request, inside the caller's RLS context.
 *
 *  Both joins are left joins: the customer may not be matched yet (and after a
 *  completed erasure its name is anonymised, which is the feature working),
 *  and the verifying user may since have been removed while the verification
 *  remains a fact. */
export async function findRequest(tx: Tx, id: string): Promise<RequestDbRow | undefined> {
  const [row] = await tx
    .select(selection)
    .from(erasureRequests)
    .leftJoin(customers, eq(customers.id, erasureRequests.customerId))
    .leftJoin(users, eq(users.id, erasureRequests.identityVerifiedBy))
    .where(and(eq(erasureRequests.id, id), isNull(erasureRequests.deletedAt)))
    .limit(1)
  return row as RequestDbRow | undefined
}

export async function insertRequest(tx: Tx, values: typeof erasureRequests.$inferInsert): Promise<void> {
  await tx.insert(erasureRequests).values(values)
}

export async function updateRequest(
  tx: Tx,
  id: string,
  values: Partial<typeof erasureRequests.$inferInsert>,
): Promise<void> {
  await tx.update(erasureRequests).set(values).where(eq(erasureRequests.id, id))
}

/** The per-class item rows of the given requests, in no particular order. */
export function listItems(tx: Tx, requestIds: string[]): Promise<ItemDbRow[]> {
  return tx
    .select()
    .from(erasureRequestItems)
    .where(and(inArray(erasureRequestItems.requestId, requestIds), isNull(erasureRequestItems.deletedAt)))
}

/* ──────────────────────────────────────────────────────────── customers */

/** The customer's id, when it exists in the caller's tenant. */
export async function findCustomerId(tx: Tx, customerId: string): Promise<{ id: string } | undefined> {
  const [hit] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return hit
}

/** The name and phone an identity check compares the requester against. */
export async function findSubject(
  tx: Tx,
  customerId: string,
): Promise<{ name: string; phone: string | null } | undefined> {
  const [subject] = await tx
    .select({ name: customers.name, phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return subject
}

/* ────────────────────────────────────────────────────────────── consent */

/** The customer's marketing consent log, newest first. */
export function listConsentRecords(tx: Tx, customerId: string) {
  return tx
    .select({
      channel: marketingConsentRecords.channel,
      decision: marketingConsentRecords.decision,
      policyVersion: marketingConsentRecords.policyVersion,
      createdAt: marketingConsentRecords.createdAt,
    })
    .from(marketingConsentRecords)
    .where(
      and(eq(marketingConsentRecords.customerId, customerId), isNull(marketingConsentRecords.deletedAt)),
    )
    .orderBy(desc(marketingConsentRecords.createdAt))
}

/** Whether each of the customer's notification preferences is on. */
export function listNotificationPreferences(tx: Tx, customerId: string) {
  return tx
    .select({ enabled: customerNotificationPreferences.enabled })
    .from(customerNotificationPreferences)
    .where(
      and(
        eq(customerNotificationPreferences.customerId, customerId),
        isNull(customerNotificationPreferences.deletedAt),
      ),
    )
}
