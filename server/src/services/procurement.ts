/** Procurement steps shared by the procurement routes, reorder and the AI
 *  automation that raises requisitions, so none of them imports a route file. */
import { ulid } from 'ulid'
import { nextDocumentCode } from '../db/document-sequences'
import { requisitionLines } from '../db/schema'
import type { Tx } from '../db/tenant'

export async function insertRequisitionLines(
  tx: Tx,
  principal: { orgId: string; branchId: string | null; userId: string },
  requisitionId: string,
  lines: readonly {
    partSku?: string
    description: string
    descriptionAr?: string
    qty: number
    estUnitPriceHalalas: number
  }[],
): Promise<void> {
  await tx.insert(requisitionLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      requisitionId,
      partSku: line.partSku ?? null,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      qty: line.qty,
      estUnitPriceHalalas: line.estUnitPriceHalalas,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/** The next `REQ-NNNN` / `PO-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter, so two rows never collide on the unique
 *  `(org_id, code)` index — which a branch-narrowed `count(*)` under RLS, or
 *  two concurrent requests, used to make them do. */
export async function nextCode(tx: Tx, prefix: 'REQ' | 'PO'): Promise<string> {
  return nextDocumentCode(tx, prefix, { yearly: false })
}
