/** PDPL: data access.
 *
 *  Every query the consent-register and data-subject-request use cases run
 *  lives here, and this is the only file in the module that imports
 *  `drizzle-orm`. Each function takes the caller's `tx`, so the tenant context
 *  `withTenant()` set (and with it row-level security) applies unchanged.
 *  Functions return rows or `undefined`; deciding what a missing row means is
 *  the service's job.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { DATA_SUBJECT_REQUEST_OPEN_STATUSES } from '@salis/contract'
import {
  aiOrgSettings,
  consentRecords,
  customers,
  dataSubjectRequests,
  erasureRequests,
  marketingConsentRecords,
  organizations,
  pdplRequestSettings,
  users,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ConsentRecord = typeof consentRecords.$inferSelect
export type ConsentRecordInsert = typeof consentRecords.$inferInsert
export type PdplSettingsRecord = typeof pdplRequestSettings.$inferSelect
export type PdplSettingsInsert = typeof pdplRequestSettings.$inferInsert
export type DataSubjectRequestRecord = typeof dataSubjectRequests.$inferSelect
export type DataSubjectRequestInsert = typeof dataSubjectRequests.$inferInsert
export type ErasureRequestInsert = typeof erasureRequests.$inferInsert

/* --------------------------------------------------------- consent sources */

/** The tenant's AI settings row: where the `ai_processing` decision lives. */
export async function findAiConsent(tx: Tx, orgId: string) {
  const [ai] = await tx
    .select({
      pdplOptIn: aiOrgSettings.pdplOptIn,
      consentAt: aiOrgSettings.consentAt,
      consentBy: aiOrgSettings.consentBy,
      updatedAt: aiOrgSettings.updatedAt,
    })
    .from(aiOrgSettings)
    .where(and(eq(aiOrgSettings.orgId, orgId), isNull(aiOrgSettings.deletedAt)))
    .limit(1)
  return ai
}

export async function findOrgName(tx: Tx, orgId: string): Promise<string | undefined> {
  const [org] = await tx
    .select({ name: organizations.name })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return org?.name
}

/** Every marketing decision, newest first (the table is append-only). */
export async function listMarketingConsent(tx: Tx, orgId: string) {
  return tx
    .select({
      customerId: marketingConsentRecords.customerId,
      channel: marketingConsentRecords.channel,
      decision: marketingConsentRecords.decision,
      policyVersion: marketingConsentRecords.policyVersion,
      source: marketingConsentRecords.source,
      createdAt: marketingConsentRecords.createdAt,
    })
    .from(marketingConsentRecords)
    .where(eq(marketingConsentRecords.orgId, orgId))
    .orderBy(desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))
}

/** Every decision this register stores itself, newest first. */
export async function listConsentRecords(tx: Tx, orgId: string): Promise<ConsentRecord[]> {
  return tx
    .select()
    .from(consentRecords)
    .where(eq(consentRecords.orgId, orgId))
    .orderBy(desc(consentRecords.createdAt), desc(consentRecords.id))
}

export async function insertConsentRecord(tx: Tx, values: ConsentRecordInsert): Promise<ConsentRecord | undefined> {
  const [created] = await tx.insert(consentRecords).values(values).returning()
  return created
}

/* ------------------------------------------------------ the response period */

export async function findPdplSettings(tx: Tx, orgId: string): Promise<PdplSettingsRecord | undefined> {
  const [found] = await tx
    .select()
    .from(pdplRequestSettings)
    .where(and(eq(pdplRequestSettings.orgId, orgId), isNull(pdplRequestSettings.deletedAt)))
    .limit(1)
  return found
}

export async function updatePdplSettings(
  tx: Tx,
  id: string,
  set: Partial<PdplSettingsInsert>,
): Promise<PdplSettingsRecord | undefined> {
  const [updated] = await tx.update(pdplRequestSettings).set(set).where(eq(pdplRequestSettings.id, id)).returning()
  return updated
}

export async function insertPdplSettings(tx: Tx, values: PdplSettingsInsert): Promise<PdplSettingsRecord | undefined> {
  const [created] = await tx.insert(pdplRequestSettings).values(values).returning()
  return created
}

/** `receivedAt + days` as `YYYY-MM-DD` in `zone`, computed by PostgreSQL. */
export async function dueOnInZone(tx: Tx, zone: string, receivedAt: Date, days: number): Promise<string | null> {
  const rows = (await tx.execute(sql`
    select to_char(
             ((${receivedAt.toISOString()}::timestamptz at time zone ${zone})::date
                + make_interval(days => ${days})),
             'YYYY-MM-DD') as due`)) as unknown as { due: string }[]
  return rows[0]?.due ?? null
}

/* ------------------------------------------------- data-subject requests */

