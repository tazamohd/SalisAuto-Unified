/** The customer app: every query behind the wallet, the inbox, the
 *  marketplace and the customer's own insurance and loans (BLK-013, NS7).
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already narrows a self-scoped caller to their own rows —
 *  and returns rows, or `undefined` when nothing matched. Several reads also
 *  restate the customer or visibility filter in SQL: RLS narrows the caller,
 *  and these reads never trust it to pick the right customer.
 */
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import {
  cannedJobs,
  customerNotifications,
  customers,
  insuranceCaseEvents,
  insuranceClaims,
  insuranceIncidents,
  insurancePolicies,
  loanContracts,
  parts,
  paymentTokens,
  services,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TokenRow = typeof paymentTokens.$inferSelect
export type InboxRow = typeof customerNotifications.$inferSelect
export type IncidentRow = typeof insuranceIncidents.$inferSelect

/* ───────────────────────────────────────────────────────────── wallet */

export function listActiveTokens(tx: Tx) {
  return tx
    .select()
    .from(paymentTokens)
    .where(and(eq(paymentTokens.status, 'active'), isNull(paymentTokens.deletedAt)))
    .orderBy(desc(paymentTokens.createdAt))
}

export async function findActiveToken(tx: Tx, id: string): Promise<TokenRow | undefined> {
  const [row] = await tx
    .select()
    .from(paymentTokens)
    .where(and(eq(paymentTokens.id, id), eq(paymentTokens.status, 'active')))
    .limit(1)
  return row
}

export async function findActiveTokenByRef(
  tx: Tx,
  provider: string,
  tokenRef: string,
): Promise<TokenRow | undefined> {
  const [row] = await tx
    .select()
    .from(paymentTokens)
    .where(
      and(eq(paymentTokens.provider, provider), eq(paymentTokens.tokenRef, tokenRef), eq(paymentTokens.status, 'active')),
    )
    .limit(1)
  return row
}

export async function insertToken(tx: Tx, values: typeof paymentTokens.$inferInsert): Promise<TokenRow | undefined> {
  const [row] = await tx.insert(paymentTokens).values(values).returning()
  return row
}

export async function markTokenRemoved(tx: Tx, id: string, userId: string): Promise<TokenRow | undefined> {
  const [row] = await tx
    .update(paymentTokens)
    .set({ status: 'removed', removedAt: new Date(), updatedBy: userId })
    .where(and(eq(paymentTokens.id, id), eq(paymentTokens.status, 'active')))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────────── inbox */

export function listInbox(tx: Tx, limit: number) {
  return tx
    .select()
    .from(customerNotifications)
    .where(isNull(customerNotifications.deletedAt))
    .orderBy(desc(customerNotifications.createdAt))
    .limit(limit)
}

/** Counted by the database over the whole inbox, not over the page (§A10). */
export async function inboxCounts(tx: Tx): Promise<{ total: number; unread: number }> {
  const [counts] = (await tx.execute(sql`
    select count(*)::int as total,
           count(*) filter (where ${customerNotifications.readAt} is null)::int as unread
      from ${customerNotifications}
     where ${customerNotifications.deletedAt} is null
  `)) as unknown as { total: number; unread: number }[]
  return { total: Number(counts?.total ?? 0), unread: Number(counts?.unread ?? 0) }
}

export async function findNotification(tx: Tx, id: string): Promise<InboxRow | undefined> {
  const [row] = await tx
    .select()
    .from(customerNotifications)
    .where(and(eq(customerNotifications.id, id), isNull(customerNotifications.deletedAt)))
    .limit(1)
  return row
}

export async function markNotificationRead(tx: Tx, id: string, userId: string): Promise<InboxRow | undefined> {
  const [row] = await tx
    .update(customerNotifications)
    .set({ readAt: new Date(), updatedBy: userId })
    .where(eq(customerNotifications.id, id))
    .returning()
  return row
}

/** RLS narrows the update to the caller's own rows; the predicate only picks
 *  the unread ones among them. */
export function markAllNotificationsRead(tx: Tx, userId: string) {
  return tx
    .update(customerNotifications)
    .set({ readAt: new Date(), updatedBy: userId })
    .where(and(isNull(customerNotifications.readAt), isNull(customerNotifications.deletedAt)))
    .returning({ id: customerNotifications.id })
}

export async function findVisibleCustomer(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

/* ──────────────────────────────────────────────────────── marketplace */

export function listServices(tx: Tx) {
  return tx
    .select({ id: services.id, label: services.label })
    .from(services)
    .where(isNull(services.deletedAt))
    .orderBy(asc(services.label))
}

/** Customer-visible, active canned-job packages. */
export function listVisiblePackages(tx: Tx) {
  return tx
    .select({
      id: cannedJobs.id,
      name: cannedJobs.name,
      nameAr: cannedJobs.nameAr,
      category: cannedJobs.category,
      description: cannedJobs.description,
      priceHalalas: cannedJobs.priceHalalas,
    })
    .from(cannedJobs)
    .where(and(eq(cannedJobs.customerVisible, true), eq(cannedJobs.active, true), isNull(cannedJobs.deletedAt)))
    .orderBy(asc(cannedJobs.name))
}

/** Name, price and how many are free to sell — never the cost, and never the
 *  count on hand. */
export function listVisibleParts(tx: Tx) {
  return tx
    .select({
      id: parts.id,
      name: parts.name,
      priceHalalas: parts.priceHalalas,
      available: sql<number>`(${parts.onHand} - ${parts.reserved})::int`,
    })
    .from(parts)
    .where(and(eq(parts.customerVisible, true), isNull(parts.deletedAt)))
    .orderBy(asc(parts.name))
}

export type CatalogueTable = 'parts' | 'canned-jobs'

const catalogueTable = (segment: CatalogueTable) => (segment === 'parts' ? parts : cannedJobs)

export async function findCatalogueVisibility(
  tx: Tx,
  segment: CatalogueTable,
  id: string,
): Promise<{ id: string; customerVisible: boolean } | undefined> {
  const table = catalogueTable(segment)
  const [row] = await tx
    .select({ id: table.id, customerVisible: table.customerVisible })
    .from(table)
    .where(and(eq(table.id, id), isNull(table.deletedAt)))
    .limit(1)
  return row
}

export async function setCatalogueVisibility(
  tx: Tx,
  segment: CatalogueTable,
  id: string,
  customerVisible: boolean,
  userId: string,
): Promise<{ id: string; customerVisible: boolean } | undefined> {
  const table = catalogueTable(segment)
  const [row] = await tx
    .update(table)
    .set({ customerVisible, updatedBy: userId })
    .where(eq(table.id, id))
    .returning({ id: table.id, customerVisible: table.customerVisible })
  return row
}

/* ─────────────────────────────────────────────────── insurance & loans */

export function listCustomerPolicies(tx: Tx, customerId: string) {
  return tx
    .select({
      id: insurancePolicies.id,
      policyNumber: insurancePolicies.policyNumber,
      insurer: insurancePolicies.insurer,
      type: insurancePolicies.type,
      holderName: insurancePolicies.holderName,
      vehicleId: insurancePolicies.vehicleId,
      vehicleLabel: insurancePolicies.vehicleLabel,
      coverageHalalas: insurancePolicies.coverageHalalas,
      startDate: insurancePolicies.startDate,
      endDate: insurancePolicies.endDate,
      status: insurancePolicies.status,
    })
    .from(insurancePolicies)
    .where(and(eq(insurancePolicies.customerId, customerId), isNull(insurancePolicies.deletedAt)))
    .orderBy(desc(insurancePolicies.startDate))
}

export function listCustomerIncidents(tx: Tx, customerId: string) {
  return tx
    .select({
      id: insuranceIncidents.id,
      incidentNumber: insuranceIncidents.incidentNumber,
      occurredAt: insuranceIncidents.occurredAt,
      location: insuranceIncidents.location,
      city: insuranceIncidents.city,
      description: insuranceIncidents.description,
      incidentType: insuranceIncidents.incidentType,
      faultStatus: insuranceIncidents.faultStatus,
      reportSource: insuranceIncidents.reportSource,
      reportReference: insuranceIncidents.reportReference,
    })
    .from(insuranceIncidents)
    .where(and(eq(insuranceIncidents.customerId, customerId), isNull(insuranceIncidents.deletedAt)))
    .orderBy(desc(insuranceIncidents.occurredAt))
}

/** Claims carry no `customerId`: they are found only through a stored link —
 *  the policy they sit on or the incident they name. With neither, none. */
export async function listLinkedClaims(tx: Tx, policyIds: string[], incidentIds: string[]) {
  const links = [
    policyIds.length > 0 ? inArray(insuranceClaims.policyId, policyIds) : null,
    incidentIds.length > 0 ? inArray(insuranceClaims.incidentId, incidentIds) : null,
  ].filter((clause): clause is NonNullable<typeof clause> => clause !== null)
  if (links.length === 0) return []
  return tx
    .select({
      id: insuranceClaims.id,
      claimNumber: insuranceClaims.claimNumber,
      policyNumber: insuranceClaims.policyNumber,
      vehicleLabel: insuranceClaims.vehicleLabel,
      amountClaimedHalalas: insuranceClaims.amountClaimedHalalas,
      amountApprovedHalalas: insuranceClaims.amountApprovedHalalas,
      status: insuranceClaims.status,
      incidentDate: insuranceClaims.incidentDate,
      description: insuranceClaims.description,
      incidentType: insuranceClaims.incidentType,
      faultStatus: insuranceClaims.faultStatus,
      coverageStatus: insuranceClaims.coverageStatus,
      nextAction: insuranceClaims.nextAction,
      nextUpdateDue: insuranceClaims.nextUpdateDue,
    })
    .from(insuranceClaims)
    .where(and(isNull(insuranceClaims.deletedAt), or(...links)))
    .orderBy(desc(insuranceClaims.incidentDate))
}

export function listCustomerLoans(tx: Tx, customerId: string) {
  return tx
    .select({
      id: loanContracts.id,
      contractNumber: loanContracts.contractNumber,
      status: loanContracts.status,
      principalHalalas: loanContracts.principalHalalas,
      rateBps: loanContracts.rateBps,
      termMonths: loanContracts.termMonths,
      startDate: loanContracts.startDate,
      monthlyInstalmentHalalas: loanContracts.monthlyInstalmentHalalas,
    })
    .from(loanContracts)
    .where(and(eq(loanContracts.customerId, customerId), isNull(loanContracts.deletedAt)))
    .orderBy(desc(loanContracts.startDate), asc(loanContracts.contractNumber))
}

export async function insertIncident(
  tx: Tx,
  values: typeof insuranceIncidents.$inferInsert,
): Promise<IncidentRow | undefined> {
  const [row] = await tx.insert(insuranceIncidents).values(values).returning()
  return row
}

export async function insertCaseEvent(tx: Tx, values: typeof insuranceCaseEvents.$inferInsert) {
  const [row] = await tx.insert(insuranceCaseEvents).values(values).returning()
  return row
}
