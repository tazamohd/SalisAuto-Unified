/** Sales targets — a revenue goal per organization per period, compared with
 *  the invoices actually raised over that period (V5-10 — Sales Management,
 *  `drizzle/0090_sales_targets.sql`).
 *
 *   - GET    /sales-targets        every target, each with its achievement   invoices:v
 *   - POST   /sales-targets        record a target                           invoices:c
 *   - PATCH  /sales-targets/:id    edit a target (optimistic version lock)    invoices:e
 *   - DELETE /sales-targets/:id    soft-delete a target                       invoices:d
 *
 *  **Why a bespoke router and not the generic collection.** The list is a
 *  report, not a page of rows: each target's `achievementHalalas` is the sum
 *  of the organization's invoices over the target's own period, computed in
 *  SQL — the generic router cannot join that, and §5b forbids a client summing
 *  a page of invoices into a period total.
 *
 *  **The achievement is the repo's own revenue figure, not a new one.** It
 *  sums `total_halalas` over invoices whose status is a real sale — the same
 *  exclusion the VAT return uses (`finance-reports.ts`: `status not in
 *  ('draft','cancelled','pending_clearance','rejected')`) — placed in the
 *  period by tax point: `issued_at` read as Riyadh local days, half-open so
 *  the last day is whole. A draft is not money anyone owes; a cancelled or
 *  rejected document is not a sale.
 *
 *  **Scope.** Targets are organization-owned (`branch_id` null), so every
 *  branch sees them. Invoices are read under the caller's RLS, so a
 *  branch-scoped caller's achievement is its own branch's invoices; the
 *  response says which scope it is (`achievementScope`), exactly as
 *  `routes/budgets.ts` labels its actuals.
 *
 *  Gated on `invoices` — the module the Sales-Management screen already maps to
 *  (`app/src/data/generated/rbac.ts`), so no cell of the RBAC matrix moves.
 *  Every write is audited.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { salesTargetCreate, salesTargetUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { invoices, salesTargets } from '../db/schema'
import { nextDocumentCode } from '../db/document-sequences'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { num, rows } from '../modules/finance/finance-statements.service'

export interface SalesTargetDeps {
  db: Database
}

const MODULE = 'invoices'

type SalesTargetRow = typeof salesTargets.$inferSelect

/** The invoice statuses that are NOT a sale — the same exclusion the VAT
 *  return applies (`finance-reports.ts`). Named here so the rule is read, not
 *  implied, and echoed in the response. */
const NON_SALE_STATUSES = ['draft', 'cancelled', 'pending_clearance', 'rejected'] as const

/** The tax time zone the revenue report reads dates in (`finance-reports.ts`,
 *  `TAX_TIME_ZONE`). Kept identical so a target's achievement lands an invoice
 *  in the same period the VAT return does. */
const TAX_TIME_ZONE = 'Asia/Riyadh'

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

interface Presented {
  id: string
  code: string
  periodStart: string
  periodEnd: string
  targetHalalas: number
  achievementHalalas: number
  varianceHalalas: number
  notes: string | null
  version: number
  createdAt: string | null
}

function present(row: SalesTargetRow, achievementHalalas: number): Presented {
  const target = num(row.targetHalalas)
  return {
    id: row.id,
    code: row.code,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    targetHalalas: target,
    achievementHalalas,
    varianceHalalas: achievementHalalas - target,
    notes: row.notes ?? null,
    version: row.version,
    createdAt: iso(row.createdAt),
  }
}

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid sales target.', issue?.path.join('.'))
  }
  return parsed.data
}

async function loadTarget(tx: Tx, ref: string, forUpdate = false): Promise<SalesTargetRow> {
  const base = tx
    .select()
    .from(salesTargets)
    .where(
      and(isNull(salesTargets.deletedAt), sql`(${salesTargets.id} = ${ref} or ${salesTargets.code} = ${ref})`),
    )
    .limit(1)
  const found = forUpdate ? await base.for('update') : await base
  const row = found[0]
  /* A target in another organization is invisible under RLS, so it is a 404 —
   * never a 403, which would confirm it exists. */
  if (!row) throw notFound('Sales target')
  return row
}

/** TGT-NNNN from the org's `document_sequences` counter, in the create's own
 *  transaction — the counter's row lock serialises two simultaneous creates
 *  so the second does not collide on `sales_targets_org_code_idx`. */
function nextCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'TGT', { yearly: false })
}

/** A second target for the same dates is refused before the unique index would
 *  turn it into a 500. */
async function assertNoTwin(
  tx: Tx,
  periodStart: string,
  periodEnd: string,
  exceptId: string | null,
): Promise<void> {
  const [twin] = await tx
    .select({ id: salesTargets.id, code: salesTargets.code })
    .from(salesTargets)
    .where(
      and(
        isNull(salesTargets.deletedAt),
        eq(salesTargets.periodStart, periodStart),
        eq(salesTargets.periodEnd, periodEnd),
        exceptId ? sql`${salesTargets.id} <> ${exceptId}` : sql`true`,
      ),
    )
    .limit(1)
  if (twin) {
    throw conflict(`Sales target ${twin.code} already covers this period.`)
  }
}

/** The achievement for one period: the organisation's invoiced sales over it,
 *  by tax point, under the caller's RLS. One row, so a scalar. */