/** The staff queue: oldest due date first, the undated last, receipt time as
 *  the tie-break — the order `data_subject_requests_queue_idx` exists for. */
export async function listRequestQueue(tx: Tx, orgId: string): Promise<DataSubjectRequestRecord[]> {
  return tx
    .select()
    .from(dataSubjectRequests)
    .where(and(eq(dataSubjectRequests.orgId, orgId), isNull(dataSubjectRequests.deletedAt)))
    .orderBy(sql`${dataSubjectRequests.dueOn} asc nulls last`, asc(dataSubjectRequests.receivedAt))
}

/** One customer's own requests, newest first. */
export async function listCustomerRequests(
  tx: Tx,
  orgId: string,
  customerId: string,
): Promise<DataSubjectRequestRecord[]> {
  return tx
    .select()
    .from(dataSubjectRequests)
    .where(
      and(
        eq(dataSubjectRequests.orgId, orgId),
        eq(dataSubjectRequests.subjectKind, 'customer'),
        eq(dataSubjectRequests.subjectId, customerId),
        isNull(dataSubjectRequests.deletedAt),
      ),
    )
    .orderBy(desc(dataSubjectRequests.createdAt))
}

/** A live request, `SELECT … FOR UPDATE`. */
export async function lockRequest(tx: Tx, orgId: string, id: string): Promise<DataSubjectRequestRecord | undefined> {
  const locked = (await tx.execute(sql`
    select * from "data_subject_requests"
     where "org_id" = ${orgId}
       and "id" = ${id}
       and "deleted_at" is null
     for update`)) as unknown as DataSubjectRequestRecord[]
  return locked[0]
}

/** A live request of this customer's own, `SELECT … FOR UPDATE`. */
export async function lockCustomerRequest(
  tx: Tx,
  orgId: string,
  id: string,
  customerId: string,
): Promise<DataSubjectRequestRecord | undefined> {
  const locked = (await tx.execute(sql`
    select * from "data_subject_requests"
     where "org_id" = ${orgId}
       and "id" = ${id}
       and "subject_kind" = 'customer'
       and "subject_id" = ${customerId}
       and "deleted_at" is null
     for update`)) as unknown as DataSubjectRequestRecord[]
  return locked[0]
}

export async function updateRequest(
  tx: Tx,
  id: string,
  set: Partial<DataSubjectRequestInsert>,
): Promise<DataSubjectRequestRecord | undefined> {
  const [updated] = await tx.update(dataSubjectRequests).set(set).where(eq(dataSubjectRequests.id, id)).returning()
  return updated
}

/** Whether the customer already has an open request of this type. */
export async function hasOpenRequestOfType(tx: Tx, orgId: string, customerId: string, type: string): Promise<boolean> {
  const open = await tx
    .select({ id: dataSubjectRequests.id })
    .from(dataSubjectRequests)
    .where(
      and(
        eq(dataSubjectRequests.orgId, orgId),
        eq(dataSubjectRequests.subjectKind, 'customer'),
        eq(dataSubjectRequests.subjectId, customerId),
        eq(dataSubjectRequests.type, type),
        inArray(dataSubjectRequests.status, [...DATA_SUBJECT_REQUEST_OPEN_STATUSES]),
        isNull(dataSubjectRequests.deletedAt),
      ),
    )
    .limit(1)
  return open.length > 0
}

export async function insertRequest(
  tx: Tx,
  values: DataSubjectRequestInsert,
): Promise<DataSubjectRequestRecord | undefined> {
  const [created] = await tx.insert(dataSubjectRequests).values(values).returning()
  return created
}

/* -------------------------------------------------------- erasure requests */

/** A live customer's name and contact details. */
export async function findCustomerContact(tx: Tx, customerId: string) {
  const [subject] = await tx
    .select({ name: customers.name, phone: customers.phone, email: customers.email })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return subject
}

export async function insertErasureRequest(tx: Tx, values: ErasureRequestInsert): Promise<void> {
  await tx.insert(erasureRequests).values(values)
}

/* ------------------------------------------------------- people and names */

/** Customer names for a set of ids, read under the caller's RLS. */
export async function customerNames(tx: Tx, orgId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), inArray(customers.id, unique)))
  return new Map(rows.map((row) => [row.id, row.name] as const))
}

/** User names for a set of ids, read under the caller's RLS. */
export async function userNames(tx: Tx, orgId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.id, unique)))
  return new Map(rows.map((row) => [row.id, row.name] as const))
}

export async function customerExists(tx: Tx, orgId: string, customerId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return Boolean(row)
}

export async function userExists(tx: Tx, orgId: string, userId: string): Promise<boolean> {
  const [found] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, orgId), eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1)
  return Boolean(found)
}
