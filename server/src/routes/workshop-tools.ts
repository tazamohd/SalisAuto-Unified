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
 *    append-only at the database (`drizzle/0046`): who had a tool when is a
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
 *  GL-10 added the rest of what a crib does:
 *
 *  - `POST /workshop-tools/:id/requests` and
 *    `POST /workshop-tool-requests/:id/approve|reject|cancel` — a technician
 *    asks, somebody with the approve letter decides. A checkout may fulfil an
 *    approved request or be a direct issue at the counter, but it may not walk
 *    around a request still waiting for a decision.
 *  - `GET /workshop-tools/late-returns` — the checked-out tools past the date
 *    they were promised back. A loan issued with no date is open-ended and is
 *    never in this list; it is counted on its own line in `/summary`.
 *  - `POST /workshop-tools/:id/service` and
 *    `GET /workshop-tools/maintenance-due` — the service interval, the last
 *    service and the next due date. Separate from `calibrationDue`, which is a
 *    certificate from outside and is a different fact (see
 *    `docs/gov-access/tool-calibration.md`, G-08).
 *
 *  The day arithmetic and the ordering of both lists are the contract's pure
 *  `rules/tools.ts`, which the Tools screen also uses, so the server's answer
 *  and the screen's cannot drift. Every "late" and "due" is the organization's
 *  own calendar day, read from the database in its time zone.
 *
 *  Gated on `inventory`: view for the summary and the two lists, edit for
 *  checkout, return and a service, approve (`a`) for a decision on a request —
 *  the same letter a stock movement needs for the write half. A technician
 *  holds `inventory:v` only, so they can see the register and ask for a tool,
 *  but a checkout to them is recorded by whoever issues it (parts, a manager)
 *  and the decision on their request is never their own, which is how a tool
 *  crib works.
 */
import { and, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  TOOL_CALIBRATION_WINDOW_DAYS,
  toolCheckoutBody,
  toolRequestCreate,
  toolRequestDecisionBody,
  toolReturnBody,
  toolServiceBody,
} from '@salis/contract'
import {
  TOOL_MAINTENANCE_WINDOW_DAYS,
  lateToolReturns,
  toolMaintenanceDueOn,
  toolMaintenanceReminders,
  type ToolLoan,
} from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { technicians, workshopToolCheckouts, workshopToolRequests, workshopTools } from '../db/schema'
import { orgTimeZone } from '../db/org-timezone'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'

const MODULE = 'inventory'

function toolsDef() {
  const found = collectionByKey('workshopTools')
  if (!found) throw new Error('collection "workshopTools" is not registered')
  return found
}

function requestsDef() {
  const found = collectionByKey('workshopToolRequests')
  if (!found) throw new Error('collection "workshopToolRequests" is not registered')
  return found
}

/** The organization's own calendar day. Every "late" and "due" decision here
 *  is made against this, never a browser clock and never the server's own
 *  locale (§A10 and the `/summary` note above). */