async function achievementFor(tx: Tx, periodStart: string, periodEnd: string): Promise<number> {
  const [row] = await rows<{ achieved: number }>(
    tx,
    sql`
      select coalesce(sum(${invoices.totalHalalas}), 0)::bigint as achieved
      from ${invoices}
      where ${invoices.deletedAt} is null
        and ${invoices.status} not in (${sql.join(
          NON_SALE_STATUSES.map((s) => sql`${s}`),
          sql`, `,
        )})
        and ${invoices.issuedAt} >= ((${periodStart}::date)::timestamp at time zone ${TAX_TIME_ZONE})
        and ${invoices.issuedAt} < (((${periodEnd}::date) + 1)::timestamp at time zone ${TAX_TIME_ZONE})
    `,
  )
  return num(row?.achieved)
}

export function registerSalesTargetRoutes(app: FastifyInstance, deps: SalesTargetDeps): void {
  /* ------------------------------------------------------ GET /sales-targets
   * Every target, each with its achievement: the invoiced sales over the
   * target's own period, by tax point, summed in SQL. A left join so a target
   * with no sales yet reports zero rather than vanishing. The totals are summed
   * here, over every target, never by the client over a page. */
  app.get('/sales-targets', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const achieved = await rows<{ id: string; achieved: number }>(
        tx,
        sql`
          select ${salesTargets.id} as id,
                 coalesce(sum(${invoices.totalHalalas}) filter (where ${invoices.id} is not null), 0)::bigint as achieved
          from ${salesTargets}
          left join ${invoices}
            on ${invoices.orgId} = ${salesTargets.orgId}
           and ${invoices.deletedAt} is null
           and ${invoices.status} not in (${sql.join(
             NON_SALE_STATUSES.map((s) => sql`${s}`),
             sql`, `,
           )})
           and ${invoices.issuedAt} >= ((${salesTargets.periodStart})::timestamp at time zone ${TAX_TIME_ZONE})
           and ${invoices.issuedAt} < (((${salesTargets.periodEnd}) + 1)::timestamp at time zone ${TAX_TIME_ZONE})
          where ${salesTargets.deletedAt} is null
          group by ${salesTargets.id}
        `,
      )
      const achievedById = new Map(achieved.map((r) => [r.id, num(r.achieved)]))

      const list = await tx
        .select()
        .from(salesTargets)
        .where(isNull(salesTargets.deletedAt))
        .orderBy(sql`${salesTargets.periodStart} desc`, salesTargets.code)

      const out = list.map((row) => present(row, achievedById.get(row.id) ?? 0))

      return {
        /* Invoices are read under RLS, so a branch-scoped caller's achievement
         * is its own branch's sales; an org/platform caller's is the whole org. */
        achievementScope: principal.scope === 'branch' ? 'branch' : 'organization',
        saleStatusesExcluded: NON_SALE_STATUSES,
        rows: out,
        totals: {
          count: out.length,
          targetHalalas: out.reduce((s, r) => s + r.targetHalalas, 0),
          achievementHalalas: out.reduce((s, r) => s + r.achievementHalalas, 0),
        },
      }
    })
  })

  /* ----------------------------------------------------- POST /sales-targets */
  app.post('/sales-targets', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(salesTargetCreate, request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      await assertNoTwin(tx, input.periodStart, input.periodEnd, null)

      const [row] = await tx
        .insert(salesTargets)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          code: await nextCode(tx),
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          targetHalalas: input.targetHalalas,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw new Error('sales target insert returned nothing')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'sales_target',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return present(row, await achievementFor(tx, input.periodStart, input.periodEnd))
    })
    reply.code(201)
    return created
  })

  /* --------------------------------------------------- PATCH /sales-targets/:id */
  app.patch('/sales-targets/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(salesTargetUpdate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadTarget(tx, id, true)
      if (before.version !== input.version) {
        throw conflict('This sales target changed since you loaded it.')
      }
      const periodStart = input.periodStart ?? String(before.periodStart)
      const periodEnd = input.periodEnd ?? String(before.periodEnd)
      if (periodStart > periodEnd) {
        throw badRequest('The period must end on or after the day it starts.', 'periodEnd')
      }
      if (periodStart !== String(before.periodStart) || periodEnd !== String(before.periodEnd)) {
        await assertNoTwin(tx, periodStart, periodEnd, before.id)
      }

      const [after] = await tx
        .update(salesTargets)
        .set({
          periodStart,
          periodEnd,
          ...(input.targetHalalas !== undefined ? { targetHalalas: input.targetHalalas } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          updatedBy: principal.userId,
        })
        .where(and(eq(salesTargets.id, before.id), eq(salesTargets.version, before.version)))
        .returning()
      if (!after) throw conflict('This sales target changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'sales_target',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return present(after, await achievementFor(tx, periodStart, periodEnd))
    })
  })

  /* -------------------------------------------------- DELETE /sales-targets/:id
   * A soft delete: the row stays for the audit trail, out of every read behind
   * `deleted_at is null`. */
  app.delete('/sales-targets/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }

    await withTenant(deps.db, principal, async (tx) => {
      const before = await loadTarget(tx, id, true)
      const [after] = await tx
        .update(salesTargets)
        .set({ deletedAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(salesTargets.id, before.id), eq(salesTargets.version, before.version)))
        .returning()
      if (!after) throw conflict('This sales target changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'sales_target',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
    })
    reply.code(204)
  })
}
