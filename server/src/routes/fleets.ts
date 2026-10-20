/** Fleet contract actions (F-027) and the contract extras (MM-06).
 *
 *  The fleet row itself is a plain writable collection; renewal is a distinct
 *  action because it means one specific thing — move the term forward, record
 *  the new value, and set the contract back to active — rather than an
 *  arbitrary patch of the same columns.
 *
 *  ── The contract extras ──
 *
 *  A contract file has three things the `fleets` row cannot hold: a **price
 *  list** of tiered rates, a **service promise** (how long a vehicle of this
 *  fleet may sit in a bay), and the **history** of both. They live in four
 *  tables (drizzle/0098) and are reached through four routes:
 *
 *  - `POST /fleets/:id/versions` — propose a revision. The proposal is merged
 *    over the live terms, so a re-pricing does not have to restate the term.
 *  - `GET /fleets/:id/versions` — the history, newest first, each version with
 *    its tiers, its targets and its decision.
 *  - `POST /fleets/:id/versions/:versionId/decide` — approve or reject.
 *  - `GET /fleets/:id/metrics` — utilisation and the SLA verdict today.
 *
 *  Two rules hold across all four:
 *
 *  1. **The history is immutable.** A version is written once and never
 *     edited; the database refuses UPDATE, DELETE and TRUNCATE on all four
 *     tables, the owner included. A change to the terms is a *new version*, so
 *     what was offered, by whom, and who approved it is a record rather than a
 *     value someone can rewrite.
 *  2. **The proposer does not approve.** `requireDifferentApprover` refuses
 *     the person who raised a version from deciding it — the same segregation
 *     of duties the rest of the system uses, applied to a contract change.
 *
 *  Approving a version writes its terms onto the live fleet row, exactly as
 *  `/renew` does, so the contract in force is the one an approver accepted and
 *  the price list and the downtime promise travel with it.
 *
 *  The metrics are measured, not estimated: utilisation is the share of the
 *  fleet's vehicles that have a live job card right now, and a SLA target is
 *  compared with the age of the fleet's oldest live job. A vehicle-days rate
 *  over a period is not computable from what the records hold — a job card
 *  carries no delivery timestamp — so it is not reported.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  canTransitionState,
  FLEET_CONTRACT_STATUS_TRANSITIONS,
  fleetRenewBody,
  fleetVersionCreate,
  fleetVersionDecision,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import {
  customers,
  fleets,
  fleetContractVersionDecisions,
  fleetContractVersions,
  fleetContractVersionTiers,
  fleetSlaTargets,
  jobCards,
  vehicles,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requireDifferentApprover, requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'
import { count, dateUS, meta, sarString } from '../present'

function fleetDef() {
  const def = collectionByKey('fleets')
  if (!def) throw new Error('collection "fleets" is not registered')
  return def
}

/** A job card whose vehicle is still in the workshop. `completed`, `delivered`
 *  and `cancelled` are past work; `pending` and `in_progress` are a vehicle
 *  the fleet cannot use right now, which is what the SLA is about. */
const LIVE_JOB_STATUSES = ['pending', 'in_progress'] as const

/** Is this error — however drizzle wrapped it — the unique violation of the
 *  one-version-number-per-fleet index? The chain walk mirrors `app.ts`'s
 *  `driverErrorOf`.
 *
 *  Two proposals at once both read the same "next version number" and both try
 *  to take it. The index is the real guard; the loser is not a server error
 *  but a lost race, and it is answered as one. */
function isVersionNumberRace(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') {
      return candidate.constraint_name === 'fleet_contract_versions_fleet_no_idx'
    }
    current = (current as { cause?: unknown }).cause
  }
  return false
}

