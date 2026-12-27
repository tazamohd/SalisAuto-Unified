/** Canned jobs: creating and editing a predefined, priced service package,
 *  and reading its lines.
 *
 *  The price is never accepted from the client: `computeInvoiceTotals` (the
 *  same function `POST /estimates` uses) prices the bundle from its lines, and
 *  a `lines` array on an edit replaces every line and reprices the job.
 *  Queries live in `canned-jobs.repository.ts`; the `estimates` grants are
 *  checked by the route.
 */
import { ulid } from 'ulid'
import type { CannedJobCreate, CannedJobUpdate } from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import * as repo from './canned-jobs.repository'
import type { CannedJobLineRow, CannedJobRow } from './canned-jobs.repository'

export type { CannedJobLineRow, CannedJobRow } from './canned-jobs.repository'

/** Request facts for the audit trail; empty when no request is behind the call.
 *  `source` marks a write made by a bulk import rather than one record at a
 *  time, the same way the generic importer's audit rows are marked. */
export type AuditMeta = Partial<RequestMeta> & { source?: 'import' | 'api' }

type LineInput = CannedJobCreate['lines'][number]

async function loadCannedJob(tx: Tx, id: string): Promise<CannedJobRow> {
  const row = await repo.findCannedJob(tx, id)
  if (!row) throw notFound('Canned job')
  return row
}

/** The stored lines of a package, in the order they were given. */
function lineRows(principal: Principal, cannedJobId: string, lines: readonly LineInput[]) {
  return lines.map((line, index) => ({
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    cannedJobId,
    description: line.description,
    descriptionAr: line.descriptionAr ?? null,
    kind: line.kind,
    qty: line.qty,
    unitPriceHalalas: line.unitPriceHalalas,
    partSku: line.partSku ?? null,
    sort: index,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }))
}

/* ─────────────────────────────────────────────────────────────── create */

export async function createCannedJob(
  tx: Tx,
  principal: Principal,
  input: CannedJobCreate,
  meta: AuditMeta = {},
): Promise<CannedJobRow> {
  const { subtotalHalalas } = computeInvoiceTotals(
    input.lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
  )
  const id = ulid()
  const row = await repo.insertCannedJob(tx, {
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
     * rather than to a check in this service. */
    service: input.service ?? null,
    standardMinutes: input.standardMinutes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Canned job')

  await repo.insertLines(tx, lineRows(principal, id, input.lines))

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'canned_job',
    entityId: id,
    after: row as Record<string, unknown>,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────────────────────── update */

/** Other fields may be sent alone; a `lines` array replaces every existing
 *  line and reprices the job, the same delete-then-insert
 *  `PATCH /estimates/:id` runs. */
export async function updateCannedJob(
  tx: Tx,
  principal: Principal,
  id: string,
  input: CannedJobUpdate,
  meta: AuditMeta = {},
): Promise<CannedJobRow> {
  const before = await loadCannedJob(tx, id)

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.name !== undefined) patch.name = input.name
  if (input.nameAr !== undefined) patch.nameAr = input.nameAr ?? null
  if (input.category !== undefined) patch.category = input.category ?? null
  if (input.description !== undefined) patch.description = input.description ?? null
  if (input.active !== undefined) patch.active = input.active
  if (input.customerVisible !== undefined) patch.customerVisible = input.customerVisible
  /* CC-02. Null clears the claim; the CHECK refuses minutes without a
   * service, so clearing the service clears the minutes with it. */
  if (input.service !== undefined) {
    patch.service = input.service ?? null
    if (input.service === null) patch.standardMinutes = null
  }
  if (input.standardMinutes !== undefined) {
    patch.standardMinutes = input.standardMinutes ?? null
  }
  /* A standard time nothing can look up is refused here with the reason,
   * rather than reaching `canned_jobs_standard_needs_service_chk` as an
   * unexplained database error. The CHECK is still the backstop. */
  const nextService = patch.service !== undefined ? patch.service : before.service
  const nextStandard =
    patch.standardMinutes !== undefined ? patch.standardMinutes : before.standardMinutes
  if (nextStandard !== null && nextService === null) {
    throw ruleViolated('A standard job time needs the service it is the standard for.', 'service')
  }

  if (input.lines) {
    const { subtotalHalalas } = computeInvoiceTotals(
      input.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
    )
    patch.priceHalalas = subtotalHalalas
    patch.lineCount = input.lines.length
    await repo.deleteLines(tx, before.id)
    await repo.insertLines(tx, lineRows(principal, before.id, input.lines))
  }

  const after = await repo.updateCannedJobAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This canned job changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'canned_job',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────────── lines */

/** The package's live lines in order; an unknown package is a 404. */
export async function cannedJobLines(tx: Tx, id: string): Promise<CannedJobLineRow[]> {
  const job = await loadCannedJob(tx, id)
  return repo.listLines(tx, job.id)
}
