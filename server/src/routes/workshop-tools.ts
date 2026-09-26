/** Workshop tools — the register's summary and its checkout log (BLK-013,
 *  Tools).
 *
 *  The register is the generic `workshopTools` collection. Three things live
 *  here that the generic router must not do:
 *
 *  - `POST /workshop-tools/:id/checkout` and `/return` — the only way a tool
 *    becomes, or stops being, `checked_out`. Each moves the tool's status and
 *    holder **and** appends a row to `workshop_tool_checkouts` in one
 *    transaction, so the register and its history cannot disagree. The log is
 *    append-only at the database (`drizzle/0033`): who had a tool when is a
 *    history, and a history that can be edited is not one. A checkout of a tool
 *    that is not `available` is a 409, as is a return of one nobody holds.
 *  - `GET /workshop-tools/summary` — counts over every tool in scope (§A10),
 *    not over the page a screen holds: how many are out, in maintenance, and
 *    whose calibration is overdue or due within `TOOL_CALIBRATION_WINDOW_DAYS`.
 *    "Due" is decided by the database's `current_date` in the organization's
 *    own time zone, never the browser's clock. A tool with no calibration date
 *    is counted as such — it is not a calibrated instrument, which is a
 *    different fact from "calibration up to date".
 *
 *  Gated on `inventory`: view for the summary, edit for checkout and return —
 *  the same letter a stock movement needs. A technician holds `inventory:v`
 *  only, so they can see the register but a checkout to them is recorded by
 *  whoever issues the tool (parts, a manager), which is how a tool crib works.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { TOOL_CALIBRATION_WINDOW_DAYS, toolCheckoutBody, toolReturnBody } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { organizations, technicians, workshopToolCheckouts, workshopTools } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'inventory'

function toolsDef() {
  const found = collectionByKey('workshopTools')
  if (!found) throw new Error('collection "workshopTools" is not registered')
  return found
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerWorkshopToolRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop-tools/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [org] = await tx
        .select({ timezone: organizations.timezone })
        .from(organizations)
        .where(eq(organizations.id, principal.orgId))
        .limit(1)
      const timezone = org?.timezone ?? 'Asia/Riyadh'
      const today = sql`(now() at time zone ${timezone})::date`

      const [totals] = await rows<{
        tools: number
        available: number
        checked_out: number
        maintenance: number
        retired: number
        calibration_overdue: number
        calibration_due_soon: number
        no_calibration_date: number
        today: string
      }>(
        tx,
        sql`
          select
            count(*)::int                                                         as tools,
            count(*) filter (where ${workshopTools.status} = 'available')::int      as available,
            count(*) filter (where ${workshopTools.status} = 'checked_out')::int    as checked_out,
            count(*) filter (where ${workshopTools.status} = 'maintenance')::int    as maintenance,
            count(*) filter (where ${workshopTools.status} = 'retired')::int        as retired,
            count(*) filter (where ${workshopTools.status} <> 'retired'
                               and ${workshopTools.calibrationDue} < ${today})::int as calibration_overdue,
            count(*) filter (where ${workshopTools.status} <> 'retired'
                               and ${workshopTools.calibrationDue} >= ${today}
                               and ${workshopTools.calibrationDue} <= ${today} + ${TOOL_CALIBRATION_WINDOW_DAYS}::int)::int
                                                                                   as calibration_due_soon,
            count(*) filter (where ${workshopTools.calibrationDue} is null)::int    as no_calibration_date,
            ${today}::text                                                         as today
          from ${workshopTools}
          where ${workshopTools.deletedAt} is null
        `,
      )

      return {
        tools: totals?.tools ?? 0,
        byStatus: {
          available: totals?.available ?? 0,
          checkedOut: totals?.checked_out ?? 0,
          maintenance: totals?.maintenance ?? 0,
          retired: totals?.retired ?? 0,
        },
        calibration: {
          overdue: totals?.calibration_overdue ?? 0,
          dueSoon: totals?.calibration_due_soon ?? 0,
          windowDays: TOOL_CALIBRATION_WINDOW_DAYS,
          noCalibrationDate: totals?.no_calibration_date ?? 0,
          asOf: totals?.today ?? null,
          timezone,
        },
      }
    })
  })

  app.post('/workshop-tools/:id/checkout', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolCheckoutBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, toolsDef(), id)
      if (before.status !== 'available') {
        throw conflict(
          before.status === 'checked_out'
            ? `This tool is already checked out to ${String(before.holderTechnicianName ?? 'someone')}.`
            : `A tool in "${String(before.status)}" cannot be checked out.`,
        )
      }
      const [tech] = await tx
        .select({ id: technicians.id, name: technicians.name })
        .from(technicians)
        .where(and(eq(technicians.id, body.technicianId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw ruleViolated('That technician does not exist in this workshop.', 'technicianId')

      const [after] = await tx
        .update(workshopTools)
        .set({
          status: 'checked_out',
          holderTechnicianId: tech.id,
          holderTechnicianName: tech.name,
          updatedBy: principal.userId,
        })
        .where(and(eq(workshopTools.id, String(before.id)), eq(workshopTools.status, 'available')))
        .returning()
      /* A concurrent checkout moved it between the read and the write. */
      if (!after) throw conflict('This tool was checked out by someone else just now.')

      await tx.insert(workshopToolCheckouts).values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: (before.branchId as string | null) ?? null,
        toolId: String(before.id),
        toolCode: String(before.code),
        action: 'checkout',
        technicianId: tech.id,
        technicianName: tech.name,
        note: body.note ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        /* A checkout assigns the tool to a technician. */
        action: 'assign',
        entity: 'workshop_tool',
        entityId: String(before.id),
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })

  app.post('/workshop-tools/:id/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolReturnBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, toolsDef(), id)
      if (before.status !== 'checked_out') throw conflict('This tool is not checked out.')

      const [after] = await tx
        .update(workshopTools)
        .set({
          status: 'available',
          holderTechnicianId: null,
          holderTechnicianName: null,
          updatedBy: principal.userId,
        })
        .where(and(eq(workshopTools.id, String(before.id)), eq(workshopTools.status, 'checked_out')))
        .returning()
      if (!after) throw conflict('This tool was returned by someone else just now.')

      await tx.insert(workshopToolCheckouts).values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: (before.branchId as string | null) ?? null,
        toolId: String(before.id),
        toolCode: String(before.code),
        action: 'return',
        technicianId: (before.holderTechnicianId as string | null) ?? null,
        technicianName: (before.holderTechnicianName as string | null) ?? null,
        note: body.note ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        /* A return releases it back to the crib. */
        action: 'release',
        entity: 'workshop_tool',
        entityId: String(before.id),
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })
}