export function registerFleetRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/fleets/:id/renew', async (request, reply) => {
    const principal = principalOf(request)
    /* Fleets are gated on the customers module, like the collection. */
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetRenewBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid renewal.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const updated = await withTenant(deps.db, principal, async (tx) => {
      const before = await loadFleet(tx, id)
      /* Renewal is the one way into `active`, from any state — reviving an
       * expired contract is its core use. Renewing an active contract early is
       * a same-state move and allowed. The table still refuses a legacy or
       * corrupt stored status rather than renewing around it. */
      assertTransition('fleetContract', before.contractStatus, 'active')

      /* PR-14: renewal is the declared way back to `active` — from the
       * negotiation window, a suspension, or a lapse. A contract that is
       * already active renews as a no-op status write; nothing else may be
       * walked to active by this route. */
      if (!canTransitionState(FLEET_CONTRACT_STATUS_TRANSITIONS, before.contractStatus, 'active')) {
        throw ruleViolated(
          `A ${before.contractStatus} contract cannot be renewed to active.`,
          'contractStatus',
        )
      }

      const patch: Record<string, unknown> = {
        contractStatus: 'active',
        contractEndDate: parsed.data.contractEndDate,
        updatedBy: principal.userId,
      }
      if (parsed.data.contractStartDate) patch.contractStartDate = parsed.data.contractStartDate
      if (parsed.data.renewalDate !== undefined) patch.renewalDate = parsed.data.renewalDate
      if (parsed.data.contractValueHalalas !== undefined) {
        patch.contractValueHalalas = parsed.data.contractValueHalalas
      }
      if (parsed.data.contractType) patch.contractType = parsed.data.contractType

      const [after] = await tx
        .update(fleets)
        .set(patch)
        .where(and(eq(fleets.id, before.id), eq(fleets.version, before.version)))
        .returning()
      if (!after) throw conflict('This fleet changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'fleet',
        entityId: after.id,
        before: {
          contractStatus: before.contractStatus,
          contractEndDate: before.contractEndDate,
          contractValueHalalas: before.contractValueHalalas,
        },
        after: {
          contractStatus: after.contractStatus,
          contractEndDate: after.contractEndDate,
          contractValueHalalas: after.contractValueHalalas,
        },
        reason: 'contract renewed',
        ...metaOf(request),
      })
      return presentRow(fleetDef(), principal, after as Record<string, unknown>)
    })

    reply.code(200)
    return updated
  })

  /* ─────────────────────────────────────────────── the contract's history ── */

  app.post('/fleets/:id/versions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetVersionCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid revision.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const before = await loadFleet(tx, id)

      /* The proposal is merged over the live terms: a revision that only
       * re-prices carries the term it inherits, and the version records the
       * whole term so the history reads on its own. */
      const terms = {
        contractType: input.contractType ?? before.contractType,
        contractValueHalalas: input.contractValueHalalas ?? before.contractValueHalalas,
        contractStartDate: input.contractStartDate ?? before.contractStartDate,
        contractEndDate: input.contractEndDate ?? before.contractEndDate,
        renewalDate: input.renewalDate ?? before.renewalDate,
      }

      /* A revision that changes nothing is not a revision. Saying so is more
       * useful than storing a copy of the contract and calling it history. */
      const changesTerms =
        terms.contractType !== before.contractType ||
        terms.contractValueHalalas !== before.contractValueHalalas ||
        terms.contractStartDate !== before.contractStartDate ||
        terms.contractEndDate !== before.contractEndDate ||
        terms.renewalDate !== before.renewalDate
      if (!changesTerms && !input.tiers && !input.slaTargets) {
        throw badRequest('This revision changes nothing on the contract.', 'summary')
      }

      /* The next version number for this fleet. The unique index on
       * (org, fleet, version_no) is the real guard: two proposals at once both
       * take the next number and the second one loses there. */
      const [latest] = await tx
        .select({
          max: sql<number>`coalesce(max(${fleetContractVersions.versionNo}), 0)::int`,
        })
        .from(fleetContractVersions)
        .where(
          and(
            eq(fleetContractVersions.orgId, principal.orgId),
            eq(fleetContractVersions.fleetId, before.id),
          ),
        )
      const versionNo = (latest?.max ?? 0) + 1

      const versionId = ulid()
      try {
        await tx.insert(fleetContractVersions).values({
          id: versionId,
          orgId: principal.orgId,
          branchId: before.branchId,
          fleetId: before.id,
          versionNo,
          contractType: terms.contractType,
          contractValueHalalas: terms.contractValueHalalas,
          contractStartDate: terms.contractStartDate,
          contractEndDate: terms.contractEndDate,
          renewalDate: terms.renewalDate,
          summary: input.summary ?? null,
          proposedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      } catch (error) {
        /* Another revision took this fleet's next version number first. The
         * history is a sequence, and two proposals cannot both be number N. */
        if (isVersionNumberRace(error)) {
          throw conflict('Another revision was proposed at the same moment. Reload and try again.')
        }
        throw error
      }

      if (input.tiers?.length) {
        await tx.insert(fleetContractVersionTiers).values(
          input.tiers.map((tier, index) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: before.branchId,
            versionId,
            code: tier.code,
            label: tier.label,
            basis: tier.basis,
            unitPriceHalalas: tier.unitPriceHalalas,
            fromUnits: tier.fromUnits ?? null,
            toUnits: tier.toUnits ?? null,
            notes: tier.notes ?? null,
            position: index,
            createdBy: principal.userId,
          })),
        )
      }

      if (input.slaTargets?.length) {
        await tx.insert(fleetSlaTargets).values(
          input.slaTargets.map((target) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: before.branchId,
            versionId,
            repairClass: target.repairClass,
            maxDowntimeHours: target.maxDowntimeHours,
            notes: target.notes ?? null,
            createdBy: principal.userId,
          })),
        )
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'fleet_contract_version',
        entityId: versionId,
        after: {
          fleetId: before.id,
          versionNo,
          contractType: terms.contractType,
          contractValueHalalas: terms.contractValueHalalas,
          contractEndDate: terms.contractEndDate,
          tiers: input.tiers?.length ?? 0,
          slaTargets: input.slaTargets?.length ?? 0,
        },
        reason: input.summary ?? 'contract revision proposed',
        ...metaOf(request),
      })

      return presentVersion(await loadVersion(tx, versionId, before.id))
    })

    reply.code(201)
    return created
  })

  app.get('/fleets/:id/versions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const fleet = await loadFleet(tx, id)
      const versions = await tx
        .select()
        .from(fleetContractVersions)
        .where(
          and(
            eq(fleetContractVersions.orgId, principal.orgId),
            eq(fleetContractVersions.fleetId, fleet.id),
          ),
        )
        .orderBy(desc(fleetContractVersions.versionNo))

      const rows = []
      const latestApprovedId = await latestApprovedVersionId(tx, principal.orgId, fleet.id)
      for (const version of versions) {
        rows.push(
          presentVersion(
            await loadVersion(tx, version.id, fleet.id),
            version.id === latestApprovedId,
          ),
        )
      }
      return rows
    })
  })

  app.post('/fleets/:id/versions/:versionId/decide', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetVersionDecision.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const { id, versionId } = request.params as { id: string; versionId: string }
    const input = parsed.data

    const decided = await withTenant(deps.db, principal, async (tx) => {
      const fleet = await loadFleet(tx, id)
      const version = await loadVersionRow(tx, versionId, fleet.id)

      /* The person who proposed a version does not approve it. The refusal is
       * the same one the rest of the system gives for self-approval. */
      requireDifferentApprover(principal, version.proposedBy)

      const [existing] = await tx
        .select()
        .from(fleetContractVersionDecisions)
        .where(
          and(
            eq(fleetContractVersionDecisions.orgId, principal.orgId),
            eq(fleetContractVersionDecisions.versionId, version.id),
          ),
        )
        .limit(1)
      if (existing) {
        throw conflict('This version has already been decided.')
      }

      if (input.decision === 'approved') {
        /* Approval puts the version's terms in force. The price list and the
         * downtime promise travel with the version, so they need no separate
         * copy on the live row. */
        const [after] = await tx
          .update(fleets)
          .set({
            contractType: version.contractType,
            contractValueHalalas: version.contractValueHalalas,
            contractStartDate: version.contractStartDate,
            contractEndDate: version.contractEndDate,
            renewalDate: version.renewalDate,
            updatedBy: principal.userId,
          })
          .where(and(eq(fleets.id, fleet.id), eq(fleets.version, fleet.version)))
          .returning()
        if (!after) throw conflict('This fleet changed since you loaded it.')

        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'fleet',
          entityId: after.id,
          before: {
            contractType: fleet.contractType,
            contractValueHalalas: fleet.contractValueHalalas,
            contractEndDate: fleet.contractEndDate,
          },
          after: {
            contractType: after.contractType,
            contractValueHalalas: after.contractValueHalalas,
            contractEndDate: after.contractEndDate,
          },
          reason: `contract revision ${version.versionNo} approved`,
          ...metaOf(request),
        })
      }

      await tx.insert(fleetContractVersionDecisions).values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: fleet.branchId,
        versionId: version.id,
        fleetId: fleet.id,
        decision: input.decision,
        reason: input.reason ?? null,
        decidedBy: principal.userId,
        decidedAt: new Date(),
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })

      await writeAudit(tx, {
        actor: principal,
        action: input.decision === 'approved' ? 'approve' : 'reject',
        entity: 'fleet_contract_version',
        entityId: version.id,
        after: { decision: input.decision, versionNo: version.versionNo },
        reason: input.reason ?? null,
        ...metaOf(request),
      })

      return presentVersion(
        await loadVersion(tx, version.id, fleet.id),
        input.decision === 'approved',
      )
    })

    reply.code(200)
    return decided
  })

  /* ───────────────────────────────────────── utilisation and the SLA today ── */

  app.get('/fleets/:id/metrics', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const fleet = await loadFleet(tx, id)
      const now = Date.now()

      /* The fleet's vehicles, the one way the schema allows: a fleet reaches
       * its vehicles through its customers (`customers.fleetId →
       * vehicles.customerId`). */
      const fleetCustomers = await tx
        .select({ id: customers.id })
        .from(customers)
        .where(
          and(
            eq(customers.orgId, principal.orgId),
            eq(customers.fleetId, fleet.id),
            isNull(customers.deletedAt),
          ),
        )
      const customerIds = fleetCustomers.map((row) => row.id)
      const fleetVehicles = customerIds.length
        ? await tx
            .select({ id: vehicles.id, label: vehicles.makeModel })
            .from(vehicles)
            .where(
              and(
                eq(vehicles.orgId, principal.orgId),
                inArray(vehicles.customerId, customerIds),
                isNull(vehicles.deletedAt),
              ),
            )
        : []
      const vehicleIds = fleetVehicles.map((row) => row.id)
      const vehicleLabel = new Map(fleetVehicles.map((row) => [row.id, row.label]))

      /* The vehicles that cannot be used right now: a live job card. */
      const liveJobs = vehicleIds.length
        ? await tx
            .select()
            .from(jobCards)
            .where(
              and(
                eq(jobCards.orgId, principal.orgId),
                inArray(jobCards.vehicleId, vehicleIds),
                inArray(jobCards.status, [...LIVE_JOB_STATUSES]),
                isNull(jobCards.deletedAt),
              ),
            )
        : []

      const hoursOpenOf = (row: { createdAt: Date }): number =>
        Math.max(0, Math.floor((now - new Date(row.createdAt).getTime()) / 3_600_000))

      const openJobs = liveJobs
        .map((job) => ({
          code: job.code,
          vehicle: job.vehicleLabel || (job.vehicleId ? (vehicleLabel.get(job.vehicleId) ?? '') : ''),
          service: job.service,
          status: job.status,
          hoursOpen: hoursOpenOf(job),
        }))
        .sort((a, b) => b.hoursOpen - a.hoursOpen)

      const inService = new Set(
        liveJobs.map((job) => job.vehicleId).filter((id): id is string => Boolean(id)),
      )
      const totalVehicles = vehicleIds.length
      const vehiclesInService = inService.size

      /* The targets in force are the ones on the newest approved version. A
       * target on a draft is a proposal, not a promise, so it is not measured
       * against anything. */
      const targets = await currentSlaTargets(tx, principal.orgId, fleet.id)

      const slaTargets = targets.map((target) => {
        const overdueJobs = openJobs
          .filter((job) => job.hoursOpen > target.maxDowntimeHours)
          .map((job) => ({ code: job.code, vehicle: job.vehicle, hoursOpen: job.hoursOpen }))
        return {
          repairClass: target.repairClass,
          maxDowntimeHours: target.maxDowntimeHours,
          breached: overdueJobs.length > 0,
          overdueJobs,
        }
      })

      return {
        fleetId: fleet.id,
        totalVehicles,
        declaredVehicles: count(fleet.vehicleCount),
        vehiclesInService,
        /* A rate over no vehicles is not zero — it is nothing to measure. */
        utilisationBps: totalVehicles > 0 ? Math.round((vehiclesInService / totalVehicles) * 10_000) : null,
        configured: totalVehicles > 0,
        slaTargets,
        openJobs,
      }
    })
  })
}

