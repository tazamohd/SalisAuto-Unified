/** Shared parts of the Odoo imports (finance F1-08): reading the uploaded file
 *  and the `odoo_external_ids` index the importers re-run against.
 *
 *  Nothing here talks to Odoo or to any authority; the input is a CSV string
 *  from the request body and the output is rows of our own tables.
 */
import { and, eq, isNull } from 'drizzle-orm'
import {
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  ODOO_MODEL_TABLE,
  checkOdooHeaders,
  parseCsv,
  type OdooColumn,
  type OdooModel,
} from '@salis/contract'
import { ulid } from 'ulid'
import { writeAudit, type AuditAction } from '../audit/audit'
import { odooExternalIds } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { badRequest, conflict } from '../http/errors'

export interface RequestMeta {
  requestId?: string
  ip?: string
  userAgent?: string
}

export interface OdooFile {
  /** `canonical[i]` is the Odoo column name of the file's i-th header. */
  canonical: (string | null)[]
  rows: string[][]
  lines: number[]
}

/** Parses the upload and checks its header row against the columns an Odoo
 *  export has, refusing (400) a malformed file, an unknown column or a missing
 *  required one — never ignoring a column the importer does not understand. */
export function readOdooFile(csv: string, columns: readonly OdooColumn[]): OdooFile {
  let doc
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw badRequest(error.message, 'csv')
    throw error
  }
  const check = checkOdooHeaders(columns, doc.headers)
  if (check.problems.length > 0) {
    throw badRequest(`${check.problems.join('; ')}. Accepted columns: ${columns.map((c) => c.name).join(', ')}.`, 'csv')
  }
  return { canonical: check.canonical, rows: doc.rows, lines: doc.lines }
}

/** What the importers know of the external ids of one Odoo model. */
export interface ExternalIdIndex {
  /** Odoo id → our record's id. */
  byXml: Map<string, string>
  /** Our record's id → Odoo id. */
  byRecord: Map<string, string>
  /** Whether a record id is one the importer can still see. Set by the
   *  importer once it has loaded its records; an index row naming a record
   *  that is not live is dangling (`salis_id` has no foreign key). */
  isLive?: (salisId: string) => boolean
}

export async function loadExternalIds(tx: Tx, orgId: string, model: OdooModel): Promise<ExternalIdIndex> {
  const rows = await tx
    .select({ xml: odooExternalIds.odooXmlId, id: odooExternalIds.salisId })
    .from(odooExternalIds)
    .where(and(eq(odooExternalIds.orgId, orgId), eq(odooExternalIds.model, model), isNull(odooExternalIds.deletedAt)))
  return {
    byXml: new Map(rows.map((r) => [r.xml, r.id])),
    byRecord: new Map(rows.map((r) => [r.id, r.xml])),
  }
}

/** Makes `odoo_external_ids` say that `xmlId` is `salisId`'s Odoo id. Returns
 *  whether a row was written (`false` = it already said so). A record whose Odoo
 *  id changed gets its row re-pointed; an Odoo id another record holds is the
 *  caller's to avoid (it matches by external id first). */
export async function ensureExternalId(
  tx: Tx,
  principal: Principal,
  index: ExternalIdIndex,
  model: OdooModel,
  xmlId: string,
  salisId: string,
): Promise<boolean> {
  const holder = index.byXml.get(xmlId)
  if (holder === salisId) return false
  if (holder !== undefined) {
    if (index.isLive?.(holder)) {
      throw conflict(`The Odoo id ${xmlId} already belongs to another record of this organization.`)
    }
    /* The index still names this Odoo id for a record the importer no longer
     * finds (it was deleted since — `salis_id` has no foreign key to follow
     * it). The importer only reaches here for a record that is not that one,
     * so the dangling row is retired and the id goes to the live record. */
    await tx
      .update(odooExternalIds)
      .set({ deletedAt: new Date(), updatedBy: principal.userId })
      .where(
        and(
          eq(odooExternalIds.orgId, principal.orgId),
          eq(odooExternalIds.model, model),
          eq(odooExternalIds.odooXmlId, xmlId),
          isNull(odooExternalIds.deletedAt),
        ),
      )
    index.byXml.delete(xmlId)
    index.byRecord.delete(holder)
  }
  const previous = index.byRecord.get(salisId)
  if (previous !== undefined) {
    await tx
      .update(odooExternalIds)
      .set({ odooXmlId: xmlId, updatedBy: principal.userId, updatedAt: new Date() })
      .where(
        and(
          eq(odooExternalIds.orgId, principal.orgId),
          eq(odooExternalIds.salisTable, ODOO_MODEL_TABLE[model]),
          eq(odooExternalIds.salisId, salisId),
          isNull(odooExternalIds.deletedAt),
        ),
      )
    index.byXml.delete(previous)
  } else {
    await tx.insert(odooExternalIds).values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      model,
      odooXmlId: xmlId,
      salisTable: ODOO_MODEL_TABLE[model],
      salisId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  index.byXml.set(xmlId, salisId)
  index.byRecord.set(salisId, xmlId)
  return true
}

/** One audit row for one record an import wrote, `source: 'import'` as the
 *  generic importer writes them. */
export async function auditImported(
  tx: Tx,
  principal: Principal,
  meta: RequestMeta,
  action: Extract<AuditAction, 'create' | 'update'>,
  entity: string,
  entityId: string,
  before: unknown,
  after: unknown,
): Promise<void> {
  await writeAudit(tx, { actor: principal, action, entity, entityId, before, after, source: 'import', ...meta })
}
