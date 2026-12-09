/** Repair-case data access: the only file in this module that builds queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  is whatever the caller opened with `withTenant`. Nothing here decides
 *  anything; the stage rules live in `repair-cases.service.ts`. */
import { and, asc, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import { nextDocumentCode } from '../../db/document-sequences'
import { invoices, repairCaseDecisions, repairCaseLines, repairCasePhotos, repairCases } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'

export type CaseRow = typeof repairCases.$inferSelect
export type CaseInsert = typeof repairCases.$inferInsert
export type CaseLineRow = typeof repairCaseLines.$inferSelect
export type CaseLineInsert = typeof repairCaseLines.$inferInsert
export type CasePhotoRow = typeof repairCasePhotos.$inferSelect
export type CasePhotoInsert = typeof repairCasePhotos.$inferInsert
export type CaseDecisionRow = typeof repairCaseDecisions.$inferSelect
export type CaseDecisionInsert = typeof repairCaseDecisions.$inferInsert
export type PhotoPhase = 'damage' | 'after'

/** A case update: column values, or `NOW` for the database clock. */
export type CasePatch = { [K in keyof CaseInsert]?: CaseInsert[K] | SQL }

/** The transaction's clock (`now()`), so every timestamp a write stamps is
 *  the database's, not this process's. */
export const NOW: SQL = sql`now()`

/** The settlement documents as the case reads them. */
export interface LinkedInvoice {
  id: string
  code: string
  status: string
  zatcaStatus: string | null
  zatcaProfile: string | null
  totalHalalas: number
}

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/* ------------------------------------------------------------------ cases */

/** The raw row, resolved under RLS by id or by `RAC-0001`; 404 when absent. */
export async function findCase(tx: Tx, ref: string): Promise<CaseRow> {
  return (await findOne(tx, def('repairCases'), ref)) as CaseRow
}

/** A photo row through the generic resolver (same 404 and RLS as the list). */
export async function findPhotoRecord(tx: Tx, ref: string): Promise<CasePhotoRow> {
  return (await findOne(tx, def('repairCasePhotos'), ref)) as CasePhotoRow
}

/** Another open, live case on the same insurer's claim reference. */
export async function findOpenCaseOnClaimRef(
  tx: Tx,
  orgId: string,
  insurerName: string,
  claimRef: string,
  exceptId?: string,
): Promise<{ id: string; caseNumber: string } | undefined> {
  const [row] = await tx
    .select({ id: repairCases.id, caseNumber: repairCases.caseNumber })
    .from(repairCases)
    .where(
      and(
        eq(repairCases.orgId, orgId),
        eq(repairCases.insurerName, insurerName),
        eq(repairCases.claimRef, claimRef),
        isNull(repairCases.closedAt),
        isNull(repairCases.deletedAt),
        ...(exceptId ? [sql`${repairCases.id} <> ${exceptId}`] : []),
      ),
    )
    .limit(1)
  return row
}

export const nextCaseNumber = (tx: Tx) => nextDocumentCode(tx, 'RAC', { yearly: false })
export const nextAuthorizationNo = (tx: Tx) => nextDocumentCode(tx, 'RAUTH', { yearly: false })

export async function insertCase(tx: Tx, values: CaseInsert): Promise<CaseRow | undefined> {
  const [row] = await tx.insert(repairCases).values(values).returning()
  return row
}

/** What an update may additionally require of the row, so a concurrent
 *  transition makes it match nothing instead of overwriting. */
export interface CaseGuard {
  stage?: string
  repairNotStarted?: boolean
}

/** Applies `patch`; `undefined` when no row matched the id and the guard. */
export async function updateCase(
  tx: Tx,
  id: string,
  patch: CasePatch,
  guard: CaseGuard = {},
): Promise<CaseRow | undefined> {
  const conditions: SQL[] = [eq(repairCases.id, id)]
  if (guard.stage !== undefined) conditions.push(eq(repairCases.stage, guard.stage))
  if (guard.repairNotStarted) conditions.push(isNull(repairCases.repairStartedAt))
  const [row] = await tx
    .update(repairCases)
    .set(patch)
    .where(and(...conditions))
    .returning()
  return row
}

/** A case other than `exceptId` that already names one of these invoices. */
export async function findCaseSettledBy(
  tx: Tx,
  exceptId: string,
  invoiceIds: string[],
): Promise<{ caseNumber: string } | undefined> {
  const [row] = await tx
    .select({ caseNumber: repairCases.caseNumber })
    .from(repairCases)
    .where(
      and(
        sql`${repairCases.id} <> ${exceptId}`,
        isNull(repairCases.deletedAt),
        or(inArray(repairCases.insurerInvoiceId, invoiceIds), inArray(repairCases.customerInvoiceId, invoiceIds)),
      ),
    )
    .limit(1)
  return row
}

/* ------------------------------------------------------------------ lines */

export async function listLiveLines(tx: Tx, caseId: string): Promise<CaseLineRow[]> {
  return tx
    .select()
    .from(repairCaseLines)
    .where(and(eq(repairCaseLines.caseId, caseId), isNull(repairCaseLines.deletedAt)))
    .orderBy(asc(repairCaseLines.lineNo))
}

/** Soft-deletes every live line of the case. */
export async function retireLines(tx: Tx, caseId: string, userId: string): Promise<void> {
  await tx
    .update(repairCaseLines)
    .set({ deletedAt: sql`now()`, updatedBy: userId })
    .where(and(eq(repairCaseLines.caseId, caseId), isNull(repairCaseLines.deletedAt)))
}

export async function insertLines(tx: Tx, values: CaseLineInsert[]): Promise<CaseLineRow[]> {
  return tx.insert(repairCaseLines).values(values).returning()
}

/* ----------------------------------------------------------------- photos */

export async function listLivePhotos(tx: Tx, caseId: string, phase: PhotoPhase): Promise<CasePhotoRow[]> {
  return tx
    .select()
    .from(repairCasePhotos)
    .where(
      and(eq(repairCasePhotos.caseId, caseId), eq(repairCasePhotos.phase, phase), isNull(repairCasePhotos.deletedAt)),
    )
    .orderBy(asc(repairCasePhotos.createdAt))
}

export async function findLivePhoto(tx: Tx, caseId: string, photoId: string): Promise<CasePhotoRow | undefined> {
  const [row] = await tx
    .select()
    .from(repairCasePhotos)
    .where(
      and(eq(repairCasePhotos.id, photoId), eq(repairCasePhotos.caseId, caseId), isNull(repairCasePhotos.deletedAt)),
    )
    .limit(1)
  return row
}

export async function insertPhoto(tx: Tx, values: CasePhotoInsert): Promise<CasePhotoRow | undefined> {
  const [row] = await tx.insert(repairCasePhotos).values(values).returning()
  return row
}

export async function retirePhoto(tx: Tx, photoId: string, userId: string): Promise<void> {
  await tx
    .update(repairCasePhotos)
    .set({ deletedAt: sql`now()`, updatedBy: userId })
    .where(eq(repairCasePhotos.id, photoId))
}

/* -------------------------------------------------------------- decisions */

export async function insertDecision(tx: Tx, values: CaseDecisionInsert): Promise<void> {
  await tx.insert(repairCaseDecisions).values(values)
}

export async function listDecisions(tx: Tx, caseId: string): Promise<CaseDecisionRow[]> {
  return tx
    .select()
    .from(repairCaseDecisions)
    .where(and(eq(repairCaseDecisions.caseId, caseId), isNull(repairCaseDecisions.deletedAt)))
    .orderBy(asc(repairCaseDecisions.createdAt))
}

/* --------------------------------------------------------------- invoices */

/** Live invoices among `ids`, resolved under RLS (a foreign id is absent). */
export async function findInvoicesByIds(tx: Tx, ids: string[]): Promise<LinkedInvoice[]> {
  if (!ids.length) return []
  return tx
    .select({
      id: invoices.id,
      code: invoices.code,
      status: invoices.status,
      zatcaStatus: invoices.zatcaStatus,
      zatcaProfile: invoices.zatcaProfile,
      totalHalalas: invoices.totalHalalas,
    })
    .from(invoices)
    .where(and(inArray(invoices.id, ids), isNull(invoices.deletedAt)))
}