type FleetRow = typeof fleets.$inferSelect
type VersionRow = typeof fleetContractVersions.$inferSelect
type TierRow = typeof fleetContractVersionTiers.$inferSelect
type SlaTargetRow = typeof fleetSlaTargets.$inferSelect
type DecisionRow = typeof fleetContractVersionDecisions.$inferSelect

async function loadFleet(tx: Tx, id: string): Promise<FleetRow> {
  const [row] = await tx
    .select()
    .from(fleets)
    .where(and(eq(fleets.id, id), isNull(fleets.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Fleet')
  return row
}

async function loadVersionRow(tx: Tx, versionId: string, fleetId: string): Promise<VersionRow> {
  const [row] = await tx
    .select()
    .from(fleetContractVersions)
    .where(
      and(
        eq(fleetContractVersions.id, versionId),
        eq(fleetContractVersions.fleetId, fleetId),
      ),
    )
    .limit(1)
  if (!row) throw notFound('Contract version')
  return row
}

/** A version with everything that belongs to it: its bands, its targets and
 *  the one decision it may carry. */
async function loadVersion(
  tx: Tx,
  versionId: string,
  fleetId: string,
): Promise<{
  version: VersionRow
  tiers: TierRow[]
  targets: SlaTargetRow[]
  decision: DecisionRow | null
}> {
  const version = await loadVersionRow(tx, versionId, fleetId)
  const tiers = await tx
    .select()
    .from(fleetContractVersionTiers)
    .where(eq(fleetContractVersionTiers.versionId, version.id))
    .orderBy(fleetContractVersionTiers.position)
  const targets = await tx
    .select()
    .from(fleetSlaTargets)
    .where(eq(fleetSlaTargets.versionId, version.id))
  const [decision] = await tx
    .select()
    .from(fleetContractVersionDecisions)
    .where(eq(fleetContractVersionDecisions.versionId, version.id))
    .limit(1)
  return { version, tiers, targets, decision: decision ?? null }
}

/** The newest approved version's targets — the promises in force. */
async function currentSlaTargets(
  tx: Tx,
  orgId: string,
  fleetId: string,
): Promise<SlaTargetRow[]> {
  const [approved] = await tx
    .select({ versionId: fleetContractVersionDecisions.versionId })
    .from(fleetContractVersionDecisions)
    .where(
      and(
        eq(fleetContractVersionDecisions.orgId, orgId),
        eq(fleetContractVersionDecisions.fleetId, fleetId),
        eq(fleetContractVersionDecisions.decision, 'approved'),
      ),
    )
    .orderBy(desc(fleetContractVersionDecisions.decidedAt))
    .limit(1)
  if (!approved) return []
  return tx
    .select()
    .from(fleetSlaTargets)
    .where(eq(fleetSlaTargets.versionId, approved.versionId))
}

/** The newest approved version of a fleet, for the `latestApproved` flag. */
async function latestApprovedVersionId(tx: Tx, orgId: string, fleetId: string): Promise<string | null> {
  const [row] = await tx
    .select({ versionId: fleetContractVersionDecisions.versionId })
    .from(fleetContractVersionDecisions)
    .where(
      and(
        eq(fleetContractVersionDecisions.orgId, orgId),
        eq(fleetContractVersionDecisions.fleetId, fleetId),
        eq(fleetContractVersionDecisions.decision, 'approved'),
      ),
    )
    .orderBy(desc(fleetContractVersionDecisions.decidedAt))
    .limit(1)
  return row?.versionId ?? null
}

/** A version as the screen receives it.
 *
 *  `latestApproved` marks the newest approved version — the last set of terms
 *  an approver accepted. It is not a claim that the live row still carries
 *  them: a renewal or a direct edit moves the row on, and the history says so
 *  rather than the row being rewritten to match. */
function presentVersion(
  version: {
    version: VersionRow
    tiers: TierRow[]
    targets: SlaTargetRow[]
    decision: DecisionRow | null
  },
  latestApproved = false,
): Record<string, unknown> {
  const row = version.version
  const status = version.decision ? version.decision.decision : 'draft'
  return {
    ...meta(row),
    fleetId: row.fleetId,
    versionNo: row.versionNo,
    status,
    summary: row.summary ?? '',
    contractType: row.contractType ?? '',
    contractValue: sarString(row.contractValueHalalas),
    contractValueHalalas: count(row.contractValueHalalas),
    start: dateUS(row.contractStartDate),
    end: dateUS(row.contractEndDate),
    renewal: dateUS(row.renewalDate),
    proposedBy: row.proposedBy ?? '',
    proposedAt: new Date(row.createdAt).toISOString(),
    decidedBy: version.decision?.decidedBy ?? '',
    decidedAt: version.decision?.decidedAt ? new Date(version.decision.decidedAt).toISOString() : '',
    reason: version.decision?.reason ?? '',
    latestApproved: latestApproved,
    tiers: version.tiers.map((tier) => ({
      id: tier.id,
      code: tier.code,
      label: tier.label,
      basis: tier.basis,
      price: sarString(tier.unitPriceHalalas),
      priceHalalas: count(tier.unitPriceHalalas),
      fromUnits: tier.fromUnits ?? null,
      toUnits: tier.toUnits ?? null,
    })),
    slaTargets: version.targets.map((target) => ({
      id: target.id,
      repairClass: target.repairClass,
      maxDowntimeHours: target.maxDowntimeHours,
      breached: false,
      overdueJobs: [],
    })),
  }
}
