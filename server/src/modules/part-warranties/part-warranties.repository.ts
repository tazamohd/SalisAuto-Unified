/** Part warranties: every query behind recording a replaced part, its
 *  photos, closing the part line, supplier/OEM claims and the garage's photo
 *  rule.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { PART_WARRANTY_PHOTOS_FLAG } from '@salis/contract'
import {
  customerPartWarranties,
  featureFlags,
  invoiceLines,
  invoices,
  partWarrantyClaims,
  parts,
  suppliers,
  workshopPhotos,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type WarrantyRow = typeof customerPartWarranties.$inferSelect
export type ClaimRow = typeof partWarrantyClaims.$inferSelect
export type PhotoRow = typeof workshopPhotos.$inferSelect
export type FlagRow = typeof featureFlags.$inferSelect

/* ─────────────────────────────────────────────────────────── photo rule */

/** The stored photo-rule flag of an organization. */
export async function findPhotosFlag(tx: Tx, orgId: string): Promise<{ enabled: boolean } | undefined> {
  const [row] = await tx
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(
      and(
        eq(featureFlags.orgId, orgId),
        eq(featureFlags.featureKey, PART_WARRANTY_PHOTOS_FLAG),
        isNull(featureFlags.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** The same flag row, whole and locked, for switching it. */
export async function lockPhotosFlag(tx: Tx, orgId: string): Promise<FlagRow | undefined> {
  const [row] = await tx
    .select()
    .from(featureFlags)
    .where(
      and(
        eq(featureFlags.orgId, orgId),
        eq(featureFlags.featureKey, PART_WARRANTY_PHOTOS_FLAG),
        isNull(featureFlags.deletedAt),
      ),
    )
    .for('update')
    .limit(1)
  return row
}

export async function updateFlag(
  tx: Tx,
  id: string,
  values: Partial<typeof featureFlags.$inferInsert>,
): Promise<FlagRow | undefined> {
  const [row] = await tx.update(featureFlags).set(values).where(eq(featureFlags.id, id)).returning()
  return row
}

export async function insertFlag(tx: Tx, values: typeof featureFlags.$inferInsert): Promise<FlagRow | undefined> {
  const [row] = await tx.insert(featureFlags).values(values).returning()
  return row
}

/* ─────────────────────────────────────────────────────────── part lines */

/** Live photos of a part line, counted by purpose. */
export function countPhotosByPurpose(tx: Tx, partWarrantyId: string) {
  return tx
    .select({ purpose: workshopPhotos.purpose, n: sql<number>`count(*)::int` })
    .from(workshopPhotos)
    .where(and(eq(workshopPhotos.partWarrantyId, partWarrantyId), isNull(workshopPhotos.deletedAt)))
    .groupBy(workshopPhotos.purpose)
}

/** The part line, locked for the rest of the transaction. */
export async function lockWarranty(tx: Tx, id: string): Promise<WarrantyRow | undefined> {
  const [row] = await tx
    .select()
    .from(customerPartWarranties)
    .where(and(eq(customerPartWarranties.id, id), isNull(customerPartWarranties.deletedAt)))
    .for('update')
    .limit(1)
  return row
}

export async function findPartId(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: parts.id })
    .from(parts)
    .where(and(eq(parts.id, id), isNull(parts.deletedAt)))
    .limit(1)
  return row
}

export async function findSupplierId(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
    .limit(1)
  return row
}

/** An invoice line, only if it sits on an invoice raised on this job card. */
export async function findInvoiceLineOnJobCard(tx: Tx, invoiceLineId: string, jobCardId: string) {
  const [line] = await tx
    .select({ kind: invoiceLines.kind, partSku: invoiceLines.partSku, description: invoiceLines.description })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .where(
      and(
        eq(invoiceLines.id, invoiceLineId),
        eq(invoices.jobCardId, jobCardId),
        isNull(invoiceLines.deletedAt),
        isNull(invoices.deletedAt),
      ),
    )
    .limit(1)
  return line
}

export async function insertWarranty(
  tx: Tx,
  values: typeof customerPartWarranties.$inferInsert,
): Promise<WarrantyRow | undefined> {
  const [row] = await tx.insert(customerPartWarranties).values(values).returning()
  return row
}

export async function insertPhoto(tx: Tx, values: typeof workshopPhotos.$inferInsert): Promise<PhotoRow | undefined> {
  const [row] = await tx.insert(workshopPhotos).values(values).returning()
  return row
}

/** Moves a line to fitted only while it is still pending: of two concurrent
 *  closes, one gets the row and the other `undefined`. */
export async function markFitted(
  tx: Tx,
  id: string,
  values: Partial<typeof customerPartWarranties.$inferInsert>,
): Promise<WarrantyRow | undefined> {
  const [row] = await tx
    .update(customerPartWarranties)
    .set(values)
    .where(and(eq(customerPartWarranties.id, id), eq(customerPartWarranties.status, 'pending')))
    .returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── claims */

export async function insertClaim(tx: Tx, values: typeof partWarrantyClaims.$inferInsert): Promise<ClaimRow | undefined> {
  const [row] = await tx.insert(partWarrantyClaims).values(values).returning()
  return row
}

export async function lockClaim(tx: Tx, id: string): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .select()
    .from(partWarrantyClaims)
    .where(eq(partWarrantyClaims.id, id))
    .for('update')
    .limit(1)
  return row
}

/** Moves a claim only if it is still in `fromStatus`. */
export async function moveClaim(
  tx: Tx,
  id: string,
  fromStatus: ClaimRow['status'],
  values: Partial<typeof partWarrantyClaims.$inferInsert>,
): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .update(partWarrantyClaims)
    .set(values)
    .where(and(eq(partWarrantyClaims.id, id), eq(partWarrantyClaims.status, fromStatus)))
    .returning()
  return row
}
