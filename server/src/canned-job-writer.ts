/** Writes one canned job and its lines — the single place a service package
 *  is created, shared by `POST /canned-jobs` and the bulk import
 *  (`data-import/canned-jobs.ts`) so the two can never price a bundle
 *  differently.
 *
 *  `computeInvoiceTotals` (the same function `POST /estimates` uses) prices the
 *  bundle from its lines; nothing about the price is accepted from the caller.
 *  The audit entry is the caller's to write, because only the caller knows
 *  whether this was one request or a row of an import.
 */
import { ulid } from 'ulid'
import type { CannedJobCreate } from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { cannedJobLines, cannedJobs } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { notFound } from './http/errors'

export async function createCannedJob(
  tx: Tx,
  principal: Principal,
  input: CannedJobCreate,
): Promise<Record<string, unknown>> {
  const { subtotalHalalas } = computeInvoiceTotals(
    input.lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
  )
  const id = ulid()
  const [row] = await tx
    .insert(cannedJobs)
    .values({
      id,
      orgId: principal.orgId,
      branchId: null,
      name: input.name,
      nameAr: input.nameAr ?? null,
      category: input.category ?? null,
      description: input.description ?? null,
      active: true,
      priceHalalas: subtotalHalalas,
      lineCount: input.lines.length,
      /* CC-02: the standard job time, when this package claims to be the
       * garage's standard bundle for a service. A second package claiming
       * the same service loses to `canned_jobs_standard_service_idx`
       * rather than to a check here. */
      service: input.service ?? null,
      standardMinutes: input.standardMinutes ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    } as never)
    .returning()
  if (!row) throw notFound('Canned job')

  await tx.insert(cannedJobLines).values(
    input.lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      cannedJobId: id,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      partSku: line.partSku ?? null,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })) as never,
  )
  return row as Record<string, unknown>
}
