/** Branded documents: every query behind the document archive — the
 *  organization's names, archiving a drawn document, the archive list and one
 *  archived row.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched. The record, brand profile, assets and
 *  templates a document is drawn from are read by `branding/assemble.ts`.
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { brandedDocuments, organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type BrandedDocumentRow = typeof brandedDocuments.$inferSelect

export async function findOrgNames(tx: Tx, orgId: string): Promise<{ name: string; nameAr: string | null } | undefined> {
  const [org] = await tx
    .select({ name: organizations.name, nameAr: organizations.nameAr })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return org
}

export async function insertDocument(
  tx: Tx,
  values: typeof brandedDocuments.$inferInsert,
): Promise<BrandedDocumentRow | undefined> {
  const [row] = await tx.insert(brandedDocuments).values(values).returning()
  return row
}

/** The newest 100 live archive rows, optionally narrowed by kind and record code. */
export function listDocuments(tx: Tx, filter: { kind?: string; recordCode?: string }): Promise<BrandedDocumentRow[]> {
  return tx
    .select()
    .from(brandedDocuments)
    .where(
      and(
        isNull(brandedDocuments.deletedAt),
        filter.kind ? eq(brandedDocuments.kind, filter.kind) : undefined,
        filter.recordCode ? eq(brandedDocuments.recordCode, filter.recordCode) : undefined,
      ),
    )
    .orderBy(desc(brandedDocuments.createdAt))
    .limit(100)
}

export async function findDocument(tx: Tx, id: string): Promise<BrandedDocumentRow | undefined> {
  const [row] = await tx
    .select()
    .from(brandedDocuments)
    .where(and(eq(brandedDocuments.id, id), isNull(brandedDocuments.deletedAt)))
    .limit(1)
  return row
}