async function orgToday(tx: Tx, orgId: string): Promise<{ today: string; timezone: string }> {
  const timezone = await orgTimeZone(tx, orgId)
  const [row] = await rows<{ today: string }>(tx, sql`select (now() at time zone ${timezone})::date::text as today`)
  if (!row) throw new Error('the database returned no current date')
  return { today: row.today, timezone }
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, body: unknown): T {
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
      const timezone = await orgTimeZone(tx, principal.orgId)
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
        late_returns: number
        due_back_today: number
        open_ended_loans: number
        maintenance_overdue: number
        maintenance_due_soon: number
        never_serviced: number
        maintenance_not_tracked: number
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
            count(*) filter (where ${workshopTools.status} = 'checked_out'
                               and ${workshopTools.expectedReturnOn} < ${today})::int as late_returns,
            count(*) filter (where ${workshopTools.status} = 'checked_out'
                               and ${workshopTools.expectedReturnOn} = ${today})::int as due_back_today,
            count(*) filter (where ${workshopTools.status} = 'checked_out'
                               and ${workshopTools.expectedReturnOn} is null)::int    as open_ended_loans,
            count(*) filter (where ${workshopTools.status} <> 'retired'
                               and ${workshopTools.maintenanceIntervalDays} is not null
                               and ${workshopTools.maintenanceDue} < ${today})::int   as maintenance_overdue,
            count(*) filter (where ${workshopTools.status} <> 'retired'
                               and ${workshopTools.maintenanceIntervalDays} is not null
                               and ${workshopTools.maintenanceDue} >= ${today}
                               and ${workshopTools.maintenanceDue} <= ${today} + ${TOOL_MAINTENANCE_WINDOW_DAYS}::int)::int
                                                                                      as maintenance_due_soon,
            count(*) filter (where ${workshopTools.status} <> 'retired'
                               and ${workshopTools.maintenanceIntervalDays} is not null
                               and ${workshopTools.maintenanceDue} is null)::int      as never_serviced,
            count(*) filter (where ${workshopTools.maintenanceIntervalDays} is null)::int
                                                                                      as maintenance_not_tracked,
            ${today}::text                                                         as today
          from ${workshopTools}
          where ${workshopTools.deletedAt} is null
        `,
      )

      const [queue] = await rows<{ pending: number; approved: number }>(
        tx,
        sql`
          select
            count(*) filter (where ${workshopToolRequests.status} = 'pending')::int  as pending,
            count(*) filter (where ${workshopToolRequests.status} = 'approved')::int as approved
          from ${workshopToolRequests}
          where ${workshopToolRequests.deletedAt} is null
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
        /* An open-ended loan is counted, never called late: a tool issued with
         * no promised date has nothing to be late against (GL-10). */
        loans: {
          onLoan: totals?.checked_out ?? 0,
          late: totals?.late_returns ?? 0,
          dueToday: totals?.due_back_today ?? 0,
          openEnded: totals?.open_ended_loans ?? 0,
        },
        maintenance: {
          overdue: totals?.maintenance_overdue ?? 0,
          dueSoon: totals?.maintenance_due_soon ?? 0,
          neverServiced: totals?.never_serviced ?? 0,
          notTracked: totals?.maintenance_not_tracked ?? 0,
          windowDays: TOOL_MAINTENANCE_WINDOW_DAYS,
        },
        requests: {
          pending: queue?.pending ?? 0,
          approved: queue?.approved ?? 0,
        },
      }
    })
  })

  /** The late-return list (GL-10). Every checked-out tool whose promised date
   *  has passed, longest overdue first — over the whole register, not a page.
   *  The ordering and the day arithmetic are the contract's pure
   *  `lateToolReturns`, which the Tools screen calls on the same rows, so the
   *  list the shop reads and the list the server computes cannot disagree. */
  app.get('/workshop-tools/late-returns', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const { today, timezone } = await orgToday(tx, principal.orgId)
      const loans = await tx
        .select({
          id: workshopTools.id,
          code: workshopTools.code,
          name: workshopTools.name,
          status: workshopTools.status,
          holderTechnicianId: workshopTools.holderTechnicianId,
          holderTechnicianName: workshopTools.holderTechnicianName,
          expectedReturnOn: workshopTools.expectedReturnOn,
          location: workshopTools.location,
        })
        .from(workshopTools)
        .where(
          and(
            isNull(workshopTools.deletedAt),
            eq(workshopTools.status, 'checked_out'),
            isNotNull(workshopTools.expectedReturnOn),
          ),
        )

      const late = lateToolReturns(loans as ToolLoan[], today)
      return {
        asOf: today,
        timezone,
        rows: late,
        totals: { late: late.length, onLoanWithDate: loans.length },
      }
    })
  })

  /** The service reminders due today (GL-10) — overdue, never serviced, and
   *  falling due inside the window, in that order. Built on the same
   *  `maintenanceDue` column a service writes, and sorted by the contract's
   *  `toolMaintenanceReminders`. */
  app.get('/workshop-tools/maintenance-due', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const { today, timezone } = await orgToday(tx, principal.orgId)
      const scheduled = await tx
        .select({
          id: workshopTools.id,
          code: workshopTools.code,
          name: workshopTools.name,
          status: workshopTools.status,
          maintenanceIntervalDays: workshopTools.maintenanceIntervalDays,
          lastServicedOn: workshopTools.lastServicedOn,
          maintenanceDue: workshopTools.maintenanceDue,
        })
        .from(workshopTools)
        .where(and(isNull(workshopTools.deletedAt), isNotNull(workshopTools.maintenanceIntervalDays)))

      const due = toolMaintenanceReminders(scheduled, today)
      return {
        asOf: today,
        timezone,
        windowDays: TOOL_MAINTENANCE_WINDOW_DAYS,
        rows: due,
        totals: { due: due.length, onSchedule: scheduled.length },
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
      assertTransition('workshopTool', String(before.status), 'checked_out')
      const [tech] = await tx
        .select({ id: technicians.id, name: technicians.name })
        .from(technicians)
        .where(and(eq(technicians.id, body.technicianId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw ruleViolated('That technician does not exist in this workshop.', 'technicianId')

      /* The request-and-approve step (GL-10). A checkout either fulfils an
       * approved request, or is a direct issue at the counter — the crib clerk
       * handing a tool over with `inventory:e` IS the approval in that case.
       * What it may not do is walk around a request that is still waiting: if
       * this technician has asked for this tool and nobody has decided yet,
       * the decision has to be recorded, or the queue is decoration. */
      let approved: typeof workshopToolRequests.$inferSelect | null = null
      if (body.requestId) {
        const [found] = await tx
          .select()
          .from(workshopToolRequests)
          .where(and(eq(workshopToolRequests.id, body.requestId), isNull(workshopToolRequests.deletedAt)))
          .limit(1)
        if (!found) throw notFound('Tool request')
        if (found.toolId !== String(before.id)) {
          throw ruleViolated(`That request is for tool ${found.toolCode}, not this one.`, 'requestId')
        }
        if (found.status !== 'approved') {
          throw conflict(`That request is ${found.status}, so it cannot be fulfilled by a checkout.`)
        }
        assertTransition('toolRequest', found.status, 'fulfilled')
        if (found.technicianId !== tech.id) {
          throw ruleViolated(`That request was approved for ${found.technicianName}.`, 'technicianId')
        }
        approved = found
      } else {
        const [pending] = await tx
          .select({ id: workshopToolRequests.id })
          .from(workshopToolRequests)
          .where(
            and(
              eq(workshopToolRequests.toolId, String(before.id)),
              eq(workshopToolRequests.technicianId, tech.id),
              eq(workshopToolRequests.status, 'pending'),
              isNull(workshopToolRequests.deletedAt),
            ),
          )
          .limit(1)
        if (pending) {
          throw conflict('This technician has an undecided request for this tool; approve or reject it first.')
        }
      }

      /* The promise the loan carries: what the body says, else what the
       * approved request said. Null stays null — an open-ended loan. A date
       * that has already passed is refused: a loan becomes late by the passage
       * of time, and one that is born late is a typo. */
      const expectedReturnOn = body.expectedReturnOn ?? approved?.expectedReturnOn ?? null
      if (expectedReturnOn) {
        const { today } = await orgToday(tx, principal.orgId)
        if (expectedReturnOn < today) throw ruleViolated('The return date has already passed.', 'expectedReturnOn')
      }

      const [after] = await tx
        .update(workshopTools)
        .set({
          status: 'checked_out',
          holderTechnicianId: tech.id,
          holderTechnicianName: tech.name,
          expectedReturnOn,
          updatedBy: principal.userId,
        })
        .where(and(eq(workshopTools.id, String(before.id)), eq(workshopTools.status, 'available')))
        .returning()
      /* A concurrent checkout moved it between the read and the write. */
      if (!after) throw conflict('This tool was checked out by someone else just now.')

      const checkoutId = ulid()
      await tx.insert(workshopToolCheckouts).values({
        id: checkoutId,
        orgId: principal.orgId,
        branchId: (before.branchId as string | null) ?? null,
        toolId: String(before.id),
        toolCode: String(before.code),
        action: 'checkout',
        technicianId: tech.id,
        technicianName: tech.name,
        expectedReturnOn,
        requestId: approved?.id ?? null,
        note: body.note ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      if (approved) {
        /* The request and the log row point at each other, in the same
         * transaction that moved the tool. */
        await tx
          .update(workshopToolRequests)
          .set({ status: 'fulfilled', checkoutId, updatedBy: principal.userId })
          .where(and(eq(workshopToolRequests.id, approved.id), eq(workshopToolRequests.status, 'approved')))
      }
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
      assertTransition('workshopTool', String(before.status), 'available')

      const [after] = await tx
        .update(workshopTools)
        .set({
          status: 'available',
          holderTechnicianId: null,
          holderTechnicianName: null,
          expectedReturnOn: null,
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
        /* The date that had been promised, copied onto the return row, so the
         * log says on its own whether this return was late. */
        expectedReturnOn: (before.expectedReturnOn as string | null) ?? null,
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

  /** A technician asking for a tool (GL-10).
   *
   *  Gated on `inventory:v`, not `:c` — and that is the point of the route.
   *  A technician holds view on this module and nothing more, which is why a
   *  checkout to them is recorded by whoever issues the tool; without a route
   *  they can reach, "request and approve" would mean "ask someone verbally".
   *  Asking is not a write to the register: it creates no tool, moves no
   *  status and hands over nothing. The decision — the write that matters —
   *  needs the approve letter below, which a technician does not hold.
   *
   *  The tool comes from the path, so a request cannot be filed against a tool
   *  the caller cannot read: RLS resolves it, and another tenant's id is a 404
   *  from `findOne`, never a 403. */
  app.post('/workshop-tools/:id/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const body = parse(toolRequestCreate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const tool = await findOne(tx, toolsDef(), id)
      if (tool.status === 'retired') throw conflict('This tool is retired and cannot be requested.')

      const [tech] = await tx
        .select({ id: technicians.id, name: technicians.name })
        .from(technicians)
        .where(and(eq(technicians.id, body.technicianId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw ruleViolated('That technician does not exist in this workshop.', 'technicianId')

      const { today } = await orgToday(tx, principal.orgId)
      if (body.expectedReturnOn < today) {
        throw ruleViolated('The return date has already passed.', 'expectedReturnOn')
      }

      /* One live ask per tool per technician — the partial unique index in
       * `drizzle/0105` is the real guarantee; this is the sentence for it. */
      const [existing] = await tx
        .select({ id: workshopToolRequests.id })
        .from(workshopToolRequests)
        .where(
          and(
            eq(workshopToolRequests.toolId, String(tool.id)),
            eq(workshopToolRequests.technicianId, tech.id),
            eq(workshopToolRequests.status, 'pending'),
            isNull(workshopToolRequests.deletedAt),
          ),
        )
        .limit(1)
      if (existing) throw conflict('This technician already has a request waiting for this tool.')

      const [row] = await tx
        .insert(workshopToolRequests)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (tool.branchId as string | null) ?? null,
          toolId: String(tool.id),
          toolCode: String(tool.code),
          toolName: String(tool.name),
          technicianId: tech.id,
          technicianName: tech.name,
          neededFrom: body.neededFrom ?? null,
          expectedReturnOn: body.expectedReturnOn,
          reason: body.reason ?? null,
          status: 'pending',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw conflict('The request could not be recorded.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'workshop_tool_request',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(requestsDef(), principal, row as unknown as Record<string, unknown>)
    })
  })

  /** Approve or refuse a request (GL-10) — the `a` letter, which owner,
   *  manager and parts hold on `inventory` and a technician does not, so the
   *  person who asks is never the person who decides. */
  for (const outcome of ['approve', 'reject'] as const) {
    app.post(`/workshop-tool-requests/:id/${outcome}`, async (request) => {
      const principal = principalOf(request)
      requirePermission(principal, MODULE, 'a')
      const body = parse(toolRequestDecisionBody, request.body)
      const { id } = request.params as { id: string }

      return withTenant(deps.db, principal, async (tx) => {
        const before = await findOne(tx, requestsDef(), id)
        if (before.status !== 'pending') {
          throw conflict(`This request is already ${String(before.status)}.`)
        }
        const decided = outcome === 'approve' ? 'approved' : 'rejected'
        assertTransition('toolRequest', String(before.status), decided)

        const [after] = await tx
          .update(workshopToolRequests)
          .set({
            status: decided,
            decidedAt: new Date(),
            decidedBy: principal.userId,
            decisionNote: body.decisionNote ?? null,
            updatedBy: principal.userId,
          })
          .where(and(eq(workshopToolRequests.id, String(before.id)), eq(workshopToolRequests.status, 'pending')))
          .returning()
        /* Someone else decided it between the read and the write. */
        if (!after) throw conflict('This request was decided by someone else just now.')

        await writeAudit(tx, {
          actor: principal,
          action: outcome === 'approve' ? 'approve' : 'reject',
          entity: 'workshop_tool_request',
          entityId: String(before.id),
          before,
          after,
          ...metaOf(request),
        })
        return presentRow(requestsDef(), principal, after as unknown as Record<string, unknown>)
      })
    })
  }

  /** Withdraw a request. The person who filed it may cancel it with the view
   *  grant they filed it with; anyone else needs the approve letter, because
   *  cancelling someone else's request is a decision on it. */
  app.post('/workshop-tool-requests/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const body = parse(toolRequestDecisionBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, requestsDef(), id)
      if (before.createdBy !== principal.userId) requirePermission(principal, MODULE, 'a')
      if (before.status !== 'pending') throw conflict(`This request is already ${String(before.status)}.`)
      assertTransition('toolRequest', String(before.status), 'cancelled')

      const [after] = await tx
        .update(workshopToolRequests)
        .set({
          status: 'cancelled',
          decidedAt: new Date(),
          decidedBy: principal.userId,
          decisionNote: body.decisionNote ?? null,
          updatedBy: principal.userId,
        })
        .where(and(eq(workshopToolRequests.id, String(before.id)), eq(workshopToolRequests.status, 'pending')))
        .returning()
      if (!after) throw conflict('This request was decided by someone else just now.')

      await writeAudit(tx, {
        actor: principal,
        action: 'cancel',
        entity: 'workshop_tool_request',
        entityId: String(before.id),
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(requestsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })

  /** Record that a tool was serviced (GL-10).
   *
   *  This is the only thing that moves `lastServicedOn` and `maintenanceDue`,
   *  for the same reason a checkout is the only thing that moves the holder: a
   *  generic edit that set a next-service date without a service behind it
   *  would be the schedule and the history disagreeing.
   *
   *  `nextDueOn` wins over the interval when it is given — a calibration house
   *  that books the next visit for a fixed date is right and the arithmetic is
   *  not. `calibrationDue` is left alone: a calibration certificate comes from
   *  outside and is a different fact from work the shop did. */
  app.post('/workshop-tools/:id/service', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolServiceBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, toolsDef(), id)
      const { today } = await orgToday(tx, principal.orgId)
      const servicedOn = body.servicedOn ?? today
      if (servicedOn > today) throw ruleViolated('A service cannot be recorded for a future date.', 'servicedOn')

      const intervalDays =
        body.maintenanceIntervalDays ?? ((before.maintenanceIntervalDays as number | null) ?? null)
      const nextDueOn = body.nextDueOn ?? toolMaintenanceDueOn(servicedOn, intervalDays)
      if (!nextDueOn) {
        throw ruleViolated(
          'Give this tool a service interval, or the date its next service is due, before recording a service.',
          'maintenanceIntervalDays',
        )
      }
      if (nextDueOn < servicedOn) {
        throw ruleViolated('The next service is due before the service being recorded.', 'nextDueOn')
      }

      const [after] = await tx
        .update(workshopTools)
        .set({
          lastServicedOn: servicedOn,
          maintenanceDue: nextDueOn,
          maintenanceIntervalDays: intervalDays,
          updatedBy: principal.userId,
        })
        .where(eq(workshopTools.id, String(before.id)))
        .returning()
      if (!after) throw conflict('This tool was changed by someone else just now.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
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

