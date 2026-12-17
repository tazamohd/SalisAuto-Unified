/** Writers for the admin-remainder collections (BLK-013 wave 2, pack AH2):
 *  templates, documents, franchise units, workshop tools and the sales
 *  playbook. Spread into `WRITERS` in `writers.ts`; kept in their own module so
 *  this pack's rules read together and the shared file changes by two lines.
 *
 *  Every rule here that reads another row does it inside the request's own
 *  transaction, under the caller's RLS — so a branch, a technician, a warranty
 *  or a linked record the caller cannot see is a 404, exactly like one that
 *  does not exist, and never a write that points at something unreadable.
 */
import { randomBytes } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  documentUpdate,
  franchiseUnitCreate,
  franchiseUnitUpdate,
  playbookEntryCreate,
  playbookEntryUpdate,
  templateCreate,
  templateProblem,
  templateUpdate,
  workshopToolCreate,
  workshopToolUpdate,
  type DocumentEntityType,
  type TemplateKind,
} from '@salis/contract'
import { equipmentWarranties, franchiseUnits, technicians } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import type { Writer } from './writers'

/** Which collection a document's `entityType` names. Each is a real
 *  collection with its own module; linking to one requires being able to
 *  read it, so a document link is never a way to probe for a record. */
const LINKED_COLLECTION: Readonly<Record<DocumentEntityType, string>> = {
  customer: 'customers',
  vehicle: 'vehicles',
  job: 'jobs',
  invoice: 'invoices',
  supplier: 'suppliers',
  employee: 'employees',
}

/** Resolves `entityType`/`entityId` to the ULID of a record the caller can
 *  see, or throws: 403 without `v` on its module, 404 when RLS hides it or it
 *  does not exist. Exported for the upload route. */
export async function resolveLinkedEntity(
  tx: Tx,
  principal: Principal,
  entityType: DocumentEntityType,
  entityId: string,
): Promise<string> {
  const def = collectionByKey(LINKED_COLLECTION[entityType])
  if (!def) throw badRequest(`"${entityType}" cannot be linked.`, 'entityType')
  requirePermission(principal, def.module, 'v')
  const row = await findOne(tx, def, entityId)
  return String(row.id)
}

async function loadTechnician(tx: Tx, id: string, field: string): Promise<{ id: string; name: string }> {
  const [row] = await tx
    .select({ id: technicians.id, name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  if (!row) throw ruleViolated('That technician does not exist in this workshop.', field)
  return row
}

/** Random, like `jobCode()`, rather than counted: a branch-scoped writer
 *  (manager, parts) sees only its own branch's tools under RLS, so a count
 *  would hand two branches the same `TL-0001`. */
function toolCode(): string {
  return `TL-${randomBytes(3).toString('hex').toUpperCase()}`
}

async function nextFranchiseCode(tx: Tx): Promise<string> {
  /* Creating a unit needs `admin:c`, held only by org-wide roles, so the count
   * sees every unit in the tenant. */
  const rows = await tx.select({ id: franchiseUnits.id }).from(franchiseUnits)
  return `FRN-${String(rows.length + 1).padStart(4, '0')}`
}

function checkTemplateText(kind: TemplateKind, body: unknown, subject: unknown): void {
  if (typeof body === 'string') {
    const problem = templateProblem(kind, body)
    if (problem) throw badRequest(problem, 'body')
  }
  if (typeof subject === 'string' && subject !== '') {
    if (kind !== 'email') throw badRequest('Only an email template has a subject.', 'subject')
    const problem = templateProblem(kind, subject)
    if (problem) throw badRequest(problem, 'subject')
  }
}

export const AH2_WRITERS: Readonly<Record<string, Writer>> = {
  /* Templates. Org-owned: written with `branch_id` null so every branch reads
   * the same wording, whichever branch the author's token names. The
   * placeholder allowlist is checked against the *merged* row on update — a
   * body valid for an email can be invalid for an SMS, so changing only the
   * kind re-checks the body it now governs. */
  documentTemplates: {
    create: templateCreate,
    update: templateUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.branchId = null
        value.subject = value.subject || null
        return value
      }
      const kind = (value.kind ?? existing.kind) as TemplateKind
      const body = value.body ?? existing.body
      const subject = 'subject' in value ? value.subject : existing.subject
      checkTemplateText(kind, body, subject)
      if ('subject' in value) value.subject = value.subject || null
      return value
    },
  },

  /* Documents. `create` is `z.never()`: a document is born only from the
   * multipart `POST /documents/upload`, the one place its bytes can arrive and be
   * proved. What a generic PATCH may change is the filing — title, category
   * and the optional linked record — never the file, its type or its size. */
  documents: {
    create: z.never(),
    update: documentUpdate,
    async toColumns(input, ctx) {
      const value = { ...input } as Record<string, unknown>
      if (typeof value.entityType === 'string' && typeof value.entityId === 'string') {
        value.entityId = await resolveLinkedEntity(
          ctx.tx,
          ctx.principal,
          value.entityType as DocumentEntityType,
          value.entityId,
        )
      }
      return value
    },
  },

  /* Franchise units. A unit is one of this tenant's own branches, resolved
   * under RLS (404 otherwise), and stored in `branch_id` itself — so the
   * royalty base is that branch's own invoices and `r_branch` narrows a
   * branch manager to their own unit. One live unit per branch. */
  franchiseUnits: {
    create: franchiseUnitCreate,
    update: franchiseUnitUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const branchesDef = collectionByKey('branches')
        if (!branchesDef) throw new Error('collection "branches" is not registered')
        const branch = await findOne(ctx.tx, branchesDef, String(value.unitBranchId))
        const [taken] = await ctx.tx
          .select({ code: franchiseUnits.code })
          .from(franchiseUnits)
          .where(and(eq(franchiseUnits.branchId, String(branch.id)), isNull(franchiseUnits.deletedAt)))
          .limit(1)
        if (taken) throw conflict(`That branch is already franchise unit ${taken.code}.`)
        delete value.unitBranchId
        value.branchId = String(branch.id)
        value.code = await nextFranchiseCode(ctx.tx)
        return value
      }
      const start = String(value.agreementStart ?? existing.agreementStart)
      const end = 'agreementEnd' in value ? value.agreementEnd : existing.agreementEnd
      if (typeof end === 'string' && end < start) {
        throw ruleViolated('An agreement cannot end before it starts.', 'agreementEnd')
      }
      return value
    },
  },

  /* Workshop tools. The permanent assignee and the warranty are resolved
   * under RLS and must be this tenant's; the assignee's name is read from the
   * technician row, never posted. `checked_out` is not settable here (the
   * contract's writable-status enum omits it), and a tool that is checked out
   * cannot have its status changed generically either — only
   * `POST /workshop-tools/:id/return` ends a checkout, because it is the one
   * that writes the log row saying so. */
  workshopTools: {
    create: workshopToolCreate,
    update: workshopToolUpdate,
    lifecycle: 'workshopTool',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) value.code = toolCode()

      if (existing?.status === 'checked_out' && 'status' in value) {
        throw ruleViolated('This tool is checked out; record its return first.', 'status')
      }

      if (typeof value.assignedTechnicianId === 'string') {
        const tech = await loadTechnician(ctx.tx, value.assignedTechnicianId, 'assignedTechnicianId')
        value.assignedTechnicianName = tech.name
      } else if (value.assignedTechnicianId === null) {
        value.assignedTechnicianName = null
      }

      if (typeof value.warrantyId === 'string') {
        const [warranty] = await ctx.tx
          .select({ id: equipmentWarranties.id })
          .from(equipmentWarranties)
          .where(and(eq(equipmentWarranties.id, value.warrantyId), isNull(equipmentWarranties.deletedAt)))
          .limit(1)
        if (!warranty) throw notFound('Equipment warranty')
      }
      return value
    },
  },

  /* Sales playbook. Org-owned (`branch_id` null). `publishedAt` is derived
   * from `published` — kept from the first publication, cleared on
   * unpublishing — never accepted as input. */
  salesPlaybookEntries: {
    create: playbookEntryCreate,
    update: playbookEntryUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.branchId = null
      if ('published' in value) {
        value.publishedAt = value.published
          ? ((existing?.publishedAt as Date | null | undefined) ?? new Date())
          : null
      }
      return value
    },
  },
}
